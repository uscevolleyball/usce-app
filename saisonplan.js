// ── 0.9.131 (Basti 29.12.): Saisonplan (Ansicht Obmann, Stapel Kalender) – lädt vor app.js ──
// Der Obmann plant die Standardwoche der nächsten Saison in einem Wochenplaner im Querformat, übernimmt sie in neue Dateien und legt fest,
// wer nächste Saison Trainer:in ist. Regeln und Dateien: Verein.gs, Abschnitt „Saisonplan“.
// Unten außerdem: die drei Hallen-Knöpfe über dem normalen Kalender.
'use strict';

const SP_VON = 12 * 60, SP_BIS = 22 * 60, SP_RASTER = 15;   // sichtbare Stunden, Einrasten in Minuten
const SP_TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const SP_VEREINE = ['Fußball', 'Yoga', 'Zumba', 'Turnen', 'Tanzen', 'Handball', 'Schule', 'Gemeinde'];
const SP_BLOCKER_FARBE = '#5b6470';
let spDaten = null, spFrisch = false, spPlaner = null, spUnterwegs = 0, spKette = Promise.resolve(), spHalle = 'VSE', spLagerZu = false, spLage = 90, spLauf = false;

/** Nächste Saison als „27/28“ – aus dem Datum, damit der Reiter jedes Jahr von selbst stimmt (wie appSaisonNaechste_). */
function spSaisonKurz() { const h = new Date(), j = h.getFullYear() + (h.getMonth() >= 8 ? 1 : 0), z = (n) => String(n % 100).padStart(2, '0'); return z(j) + '/' + z(j + 1); }

function seiteSaison() { return '<div id="saisonInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>'; }

function saisonLaden() {
  datenLaden('saisonplan', 'saisonplan', {}, (r, ausGeraet, fehler) => {
    if (!$('saisonInhalt')) return;
    if (!r) { if (!spDaten) $('saisonInhalt').innerHTML = fehlerKarte(fehler); else kurzMeldung(fehler, true); return; }
    if (spUnterwegs || spLauf) return;   // der eigene Stand ist neuer
    spDaten = r; spFrisch = !ausGeraet;
    saisonZeichnen(); if (spPlaner) spPlaner.zeichnen();
  });
}

