// USCE Vereinsapp – Die Ansicht Obmann in zwei Bereichen (0.9.123, Basti 27.12.)
// Beim Wechsel auf „Obmann“ fliegen zwei Karten aus dem Wort heraus: oben Nachwuchs und Damen (Philipp), unten Mixed und Hobby (Basti).
// Antippen zoomt die Karte groß, dahinter öffnet sich der Bereich. PRAE und Finanzen bleiben im ersten Bereich, nur die Mitgliedsbeiträge
// von Mixed und Hobby stehen im zweiten. Ist noch kein Bereich gewählt, sieht der Obmann wie bisher alles.
// Welcher Kader wohin gehört, sagt mgBereichVon (mitglieder.js). Am Server: appBereichPasst_ in Verein.gs.
'use strict';

const BEREICH_WAHL = 'usce.obmannBereich', BEREICH_NAMEN = 'usce.daten.bereichnamen', BEREICH_KADER = 'usce.daten.bereichkader';
const BEREICHE = {
  damen: { titel: 'Nachwuchs und Damen', text: 'Anfänger, Minivolleys, Hobby Kids, Kleinfeld, KF+, U13, U14, U16, U18, U20, 3LLD, 2LLD, 1LLD' },
  mixed: { titel: 'Mixed und Hobby', text: '1LL Mixed, 2LL Mixed, Hobby Mixed, Hobby Kraiwiesen' }
};
/** Diese Seiten gibt es nur im ersten Bereich. Der Stapel Kalender (Termine, Spieltage samt Buffet und Streams, Hallen, Ferienplan) ist in beiden derselbe (Basti 27.12.). Ein Link dorthin wechselt von selbst hinüber (bereichZumLink). */
const BEREICH_NUR_DAMEN = ['finanzen', 'obmann', 'events', 'instagram', 'fin-camp'];

/** Offener Bereich 'damen' | 'mixed', oder '' außerhalb der Ansicht Obmann und solange nichts gewählt ist. Bei der Frage „Gibt es die Seite in dieser Ansicht?“ (ansichtProbe) zählt der Bereich nicht. */
function bereichAktiv(b) {
  const w = lesen(BEREICH_WAHL);
  return BEREICHE[w] && b && !ansichtProbe && ansicht(b) === 'obmann' ? w : '';
}

/** Gehört etwas mit diesen Kadern (Liste oder „U16, 2LLD“) in den Bereich? Ohne oder mit unbekanntem Kader in beide, dann geht nichts verloren. */
function bereichPasst(kader, bereich) {
  if (!bereich) return true;
  const l = (Array.isArray(kader) ? kader : String(kader || '').split(',')).map((k) => k.trim()).filter((k) => k && !/^kein\s+aktiver\s+kader$/i.test(k));
  return !l.length || l.some((k) => { const x = mgBereichVon(k); return x === 'mixed' ? bereich === 'mixed' : x === 'nachwuchs' || x === 'erwachsen' ? bereich === 'damen' : true; });
}
/** Was Philipp ungefiltert sieht (Terminanfragen, News, nächste Trainings auf Start, Anwesenheit, Trikot): nur im Bereich Mixed einschränken. */
function nurMixed(kader) { return bereichAktiv(benutzer) !== 'mixed' || bereichPasst(kader, 'mixed'); }

/** Läuft einmal beim Laden der App: blendet Seiten im Bereich Mixed aus. */
function bereicheEinrichten(seiten) {
  BEREICH_NUR_DAMEN.forEach((k) => { const alt = seiten[k].sichtbar; seiten[k].sichtbar = (b) => alt(b) && bereichAktiv(b) !== 'mixed'; });
  const titel = seiten['fin-beitrag'].titel;
  Object.defineProperty(seiten['fin-beitrag'], 'titel', { enumerable: true, get: () => (bereichAktiv(benutzer) === 'mixed' ? 'Beiträge' : titel) });
}

function bereichOeffnen(id) {
  const neu = bereichAktiv(benutzer) !== id;
  schreiben(BEREICH_WAHL, id);
  if (!neu) return;
  const seite = (location.hash || '').slice(1).split('/')[0];
  if (!SEITEN[seite] || !SEITEN[seite].sichtbar(benutzer)) history.replaceState(null, '', '#start');
  appZeigen(benutzer);
}

