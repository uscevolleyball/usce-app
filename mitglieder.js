// USCE Vereinsapp – Mitglieder nach Bereichen, Übersicht und Beitrittsdatum (0.9.118, Basti 27.12.)
// Obmann → Mitglieder: Übersicht | Damen (Nachwuchs, Erwachsene) | Herren | Mixed. Der Bereich ergibt sich aus dem Namen des Kaders (mgBereichVon).
// Beitrittsdatum: Mitglieder tragen es auf ihrer Mitgliedskarte ein, der Obmann im Menü der Person. Server: backend/Verein.gs, Abschnitt „0.9.118“.
'use strict';

let mgBereich = 'uebersicht';   // zuletzt gewählter Bereich, bleibt beim Blättern durch die App
let mgFilter = 'alle', mgSortierung = 'name';
const MG_MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Gleich wie appKaderBereich_ in Verein.gs (steuert die Nachrichten an die Obleute und die beiden Bereiche der Ansicht Obmann, bereich.js). Bereich eines Kaders: 'nachwuchs' | 'erwachsen' (beide Damen) | 'herren' | 'mixed' | 'weitere' (Name passt nirgends dazu, geht so nie verloren). */
function mgBereichVon(kader) {
  const k = String(kader || '').trim(), u = /^U\s?(\d{1,2})(?!\d)/i.exec(k);
  if (/mixed|kraiwies/i.test(k)) return 'mixed';
  if (/herren|\bLL\s?H\b|\dLLH\b/i.test(k)) return 'herren';
  if (u) return Number(u[1]) <= 18 ? 'nachwuchs' : 'erwachsen';
  if (/mini|kleinfeld|^KF\b|anfänger|hobby\s?kids|\bLK$/i.test(k)) return 'nachwuchs';
  if (/damen|LLD\b|\dDLL\b/i.test(k)) return 'erwachsen';
  return 'weitere';
}

/** Reihenfolge der Kader, die Jüngsten zuerst. */
const mgRang = (n) => (/mini/i.test(n) ? 1 : /anfänger/i.test(n) ? 2 : /hobby\s?kids/i.test(n) ? 3 : /kleinfeld|^KF\b/i.test(n) ? 4 : /^U/i.test(n) ? 5 : /\bLK$/i.test(n) ? 5.5 : 6);
const mgZahl = (n) => `${n} Mitglied${n === 1 ? '' : 'er'}`;
const mgIn = (m, bereiche) => (m.kader || []).some((k) => bereiche.includes(mgBereichVon(k)));

/** 0.9.121 (Basti 27.12.): Hobby Mixed trainiert am Donnerstag mit den LL-Teams. Wer nur dort dabei ist, steht extra. liste(l) = Namen als HTML. */
function mgKaderListe(kader, l, liste) {
  if (!/^hobby\s*mixed$/i.test(kader)) return liste(l);
  const ll = (m) => m.kader.some((k) => /\dLL/i.test(k.replace(/\s/g, ''))), nur = l.filter((m) => !ll(m)), auch = l.filter(ll);
  const teil = (titel, x, leer) => `<h3 class="mg-titel">${titel} <small>${mgZahl(x.length)}</small></h3>${x.length ? liste(x) : `<p class="hinweis klein">${leer}</p>`}`;
  return teil('Nur Hobby Mixed', nur, 'Noch niemand eingetragen.') + (auch.length ? teil('Auch in einem LL-Team', auch) : '');
}

