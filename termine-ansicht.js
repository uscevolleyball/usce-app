// USCE Vereinsapp – Termine als Liste, Kalenderwoche oder Monat
// Nutzt aus app.js: esc(), lesen(), schreiben(). Die Detailliste (mit Aktionen) liefert der Aufrufer.
'use strict';

const TerminAnsicht = (() => {
  const SPEICHER = 'usce.termineAnsicht';
  const MODI = [['liste', 'Liste'], ['woche', 'Woche'], ['monat', 'Monat']];
  const WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const z = { woche: null, monat: null, tag: null };   // Ansichtszustand, bleibt beim Neuzeichnen

  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const datum = (s) => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };
  const plusTage = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const montag = (d) => plusTage(d, -((d.getDay() + 6) % 7));
  const heute = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const kurz = (d) => d.getDate() + '.' + (d.getMonth() + 1) + '.';

  /** ISO-Kalenderwoche */
  function kw(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  }

  function modus() {
    const m = lesen(SPEICHER);
    return MODI.some((x) => x[0] === m) ? m : 'liste';
  }

  const faellt = (t) => t.status !== 'geplant';

  /** Tagesinfos: Termine, Ferien, Sperren je ISO-Datum */
  function tagesDaten(r) {
    const tage = {};
    const tag = (s) => (tage[s] = tage[s] || { termine: [], sperren: [], ferien: '' });
    (r.termine || []).forEach((t) => tag(t.datum).termine.push(t));
    (r.sperren || []).forEach((s) => { if (s.datum) tag(s.datum).sperren.push(s); });
    (r.ferien || []).forEach((f) => {
      for (let d = datum(f.von); d <= datum(f.bis); d = plusTage(d, 1)) tag(iso(d)).ferien = f.name;
    });
    return tage;
  }

  function umschalter(m) {
    return `<div class="umschalter ta-umschalter" role="group" aria-label="Ansicht der Termine">${MODI.map(([k, n]) =>
      `<button type="button" data-ta-modus="${k}" class="${k === m ? 'aktiv' : ''}" aria-pressed="${k === m}">${n}</button>`).join('')}</div>`;
  }

  function kopf(text, zurueck, weiter, zurueckOk, weiterOk) {
    return `<div class="ta-kopf">
      <button type="button" class="ta-pfeil" data-ta-nav="${zurueck}" aria-label="zurück"${zurueckOk ? '' : ' disabled'}>‹</button>
      <strong>${text}</strong>
      <button type="button" class="ta-pfeil" data-ta-nav="${weiter}" aria-label="weiter"${weiterOk ? '' : ' disabled'}>›</button>
    </div>`;
  }

  function chip(t) {
    return `<span class="ta-chip${faellt(t) ? ' ta-faellt' : ''}${t.meins ? ' ta-meins' : ''}">${esc(String(t.beginn || '').slice(0, 5))} ${esc(t.training)}</span>`;
  }

  /** Detail eines Tages bzw. Zeitraums (mit Aktionen) */
  function detail(o, liste, titel, leer) {
    return `<div class="ta-detail" id="taDetail">${titel ? `<p class="ta-detail-titel">${titel}</p>` : ''}${o.detail(liste, leer)}</div>`;
  }

  function woche(r, o, tage) {
    const h = heute(), von = datum(r.von), bis = datum(r.bis);
    if (!z.woche) z.woche = iso(montag(h));
    let start = datum(z.woche);
    const ende = plusTage(start, 6);
    const zeilen = [];
    for (let i = 0; i < 7; i++) {
      const d = plusTage(start, i), s = iso(d), t = tage[s] || { termine: [], sperren: [], ferien: '' };
      const geladen = d >= von && d <= bis;
      const klassen = ['ta-wtag', s === iso(h) ? 'ta-heute' : '', s === z.tag ? 'ta-gewaehlt' : '', t.ferien ? 'ta-ferien' : '', geladen ? '' : 'ta-aus'].filter(Boolean).join(' ');
      zeilen.push(`<button type="button" class="${klassen}" data-ta-tag="${s}"${geladen ? '' : ' disabled'}>
        <span class="ta-wtag-name">${WT[i]}<br><small>${kurz(d)}</small></span>
        <span class="ta-wtag-inhalt">${t.termine.map(chip).join('') || `<span class="ta-frei">${geladen ? (t.ferien ? esc(t.ferien) : 'frei') : '–'}</span>`}${t.sperren.length ? `<span class="ta-sperre">Sperre ${t.sperren.map((x) => esc(x.halle)).join(', ')}</span>` : ''}</span>
      </button>`);
    }
    const imZeitraum = (r.termine || []).filter((t) => t.datum >= iso(start) && t.datum <= iso(ende));
    const tagListe = z.tag && z.tag >= iso(start) && z.tag <= iso(ende) ? (tage[z.tag] || { termine: [] }).termine : null;
    return kopf(`KW ${kw(start)} · ${kurz(start)}–${kurz(ende)}${ende.getFullYear()}`, 'woche-1', 'woche+1', start > von, ende < bis) +
      `<div class="ta-woche">${zeilen.join('')}</div>` +
      (tagListe ? detail(o, tagListe, esc(WT[(datum(z.tag).getDay() + 6) % 7] + ', ' + kurz(datum(z.tag))) + ' <button type="button" class="ta-link" data-ta-tag="">ganze Woche</button>', 'An diesem Tag keine Trainings.')
        : detail(o, imZeitraum, '', 'In dieser Woche keine Trainings.'));
  }

  function monat(r, o, tage) {
    const h = heute(), von = datum(r.von), bis = datum(r.bis);
    if (!z.monat) z.monat = iso(h).slice(0, 7);
    const [j, m] = z.monat.split('-').map(Number);
    const erster = new Date(j, m - 1, 1), letzter = new Date(j, m, 0);
    const felder = [];
    for (let d = montag(erster); d <= letzter || d.getDay() !== 1; d = plusTage(d, 1)) {
      const s = iso(d), t = tage[s] || { termine: [], sperren: [], ferien: '' };
      const imMonat = d.getMonth() === m - 1, geladen = d >= von && d <= bis;
      const n = t.termine.filter((x) => !faellt(x)).length, ab = t.termine.length - n;
      const klassen = ['ta-mtag', imMonat ? '' : 'ta-fremd', s === iso(h) ? 'ta-heute' : '', s === z.tag ? 'ta-gewaehlt' : '', t.ferien ? 'ta-ferien' : '', geladen ? '' : 'ta-aus'].filter(Boolean).join(' ');
      const titel = t.termine.map((x) => x.beginn + ' ' + x.training + (faellt(x) ? ' (' + x.status + ')' : '')).join(', ');
      felder.push(`<button type="button" class="${klassen}" data-ta-tag="${s}"${geladen && imMonat ? '' : ' disabled'}${titel ? ` title="${esc(titel)}"` : ''} aria-label="${d.getDate()}. ${MONATE[d.getMonth()]}${t.termine.length ? ', ' + t.termine.length + ' Termine' : ''}">
        <span class="ta-mtag-zahl">${d.getDate()}</span>
        <span class="ta-punkte">${'<i></i>'.repeat(Math.min(n, 4))}${'<i class="ta-faellt"></i>'.repeat(Math.min(ab, 4 - Math.min(n, 4)))}${t.sperren.length ? '<b class="ta-sperre-mark">!</b>' : ''}</span>
      </button>`);
    }
    const tagListe = z.tag && z.tag.slice(0, 7) === z.monat ? (tage[z.tag] || { termine: [] }).termine : null;
    const nachher = new Date(j, m, 1);
    return kopf(`${MONATE[m - 1]} ${j}`, 'monat-1', 'monat+1', new Date(j, m - 1, 0) >= von, nachher <= bis) +
      `<div class="ta-monat"><div class="ta-wt">${WT.map((w) => `<span>${w}</span>`).join('')}</div><div class="ta-gitter">${felder.join('')}</div></div>
      <p class="hinweis klein ta-legende"><i></i> Training <i class="ta-faellt"></i> entfällt/abgesagt <b class="ta-sperre-mark">!</b> Hallensperre <span class="ta-ferien-mark"></span> Ferien</p>` +
      (tagListe ? detail(o, tagListe, esc(WT[(datum(z.tag).getDay() + 6) % 7] + ', ' + kurz(datum(z.tag))), 'An diesem Tag keine Trainings.')
        : '<p class="hinweis">Tippe auf einen Tag für die Details.</p>');
  }

  /**
   * HTML der Termine in der gewählten Ansicht.
   * o.detail(liste, leer) → HTML der Terminliste (mit Aktionen), o.leer = Text, wenn gar nichts da ist.
   */
  function html(r, o) {
    const m = modus(), tage = tagesDaten(r);
    let inhalt;
    if (m === 'woche') inhalt = woche(r, o, tage);
    else if (m === 'monat') inhalt = monat(r, o, tage);
    else inhalt = o.detail(r.termine, o.leer);
    return `<div class="ta" id="terminAnsicht" data-modus="${m}">${umschalter(m)}${inhalt}</div>`;
  }

  /** Klicks auf Umschalter, Pfeile und Tage. neuZeichnen() zeichnet die Termine aus den vorhandenen Daten neu. */
  function binden(wurzel, neuZeichnen) {
    const el = wurzel.querySelector('#terminAnsicht');
    if (!el) return;
    el.addEventListener('click', (e) => {
      const k = e.target.closest('[data-ta-modus],[data-ta-nav],[data-ta-tag]');
      if (!k || !el.contains(k) || k.disabled) return;
      if (k.dataset.taModus) {
        schreiben(SPEICHER, k.dataset.taModus);
        z.tag = null;
      } else if (k.dataset.taNav) {
        const [art, richtung] = [k.dataset.taNav.slice(0, 5), k.dataset.taNav.slice(5) === '+1' ? 1 : -1];
        if (art === 'woche') z.woche = iso(plusTage(datum(z.woche), 7 * richtung));
        else { const [j, m] = z.monat.split('-').map(Number); z.monat = iso(new Date(j, m - 1 + richtung, 1)).slice(0, 7); }
        z.tag = null;
      } else {
        z.tag = k.dataset.taTag && k.dataset.taTag !== z.tag ? k.dataset.taTag : null;
      }
      neuZeichnen();
      const d = wurzel.querySelector('#taDetail');
      if (z.tag && d && d.scrollIntoView && k.dataset.taTag) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  /** Für Tests und „Heute“: Zustand zurücksetzen */
  function zuruecksetzen() { z.woche = null; z.monat = null; z.tag = null; }

  return { html, binden, zuruecksetzen, kw };
})();