const spZeit = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const spFarbe = (x) => (x.art === 'Blocker' ? SP_BLOCKER_FARBE : /^#[0-9a-f]{6}$/i.test(x.farbe || '') ? x.farbe : kaderFarbe({ training: x.training, kader: x.kader }));
const spDatum = (iso) => { const d = new Date(iso); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
const spImPlan = () => spDaten.bloecke.filter((x) => x.tag);
const spListe = (x) => String(x || '').split(',').map((n) => n.trim()).filter(Boolean);

function saisonZeichnen() {
  const ziel = $('saisonInhalt'), r = spDaten;
  if (!ziel || !r) return;
  const an = r.trainer.filter((t) => t.an).length, lager = r.bloecke.length - spImPlan().length, aus = r.darf && spFrisch ? '' : ' disabled';
  ziel.innerHTML = `<section class="karte sp-karte"><h2>Saisonplan ${esc(r.saison.kurz)}</h2>
      <p class="hinweis">${r.gespeichert ? `${spImPlan().filter((x) => x.art === 'Training').length} Trainings im Wochenplan${lager ? `, ${lager} im Zwischenlager` : ''}.` : `Als Start stehen alle Trainings der Standardwoche ${esc(r.saison.vor)} im Plan.`}</p>
      <div class="sp-knoepfe">
        <button type="button" class="pb-knopf" id="spOeffnen">${ikon('kalender', 20)} Wochenplan öffnen</button>
        <button type="button" class="pb-knopf" id="spUebernehmen"${aus}>${ikon('haken', 20)} ${r.angefangen ? 'Übernehmen fortsetzen' : 'Wochenplan übernehmen'}</button>
        <button type="button" class="pb-knopf" id="spTrainer"${aus}>${ikon('person', 20)} Trainer neue Saison</button>
      </div>
      <ul class="sp-stand">
        <li>${r.trainerAm ? `✓ ${an} Trainer:innen übernommen am ${spDatum(r.trainerAm)}` : 'Trainer:innen der neuen Saison noch nicht bestätigt'}</li>
        <li>${r.uebernommen ? `✓ Neue Dateien vom ${spDatum(r.uebernommen)}${r.link ? ` · <a href="${esc(r.link)}" target="_blank" rel="noopener">Obmann-Datei öffnen</a>` : ''}` : r.angefangen ? 'Neue Dateien sind erst zum Teil angelegt' : 'Noch keine neuen Dateien angelegt'}</li></ul>
      ${(r.hinweise || []).length ? `<details class="sp-hinweise"><summary>${r.hinweise.length === 1 ? '1 Hinweis' : r.hinweise.length + ' Hinweise'}</summary><ul>${r.hinweise.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
      ${standZeile(r, !spFrisch)}</section>`;
  $('spOeffnen').addEventListener('click', (e) => spOeffnen(e.currentTarget.getBoundingClientRect()));
  $('spUebernehmen').addEventListener('click', spUebernehmenDialog);
  $('spTrainer').addEventListener('click', spTrainerDialog);
}

// ── Speichern: sofort zeigen, dahinter nacheinander speichern ──

// Zurück und Vorwärts im Planer: je Änderung der Block davor und danach (null = gab es nicht). Gilt, solange der Planer offen ist.
let spZurueck = [], spVor = [];
function spSchritt(zurueck) {
  const s = (zurueck ? spZurueck : spVor).pop(); if (!s) return;
  (zurueck ? spVor : spZurueck).push(s);
  const ziel = zurueck ? s.vor : s.nach, da = spDaten.bloecke.some((x) => x.id === s.id);
  if (ziel && ziel.tag) spHalle = ziel.halle; else if (ziel) spLagerZu = false;   // die Änderung soll man sehen
  if (ziel) spSpeichern(Object.assign({}, ziel), da ? '' : 'neu', true); else if (da) spSpeichern(spDaten.bloecke.find((x) => x.id === s.id), 'weg', true);
}

function spSpeichern(neu, art, schritt) {   // art: '' ändern, 'neu', 'weg'; schritt: kommt von Zurück/Vorwärts
  const alt = spDaten.bloecke.find((x) => x.id === neu.id), i = spDaten.bloecke.indexOf(alt);
  if (!schritt) { spZurueck.push({ id: neu.id, vor: alt ? Object.assign({}, alt) : null, nach: art === 'weg' ? null : Object.assign({}, neu) }); spVor = []; }
  if (art === 'weg') spDaten.bloecke.splice(i, 1); else if (alt) spDaten.bloecke[i] = neu; else spDaten.bloecke.push(neu);
  spDaten.gespeichert = true; spUnterwegs++;
  if (spPlaner) spPlaner.zeichnen();
  spKette = spKette.then(async () => {
    const r = await api('saisonBlock', { token: lesen(SPEICHER.token), ansicht: 'obmann', jahr: spDaten.saison.jahr, block: neu, neu: art === 'neu', weg: art === 'weg' }, 60000).catch(() => ({ ok: false }));
    spUnterwegs--; cacheVerwerfen('saisonplan');
    if (r.fehler === 'SITZUNG') { if (spPlaner) spPlaner.zu(); sitzungBeenden(r.text); return; }
    if (r.ok) { const k = spDaten.bloecke.findIndex((x) => x === neu); if (k >= 0 && r.block) spDaten.bloecke[k] = r.block; }   // nur, wenn inzwischen nichts Neueres da ist
    else {
      spZurueck = spZurueck.filter((s) => s.id !== neu.id); spVor = spVor.filter((s) => s.id !== neu.id);   // die Schritte dieses Blocks stimmen nicht mehr
      const k = spDaten.bloecke.findIndex((x) => x.id === neu.id);
      if (k >= 0 && spDaten.bloecke[k] !== neu) { /* schon wieder geändert */ } else { if (k >= 0) spDaten.bloecke.splice(k, 1); if (alt) spDaten.bloecke.push(alt); }
      spMelden('Nicht gespeichert: ' + (r.text || 'Bitte Internet prüfen und noch einmal versuchen.'), true);
    }
    if (spPlaner && !spUnterwegs) spPlaner.zeichnen();
    if (!spUnterwegs) saisonZeichnen();
  });
}
const spMelden = (text, fehler) => (spPlaner ? spPlaner.melden(text, fehler) : kurzMeldung(text, fehler));

/** Was gleichzeitig nicht zusammenpasst – nur ein Hinweis, der Obmann entscheidet. */
function spKonflikt(v) {
  const b = minuten(v.beginn), e = minuten(v.ende), wer = spListe(v.haupt);
  return spImPlan().filter((x) => x.id !== v.id && x.tag === v.tag && minuten(x.beginn) < e && b < minuten(x.ende)).map((x) => {
    const p = spListe(x.haupt).filter((n) => wer.includes(n));
    return p.length ? `${p.join(', ')} ist gleichzeitig bei ${x.training}` : x.halle === v.halle ? `${v.halle}: gleichzeitig ${x.training} (${x.beginn}–${x.ende})` : '';
  }).filter(Boolean);
}

// ── Wochenplaner: füllt den Bildschirm im Querformat ──

function spOeffnen(von) {
  if (spPlaner || !spDaten) return;
  const d = document.createElement('dialog');
  d.className = 'sp-dialog'; d.setAttribute('aria-label', 'Wochenplan ' + spDaten.saison.kurz);
  d.innerHTML = `<div class="sp-flaeche"><header class="sp-kopf"><strong class="sp-titel">Saison ${esc(spDaten.saison.kurz)}</strong>
        <div class="sp-hallen" role="group" aria-label="Halle">${spDaten.hallen.map((h) => `<button type="button" data-sp-halle="${esc(h.halle)}" aria-label="${esc(h.name)}">${esc(h.halle)}</button>`).join('')}</div>
        <div class="sp-werkzeug"><button type="button" class="sp-rund sp-plus" aria-label="Block hinzufügen">${ikon('plus', 20)}</button>
          <button type="button" class="sp-rund sp-zurueck" aria-label="Zurück: letzte Änderung rückgängig machen">${ikon('rueck', 18)}</button>
          <button type="button" class="sp-rund sp-vor" aria-label="Vorwärts: Änderung wiederholen">${ikon('vor', 18)}</button>
          <button type="button" class="sp-rund sp-drehen" aria-label="Anzeige um 180 Grad drehen">${ikon('drehen', 18)}</button>
          <button type="button" class="sp-rund sp-zu" aria-label="Wochenplan schließen">✕</button></div></header>
      <div class="sp-mitte"><div class="sp-raster"></div><div class="sp-seite"><button type="button" class="sp-griff"></button><div class="sp-lager"></div></div></div>
      <p class="sp-meldung" role="status" aria-live="polite" hidden></p></div>`;
  document.body.appendChild(d); spZurueck = []; spVor = [];
  const fl = d.querySelector('.sp-flaeche'), raster = d.querySelector('.sp-raster'), lager = d.querySelector('.sp-lager'), seite = d.querySelector('.sp-seite'), griff = d.querySelector('.sp-griff'), meld = d.querySelector('.sp-meldung');
  let rot = 0, zug = null, uhr = 0, warten = false, maske = null, gezogen = false;   // gezogen: Der Klick nach dem Loslassen zählt nicht
  const darf = () => spDaten.darf && spFrisch;

  // Ausrichtung: Hochkant gehaltener Bildschirm → Fläche um 90° gedreht. Dreht das Gerät selbst auf quer, ist nichts zu drehen.
  const stellen = () => {
    const w = window.innerWidth, h = window.innerHeight;
    rot = w > h ? 0 : spLage;
    fl.style.width = (rot ? h : w) + 'px'; fl.style.height = (rot ? w : h) + 'px';
    fl.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;
    d.dataset.rot = rot; fl.classList.toggle('sp-schmal', (rot ? h : w) < 660);
  };
  /** Bildschirmpunkt → Punkt in der gedrehten Fläche. */
  const lokal = (x, y) => (rot === 90 ? [y, window.innerWidth - x] : rot === -90 ? [window.innerHeight - y, x] : [x, y]);
  /** Lage eines Elements in der Fläche (ohne Drehung). */
  const lage = (el) => { let x = 0, y = 0; for (let k = el; k && k !== fl; k = k.offsetParent) { x += k.offsetLeft - (k === el ? 0 : k.scrollLeft); y += k.offsetTop - (k === el ? 0 : k.scrollTop); } return { x, y, b: el.offsetWidth, h: el.offsetHeight }; };
  // Lagesensor: Zeigt die rechte bzw. linke Gerätekante nach oben? (Komponente der Senkrechten entlang der Geräte-x-Achse, springt nicht wie gamma allein)
  const sensor = (e) => {
    if (e.gamma == null || !rot || zug) return;
    const g = Math.PI / 180, oben = -Math.cos(e.beta * g) * Math.sin(e.gamma * g), neu = oben > 0.6 ? 90 : oben < -0.6 ? -90 : spLage;
    if (neu !== spLage) { spLage = neu; stellen(); }
  };

  const block = (x, bahn, bahnen, aktiv) => {
    const b = Math.max(SP_VON, minuten(x.beginn)), e = Math.min(SP_BIS, Math.max(b + 30, minuten(x.ende))), breit = aktiv ? 86 : 100;
    const stil = `--farbe:${spFarbe(x)};top:${(b - SP_VON) / (SP_BIS - SP_VON) * 100}%;height:${(e - b) / (SP_BIS - SP_VON) * 100}%;left:${bahn * breit / bahnen}%;width:${breit / bahnen}%`;
    const text = `<strong>${esc(x.training)}</strong><span>${esc(x.beginn)}–${esc(x.ende)}</span>${x.haupt ? `<span>${esc(spListe(x.haupt).map((n) => n.split(' ')[0]).join(', '))}</span>` : ''}`;
    return aktiv ? `<button type="button" class="sp-block${x.art === 'Blocker' ? ' sp-fremd' : ''}" data-sp="${esc(x.id)}" style="${stil}" aria-label="${esc(`${x.training}, ${x.tag} ${x.beginn} bis ${x.ende}`)}">${text}</button>`
      : `<div class="sp-block sp-aus" style="${stil}" title="${esc(x.halle)}">${text}</div>`;
  };
  /** Gleichzeitige Blöcke teilen sich die Spalte. */
  const bahnen = (liste) => {
    let gruppe = [], ende = -1, enden = []; const raus = [], fertig = () => { gruppe.forEach((g) => { g.n = enden.length; raus.push(g); }); gruppe = []; enden = []; };
    liste.slice().sort((p, q) => minuten(p.beginn) - minuten(q.beginn)).forEach((x) => {
      const b = minuten(x.beginn), e = minuten(x.ende); if (b >= ende) fertig();
      let i = enden.findIndex((y) => y <= b); if (i < 0) i = enden.length; enden[i] = e; gruppe.push({ x, i }); ende = Math.max(gruppe.length > 1 ? ende : 0, e);
    });
    fertig(); return raus;
  };

  const zeichnen = () => {
    if (zug) { warten = true; return; }
    warten = false;
    const mo = new Date(spDaten.saison.woche + 'T12:00:00'), stunden = [];
    for (let m = SP_VON; m <= SP_BIS; m += 60) stunden.push(`<span style="top:${(m - SP_VON) / (SP_BIS - SP_VON) * 100}%">${m / 60}</span>`);
    raster.innerHTML = `<div class="sp-zeiten"><div class="sp-tag"></div><div class="sp-spur">${stunden.join('')}</div></div>${SP_TAGE.map((t, i) => {
      const dt = new Date(mo); dt.setDate(dt.getDate() + i);
      const l = spImPlan().filter((x) => x.tag === t);
      return `<div class="sp-spalte" data-tag="${t}"><div class="sp-tag">${t.slice(0, 2)} <b>${dt.getDate()}</b></div><div class="sp-spur">
        ${bahnen(l.filter((x) => x.halle !== spHalle)).map((g) => block(g.x, g.i, g.n, false)).join('')}${bahnen(l.filter((x) => x.halle === spHalle)).map((g) => block(g.x, g.i, g.n, true)).join('')}</div></div>`;
    }).join('')}`;
    const frei = spDaten.bloecke.filter((x) => !x.tag);
    lager.innerHTML = `<h3>Zwischenlager</h3>${frei.map((x) => `<button type="button" class="sp-block sp-lose${x.art === 'Blocker' ? ' sp-fremd' : ''}" data-sp="${esc(x.id)}" style="--farbe:${spFarbe(x)}"><strong>${esc(x.training)}</strong><span>${x.minuten} min</span></button>`).join('') || '<p>Blöcke hierher ziehen</p>'}`;
    seite.classList.toggle('sp-zugeklappt', spLagerZu); griff.textContent = spLagerZu ? '‹' : '›';
    griff.setAttribute('aria-label', spLagerZu ? 'Zwischenlager einblenden' : 'Zwischenlager ausblenden'); griff.setAttribute('aria-expanded', String(!spLagerZu));
    griff.dataset.zahl = spLagerZu && frei.length ? frei.length : '';
    d.querySelectorAll('[data-sp-halle]').forEach((k) => { const an = k.dataset.spHalle === spHalle; k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); });
    d.querySelector('.sp-plus').hidden = !spDaten.darf; d.querySelector('.sp-plus').disabled = !darf();
    [['.sp-zurueck', spZurueck], ['.sp-vor', spVor]].forEach(([k, l]) => { d.querySelector(k).hidden = !spDaten.darf; d.querySelector(k).disabled = !darf() || !l.length; });
  };
  const melden = (text, fehler) => { meld.textContent = text; meld.hidden = false; meld.classList.toggle('fehler', !!fehler); clearTimeout(melden.uhr); melden.uhr = setTimeout(() => { meld.hidden = true; }, fehler ? 9000 : 4500); };

  // ── Verschieben: gedrückt halten, ziehen, loslassen ──
  const heben = () => {
    const z = zug; clearTimeout(uhr); if (!z || z.geist) return;
    if (spLagerZu) { spLagerZu = false; seite.classList.remove('sp-zugeklappt'); griff.textContent = '›'; }
    z.geist = z.el.cloneNode(true); z.geist.removeAttribute('data-sp'); z.geist.setAttribute('aria-hidden', 'true'); z.geist.className += ' sp-geist';
    const sp = lage(raster.querySelector('.sp-spalte .sp-spur')), hoch = z.dauer / (SP_BIS - SP_VON) * sp.h;
    z.greif = z.x.tag ? Math.max(0, Math.min(hoch, z.ly - lage(z.el).y)) : Math.min(14, hoch / 2);
    Object.assign(z.geist.style, { width: sp.b * 0.86 + 'px', height: hoch + 'px', left: 0, top: 0 });
    fl.appendChild(z.geist); z.el.classList.add('sp-weg'); d.classList.add('sp-zieht');
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) { /* egal */ } }
    ziehen();
  };
  const ziehen = () => {
    const z = zug, sp = [...raster.querySelectorAll('.sp-spalte')], erste = lage(sp[0].querySelector('.sp-spur')), gl = z.geist.offsetWidth, top = z.ly - z.greif;
    z.geist.style.transform = `translate(${z.lx - gl / 2}px, ${top}px)`;
    const ueberLager = z.lx > lage(seite).x, i = Math.max(0, Math.min(6, Math.floor((z.lx - erste.x) / (lage(sp[1]).x - lage(sp[0]).x))));
    const m = Math.max(SP_VON, Math.min(SP_BIS - z.dauer, SP_VON + Math.round((top - erste.y) / erste.h * (SP_BIS - SP_VON) / SP_RASTER) * SP_RASTER));
    z.ziel = ueberLager ? { lager: true } : { tag: SP_TAGE[i], von: m };
    sp.forEach((s, k) => s.classList.toggle('sp-hier', !ueberLager && k === i)); lager.classList.toggle('sp-hier', ueberLager);
    let l = raster.querySelector('.sp-linie');
    if (ueberLager) { if (l) l.remove(); return; }
    if (!l) { l = document.createElement('div'); l.className = 'sp-linie'; l.innerHTML = '<b></b>'; }
    const spur = sp[i].querySelector('.sp-spur'); if (l.parentElement !== spur) spur.appendChild(l);
    l.style.top = (m - SP_VON) / (SP_BIS - SP_VON) * 100 + '%'; l.style.height = z.dauer / (SP_BIS - SP_VON) * 100 + '%'; l.firstChild.textContent = spZeit(m); z.geist.children[1].textContent = `${spZeit(m)}–${spZeit(m + z.dauer)}`;
  };
  const ablegen = (gilt) => {
    const z = zug; clearTimeout(uhr); zug = null; if (!z) return;
    if (!z.geist) { if (warten) zeichnen(); return; }
    z.geist.remove(); d.classList.remove('sp-zieht'); lager.classList.remove('sp-hier'); z.el.classList.remove('sp-weg'); gezogen = true;
    const x = z.x, t = z.ziel, neu = Object.assign({}, x);
    if (gilt && t) {
      if (t.lager) { if (x.tag) spSpeichern(Object.assign(neu, { tag: '', beginn: '', ende: '', halle: '', minuten: z.dauer })); }
      else if (x.tag !== t.tag || x.beginn !== spZeit(t.von)) {
        Object.assign(neu, { tag: t.tag, beginn: spZeit(t.von), ende: spZeit(t.von + z.dauer), halle: x.halle || spHalle });
        const k = spKonflikt(neu); if (k.length) melden('Hinweis: ' + k.join(' · '));
        spSpeichern(neu);
      }
    }
    zeichnen();
  };
  fl.addEventListener('pointerdown', (e) => {
    gezogen = false;
    const el = e.target.closest('[data-sp]'); if (!el || zug || maske || !darf() || (e.pointerType === 'mouse' && e.button)) return;
    const x = spDaten.bloecke.find((y) => y.id === el.dataset.sp); if (!x) return;
    const [lx, ly] = lokal(e.clientX, e.clientY);
    zug = { el, x, id: e.pointerId, lx, ly, sx: lx, sy: ly, maus: e.pointerType === 'mouse', dauer: Math.min(SP_BIS - SP_VON, x.tag ? minuten(x.ende) - minuten(x.beginn) : Number(x.minuten) || 90) };
    uhr = setTimeout(heben, 330);
  });
  const bewegt = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    [zug.lx, zug.ly] = lokal(e.clientX, e.clientY);
    if (zug.geist) { ziehen(); return; }
    if (Math.hypot(zug.lx - zug.sx, zug.ly - zug.sy) > 8) { if (zug.maus) heben(); else ablegen(false); }   // vor dem Anheben gewischt: kein Verschieben
  };
  const los = (e) => { if (zug && e.pointerId === zug.id) ablegen(e.type === 'pointerup'); };
  window.addEventListener('pointermove', bewegt); window.addEventListener('pointerup', los); window.addEventListener('pointercancel', los);
  fl.addEventListener('touchmove', (e) => { if (zug && zug.geist && e.cancelable) e.preventDefault(); }, { passive: false });   // das Zwischenlager scrollt sonst mit
  fl.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
  fl.addEventListener('dragstart', (e) => e.preventDefault());

  // ── Bearbeiten: eigene Knöpfe statt Auswahlfeldern, damit alles mitgedreht ist ──
  const maskeZu = () => { if (maske) { maske.remove(); maske = null; } };
  const maskeAuf = (html, name) => { maskeZu(); meld.hidden = true; maske = document.createElement('div'); maske.className = 'sp-decke'; maske.innerHTML = `<div class="sp-maske" role="group" aria-label="${esc(name)}">${html}</div>`; fl.appendChild(maske); maske.addEventListener('click', (e) => { if (e.target === maske || e.target.closest('[data-m-zu]')) maskeZu(); }); return maske.firstChild; };
  const wahl = (name, liste, an) => `<div class="sp-wahl" data-wahl="${name}">${liste.map(([w, t]) => `<button type="button" data-wert="${esc(w)}" class="${an.includes(w) ? 'aktiv' : ''}" aria-pressed="${an.includes(w)}">${esc(t)}</button>`).join('')}</div>`;

  const bearbeiten = (x, neu) => {
    const v = Object.assign({}, x, x.tag ? {} : { tag: 'Montag', halle: spHalle, beginn: '18:00', ende: spZeit(Math.min(SP_BIS, 1080 + (Number(x.minuten) || 90))) }), blocker = x.art === 'Blocker', mehrere = x.satz === '0';
    const namen = [...new Set(spDaten.trainer.filter((t) => t.an).map((t) => t.name).concat(spListe(x.haupt)))].sort((p, q) => p.localeCompare(q, 'de'));
    const m = maskeAuf(`<div class="sp-mkopf" style="--farbe:${spFarbe(x)}"><strong>${esc(x.training)}</strong><span>${esc(blocker ? 'Anderer Verein' : x.kader === x.training ? '' : x.kader)}</span><button type="button" class="sp-rund" data-m-zu aria-label="Schließen">✕</button></div>
      <div class="sp-mteil"><div>
        <h4>Wochentag</h4>${wahl('tag', SP_TAGE.map((t) => [t, t.slice(0, 2)]), [v.tag])}
        <h4>Trainingszeit</h4><div class="sp-zeitwahl">${[['beginn', 'Beginn'], ['ende', 'Ende']].map(([k, t]) => `<div><button type="button" class="sp-rund" data-z="${k}" data-um="-15" aria-label="${t} 15 Minuten früher">−</button><output data-o="${k}">${v[k]}</output><button type="button" class="sp-rund" data-z="${k}" data-um="15" aria-label="${t} 15 Minuten später">+</button><small>${t}</small></div>`).join('')}</div>
        <h4>Halle</h4>${wahl('halle', spDaten.hallen.map((h) => [h.halle, h.halle]), [v.halle])}</div>
        ${blocker ? '' : `<div><h4>${mehrere ? 'Haupttrainer:innen' : 'Haupttrainer:in'}</h4><div class="sp-namen">${wahl('haupt', namen.map((n) => [n, n]), spListe(v.haupt))}</div>${x.zweit || x.assi1 ? `<p class="sp-klein">Dazu: ${esc([x.zweit, x.assi1, x.assi2].filter(Boolean).join(', '))}</p>` : ''}</div>`}</div>
      <p class="sp-warnung" aria-live="polite"></p>
      <div class="sp-mfuss"><button type="button" class="pb-knopf" data-m="ok">${ikon('haken', 18)} ${neu ? 'Eintragen' : 'Speichern'}</button>${neu || !x.tag ? '' : '<button type="button" class="pb-knopf pb-knopf-umriss" data-m="lager">Zwischenlager</button>'}${neu ? '' : '<button type="button" class="pb-knopf pb-knopf-umriss" data-m="weg">Löschen</button>'}</div>`, x.training);
    const zeigen = () => {
      m.querySelectorAll('[data-wahl]').forEach((w) => { const an = w.dataset.wahl === 'haupt' ? spListe(v.haupt) : [v[w.dataset.wahl]]; w.querySelectorAll('button').forEach((k) => { const da = an.includes(k.dataset.wert); k.classList.toggle('aktiv', da); k.setAttribute('aria-pressed', String(da)); }); });
      m.querySelectorAll('[data-o]').forEach((o) => { o.textContent = v[o.dataset.o]; });
      m.querySelector('.sp-warnung').textContent = spKonflikt(v).join(' · ');
    };
    m.addEventListener('click', (e) => {
      const k = e.target.closest('button'); if (!k) return;
      const w = k.closest('[data-wahl]');
      if (w) {
        const n = w.dataset.wahl;
        if (n === 'haupt') { const l = spListe(v.haupt), da = l.includes(k.dataset.wert); v.haupt = (mehrere ? (da ? l.filter((y) => y !== k.dataset.wert) : l.concat(k.dataset.wert)).slice(0, 4) : da ? [] : [k.dataset.wert]).join(', '); }
        else v[n] = k.dataset.wert;
        zeigen();
      } else if (k.dataset.z) {
        const um = Number(k.dataset.um), b = minuten(v.beginn), en = minuten(v.ende);
        if (k.dataset.z === 'beginn') { const nb = Math.max(SP_VON, Math.min(SP_BIS - (en - b), b + um)); v.beginn = spZeit(nb); v.ende = spZeit(nb + en - b); }
        else v.ende = spZeit(Math.max(b + 15, Math.min(SP_BIS, en + um)));
        zeigen();
      } else if (k.dataset.m === 'ok') { maskeZu(); v.minuten = minuten(v.ende) - minuten(v.beginn); if (v.halle !== spHalle) spHalle = v.halle; spSpeichern(v, neu ? 'neu' : ''); }
      else if (k.dataset.m === 'lager') { maskeZu(); spLagerZu = false; spSpeichern(Object.assign({}, x, { tag: '', beginn: '', ende: '', halle: '', minuten: minuten(x.ende) - minuten(x.beginn) })); }
      else if (k.dataset.m === 'weg') { if (!k.dataset.sicher) { k.dataset.sicher = '1'; k.textContent = 'Wirklich löschen?'; k.classList.add('sp-rot'); return; } maskeZu(); spSpeichern(x, 'weg'); }
    });
    zeigen();
  };
  const hinzu = () => {
    const vor = []; spDaten.bloecke.forEach((x) => { if (x.art === 'Training' && !vor.some((y) => y.training === x.training && y.kader === x.kader)) vor.push(x); });
    vor.sort((x, y) => x.training.localeCompare(y.training, 'de', { numeric: true }));
    const m = maskeAuf(`<div class="sp-mkopf" style="--farbe:${SP_BLOCKER_FARBE}"><strong>Block hinzufügen</strong><span></span><button type="button" class="sp-rund" data-m-zu aria-label="Schließen">✕</button></div>
      <div class="sp-mteil"><div><h4>Halle belegt durch anderen Verein</h4>${wahl('verein', SP_VEREINE.map((n) => [n, n]), [])}
        <form class="sp-eigen"><input type="text" name="name" maxlength="40" placeholder="Anderer Name" aria-label="Anderer Name" autocomplete="off"><button type="submit" class="pb-knopf">Weiter</button></form></div>
        <div><h4>Weiteres Training</h4><div class="sp-namen">${wahl('training', vor.map((x, i) => [String(i), x.training + (vor.filter((y) => y.training === x.training).length > 1 ? ` (${x.kader})` : '')]), [])}</div></div></div>`, 'Block hinzufügen');
    const id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), anders = (n) => bearbeiten({ id, art: 'Blocker', training: n, kader: '', haupt: '', farbe: SP_BLOCKER_FARBE, minuten: 90, satz: '' }, true);
    m.addEventListener('click', (e) => {
      const k = e.target.closest('[data-wert]'); if (!k) return;
      if (k.parentElement.dataset.wahl === 'verein') { anders(k.dataset.wert); return; }
      const w = vor[Number(k.dataset.wert)]; bearbeiten({ id, art: 'Training', training: w.training, kader: w.kader, haupt: w.haupt, farbe: w.farbe, minuten: w.minuten, satz: w.satz }, true);
    });
    m.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const n = e.target.elements.name.value.trim(); if (n) anders(n); else e.target.elements.name.focus(); });
  };

  const zu = () => {
    if (!spPlaner) return;
    spPlaner = null; clearTimeout(uhr); if (zug && zug.geist) zug.geist.remove(); zug = null;
    window.removeEventListener('resize', stellen); window.removeEventListener('deviceorientation', sensor); window.removeEventListener('hashchange', zu);
    window.removeEventListener('pointermove', bewegt); window.removeEventListener('pointerup', los); window.removeEventListener('pointercancel', los);
    const weg = () => { if (d.open) d.close(); d.remove(); };
    const k = $('spOeffnen'), r = k && k.getBoundingClientRect();
    if (r && fl.animate && feBewegt()) { fl.animate([{ transform: fl.style.transform, opacity: 1 }, { transform: klein(r), opacity: 0.2 }], { duration: 300, easing: 'cubic-bezier(.5, 0, .8, .4)' }).onfinish = weg; setTimeout(weg, 450); } else weg();
    saisonZeichnen();
  };
  const klein = (r) => `translate(calc(-50% + ${r.left + r.width / 2 - window.innerWidth / 2}px), calc(-50% + ${r.top + r.height / 2 - window.innerHeight / 2}px)) rotate(0deg) scale(${r.width / fl.offsetWidth}, ${r.height / fl.offsetHeight})`;
  fl.addEventListener('click', (e) => {
    const k = e.target.closest('button'); if (!k || (maske && maske.contains(k)) || gezogen) return;
    if (k.dataset.spHalle) { spHalle = k.dataset.spHalle; zeichnen(); }
    else if (k.classList.contains('sp-zu')) zu();
    else if (k.classList.contains('sp-griff')) { spLagerZu = !spLagerZu; zeichnen(); }
    else if (k.classList.contains('sp-plus')) hinzu();
    else if (k.classList.contains('sp-zurueck')) spSchritt(true);
    else if (k.classList.contains('sp-vor')) spSchritt(false);
    else if (k.classList.contains('sp-drehen')) {
      spLage = -spLage; stellen();
      // iPhone mit Ausrichtungssperre: Der Lagesensor braucht eine Erlaubnis nach einem Tipp. Ohne sie bleibt dieser Knopf.
      const S = window.DeviceOrientationEvent; if (S && S.requestPermission && !spOeffnen.gefragt) { spOeffnen.gefragt = true; S.requestPermission().catch(() => {}); }
    } else if (k.dataset.sp) { const x = spDaten.bloecke.find((y) => y.id === k.dataset.sp); if (x && darf()) bearbeiten(x); else if (x) melden(spDaten.darf ? 'Der Plan wird noch geladen …' : 'Den Plan ändert nur der Obmann.'); }
  });
  d.addEventListener('keydown', (e) => {   // am Computer: Strg+Z, Strg+Y
    const t = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || maske || zug || !darf() || !['z', 'y'].includes(t)) return;
    e.preventDefault(); spSchritt(t === 'z' && !e.shiftKey);
  });
  d.addEventListener('cancel', (e) => { e.preventDefault(); if (zug) ablegen(false); else if (maske) maskeZu(); else zu(); });
  window.addEventListener('resize', stellen); window.addEventListener('deviceorientation', sensor); window.addEventListener('hashchange', zu);
  spPlaner = { zeichnen, melden, zu };
  d.showModal(); stellen(); zeichnen();
  if (von && fl.animate && feBewegt()) fl.animate([{ transform: klein(von), opacity: 0.3, borderRadius: '40px' }, { transform: klein(von).replace(/scale\(.*$/, 'scale(.55)').replace('rotate(0deg)', `rotate(${rot * 0.55}deg)`), opacity: 1, offset: 0.45 }, { transform: fl.style.transform, opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.25, .8, .3, 1)' });
  setTimeout(() => { if (d.isConnected) fl.classList.add('sp-weich'); }, 700);   // ab jetzt dreht die Fläche weich um 180°
}

// ── Trainer:innen der neuen Saison ──

function spDialog(name, inhalt) {
  const d = document.createElement('dialog'); d.className = 'tb-dialog sp-fenster'; d.setAttribute('aria-label', name);
  d.innerHTML = `<div class="sp-fkopf"><h2>${esc(name)}</h2><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>${inhalt}`;
  document.body.appendChild(d);
  const zu = () => { if (d.open) d.close(); d.remove(); window.removeEventListener('hashchange', zu); };
  d.querySelector('.fb-zu').addEventListener('click', zu); d.addEventListener('cancel', (e) => { e.preventDefault(); zu(); }); window.addEventListener('hashchange', zu);
  d.showModal(); return { d, zu };
}

function spTrainerDialog() {
  const r = spDaten, zeile = (t) => `<li><label><input type="checkbox" data-name="${esc(t.name)}"${t.an ? ' checked' : ''}><span>${esc(t.name)}</span></label>
      <select aria-label="Rolle von ${esc(t.name)}">${r.rollen.includes(t.neu) ? '' : '<option value="">Rolle wählen …</option>'}${r.rollen.map((x) => `<option${x === t.neu ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></li>`;
  const aktiv = r.trainer.filter((t) => t.aktiv), inaktiv = r.trainer.filter((t) => !t.aktiv);
  const { d, zu } = spDialog(`Trainer Saison ${r.saison.kurz}`, `<p class="hinweis">Angehakt heißt: nächste Saison wieder dabei. Ohne Haken ist die Person dann nicht mehr Trainer:in, bleibt aber Mitglied. An der laufenden Saison ändert sich nichts.</p>
    <form><ul class="sp-trainer">${aktiv.map(zeile).join('')}</ul>${inaktiv.length ? `<details${inaktiv.some((t) => t.an) ? ' open' : ''}><summary>Derzeit inaktiv (${inaktiv.length})</summary><ul class="sp-trainer">${inaktiv.map(zeile).join('')}</ul></details>` : ''}
      <div class="sp-ffuss"><p class="meldung" role="status" aria-live="polite"></p><button type="submit" class="pb-knopf">${ikon('haken', 20)} <span></span></button></div></form>`);
  const f = d.querySelector('form'), haken = () => [...f.querySelectorAll('input[data-name]')], m = f.querySelector('.meldung');
  const zeigen = () => { haken().forEach((h) => { h.closest('li').classList.toggle('sp-raus', !h.checked); h.closest('li').querySelector('select').disabled = !h.checked; }); f.querySelector('button[type=submit] span').textContent = `Trainer übernehmen (${haken().filter((h) => h.checked).length})`; };
  f.addEventListener('change', zeigen); zeigen();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const liste = haken().map((h) => ({ name: h.dataset.name, an: h.checked, rolle: h.closest('li').querySelector('select').value })), ohne = liste.find((x) => x.an && !x.rolle);
    if (ohne) { m.textContent = `Bitte eine Rolle für ${ohne.name} wählen.`; m.classList.add('fehler'); return; }
    f.querySelectorAll('input, select, button').forEach((x) => { x.disabled = true; }); m.classList.remove('fehler'); m.textContent = 'Wird gespeichert …';
    const a = await api('saisonTrainer', { token: lesen(SPEICHER.token), ansicht: 'obmann', jahr: r.saison.jahr, liste }, 120000);
    if (a.fehler === 'SITZUNG') { zu(); sitzungBeenden(a.text); return; }
    if (!a.ok) { f.querySelectorAll('input, button').forEach((x) => { x.disabled = false; }); zeigen(); m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    spDaten.trainer.forEach((t) => { const w = liste.find((x) => x.name === t.name); if (w) { t.an = w.an; if (w.an) t.neu = w.rolle; } });
    spDaten.trainerAm = new Date().toISOString(); (a.hinweise || []).forEach((x) => { if (!spDaten.hinweise.includes(x)) spDaten.hinweise.push(x); });
    cacheVerwerfen('saisonplan'); zu(); saisonZeichnen(); kurzMeldung('✓ ' + a.text);
  });
}

// ── Wochenplan übernehmen: Schritt für Schritt, jederzeit fortsetzbar ──

function spUebernehmenDialog() {
  if (spUnterwegs) { kurzMeldung('Der Plan wird gerade noch gespeichert. Bitte gleich noch einmal antippen.'); return; }
  const r = spDaten, plan = spImPlan().filter((x) => x.art === 'Training'), lager = r.bloecke.filter((x) => !x.tag && x.art === 'Training'), an = r.trainer.filter((t) => t.an), ohne = plan.filter((x) => !x.haupt);
  const warn = [lager.length ? `${lager.length === 1 ? 'Ein Training liegt' : lager.length + ' Trainings liegen'} noch im Zwischenlager und ${lager.length === 1 ? 'kommt' : 'kommen'} nicht mit: ${lager.map((x) => x.training).join(', ')}.` : '',
    r.trainerAm ? '' : 'Du hast „Trainer neue Saison“ noch nicht bestätigt. Es werden alle aktuellen Trainer:innen mit ihrer jetzigen Rolle übernommen.', ohne.length ? `Ohne Haupttrainer:in: ${ohne.map((x) => `${x.training} (${x.tag.slice(0, 2)})`).join(', ')}.` : ''].filter(Boolean);
  const { d, zu } = spDialog(`Saison ${r.saison.kurz} übernehmen`, `<div class="sp-frage"><p>${r.uebernommen ? `Die Dateien für ${esc(r.saison.kurz)} gibt es schon. Plan, Trainer:innen und Trainingszeiten werden darin aktualisiert. Was dort im Tab „Trainings“ von Hand geändert wurde, wird überschrieben.`
    : `Es entstehen eine neue Obmann-Datei und ${an.filter((t) => t.datei).length} Trainerdateien für ${esc(r.saison.kurz)} mit ${plan.length} Trainings pro Woche.`}</p>
      <p class="hinweis">Die laufende Saison ${esc(r.saison.vor)} bleibt, wie sie ist. Das dauert einige Minuten, bitte die App dabei offen lassen.</p>
      ${warn.length ? `<ul class="sp-warnliste">${warn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <button type="button" class="pb-knopf sp-los">${ikon('haken', 20)} ${r.angefangen ? 'Fortsetzen' : 'Jetzt übernehmen'}</button></div>
    <div class="sp-lauf" hidden><div class="sp-balken"><span></span></div><p role="status" aria-live="polite">Wird vorbereitet …</p></div>`);
  d.querySelector('.sp-los').addEventListener('click', async () => {
    const text = d.querySelector('.sp-lauf p'), balken = d.querySelector('.sp-balken span');
    d.querySelector('.sp-frage').hidden = true; d.querySelector('.sp-lauf').hidden = false;
    spLauf = true;
    let neu = !r.angefangen, fehler = 0, a = null;
    try {
      while (d.isConnected) {
        a = await api('saisonUebernehmen', { token: lesen(SPEICHER.token), ansicht: 'obmann', jahr: r.saison.jahr, neu }, 390000);
        if (a.fehler === 'SITZUNG') { zu(); sitzungBeenden(a.text); return; }
        if (!a.ok) { if (a.fehler === 'NETZ' && ++fehler < 6) { text.textContent = 'Verbindung unterbrochen, neuer Versuch …'; await new Promise((w) => setTimeout(w, 6000)); continue; } break; }   // der Server hat den Schritt vielleicht trotzdem fertig
        fehler = 0;
        if (a.warten) { text.textContent = 'Ein Schritt läuft noch …'; await new Promise((w) => setTimeout(w, 8000)); continue; }
        neu = false;
        text.textContent = `${a.text} (${a.nr} von ${a.von})`; balken.style.width = Math.round(a.nr / a.von * 100) + '%';
        spDaten.hinweise = a.hinweise || []; spDaten.angefangen = !!a.weiter; spDaten.link = a.link || spDaten.link; if (a.uebernommen) spDaten.uebernommen = a.uebernommen;
        if (!a.weiter) break;
      }
    } finally { spLauf = false; cacheVerwerfen('saisonplan'); saisonZeichnen(); }
    if (!d.isConnected) { if (a && a.ok && a.weiter) kurzMeldung('Angehalten. „Übernehmen fortsetzen“ macht dort weiter.'); return; }
    if (!a.ok) { text.textContent = (a.text || 'Das hat nicht geklappt.') + ' Du kannst später fortsetzen, Fertiges bleibt.'; text.classList.add('fehler'); return; }
    text.innerHTML = `✓ Die Dateien für ${esc(r.saison.kurz)} sind fertig. <a href="${esc(a.link)}" target="_blank" rel="noopener">Obmann-Datei öffnen</a>`;
    if ((a.hinweise || []).length) text.insertAdjacentHTML('afterend', `<ul class="sp-warnliste">${a.hinweise.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
  });
}

// ── Hallen-Knöpfe über dem normalen Kalender (Mitglied, Trainer:in, Obmann): Halle antippen, alles andere wird grau; nochmal antippen zeigt wieder alles ──

const HALLEN_KNOEPFE = [['VSE', 'VS Eugendorf', /VS\s*Eugendorf|\bVSE\b/i], ['MSE', 'MS Eugendorf', /(MS|NMS|Mittelschule)\s*Eugendorf|\bMSE\b/i], ['VSK', 'VS Kraiwiesen', /Kraiwiesen|\bVSK\b/i]];
let kalenderHalle = '';
const terminHalle = (t) => String(t.halle || '').trim().toUpperCase() || (HALLEN_KNOEPFE.find((h) => h[2].test(t.ort || '')) || [''])[0];
const hallenAttr = (t) => ` data-ht="${esc(terminHalle(t))}"`;
function hallenLeiste() {
  return `<div class="hallen-leiste" role="group" aria-label="Halle hervorheben">${HALLEN_KNOEPFE.map(([k, n]) => `<button type="button" class="chip" data-kalender-halle="${k}" aria-pressed="${kalenderHalle === k}" aria-label="${n} hervorheben" title="${n}">${k}</button>`).join('')}</div>`;
}
function hallenBinden(ziel) {
  const stellen = () => { ziel.dataset.halle = kalenderHalle; ziel.querySelectorAll('[data-kalender-halle]').forEach((k) => { const an = k.dataset.kalenderHalle === kalenderHalle; k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); }); };
  ziel.querySelectorAll('[data-kalender-halle]').forEach((k) => k.addEventListener('click', () => { kalenderHalle = kalenderHalle === k.dataset.kalenderHalle ? '' : k.dataset.kalenderHalle; stellen(); }));
  stellen();
}