/** Umschalter und alle Bereiche. karte(k) = aufklappbare Karte eines Kaders. */
function mgBereicheHtml(r, karte) {
  const alle = r.mitglieder || [], je = {};
  r.kaderListe.forEach((k) => { const b = mgBereichVon(k.name); (je[b] = je[b] || []).push(k); });
  // U13 vor U14, die Jüngsten zuerst; danach nach Namen
  const gruppe = (b, titel) => {
    const l = (je[b] || []).slice().sort((p, q) => mgRang(p.name) - mgRang(q.name) || p.name.localeCompare(q.name, 'de', { numeric: true }));
    if (!l.length) return '';
    return `${titel ? `<h2 class="mg-titel" data-gruppe="${b}">${titel} <small>${mgZahl(alle.filter((m) => mgIn(m, [b])).length)}</small></h2>` : ''}<div class="fin-gruppen">${l.map(karte).join('')}</div>`;
  };
  const teile = [['uebersicht', 'Übersicht', '<div id="mgUebersicht"></div>'],
    ['damen', 'Damen', gruppe('nachwuchs', 'Nachwuchs') + gruppe('erwachsen', 'Erwachsene')],
    ['herren', 'Herren', gruppe('herren', 'Herren')], ['mixed', 'Mixed', gruppe('mixed', 'Mixed')]];
  if (je.weitere) teile.push(['weitere', 'Weitere', gruppe('weitere', 'Weitere Kader')]);
  const w = bereichAktiv(benutzer), weg = w === 'mixed' ? ['damen', 'herren'] : w ? ['mixed'] : [];   // 0.9.123: nur der offene Bereich des Obmanns
  weg.forEach((x) => { const i = teile.findIndex(([k]) => k === x); if (i >= 0) teile.splice(i, 1); });
  if (!teile.some(([k]) => k === mgBereich)) mgBereich = 'uebersicht';
  return `<div class="umschalter mg-bereiche" id="mgBereiche" role="group" aria-label="Bereich der Mitglieder">${teile.map(([k, n]) => `<button type="button" data-bereich="${k}" class="${k === mgBereich ? 'aktiv' : ''}" aria-pressed="${k === mgBereich}">${n}</button>`).join('')}</div>
    <div id="mgKader">${teile.map(([k, n, html]) => `<div class="mg-bereich" data-bereich-inhalt="${k}"${k === mgBereich ? '' : ' hidden'}>${html || `<section class="karte"><p class="hinweis">${k === 'herren' ? 'Derzeit gibt es keine Herrenteams.' : `Keine Kader im Bereich ${n}.`}</p></section>`}</div>`).join('')}</div>`;
}

function mgBereicheBinden(ziel, r, personOeffnen) {
  const leiste = ziel.querySelector('#mgBereiche');
  if (!leiste) return;
  leiste.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => {
    mgBereich = k.dataset.bereich;
    leiste.querySelectorAll('button').forEach((x) => { x.classList.toggle('aktiv', x === k); x.setAttribute('aria-pressed', String(x === k)); });
    ziel.querySelectorAll('[data-bereich-inhalt]').forEach((x) => { x.hidden = x.dataset.bereichInhalt !== mgBereich; });
  }));
  mgUebersichtZeigen(ziel.querySelector('#mgUebersicht'), r, personOeffnen);
}

// ── Übersicht ──

/** Alter in Jahren; ohne Geburtsdatum aus dem Jahrgang, sonst null. */
function mgAlter(m) {
  const a = alterAus(m.geburtsdatum), j = /\d{4}/.exec(m.jahrgang || '');
  return a !== null ? a : j ? new Date().getFullYear() - Number(j[0]) : null;
}

/** Mitgliedsdauer aus „2019“, „2019-09“ oder „2027-01-05“ in Monaten. Nur das Jahr bekannt: gerechnet ab Jahresmitte. */
function beitrittMonate(wert) {
  const t = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(wert || '');
  if (!t) return null;
  const h = new Date();
  return Math.max(0, (h.getFullYear() - Number(t[1])) * 12 + h.getMonth() - (t[2] ? Number(t[2]) - 1 : 6) - (t[3] && h.getDate() < Number(t[3]) ? 1 : 0));
}
/** Volle Jahre; nur das Jahr bekannt: Unterschied der Jahreszahlen. */
function beitrittJahre(wert) {
  return /^\d{4}$/.test(wert || '') ? Math.max(0, new Date().getFullYear() - Number(wert)) : wert ? Math.floor(beitrittMonate(wert) / 12) : null;
}
function beitrittDauer(wert) {
  const j = beitrittJahre(wert), nurJahr = /^\d{4}$/.test(wert), mon = beitrittMonate(wert);
  if (j) return `${nurJahr ? 'rund ' : ''}${j} Jahr${j === 1 ? '' : 'e'}`;
  return nurJahr ? 'seit heuer' : mon ? `${mon} Monat${mon === 1 ? '' : 'e'}` : 'neu dabei';
}
function beitrittDatum(wert) {
  const [j, m, t] = String(wert || '').split('-');
  return `${t ? Number(t) + '. ' : ''}${m ? MG_MONATE[Number(m) - 1] + ' ' : ''}${j}`;
}

