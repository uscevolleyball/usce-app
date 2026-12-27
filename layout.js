// USCE Vereinsapp – 0.9.32: eigenes Layout (Basti 18.12.)
// Die Kopfzeile bleibt immer gleich. Darunter sind einstellbar: Begrenzungsfarbe (Strich), Tasten aktiv/inaktiv,
// Kartenhintergrund und Gesamthintergrund. Die Schriftfarbe wird automatisch so gewählt, dass sie am besten lesbar ist
// (Kontrast nach WCAG). Gespeichert am Gerät (localStorage usce.layout = aktive Farben).
// Basti 18.12.: Voreingestellt ist das „Vereinslayout“ (= das bisherige Design, mit hell/dunkel wie gewohnt). Alles andere
// stellt man selbst ein und speichert es unter eigenem Namen (usce.layout.liste, aktiver Name in usce.layout.name).
(function () {
  const SPEICHER = 'usce.layout';
  const FELDER = [
    ['linie', 'Begrenzung (Strich)', 'Linien an Karten und Leisten'],
    ['aktiv', 'Taste aktiv', 'gewählte Reiter, Hauptknöpfe'],
    ['inaktiv', 'Taste inaktiv', 'übrige Reiter und Knöpfe'],
    ['karte', 'Kartenhintergrund', 'Flächen der Karten'],
    ['stapel', 'Stapelkarten', 'die Karten beim Ziehen der Tasten und Reiter'],   // 0.9.105 (Basti 25.12.); ohne eigene Farbe wie „karte“
    ['grund', 'Hintergrund', 'ganze Seite hinter den Karten']
  ];
  const VEREIN = 'Vereinslayout', LISTE = 'usce.layout.liste', NAME = 'usce.layout.name';
  // 0.9.34: fertige Farbkombinationen (Basti 18.12.). 0.9.93 (Basti 25.12.): jede Vorlage hat einen dunklen und einen hellen
  // Farbsatz und folgt damit „Darstellung“ (Dunkel / Hell / Wie Gerät); neu: Lila-Weiß. „leiste“ = Fläche hinter den Stapeln unten.
  const VORLAGEN = [
    ['Schwarz-Kirschrot', {
      dunkel: { linie: '#c4204a', aktiv: '#a01238', inaktiv: '#232022', karte: '#151314', grund: '#000000', leiste: '#000000' },
      hell: { linie: '#8f0f32', aktiv: '#8f0f32', inaktiv: '#ffffff', karte: '#ffffff', grund: '#f4eef0', leiste: '#1c1a1b' } }],
    ['Kirschrot-Schwarz', {
      dunkel: { linie: '#000000', aktiv: '#000000', inaktiv: '#8a1535', karte: '#650a25', grund: '#3a0414', leiste: '#1d020a' },
      hell: { linie: '#141213', aktiv: '#141213', inaktiv: '#f6e3e8', karte: '#ffffff', grund: '#a01238', leiste: '#6d0a26' } }],
    ['Blau-Weiß', {
      dunkel: { linie: '#d5ae49', aktiv: '#2a69c9', inaktiv: '#1c2c48', karte: '#111d31', grund: '#080f1c', leiste: '#050a14' },
      hell: { linie: '#d5ae49', aktiv: '#1f5fbf', inaktiv: '#ffffff', karte: '#ffffff', grund: '#e6edf8', leiste: '#17407f' } }],
    ['Orange-Schwarz', {
      dunkel: { linie: '#f57c00', aktiv: '#f57c00', inaktiv: '#202020', karte: '#161616', grund: '#050505', leiste: '#000000' },
      hell: { linie: '#d96500', aktiv: '#f57c00', inaktiv: '#ffffff', karte: '#ffffff', grund: '#faf2ea', leiste: '#1c1c1c' } }],
    ['Lila-Gold', {
      dunkel: { linie: '#d5ae49', aktiv: '#d5ae49', inaktiv: '#3d2260', karte: '#24123a', grund: '#130822', leiste: '#0d0518' },
      hell: { linie: '#a07a1c', aktiv: '#d5ae49', inaktiv: '#ffffff', karte: '#ffffff', grund: '#f0e9f8', leiste: '#3d2260' } }],
    ['Lila-Weiß', {
      dunkel: { linie: '#b388f5', aktiv: '#7b3fe4', inaktiv: '#28222f', karte: '#18151d', grund: '#08070a', leiste: '#000000' },
      hell: { linie: '#7b3fe4', aktiv: '#7b3fe4', inaktiv: '#ffffff', karte: '#ffffff', grund: '#f6f4fa', leiste: '#5a2bb0' } }],
    ['Petrol-Anthrazit', {
      dunkel: { linie: '#4fd1c5', aktiv: '#0b7a7f', inaktiv: '#2c3337', karte: '#262c30', grund: '#15191b', leiste: '#0e1112' },
      hell: { linie: '#0b7a7f', aktiv: '#0b7a7f', inaktiv: '#ffffff', karte: '#ffffff', grund: '#e8eef0', leiste: '#262c30' } }]
  ];
  // 0.9.100 (Basti 25.12.): Schwarz-Rot entfällt, dafür Schwarz-Kirschrot und umgedreht Kirschrot-Schwarz. Wer Schwarz-Rot gewählt hatte, bekommt Schwarz-Kirschrot.
  const ERSETZT = { 'Schwarz-Rot': 'Schwarz-Kirschrot' };
  const thema = () => (document.documentElement.dataset.thema === 'hell' ? 'hell' : 'dunkel');
  const istVorlage = (n) => VORLAGEN.some(([v]) => v === n);

  /** Aktive Farben. Ist eine Vorlage gewählt, zählt ihr Farbsatz zum aktuellen Thema – nicht der gespeicherte (auch für Geräte mit altem Stand). */
  const lesen = () => {
    let w; try { w = JSON.parse(localStorage.getItem(SPEICHER) || '{}') || {}; } catch (e) { return {}; }
    const v = Object.keys(w).length && VORLAGEN.find(([n]) => n === name());
    return v ? Object.assign({}, v[1][thema()]) : w;
  };
  const speichern = (w) => { try { Object.keys(w).length ? localStorage.setItem(SPEICHER, JSON.stringify(w)) : localStorage.removeItem(SPEICHER); } catch (e) { /* privat */ } };
  const liste = () => { try { const l = JSON.parse(localStorage.getItem(LISTE) || '[]'); return Array.isArray(l) ? l.filter((x) => x && x.name && x.werte) : []; } catch (e) { return []; } };
  const listeSpeichern = (l) => { try { l.length ? localStorage.setItem(LISTE, JSON.stringify(l)) : localStorage.removeItem(LISTE); } catch (e) { /* privat */ } };
  const name = () => { try { return localStorage.getItem(NAME) || ''; } catch (e) { return ''; } };
  const nameSetzen = (n) => { try { n ? localStorage.setItem(NAME, n) : localStorage.removeItem(NAME); } catch (e) { /* privat */ } };
  if (ERSETZT[name()] && !liste().some((x) => x.name === name())) nameSetzen(ERSETZT[name()]);
  const escH = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ── Farbrechnung ──
  const rgb = (hex) => { const h = String(hex).replace('#', ''); const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0); };
  const hex = (r) => '#' + r.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
  const lum = (c) => { const [r, g, b] = rgb(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const kontrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mischen = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const HELL = '#f4f4f2', DUNKEL = '#141414';
  /** Am besten lesbare Schrift auf einem Hintergrund (schwarz-ähnlich oder weiß-ähnlich). */
  const schrift = (bg) => (kontrast(bg, DUNKEL) >= kontrast(bg, HELL) ? DUNKEL : HELL);
  /** Leise Schrift: Richtung Hintergrund gemischt, aber mindestens Kontrast 4.5. */
  const leise = (bg) => { const s = schrift(bg); for (let t = 0.38; t > 0; t -= 0.04) { const c = mischen(s, bg, t); if (kontrast(c, bg) >= 4.5) return c; } return s; };
  /** Akzentfarbe nur nehmen, wenn sie auf dem Hintergrund lesbar ist (≥ 3), sonst die automatische Schrift. */
  const akzent = (farbe, bg) => (kontrast(farbe, bg) >= 3 ? farbe : schrift(bg));
  const dunkler = (c, t) => mischen(c, '#000000', t);

  function aktuelleFarbe(feld) {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    const hell = document.documentElement.dataset.thema === 'hell';
    const std = { linie: hell ? '#2e7d32' : v('--gold'), aktiv: v('--gold'), inaktiv: hell ? '#ffffff' : '#17301a', karte: v('--flaeche'), grund: v('--grund'), stapel: lesen().karte || '#10261a' };
    const w = lesen()[feld] || std[feld] || '#000000';
    return /^#[0-9a-f]{6}$/i.test(w) ? w : /^#[0-9a-f]{3}$/i.test(w) ? hex(rgb(w)) : '#000000';
  }

  function css(w) {
    // [data-thema]: sonst gewinnen die hellen/dunklen Grundfarben in style.css (dort :root[data-thema="hell"] bzw. :not) gegen das Layout
    const WURZEL = ':root[data-thema]';
    const r = [];
    const s = (sel, regeln) => r.push(`${sel} { ${regeln} }`);
    // Alles unterhalb der Kopfzeile – .kopf und .ansicht-leiste bleiben unverändert
    if (w.grund) {
      const t = schrift(w.grund), l = leise(w.grund);
      s(WURZEL, `--grund: ${w.grund}; --grund-2: ${mischen(w.grund, t, 0.05)};`);
      s('html, body', `background: ${w.grund} !important;`);
      s('main, .fuss', `color: ${t};`);
      s('main > *:not(.karte), #seite > :not(.karte) > :is(h2, h3, p), .fuss, .fuss *', `color: ${t};`);
      s('.stand, #seite > .hinweis', `color: ${l} !important;`);
    }
    if (w.karte) {
      const t = schrift(w.karte), l = leise(w.karte), g = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#d5ae49';
      const rand = mischen(w.karte, t, 0.18);
      s(WURZEL, `--flaeche: ${w.karte};`);
      s('.karte, .menue, dialog, .tb-dialog, .fs-dialog, .tk, .mb-zelle, .pb-fortschritt',
        `--text: ${t}; --text-leise: ${l}; --rand: ${rand}; --grund-2: ${mischen(w.karte, t, 0.06)}; --gold: ${akzent(g, w.karte)}; --gold-hell: ${akzent(g, w.karte)}; --auf-gold: ${schrift(akzent(g, w.karte))}; color: ${t};`);
      s('.karte, .menue', `background: ${w.karte} !important;`);
      s('.karte h2, .karte h3', `color: ${akzent(w.linie || g, w.karte)} !important;`);
      s('.karte input, .karte select, .karte textarea', `color: ${t}; background: ${mischen(w.karte, t, 0.06)}; border-color: ${rand};`);
    }
    if (w.linie) {
      s(':root .karte, :root .karte:nth-of-type(even), :root .karte-update', `border-left-color: ${w.linie} !important; border-top-color: ${w.linie} !important;`);
      s(':root[data-thema="hell"] .karte, :root[data-thema="hell"] .karte:nth-of-type(even)', `border-top: 5px solid ${w.linie} !important; border-left-width: 1px;`);
      s(':root:not([data-thema="hell"]) .karte, :root:not([data-thema="hell"]) .karte:nth-of-type(even)', `border-left: 4px solid ${w.linie} !important;`);
      s('.navi', `border-top: 3px solid ${w.linie} !important;`);
      s('.wr-kopf, .wr-kopf-knopf, .umschalter', `border-color: ${w.linie} !important;`);
    }
    if (w.aktiv) {
      const t = schrift(w.aktiv);
      s('.navi a.aktiv, .knopf:not(.knopf-leise):not(.knopf-warn), .pb-knopf:not(.pb-knopf-leise), .chip.aktiv, .kader-knopf.aktiv, .lo-vorlage.aktiv, .fb-wahl input:checked + span, .umschalter button.aktiv, .reiter-leiste a.aktiv, .fs-filter button.aktiv, .wr-spalte.heute .wr-kopf, .wr-spalte.heute .wr-kopf-knopf',
        `background: ${w.aktiv} !important; color: ${t} !important; border-color: ${dunkler(w.aktiv, 0.25)} !important;`);
      s('.navi a.aktiv *, .knopf:not(.knopf-leise):not(.knopf-warn) *, .pb-knopf:not(.pb-knopf-leise) *', `color: ${t} !important;`);
      s('.st-punkte i.an', `background: ${t} !important;`);
    }
    if (w.inaktiv) {
      const t = schrift(w.inaktiv);
      s('.navi a:not(.aktiv), :root:not([data-thema="hell"]) .navi a:not(.aktiv), .knopf-leise, .pb-knopf-leise, .knopf-mini, .chip:not(.aktiv), .kader-knopf:not(.aktiv), .lo-vorlage:not(.aktiv), .fb-wahl input:not(:checked) + span, .umschalter button:not(.aktiv), .reiter-leiste a:not(.aktiv), .fs-filter button:not(.aktiv)',
        `background: ${w.inaktiv} !important; color: ${t} !important; border-color: ${mischen(w.inaktiv, t, 0.25)} !important;`);
      s('.navi a:not(.aktiv) *', `color: ${t} !important;`);
      s('.navi a:not(.aktiv) .st-punkte i', `background: ${mischen(w.inaktiv, t, 0.55)} !important;`);
    }
    const stapel = w.stapel || w.karte;
    if (stapel) {   // Kartenstapel beim Ziehen (untere Tasten und obere Reiter), deckend, damit nichts durchscheint
      const t = schrift(stapel), g = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#d5ae49', ak = akzent(w.linie || g, stapel), hell = t === DUNKEL;
      s(':root .sk-karte, :root .bw-karte', `color: ${t}; border-color: ${mischen(stapel, t, 0.28)}; background: linear-gradient(165deg, rgba(255,255,255,${hell ? '.5' : '.14'}), rgba(255,255,255,0) 40%, rgba(255,255,255,${hell ? '.3' : '.06'})), ${stapel};`);
      s(':root .sk-karte.vorne, :root .bw-karte', `border-color: ${ak};`);
      s(':root .sk-ikon, :root .sk-liste i.an, :root .bw-symbol, :root .bw-wer', `color: ${ak};`);
    }
    if (w.leiste) {   // nur Vorlagen: auch die grünen Vereinstöne an Leiste und Kartenrand ersetzen
      const rand = mischen(w.karte, schrift(w.karte), 0.18);
      s(WURZEL, `--rand: ${rand}; --glas-rand: ${rand};`);
      s(':root .navi, :root[data-thema] .navi', `background: ${w.leiste};`);
      s('body.mit-navi .fuss', `background: ${w.grund};`);
      s(':root .karte, :root .karte:nth-of-type(even)', `border-right-color: ${rand} !important; border-bottom-color: ${rand} !important;`);
    }
    return r.join('\n');
  }

  function anwenden() {
    const w = lesen();
    let st = document.getElementById('layoutStil');
    if (!st) { st = document.createElement('style'); st.id = 'layoutStil'; document.head.appendChild(st); }
    st.textContent = css(w);
    document.documentElement.classList.toggle('layout-eigen', Object.keys(w).length > 0);
  }

  /** Vorschau der Stapelkarten im Menü – man sieht sie sonst nur beim Ziehen. */
  const MUSTER = `<div class="lo-stapel" id="layoutStapel" aria-hidden="true"><span class="sk-karte"></span><span class="sk-karte"></span><span class="sk-karte vorne"><strong>Team</strong><span class="sk-liste"><i>Kader</i><i class="an">Trikot</i></span></span></div>`;

  function menueZeichnen() {
    const ziel = document.getElementById('layoutInhalt');
    if (!ziel) return;
    const w = lesen(), l = liste(), n = name(), verein = !Object.keys(w).length;
    const ungespeichert = !verein && !l.some((x) => x.name === n) && !istVorlage(n);
    const chip = (titel, an, extra) => `<span class="lo-chip${an ? ' aktiv' : ''}">${extra}</span>`;
    ziel.innerHTML = `<p class="hinweis klein">Die Kopfzeile bleibt gleich. Die Schrift passt sich automatisch an, damit sie gut lesbar bleibt.</p>
      <div class="lo-vorlagen" role="group" aria-label="Layouts">
        ${chip(VEREIN, verein, `<button type="button" class="lo-vorlage${verein ? ' aktiv' : ''}" data-layout-verein aria-pressed="${verein}">${VEREIN}</button>`)}
        ${VORLAGEN.map(([v, f], i) => chip(v, !verein && n === v, `<button type="button" class="lo-vorlage${!verein && n === v ? ' aktiv' : ''}" data-vorlage="${i}" aria-pressed="${!verein && n === v}"><i class="lo-muster" style="background:linear-gradient(135deg, ${f[thema()].aktiv} 50%, ${thema() === 'hell' ? f.hell.grund : f.dunkel.karte} 50%);border-color:${f[thema()].linie}"></i>${v}</button>`)).join('')}
        ${l.map((x, i) => chip(x.name, !verein && x.name === n, `<button type="button" class="lo-vorlage${!verein && x.name === n ? ' aktiv' : ''}" data-layout-wahl="${i}" aria-pressed="${!verein && x.name === n}">${escH(x.name)}</button><button type="button" class="lo-loeschen" data-layout-loeschen="${i}" aria-label="${escH(x.name)} löschen">×</button>`)).join('')}
        ${ungespeichert ? '<span class="lo-chip aktiv"><span class="lo-vorlage aktiv lo-entwurf">Eigenes (nicht gespeichert)</span></span>' : ''}
      </div>
      <p class="hinweis klein">${verein ? 'Vereinslayout – hell oder dunkel stellst du wie gewohnt unter „Darstellung“ ein. Vorlage wählen oder Farbe unten ändern = eigenes Layout.' : istVorlage(n) ? 'Vorlage „' + escH(n) + '“ – hell oder dunkel stellst du oben unter „Darstellung“ ein. Farbe ändern = eigenes Layout, das du unter einem Namen speichern kannst.' : 'Farben ändern und unter einem Namen speichern.'}</p>
      ${FELDER.map(([k, titel, info]) => `<div class="lo-zeile"><label for="lo-${k}"><strong>${titel}</strong><span>${info}</span></label>
        <span class="lo-wahl"><input type="color" id="lo-${k}" data-feld="${k}" value="${aktuelleFarbe(k)}">
        <button type="button" class="lo-zurueck" data-zurueck-feld="${k}" aria-label="${titel} zurücksetzen"${w[k] ? '' : ' hidden'}>↺</button></span></div>${k === 'stapel' ? MUSTER : ''}`).join('')}
      <form class="lo-speichern" id="layoutSpeichern"${verein ? ' hidden' : ''}>
        <label for="layoutName">Name für dein Layout</label>
        <input type="text" id="layoutName" maxlength="30" placeholder="z. B. Mein Grün" value="${istVorlage(n) ? '' : escH(n)}" required>
        <button type="submit" class="pb-knopf lo-speichern-knopf">Speichern</button></form>
      <p class="lo-meldung hinweis klein" role="status" aria-live="polite"></p>
      <button type="button" class="knopf knopf-leise knopf-klein" id="layoutReset"${verein ? ' hidden' : ''}>Zurück zum Vereinslayout</button>`;
    const meldung = (t) => { const m = ziel.querySelector('.lo-meldung'); if (m) m.textContent = t; };
    ziel.querySelectorAll('input[type=color]').forEach((i) => i.addEventListener('input', () => {
      const neu = lesen(), warVerein = !Object.keys(neu).length;
      const loesen = warVerein || istVorlage(name());
      // Name zuerst lösen: solange eine Vorlage gewählt ist, liest lesen() deren Farben statt der eigenen.
      if (loesen) nameSetzen('');
      neu[i.dataset.feld] = i.value; speichern(neu); anwenden();
      // Ein gespeichertes Layout bleibt gewählt (Name steht im Feld) – erst „Speichern“ überschreibt es.
      if (loesen) { menueZeichnen(); const f = document.getElementById('lo-' + i.dataset.feld); if (f) f.focus(); return; }
      const z = ziel.querySelector(`[data-zurueck-feld="${i.dataset.feld}"]`); if (z) z.hidden = false;
    }));
    ziel.querySelectorAll('[data-zurueck-feld]').forEach((b) => b.addEventListener('click', () => { const neu = lesen(); delete neu[b.dataset.zurueckFeld]; speichern(neu); if (!Object.keys(neu).length || istVorlage(name())) nameSetzen(''); anwenden(); menueZeichnen(); }));
    ziel.querySelector('[data-layout-verein]').addEventListener('click', () => { speichern({}); nameSetzen(''); anwenden(); menueZeichnen(); });
    ziel.querySelectorAll('[data-vorlage]').forEach((b) => b.addEventListener('click', () => {
      const [v, f] = VORLAGEN[Number(b.dataset.vorlage)]; speichern(Object.assign({}, f[thema()])); nameSetzen(v); anwenden(); menueZeichnen();
    }));
    ziel.querySelectorAll('[data-layout-wahl]').forEach((b) => b.addEventListener('click', () => {
      const x = liste()[Number(b.dataset.layoutWahl)]; if (!x) return;
      speichern(Object.assign({}, x.werte)); nameSetzen(x.name); anwenden(); menueZeichnen();
    }));
    ziel.querySelectorAll('[data-layout-loeschen]').forEach((b) => b.addEventListener('click', () => {
      const ll = liste(), x = ll[Number(b.dataset.layoutLoeschen)]; if (!x) return;
      if (!window.confirm(`Layout „${x.name}“ löschen?`)) return;
      ll.splice(Number(b.dataset.layoutLoeschen), 1); listeSpeichern(ll);
      if (name() === x.name) { speichern({}); nameSetzen(''); anwenden(); }
      menueZeichnen();
    }));
    document.getElementById('layoutSpeichern').addEventListener('submit', (e) => {
      e.preventDefault();
      const nm = document.getElementById('layoutName').value.trim().slice(0, 30);
      if (!nm) return;
      if (nm.toLowerCase() === VEREIN.toLowerCase() || VORLAGEN.some(([v]) => v.toLowerCase() === nm.toLowerCase())) { meldung('Diesen Namen hat schon das Vereinslayout – bitte einen anderen wählen.'); return; }
      const ll = liste(), i = ll.findIndex((x) => x.name.toLowerCase() === nm.toLowerCase()), werte = lesen();
      if (i >= 0) ll[i] = { name: ll[i].name, werte }; else ll.push({ name: nm, werte });
      listeSpeichern(ll); nameSetzen(i >= 0 ? ll[i].name : nm); menueZeichnen();
      meldung(i >= 0 ? `„${ll[i].name}“ aktualisiert.` : `„${nm}“ gespeichert.`);
    });
    document.getElementById('layoutReset').addEventListener('click', () => { speichern({}); nameSetzen(''); anwenden(); menueZeichnen(); });
  }

  anwenden();
  const d = document.getElementById('menueLayout');
  if (d) d.addEventListener('toggle', () => { if (d.open) menueZeichnen(); });
  // Thema (hell/dunkel) gewechselt → Standardwerte der Farbwähler neu lesen
  new MutationObserver(() => { anwenden(); if (d && d.open) menueZeichnen(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-thema'] });
  window.layoutHilfen = { schrift, kontrast, leise, css, VORLAGEN };   // für Tests
})();