/** Link auf eine Seite, die es im Bereich Mixed nicht gibt, oder der Reminder „#fin-beitrag/mixed“ → true, wenn umgeschaltet wurde. */
function bereichZumLink(name) {
  if (name === 'fin-beitrag' && seitenZusatz === 'mixed') {
    history.replaceState(null, '', '#fin-beitrag'); finOffen.add('s:offen');
    if (bereichAktiv(benutzer) === 'mixed' || ansicht(benutzer) !== 'obmann') { seitenZusatz = ''; return false; }
    schreiben(BEREICH_WAHL, 'mixed'); appZeigen(benutzer); return true;
  }
  if (!location.hash || bereichAktiv(benutzer) !== 'mixed' || !SEITEN[name] || SEITEN[name].sichtbar(benutzer) || !seiteSichtbarIn(benutzer, name, 'obmann')) return false;
  schreiben(BEREICH_WAHL, 'damen'); appZeigen(benutzer);
  kurzMeldung(`Das gehört zum Bereich „${BEREICHE.damen.titel}“.`);
  return true;
}

/** Schmale Leiste über der Seite: welcher Bereich offen ist. Antippen holt die beiden Karten. */
function bereichLeiste(b) {
  let bar = $('bereichLeiste');
  if (!bar) { bar = document.createElement('div'); bar.id = 'bereichLeiste'; bar.className = 'bereich-leiste'; $('offlineHinweis').before(bar); }
  bar.hidden = ansicht(b) !== 'obmann';
  if (bar.hidden) return;
  const w = bereichAktiv(b);
  bar.innerHTML = `<button type="button" class="knopf-mini" id="bereichKnopf" aria-haspopup="dialog">${w ? `<span class="nur-vorlesen">Bereich </span>${esc(BEREICHE[w].titel)}` : 'Bereich wählen'}<span class="tr-pfeil">${ikon('pfeil', 16)}</span></button>`;
  $('bereichKnopf').addEventListener('click', () => bereichKarten());
}

// ── Wer betreut welchen Bereich? Aus der Einstellung unter Benachrichtigungen, gemerkt werden nur die Vornamen ──

function bereichNamenMerken(r) {
  const vorname = (mails) => r.obleute.filter((o) => mails.includes(o.email)).map((o) => o.name.split(' ').pop()).join(' und ');
  const von = (ids) => vorname(r.bereiche.filter((x) => ids.includes(x.id)).flatMap((x) => x.mails));
  const n = { damen: von(['nachwuchs', 'erwachsen']), mixed: von(['mixed']) };
  schreiben(BEREICH_NAMEN, JSON.stringify(n));
  return n;
}
async function bereichNamenLaden() {
  const alt = lesenJson(BEREICH_NAMEN);
  if (alt || !hatRolle(benutzer, 'obmann')) return alt || {};
  const r = await api('zustaendig', { token: lesen(SPEICHER.token) });
  return r.ok && r.bereiche ? bereichNamenMerken(r) : {};   // Vorstand, älteres Backend oder offline: Karten ohne Namen
}

// ── Kader von Nachwuchs und Damen für die obere Karte: so, wie sie in der Mitgliederliste stehen ──

/** Merkt die Kader aus der Antwort „mitglieder“, von den Jüngsten bis zur 1LLD. */
function bereichKaderMerken(r) {
  const l = (r.kaderListe || []).map((k) => k.name).filter((k) => ['nachwuchs', 'erwachsen'].includes(mgBereichVon(k)));
  const liga = (n) => (/^(\d)\s?LLD/i.exec(n) || [])[1] || 0;
  l.sort((p, q) => mgRang(p) - mgRang(q) || liga(q) - liga(p) || p.localeCompare(q, 'de', { numeric: true }));
  if (l.length) schreiben(BEREICH_KADER, JSON.stringify(l));
}
async function bereichKaderLaden() {
  if (!lesenJson(BEREICH_KADER) && benutzer) {
    const r = await api('mitglieder', { token: lesen(SPEICHER.token), alle: true, ansicht: 'obmann' });
    if (r.ok) bereichKaderMerken(r);
  }
  return bereichKaderText();
}
const bereichKaderText = () => (lesenJson(BEREICH_KADER) || []).join(', ') || BEREICHE.damen.text;

// ── Die beiden Karten ──

/** Warten, bis eine Bewegung fertig ist. Im Hintergrund hält der Browser Animationen an, darum zusätzlich mit Uhr. */
const bereichWarten = (a, ms) => Promise.race([a.finished.catch(() => {}), new Promise((f) => setTimeout(f, ms + 400))]);