const MG_ALTER = [['bis 9', 0, 9], ['10 bis 13', 10, 13], ['14 bis 17', 14, 17], ['18 bis 29', 18, 29], ['30 bis 44', 30, 44], ['ab 45', 45, 999]];
const MG_DAUER = [['unter 1 Jahr', 0, 0], ['1 bis 2 Jahre', 1, 2], ['3 bis 5 Jahre', 3, 5], ['6 bis 9 Jahre', 6, 9], ['ab 10 Jahren', 10, 999]];
const mgKomma = (x) => x.toLocaleString('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function mgBalken(stufen, werte) {
  const n = stufen.map(([, von, bis]) => werte.filter((w) => w >= von && w <= bis).length), max = Math.max(1, ...n);
  return `<ul class="mg-balken">${stufen.map(([t], i) => `<li><span>${t}</span><span class="mg-bahn" aria-hidden="true"><span style="width:${n[i] / max * 100}%"></span></span><strong>${n[i]}</strong></li>`).join('')}</ul>`;
}

function mgUebersichtZeigen(box, r, personOeffnen) {
  if (!box) return;
  if (!r.mitglieder) { box.innerHTML = '<section class="karte"><p class="hinweis">Der Server hat noch die alte Version. Bitte App.gs einspielen.</p></section>'; return; }
  const alle = r.mitglieder, wahl = { alle: ['Gesamt', 'alle aktiven', () => true], nachwuchs: ['Nachwuchs', 'Damen', (m) => mgIn(m, ['nachwuchs'])], erwachsen: ['Erwachsene', 'Damen', (m) => mgIn(m, ['erwachsen'])], herren: ['Herren', 'alle', (m) => mgIn(m, ['herren'])], mixed: ['Mixed', 'mit Hobby', (m) => mgIn(m, ['mixed'])] };
  const anzahl = (k) => alle.filter(wahl[k][2]).length;
  if (!anzahl('herren')) delete wahl.herren;
  const w = bereichAktiv(benutzer);   // 0.9.123
  if (w) { wahl.alle[1] = 'in diesem Bereich'; delete wahl.mixed; if (w === 'mixed') ['nachwuchs', 'erwachsen', 'herren'].forEach((k) => { delete wahl[k]; }); }
  if (!wahl[mgFilter]) mgFilter = 'alle';
  const l = alle.filter(wahl[mgFilter][2]), alter = l.map(mgAlter).filter((x) => x !== null);
  const mitServer = alle.some((m) => m.beitritt), wert = (m) => (m.beitritt && m.beitritt.wert) || '', seit = l.map(wert).filter(Boolean);
  const schnitt = (x) => x.reduce((s, y) => s + y, 0) / x.length;
  const kennzahl = (zahl, text) => `<div><strong>${zahl}</strong><span>${text}</span></div>`;
  const ohneKader = alle.filter((m) => !(m.kader || []).length).length;
  const sortiert = l.slice().sort({ name: () => 0, alter: (p, q) => (mgAlter(p) ?? 999) - (mgAlter(q) ?? 999), dauer: (p, q) => (wert(p) || '9999').localeCompare(wert(q) || '9999') }[mgSortierung]);   // die Liste kommt nach Namen sortiert vom Server
  box.innerHTML = `<section class="karte"><h2>Mitglieder</h2>
      <div class="mg-kacheln" role="group" aria-label="Wer zählt mit?">${Object.keys(wahl).map((k) => `<button type="button" class="kader-knopf${k === mgFilter ? ' aktiv' : ''}" data-filter="${k}" aria-pressed="${k === mgFilter}"><strong>${anzahl(k)}</strong><span>${wahl[k][0]}</span><small>${wahl[k][1]}</small></button>`).join('')}</div>
      <p class="hinweis klein">Feld antippen, dann gelten Alter, Mitgliedsdauer und Liste nur dafür. Wer in mehreren Bereichen spielt, zählt überall mit, bei „Gesamt“ einmal.${ohneKader ? ` ${mgZahl(ohneKader)} ${ohneKader === 1 ? 'hat' : 'haben'} noch keinen Kader.` : ''}</p></section>
    <section class="karte" id="mgAlter"><h2>Alter · ${wahl[mgFilter][0]}</h2>
      ${alter.length ? `<div class="mg-kennzahlen">${kennzahl(mgKomma(schnitt(alter)), 'Jahre im Schnitt')}${kennzahl(alter.filter((x) => x < 18).length, 'unter 18')}${kennzahl(alter.filter((x) => x >= 18).length, '18 oder älter')}</div>${mgBalken(MG_ALTER, alter)}` : '<p class="hinweis">Keine Geburtsdaten eingetragen.</p>'}
      ${alter.length && alter.length < l.length ? `<p class="hinweis klein">Bei ${mgZahl(l.length - alter.length).replace('Mitglieder', 'Mitgliedern')} fehlt das Geburtsdatum.</p>` : ''}</section>
    ${mitServer ? `<section class="karte" id="mgDauer"><h2>Mitgliedsdauer · ${wahl[mgFilter][0]}</h2>
      ${seit.length ? `<div class="mg-kennzahlen">${kennzahl(mgKomma(schnitt(seit.map(beitrittMonate)) / 12), 'Jahre im Schnitt')}${kennzahl(Math.max(...seit.map(beitrittJahre)), 'Jahre am längsten')}</div>${mgBalken(MG_DAUER, seit.map(beitrittJahre))}` : ''}
      <p class="hinweis klein">${seit.length} von ${mgZahl(l.length).replace('Mitglieder', 'Mitgliedern')} mit Beitrittsdatum. Mitglieder tragen es im Profil ein, du kannst es im Menü der Person ergänzen. Ab 1. Jänner 2027 kommt es bei neuen Mitgliedern automatisch.</p></section>` : ''}
    ${finKlapp('m:liste', 'gruppe', 'Alle im Überblick', `${wahl[mgFilter][0]} · ${mgZahl(l.length)}`, `<div class="umschalter mg-sortieren" role="group" aria-label="Sortieren">${[['name', 'Name'], ['alter', 'Alter']].concat(mitServer ? [['dauer', 'Beitritt']] : []).map(([k, t]) => `<button type="button" data-sort="${k}" class="${k === mgSortierung ? 'aktiv' : ''}" aria-pressed="${k === mgSortierung}">${t}</button>`).join('')}</div>
      <ul class="mitglieder mg-liste">${sortiert.map((m) => { const a = mgAlter(m), w = wert(m); return `<li><button type="button" class="mg-person" data-id="${alle.indexOf(m)}" aria-haspopup="dialog"><strong>${esc(m.nachname)} ${esc(m.vorname)}</strong><span class="mg-mehr">${[a === null ? 'Alter unbekannt' : a + ' Jahre', w ? `seit ${esc(w.split('-').reverse().join('.'))} · ${beitrittDauer(w)}` : mitServer ? 'Beitritt offen' : ''].filter(Boolean).join(' · ')}</span><span class="tr-pfeil">${ikon('pfeil', 18)}</span></button></li>`; }).join('')}</ul>`, { id: 'mgListe' })}`;
  const neu = () => mgUebersichtZeigen(box, r, personOeffnen);
  box.querySelectorAll('[data-filter]').forEach((k) => k.addEventListener('click', () => { mgFilter = k.dataset.filter; neu(); box.querySelector(`[data-filter="${mgFilter}"]`).focus({ preventScroll: true }); }));
  box.querySelectorAll('[data-sort]').forEach((k) => k.addEventListener('click', () => { mgSortierung = k.dataset.sort; neu(); box.querySelector(`[data-sort="${mgSortierung}"]`).focus({ preventScroll: true }); }));
  box.querySelectorAll('.mg-liste [data-id]').forEach((k) => k.addEventListener('click', () => personOeffnen({ m: alle[k.dataset.id] })));
}

