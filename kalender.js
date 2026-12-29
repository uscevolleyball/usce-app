// ── 0.9.133 (Basti 29.12.): Termine – Karte mit vier Knöpfen, Woche und Monat im Querformat wie der Wochenplaner – lädt nach saisonplan.js, vor app.js ──
// Liste und Heute stehen auf der Seite (app.js, termineLaden). Woche und Monat füllen den Bildschirm; „‹ Zurück“ führt dorthin, woher man kam.
// Fläche, Drehung und Aussehen teilen sie sich mit dem Saisonplan (querFlaeche, querBahnen, Klassen sp-…).
'use strict';

const KAL_MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const KAL_VON = 12 * 60, KAL_BIS = 22 * 60;   // so viel zeigt die Woche immer, bei früheren oder späteren Terminen mehr
let kalGrund = 'heute';   // 'heute' oder 'liste': was auf der Seite steht. Beim Wechsel in den Reiter immer „heute“
let kalStapel = [];       // offene Ansichten im Querformat, die letzte ist zu sehen: { art: 'woche' | 'monat', ab: erster Tag }
let kalOffen = null;      // das Fenster dazu
let kalTag = '';          // 0.9.136 (Basti 29.12.): angetippter Tag, für ihn legt „+“ den Termin an

const kalPlus = (iso, tage) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + tage); return isoVon(d); };
const kalMontag = (iso) => kalPlus(iso, -((new Date(iso + 'T12:00:00').getDay() + 6) % 7));
const kalMonatPlus = (iso, n) => { const d = new Date(iso.slice(0, 8) + '01T12:00:00'); d.setMonth(d.getMonth() + n); return isoVon(d); };
const kalAnfang = (art) => (art === 'woche' ? kalMontag(heuteIso()) : heuteIso().slice(0, 8) + '01');

/** Knopf in der Karte. von = Lage des Knopfs, daraus wächst das Fenster. */
function kalenderSicht(art, von) {
  if (art === 'heute' || art === 'liste') { kalGrund = art; kalStapel = []; termineNeuZeichnen(); return; }
  kalStapel = [{ art, ab: kalAnfang(art) }]; kalTag = '';
  kalenderZeigen(von);
}

/** Vor jedem Seitenwechsel (seiteZeichnen): Fenster zu. Wer von woanders kommt, landet bei „Heute“; aus einem Termin zurück geht es dorthin, wo man war. */
function kalenderSeite(name) {
  const vorher = $('seite').dataset.seite;
  if (name !== 'termine' || seitenZusatz) kalenderWeg();
  if (name === 'termine' && vorher !== 'termine' && vorher !== 'person') { kalGrund = 'heute'; kalStapel = []; kalenderHalle = ''; }   // Halle zurück auf alle, damit später kein Termin zu fehlen scheint
}
function kalenderWeg() { if (kalOffen) kalOffen.zu(false); }

/** Offene Woche bzw. offenen Monat zeichnen; nach dem Zurück aus einem Termin wieder öffnen. */
function kalenderZeigen(von) {
  if (!kalStapel.length || !letzteTermine) return;
  if (kalOffen) kalOffen.zeichnen(); else kalenderOeffnen(von);
}

/** Wer Termine anlegt, markiert mit einem Tipp den Tag; für alle anderen öffnet der Tipp weiter die Tagesübersicht. */
const kalMarkierbar = () => terminArten(letzteTermine.r).length > 0;
const kalNeuMoeglich = () => terminArten(letzteTermine.r).length > 0 && !letzteTermine.ausGeraet;