function bereichKarten() {
  if (document.querySelector('.bw-dialog') || !benutzer) return;
  const jetzt = bereichAktiv(benutzer), d = document.createElement('dialog');
  d.className = 'bw-dialog'; d.setAttribute('aria-label', 'Bereich wählen');
  d.innerHTML = Object.keys(BEREICHE).map((k) => { const x = BEREICHE[k];
    return `<button type="button" class="bw-karte" data-bereich="${k}"${k === jetzt ? ' aria-current="true"' : ''}><span class="bw-innen">
      <span class="bw-symbol">${ikon('gruppe', 40)}</span><strong>${x.titel}</strong><span class="bw-wer"></span>
      <span class="bw-text">${esc(k === 'damen' ? bereichKaderText() : x.text)}</span></span></button>`; }).join('')
    + '<button type="button" class="bw-zu" aria-label="Schließen">✕</button>';
  document.body.appendChild(d);
  const karten = [...d.querySelectorAll('.bw-karte')], zu = d.querySelector('.bw-zu');
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !d.animate;
  const namen = (n) => karten.forEach((k) => { k.querySelector('.bw-wer').textContent = n[k.dataset.bereich] || ''; });
  namen(lesenJson(BEREICH_NAMEN) || {});
  bereichNamenLaden().then(namen);
  bereichKaderLaden().then((t) => { d.querySelector('[data-bereich="damen"] .bw-text').textContent = t; });
  d.showModal();
  /** Lage „im Wort Obmann“: Mitte und Größe des Worts, von der Karte aus gerechnet. Aus der Leiste geöffnet: von dort. */
  const imWort = (k) => {
    const wort = document.querySelector('#ansichtStapel [data-karte="obmann"] b') || document.querySelector('#ansichtLeiste [data-ansicht="obmann"]') || $('bereichKnopf');
    const w = wort ? wort.getBoundingClientRect() : { left: innerWidth / 2, top: 0, width: 80, height: 20 }, r = k.getBoundingClientRect();
    return `translate(${w.left + w.width / 2 - r.left - r.width / 2}px, ${w.top + w.height / 2 - r.top - r.height / 2}px) scale(${Math.max(.05, w.width / r.width)})`;
  };
  let laeuft = false;
  if (!ruhig) {
    d.classList.add('bw-auf');
    karten.forEach((k, i) => {
      const start = imWort(k);
      k.animate([{ transform: `${start} rotate(${i ? 10 : -10}deg)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }],
        { duration: 620, delay: i * 130, easing: 'cubic-bezier(.2, .9, .25, 1.08)', fill: 'backwards' });
    });
    zu.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 220, delay: 620, easing: 'ease-out', fill: 'backwards' });
  }
  const weg = () => { if (d.open) d.close(); d.remove(); };
  const schliessen = async () => {
    if (laeuft) return;
    laeuft = true;
    if (!ruhig) {
      d.classList.add('bw-ab'); zu.hidden = true;
      await Promise.all(karten.map((k) => bereichWarten(k.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .7 }, { transform: imWort(k), opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' }), 300)));
    }
    weg();
  };
  const oeffnen = async (k) => {
    if (laeuft) return;
    laeuft = true; zu.hidden = true;
    const id = k.dataset.bereich;
    if (!ruhig) {
      const r = k.getBoundingClientRect(), andere = karten.find((x) => x !== k);
      k.classList.add('bw-gross');
      andere.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.86)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      await bereichWarten(k.animate([{ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '30px' }, { left: 0, top: 0, width: innerWidth + 'px', height: innerHeight + 'px', borderRadius: 0 }],
        { duration: 460, easing: 'cubic-bezier(.5, 0, .15, 1)', fill: 'forwards' }), 460);
    }
    if (benutzer) bereichOeffnen(id);
    if (!ruhig) {
      d.classList.add('bw-ab');
      k.querySelector('.bw-innen').animate([{ transform: 'none' }, { transform: 'scale(1.18)' }], { duration: 300, easing: 'ease-out', fill: 'forwards' });
      await bereichWarten(k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out', fill: 'forwards' }), 300);
    }
    weg();
    if ($('ansichtStapel')) $('ansichtStapel').focus({ preventScroll: true });
  };
  karten.forEach((k) => k.addEventListener('click', () => oeffnen(k)));
  zu.addEventListener('click', schliessen);
  d.addEventListener('click', (e) => { if (e.target === d) schliessen(); });
  d.addEventListener('cancel', (e) => { e.preventDefault(); schliessen(); });
  d.addEventListener('close', () => d.remove());   // schließt der Browser selbst (zweimal „Zurück“), bleibt nichts liegen
}

// ── Reiter Mitglieder ──

/** Antwort der Aktion „mitglieder“ für den offenen Bereich. rest = wartende Bestätigungen, die nur im anderen Bereich stehen. */
function bereichMitglieder(r) {
  const w = r.obmann ? bereichAktiv(benutzer) : '';
  if (!w) return r;
  let rest = 0;
  const alle = r.mitglieder || [], vonId = (id) => (alle.find((m) => m.id === id) || {}).kader;
  const teil = (l, kader, zaehlt) => { const x = (l || []).filter((y) => bereichPasst(kader(y), w)); if (zaehlt) rest += (l || []).length - x.length; return x; };
  /** Mehrere Personen in einem Eintrag: Hat eine davon keinen Kader, gehört er in beide Bereiche. */
  const zusammen = (l) => (l.some((k) => !(k || []).length) ? [] : l.flat());
  const neu = Object.assign({}, r, { kaderListe: teil(r.kaderListe, (k) => [k.name]), mitglieder: r.mitglieder && teil(alle, (m) => m.kader),
    reaktiviert: teil(r.reaktiviert, (x) => ((x.kader || []).length ? x.kader : x.kaderAlt), true), anmeldungen: teil(r.anmeldungen, (x) => x.kader, true), zahlungenOffen: teil(r.zahlungenOffen, (x) => x.kader, true),
    elternAnfragen: teil(r.elternAnfragen, (x) => zusammen((x.vorschlaege || []).map((v) => v.kader)), true), shopAnfragen: teil(r.shopAnfragen, (x) => zusammen((x.kinder || []).map((k) => k.kader || vonId(k.id))), true) });
  neu.rest = rest;
  return neu;
}
function bereichRestHtml(r) {
  if (!r.rest) return '';
  const anderer = bereichAktiv(benutzer) === 'mixed' ? 'damen' : 'mixed';
  return `<p class="hinweis klein bereich-rest">Im Bereich „${BEREICHE[anderer].titel}“ ${r.rest === 1 ? 'wartet noch 1 Bestätigung' : `warten noch ${r.rest} Bestätigungen`}. <button type="button" class="knopf-mini" data-anderer-bereich="${anderer}">Ansehen</button></p>`;
}

/** Reiter Trikot im Bereich Mixed: nur dessen Gruppen und Bestätigungen. Sponsoren, neue Gruppen und „Ohne Trikot-Gruppe“ blendet style.css aus. */
function bereichTrikot(r, ziel) {
  const w = bereichAktiv(benutzer);
  ziel.dataset.bereich = w;
  // Spielt jemand bei Damen und Mixed, zählt für die Bestätigung das Team des Trikots, nicht jeder Kader der Person.
  const kader = (x) => { const g = r.gruppen.find((y) => y.id === x.gruppe), l = g ? g.kader.filter((k) => (x.kader || []).includes(k)) : []; return l.length ? l : x.kader; };
  return w !== 'mixed' ? r : Object.assign({}, r, { gruppen: r.gruppen.filter((g) => bereichPasst(g.kader, w)), bestaetigen: r.bestaetigen && r.bestaetigen.filter((x) => bereichPasst(kader(x), w)) });
}

// ── Mitgliedsbeiträge: Philipp sieht die offenen Beiträge von Mixed und Hobby als Liste und kann erinnern ──

const beitragKader = (x) => String(x.kader || '').split(',').map((k) => k.trim()).filter(Boolean);
/** liste = alle offenen Beiträge, r = Antwort „beitraegeOffen“. Leer, wenn der Server den Reminder noch nicht kennt (ältere Version). */
function beitragMixedKarte(liste, r) {
  if (bereichAktiv(benutzer) !== 'damen') return '';
  const l = liste.filter((x) => beitragKader(x).some((k) => mgBereichVon(k) === 'mixed')), wer = (lesenJson(BEREICH_NAMEN) || {}).mixed || 'den zuständigen Obmann', s = r.reminder;
  if (!l.length) return finKlapp('s:mixed', 'gruppe', BEREICHE.mixed.titel, 'nichts offen', '<p class="hinweis">Alle fälligen Beiträge sind abgehakt.</p>', { id: 'beitragMixed' });
  const zeit = s && new Date(s.am), stand = s ? `Zuletzt erinnert ${s.heute ? 'heute' : 'am ' + zeit.toLocaleDateString('de-AT')} um ${s.am.slice(11, 16)}.` : '';
  return finKlapp('s:mixed', 'gruppe', BEREICHE.mixed.titel, `${mgZahl(l.length)} · ${esc(euro(l.reduce((p, x) => p + x.offen, 0)))} offen`, `
    ${'reminder' in r && r.kannAbhaken ? `<form id="formReminder" class="formular"><button type="submit" class="pb-knopf"${s && s.heute ? ' disabled' : ''}>${ikon('glocke', 18)}<span>${esc(wer)} erinnern</span></button>
      <p class="hinweis klein">Schickt eine Nachricht aufs Handy, höchstens einmal am Tag. ${stand}</p><p class="meldung" role="status" aria-live="polite"></p></form>` : ''}
    <ul class="bm-liste">${l.map((x) => `<li><span>${esc(x.name)}<small>${esc(beitragKader(x).join(', '))}</small></span><strong>${esc(euro(x.offen))}</strong></li>`).join('')}</ul>`, { id: 'beitragMixed' });
}
function beitragReminderBinden(r, neuZeichnen) {
  const f = $('formReminder');
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = await schreibAnfrage(f, 'beitragReminder', {});
    if (!a.ok) return;
    r.reminder = a.reminder; cacheVerwerfen('beitraegeoffen');
    neuZeichnen(); kurzMeldung(a.text);
  });
}