// ── Beitrittsdatum: Zeile mit Formular (Mitgliedskarte im Profil und Menü einer Person beim Obmann) ──

/** p = { id, vorname, geburtsdatum, jahrgang, beitritt: { wert, auto } }. Kennt der Server das Feld nicht, bleibt es weg. */
function beitrittHtml(p, obmann, nurLesen) {
  const b = p.beitritt;
  if (!b || !p.id) return '';
  const aendern = !nurLesen && (obmann || !b.auto || !b.wert);
  if (!aendern && !b.wert) return '';
  const [j, mon] = b.wert.split('-'), jetzt = new Date().getFullYear(), geb = /\d{4}/.exec(p.geburtsdatum || '') || /\d{4}/.exec(p.jahrgang || ''), ab = geb ? Number(geb[0]) : 1960;
  const jahre = []; for (let x = jetzt; x >= ab; x--) jahre.push(x);
  return `<div class="beitritt" data-beitritt="${esc(p.id)}">
      ${b.wert ? `<div class="karte-zeile"><span>Im Verein seit</span><span>${esc(beitrittDatum(b.wert))} · ${beitrittDauer(b.wert)}${aendern ? ' <button type="button" class="knopf-mini beitritt-auf">Ändern</button>' : ''}</span></div>` : ''}
      ${aendern ? `<form class="formular beitritt-form"${b.wert ? ' hidden' : ''}><p class="beitritt-frage">Seit wann ist ${esc(p.vorname)} im Verein?</p>
        <div class="zeile-2"><label>Monat<select name="monat"><option value="">weiß ich nicht</option>${MG_MONATE.map((n, i) => { const w = String(i + 1).padStart(2, '0'); return `<option value="${w}"${w === mon ? ' selected' : ''}>${n}</option>`; }).join('')}</select></label>
          <label>Jahr<select name="jahr"${b.wert ? '' : ' required'}><option value="">${b.wert ? 'Eintrag löschen' : '–'}</option>${jahre.map((x) => `<option${String(x) === j ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>Speichern</span></button></form>` : ''}
      <p class="meldung" role="status" aria-live="polite"></p></div>`;
}

/** person(id) liefert dasselbe p wie bei beitrittHtml. */
function beitrittBinden(wurzel, person, obmann) {
  wurzel.querySelectorAll('[data-beitritt]').forEach((box) => {
    const f = box.querySelector('form'), auf = box.querySelector('.beitritt-auf'), m = box.querySelector('.meldung');
    if (auf) auf.addEventListener('click', () => { f.hidden = !f.hidden; });
    if (!f) return;
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p = person(box.dataset.beitritt), jahr = f.jahr.value;
      const wert = jahr ? jahr + (f.monat.value ? '-' + f.monat.value : '') : '';
      if (!wert && !p.beitritt.wert) { m.textContent = 'Bitte das Jahr wählen.'; m.classList.add('fehler'); return; }
      const knopf = f.querySelector('[type=submit]');
      knopf.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
      const a = await api('beitrittSetzen', { token: lesen(SPEICHER.token), id: p.id, wert, ansicht: obmann ? 'obmann' : 'spieler' }, 60000);
      knopf.disabled = false;
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      if (!a.ok) { m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
      p.beitritt = a.beitritt;
      if (!box.isConnected) return;
      const d = box.closest('dialog'), eltern = box.parentElement;
      if (d) d.dataset.neu = '1';   // Liste und Übersicht beim Schließen nachziehen
      box.outerHTML = beitrittHtml(p, obmann);
      beitrittBinden(eltern, person, obmann);
      const neu = eltern.querySelector(`[data-beitritt="${p.id}"] .meldung`);
      if (neu) neu.textContent = a.text;
    });
  });
}