/** Woche als Stundenraster. Ist eine Halle gewählt, stehen die anderen Hallen wie im Wochenplaner grau dahinter. */
function kalWocheHtml(ab) {
  const nach = termineNachTag(letzteTermine.r), heute = heuteIso(), wahl = kalMarkierbar();
  const tage = Array.from({ length: 7 }, (_, i) => { const iso = kalPlus(ab, i); return { iso, liste: nach[iso] || [] }; });
  const zeit = (t) => minuten(t.beginn) != null, ende = (t) => Math.max(minuten(t.beginn) + 30, endeMinuten(t) || minuten(t.beginn) + 90);
  let von = KAL_VON, bis = KAL_BIS;
  tage.forEach((w) => w.liste.filter(zeit).forEach((t) => { von = Math.min(von, minuten(t.beginn)); bis = Math.max(bis, Math.min(1440, ende(t))); }));
  von = Math.floor(von / 60) * 60; bis = Math.ceil(bis / 60) * 60;
  const teil = (m) => (m - von) / (bis - von) * 100, ganz = tage.some((w) => w.liste.some((t) => !zeit(t)));
  const block = (g, hinten, vorne) => {
    const t = g.x, b = minuten(t.beginn), breit = vorne ? 86 : 100;
    return `<a class="sp-block kal-block${terminStand(t)}${hinten ? ' kal-hinten' : ''}" href="${terminLink(t)}" data-termin="${esc(t.id)}"${hallenAttr(t)} style="--farbe:${kaderFarbe(t)};top:${teil(b)}%;height:${teil(ende(t)) - teil(b)}%;left:${g.i * breit / g.n}%;width:${breit / g.n}%" aria-label="${esc(`${t.training}, ${datumText(t.datum)}, ${zeitText(t)}${terminWartet(t) ? ', nicht freigegeben' : ''}`)}">
        <strong>${esc(t.training)}</strong><span class="kal-zeit">${terminWartet(t) ? '⏳ ' : ''}${ohneEnde(t) ? 'ab ' + esc(t.beginn) : `${esc(t.beginn)}<i>–${esc(t.ende)}</i>`}</span>${blockZahlen(t)}${t.ort ? `<span class="kal-ort">${esc(t.ort)}</span>` : ''}</a>`;
  };
  const stunden = []; for (let m = von; m <= bis; m += 60) stunden.push(`<span style="top:${teil(m)}%">${m / 60}</span>`);
  const leiste = (html) => (ganz ? `<div class="kal-ganz">${html}</div>` : '');
  return `<div class="sp-raster kal-woche" style="--stunden:${(bis - von) / 60}"><div class="sp-zeiten"><div class="sp-tag"></div>${leiste('')}<div class="sp-spur">${stunden.join('')}</div></div>${tage.map((w) => {
    const d = new Date(w.iso + 'T12:00:00'), l = w.liste.filter(zeit), vorne = kalenderHalle ? l.filter((t) => terminHalle(t) === kalenderHalle) : l, hinten = kalenderHalle ? l.filter((t) => terminHalle(t) !== kalenderHalle) : [];
    return `<div class="sp-spalte${w.iso === heute ? ' kal-heute' : ''}${wahl ? ' kal-waehlbar' : ''}${w.iso === kalTag ? ' kal-gewaehlt' : ''}" data-iso="${w.iso}"><button type="button" class="sp-tag" data-kal-tag="${w.iso}"${wahl ? ` aria-pressed="${w.iso === kalTag}"` : ''} aria-label="${esc(datumText(w.iso))}${wahl ? '' : ' groß zeigen'}">${WT[d.getDay()]} <b>${d.getDate()}</b></button>
        ${leiste(w.liste.filter((t) => !zeit(t)).map((t) => `<a class="kal-balken${terminStand(t)}" href="${terminLink(t)}" data-termin="${esc(t.id)}"${hallenAttr(t)} style="--farbe:${kaderFarbe(t)}">${esc(t.training)}</a>`).join(''))}
        <div class="sp-spur">${querBahnen(hinten, ende).map((g) => block(g, true, false)).join('')}${querBahnen(vorne, ende).map((g) => block(g, false, hinten.length > 0)).join('')}</div></div>`;
  }).join('')}</div>`;
}

function kalMonatHtml(ab) {
  const nach = termineNachTag(letzteTermine.r), heute = heuteIso(), wahl = kalMarkierbar(), naechster = kalMonatPlus(ab, 1), wochen = [];
  for (let mo = kalMontag(ab); mo < naechster; mo = kalPlus(mo, 7)) wochen.push(mo);
  return `<div class="kal-monat" style="--wochen:${wochen.length}"><div class="kal-kopfzelle">KW</div>${SP_TAGE.map((t) => `<div class="kal-kopfzelle">${t.slice(0, 2)}</div>`).join('')}${wochen.map((mo) => {
    const nr = kw(new Date(mo + 'T12:00:00'));
    return `<button type="button" class="kal-kw" data-kal-kw="${mo}" aria-label="Kalenderwoche ${nr} öffnen">${nr}</button>${Array.from({ length: 7 }, (_, i) => {
      const iso = kalPlus(mo, i), liste = nach[iso] || [];
      return `<button type="button" class="kal-zelle${iso < ab || iso >= naechster ? ' fremd' : ''}${iso === heute ? ' kal-heute' : ''}${iso === kalTag ? ' kal-gewaehlt' : ''}" data-kal-tag="${iso}"${wahl ? ` aria-pressed="${iso === kalTag}"` : ''} aria-label="${esc(datumText(iso))}, ${liste.length === 1 ? '1 Termin' : liste.length + ' Termine'}"><b>${Number(iso.slice(8))}</b><span class="kal-liste">${liste.map((t) =>
        `<span class="kal-balken${terminStand(t)}" data-termin="${esc(t.id)}"${hallenAttr(t)} style="--farbe:${kaderFarbe(t)}">${esc(t.training)}</span>`).join('')}</span></button>`;
    }).join('')}`;
  }).join('')}</div>`;
}

/** Woche: Was in einem Block keinen Platz hat, fällt von unten weg (Ort, Zahlen, Zeit), statt angeschnitten zu sein. In schmalen Bahnen steht nur der Beginn. */
function kalBloeckeEinpassen(mitte) {
  mitte.querySelectorAll('.kal-block').forEach((el) => {
    const zeit = el.querySelector('.kal-zeit'), ende = zeit.querySelector('i');
    if (ende && zeit.scrollWidth > zeit.clientWidth) ende.hidden = true;
    for (let k = el.lastElementChild; k !== el.firstElementChild && el.scrollHeight > el.clientHeight + 1; k = k.previousElementSibling) k.hidden = true;
  });
}

/** Monat: So viele Balken je Tag, wie hineinpassen. Reicht der Platz nicht, stehen sie zu zweit nebeneinander, der Rest als „+3“. */
function kalEinpassen(mitte) {
  mitte.querySelectorAll('.kal-liste').forEach((l) => {
    const balken = [...l.querySelectorAll('.kal-balken')]; if (!balken.length) return;
    const platz = Math.max(1, Math.floor((l.clientHeight + 1) / (balken[0].offsetHeight + 1)));
    if (balken.length <= platz) return;
    l.classList.add('zwei');
    if (balken.length <= platz * 2) return;
    const da = platz * 2 - 1;
    balken.slice(da).forEach((b) => b.remove());
    l.insertAdjacentHTML('beforeend', `<span class="kal-mehr">+${balken.length - da}</span>`);
  });
}

function kalenderOeffnen(von) {
  const d = document.createElement('dialog');
  d.className = 'sp-dialog kal-dialog';
  d.innerHTML = `<div class="sp-flaeche"><header class="sp-kopf kal-kopf"><div class="kal-links"><button type="button" class="kal-pille" data-kal-zurueck aria-label="Zurück">‹ Zurück</button><strong class="kal-titel" aria-live="polite"></strong></div>
        <div class="sp-hallen" role="group" aria-label="Halle hervorheben">${HALLEN_KNOEPFE.map(([k, n]) => `<button type="button" data-kalender-halle="${k}" aria-label="${n} hervorheben">${k}</button>`).join('')}</div>
        <div class="sp-werkzeug"><button type="button" class="sp-rund" data-kal-blaettern="-1">‹</button><button type="button" class="kal-pille" data-kal-heute aria-label="Zu heute springen">Heute</button><button type="button" class="sp-rund" data-kal-blaettern="1">›</button>
          <button type="button" class="sp-rund" data-kal-neu aria-label="Termin oder Teamevent anlegen">${ikon('plus', 20)}</button>
          <button type="button" class="sp-rund sp-drehen" aria-label="Anzeige um 180 Grad drehen">${ikon('drehen', 18)}</button></div></header>
      <div class="sp-mitte"></div><p class="sp-meldung" role="status" aria-live="polite" hidden></p></div>`;
  document.body.appendChild(d);
  const fl = d.querySelector('.sp-flaeche'), mitte = d.querySelector('.sp-mitte'), meld = d.querySelector('.sp-meldung'), quer = querFlaeche(d, fl);
  let maske = null, uhr = 0;
  const jetzt = () => kalStapel[kalStapel.length - 1], bisVon = (s) => (s.art === 'woche' ? kalPlus(s.ab, 6) : kalPlus(kalMonatPlus(s.ab, 1), -1));
  const melden = (text, fehler) => { meld.textContent = text; meld.hidden = !text; meld.classList.toggle('fehler', !!fehler); clearTimeout(uhr); uhr = setTimeout(() => { meld.hidden = true; }, fehler ? 9000 : 4500); };

  const fuellen = (ziel, s) => {
    ziel.innerHTML = s.art === 'woche' ? kalWocheHtml(s.ab) : kalMonatHtml(s.ab);
    if (s.art === 'woche') kalBloeckeEinpassen(ziel); else kalEinpassen(ziel);
  };
  const daneben = (s, n) => (s.art === 'woche' ? kalPlus(s.ab, 7 * n) : kalMonatPlus(s.ab, n));
  const zeichnen = () => {
    const s = jetzt(), bis = bisVon(s), a = new Date(s.ab + 'T12:00:00'), b = new Date(bis + 'T12:00:00'), saison = saisonTage(), r = letzteTermine.r, woche = s.art === 'woche';
    const [oben, unten] = woche ? ['KW ' + kw(a), `${a.getDate()}. ${MON[a.getMonth()]} – ${b.getDate()}. ${MON[b.getMonth()]}`] : [KAL_MONATE[a.getMonth()], String(a.getFullYear())];
    d.setAttribute('aria-label', woche ? 'Wochenansicht' : 'Monatsansicht'); d.dataset.art = s.art;
    d.querySelector('.kal-titel').innerHTML = `${esc(oben)}<small>${esc(unten)}</small>`;
    const [vor, nach] = d.querySelectorAll('[data-kal-blaettern]'); vor.disabled = s.ab <= saison.von; nach.disabled = bis >= saison.bis && bis >= (r.bis || '');
    vor.setAttribute('aria-label', woche ? 'Vorige Woche' : 'Voriger Monat'); nach.setAttribute('aria-label', woche ? 'Nächste Woche' : 'Nächster Monat');
    d.querySelector('[data-kal-neu]').hidden = !kalNeuMoeglich();
    if (kalTag && (kalTag < kalMontag(s.ab) || kalTag > kalPlus(kalMontag(bis), 6))) kalTag = '';   // nicht mehr zu sehen: nicht heimlich vorauswählen
    fuellen(mitte, s);
    hallenStellen(fl);
    mitte.querySelectorAll('a[data-termin]').forEach((el) => langerDruck(el, () => { const t = alleTermine(letzteTermine.r).find((x) => x.id === el.dataset.termin); if (t) zoomen(datumText(t.datum), [t]); }));
    mitte.querySelectorAll('[data-kal-tag]').forEach((el) => langerDruck(el, () => tagZoomen(el.dataset.kalTag)));
    mitte.querySelectorAll('.sp-spalte .sp-spur').forEach((el) => langerDruck(el, () => { if (!maske) tagZoomen(el.parentElement.dataset.iso); }));   // freie Fläche; auf einem Training hat schon das Training geöffnet
  };
  /** Geladen sind zuerst nur 14 Tage zurück und 70 voraus: Zeigt die Ansicht mehr, die ganze Saison nachholen. */
  const decken = () => {
    const s = jetzt(), ab = kalMontag(s.ab), bis = kalPlus(kalMontag(bisVon(s)), 6), saison = saisonTage(), da = () => (terminVoll && !vollLaden.laeuft) || (ab >= kalPlus(heuteIso(), -14) && bis <= (letzteTermine.r.bis || ''));
    if (da() || bis < saison.von || ab > saison.bis) return;   // auch die blassen Tage am Rand des Monats
    melden('Weitere Termine werden geladen …');
    if (!vollLaden.laeuft) vollLaden().then(() => { if (kalOffen !== ich) return; if (terminVoll) melden(''); else melden('Die übrigen Termine konnten nicht geladen werden. Bitte Internet prüfen.', true); });
  };
  const neu = () => { wischenWeg(); maskeZu(); zeichnen(); decken(); };

  // 0.9.135 (Basti 29.12.): Wischen blättert. Die Woche bzw. der Monat daneben hängt am Finger; gemessen wird in der gedrehten Fläche.
  let wisch = null, gewischt = 0;   // { id, x, y, t, an, dx, breit, seiten: { '-1', '1' }, fertig }
  const LUECKE = 16;
  const schieben = (dx) => { mitte.style.transform = dx ? `translateX(${dx}px)` : ''; for (const n in wisch.seiten) wisch.seiten[n].style.transform = `translateX(${dx + n * (wisch.breit + LUECKE)}px)`; };
  const wischenWeg = () => { if (!wisch) return; const w = wisch; clearTimeout(w.uhr); wisch = null; mitte.style.transform = ''; fl.classList.remove('kal-gleitet'); for (const n in w.seiten) w.seiten[n].remove(); };
  const geht = (n) => !d.querySelector(`[data-kal-blaettern="${n}"]`).disabled;
  const nachbar = (n) => {
    if (wisch.seiten[n] || !geht(n)) return;
    const s = jetzt(), e = wisch.seiten[n] = document.createElement('div');
    e.className = 'sp-mitte kal-nachbar'; e.inert = true; e.setAttribute('aria-hidden', 'true');
    Object.assign(e.style, { left: mitte.offsetLeft + 'px', top: mitte.offsetTop + 'px', width: mitte.offsetWidth + 'px', height: mitte.offsetHeight + 'px' });
    fl.appendChild(e); fuellen(e, { art: s.art, ab: daneben(s, n) });
  };
  mitte.addEventListener('pointerdown', (e) => {
    if (wisch && wisch.fertig) wisch.fertig();   // schnell hintereinander wischen
    wischenWeg();   // auch beim zweiten Finger
    if (maske || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const [x, y] = quer.lokal(e.clientX, e.clientY); wisch = { id: e.pointerId, x, y, t: e.timeStamp, dx: 0, an: false, seiten: {}, spur: [] };
  });
  mitte.addEventListener('pointermove', (e) => {
    if (!wisch || wisch.fertig || e.pointerId !== wisch.id) return;
    const [x, y] = quer.lokal(e.clientX, e.clientY), dx = x - wisch.x, dy = y - wisch.y;
    if (!wisch.an) {
      if (maske || (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx))) { wischenWeg(); return; }
      if (Math.abs(dx) < 12) return;
      wisch.an = true; wisch.breit = mitte.offsetWidth; try { mitte.setPointerCapture(e.pointerId); } catch (x2) { /* Finger schon weg */ }
    }
    const n = dx < 0 ? 1 : -1; nachbar(n);
    wisch.dx = geht(n) ? dx : dx * 0.2;   // Anfang oder Ende der Saison: gibt nur ein wenig nach
    wisch.spur.push([e.timeStamp, x]); while (wisch.spur.length > 2 && e.timeStamp - wisch.spur[0][0] > 100) wisch.spur.shift();
    schieben(wisch.dx);
  });
  const loslassen = (e) => {
    if (!wisch || wisch.fertig || e.pointerId !== wisch.id) return;
    if (!wisch.an) { wischenWeg(); return; }
    gewischt = e.timeStamp;
    const n = wisch.dx < 0 ? 1 : -1, [a] = wisch.spur, z = wisch.spur[wisch.spur.length - 1], tempo = z[0] > a[0] && e.timeStamp - z[0] < 80 ? (z[1] - a[1]) / (z[0] - a[0]) : 0;
    const weiter = e.type === 'pointerup' && geht(n) && tempo * n < 0.2 && (Math.abs(wisch.dx) > wisch.breit * 0.25 || (tempo * n < -0.3 && Math.abs(wisch.dx) > 24));
    wisch.fertig = () => { if (weiter) { jetzt().ab = daneben(jetzt(), n); neu(); } else wischenWeg(); };
    if (!feBewegt()) { wisch.fertig(); return; }
    fl.classList.add('kal-gleitet'); schieben(weiter ? -n * (wisch.breit + LUECKE) : 0); wisch.uhr = setTimeout(wisch.fertig, 240);
  };
  mitte.addEventListener('pointerup', loslassen); mitte.addEventListener('pointercancel', loslassen);
  mitte.addEventListener('touchmove', (e) => { if (wisch && wisch.an && e.cancelable) e.preventDefault(); }, { passive: false });
  fl.addEventListener('click', (e) => { if (gewischt && e.timeStamp - gewischt < 350 && e.target.closest('.sp-mitte')) { e.preventDefault(); e.stopPropagation(); } }, true);   // nach dem Wischen öffnet sich nichts

  // Vergrößern: innerhalb der Fläche, damit es mitgedreht ist
  const maskeZu = () => { if (maske) { maske.remove(); maske = null; } };
  const zoomen = (titel, liste) => {
    wischenWeg(); maskeZu(); maske = document.createElement('div'); maske.className = 'sp-decke kal-zoom';
    maske.innerHTML = `<div class="sp-maske" role="group" aria-label="${esc(titel)}"><div class="kal-zkopf"><strong>${esc(titel)}</strong><button type="button" class="sp-rund fb-zu" data-m-zu aria-label="Schließen">✕</button></div>
        <div class="kz-liste">${liste.map(zoomKarte).join('') || '<p class="hinweis">Keine Termine an diesem Tag.</p>'}</div></div>`;
    fl.appendChild(maske);
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) { /* egal */ } }
  };
  const tagZoomen = (iso) => zoomen(datumText(iso), termineNachTag(letzteTermine.r)[iso] || []);

  /** Tag markieren, nochmal tippen hebt es auf. */
  const markieren = (iso) => {
    kalTag = kalTag === iso ? '' : iso;
    mitte.querySelectorAll('[data-kal-tag]').forEach((el) => { const an = el.dataset.kalTag === kalTag; (el.closest('.sp-spalte') || el).classList.toggle('kal-gewaehlt', an); el.setAttribute('aria-pressed', an); });
  };

  const zurueck = () => {
    if (maske) { maskeZu(); return; }
    wischenWeg();
    if (kalStapel.length > 1) { kalStapel.pop(); zeichnen(); return; }
    const art = kalStapel[0].art; kalStapel = []; ich.zu(true, art);
  };
  fl.addEventListener('click', (e) => {
    if (e.target === maske || e.target.closest('[data-m-zu]')) { maskeZu(); return; }
    if (e.target.closest('a[href]')) { listenScroll = window.scrollY; return; }   // in den Termin; seiteZeichnen schließt das Fenster
    const k = e.target.closest('button'), s = jetzt(), spur = !maske && !k && e.target.closest('.sp-spalte .sp-spur');
    if (spur && kalMarkierbar()) markieren(spur.parentElement.dataset.iso);
    if (!k) return;
    if (k.dataset.kalZurueck !== undefined) zurueck();
    else if (k.dataset.kalenderHalle) { kalenderHalle = kalenderHalle === k.dataset.kalenderHalle ? '' : k.dataset.kalenderHalle; zeichnen(); }
    else if (k.dataset.kalBlaettern) { s.ab = daneben(s, Number(k.dataset.kalBlaettern)); neu(); }
    else if (k.dataset.kalHeute !== undefined) { s.ab = kalAnfang(s.art); neu(); }
    else if (k.dataset.kalNeu !== undefined) terminArtDialog(letzteTermine.r, kalTag);   // ohne markierten Tag bleibt das Datum leer, damit niemand aus Versehen den falschen nimmt
    else if (k.classList.contains('sp-drehen')) quer.drehen();
    else if (k.dataset.kalKw) { kalStapel.push({ art: 'woche', ab: k.dataset.kalKw }); neu(); }
    else if (k.dataset.kalTag) { if (kalMarkierbar()) markieren(k.dataset.kalTag); else tagZoomen(k.dataset.kalTag); }
  });
  d.addEventListener('cancel', (e) => { e.preventDefault(); zurueck(); });
  const groesse = () => { wischenWeg(); if (jetzt()) zeichnen(); };
  const ich = kalOffen = {
    zeichnen, melden,
    zu(weich, art) {
      if (kalOffen !== ich) return;
      kalOffen = null; clearTimeout(uhr); window.removeEventListener('resize', groesse);
      const k = weich && document.querySelector(`[data-sicht="${art}"]`); quer.zu(k ? k.getBoundingClientRect() : null);
      if ($('termineInhalt') && !$('termineInhalt').querySelector('.td')) hallenListe($('termineInhalt'));
    }
  };
  const wachsen = quer.auf(von); window.addEventListener('resize', groesse);   // nach dem Hinhören der Fläche, damit die Größe schon stimmt
  zeichnen(); wachsen(); decken();
}
