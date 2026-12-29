// Aufruf: [PORT=…] node tests/ui-zp.test.js . /tmp/shots [iphone|klein|pc] [Startansicht]
// 0.9.56 (Basti 22.12.): geht JEDE Anleitung aus jeder Ansicht heraus durch, so wie man es am Handy täte: dort hintippen, wohin der Finger zeigt.
// Bei jedem Handgriff wird geprüft: Stelle sichtbar, wirklich antippbar, nicht vom Fenster verdeckt; Fenster ganz im Bild und nicht über der unteren Leiste.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(Number(process.env.PORT) || 8816);
const URL0 = 'http://localhost:' + (process.env.PORT || 8816) + '/', API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler', 'admin'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'eltern', shop: true };
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'U13, U14', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name, status: 'geplant', grund: '', hinweis: '', meins: true,
  grundAnzeige: 'haupt', trainer: [{ funktion: 'Haupttrainer:in', name: OB.name }], assistenz: [], zusagen: { zu: ['A', 'B', 'C'], ab: ['D'] } }, extra || {});
const TERMINE = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['U13', 'U14'], auswahl: { kader: [], coTrainings: false }, trainerListe: [OB.name], mixed: { vorlagen: [{ training: 'Hobby Mixed', kader: ['1LL Mixed', '2LL Mixed'], halle: 'VSE' }], trainer: [], hallen: [], feiertage: {}, bis: iso(70) }, teamevent: { bis: iso(200) }, rueckblick: [],
  termine: [0, 1, 2, 3, 4, 5, 6].map((n) => T('t' + n, n)).concat([T('u0', 0, { beginn: '18:30', ende: '19:30', training: 'Minivolleys', kader: 'Minivolleys' })]) });
const NAMEN = ['September', 'Oktober', 'November', 'Dezember', 'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August'];
const jetzt = new Date(), saison = jetzt.getMonth() >= 8 ? jetzt.getFullYear() : jetzt.getFullYear() - 1;
const PRAE = { ok: true, saison: saison + '/' + String(saison + 1).slice(2), stand: new Date().toISOString(), summe: { stunden: '318:30', lohn: '4.047,50 €' },
  monate: NAMEN.map((n, i) => ({ nr: (i + 8) % 12 + 1, jahr: i < 4 ? saison : saison + 1, name: n, stunden: '10:30', einheiten: '5', trainingstage: '5', turniertage: '0', turnierbetrag: '0,00 €', lohn: '105,50 €', gesendet: i < 2, freigegeben: i < 1, ueberwiesen: i < 1, status: ['überwiesen', 'übermittelt'][i] || '', kader: [] })) };
const EING = { ok: true, stand: new Date().toISOString(), gruppen: ['Kleinfeld'], gesperrt: [], sondertage: [], freiTage: [],
  belege: [{ datum: saison + '-09-12', betrag: 23.5, text: 'Tape', url: '' }, { datum: saison + '-10-03', betrag: 40, text: 'Bälle', url: '' }] };
const VAR = [{ id: 'V1', gruppe: 'G2', name: 'Heim schwarz-gold', bild: 'B1', status: 'frei', vonName: 'X', grund: '' }, { id: 'V2', gruppe: 'G2', name: 'Auswärts weiß', bild: 'B2', status: 'frei', vonName: 'X', grund: '' }];
const TRIKOT = { ok: true, darfVerwalten: true, darfNummern: true, preis: 40, kaderAlle: ['U13', 'U14', '2LLD'], kaderAusgeblendet: [], pflicht: [], trainer: [], antraege: 0, sponsoren: [],
  gruppen: [{ id: 'G2', name: 'Kleinfeld', kader: ['U13', 'U14'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [], darfDesign: false, stimmen: { V1: 3, V2: 1 }, varianten: VAR,
    mitglieder: [{ id: 'M0002', name: 'Berger-Maximiliane Anna', kader: ['U13'], nummer: 7, ersatz: false, groesse: '', stimme: 'V1', bezahlt: 'bestand', kopf: { k: 'b'.repeat(24), n: 'Anni' } }, { id: 'M0003', name: 'Neu Nora', kader: ['U14'], nummer: 0, ersatz: false, groesse: '', stimme: '' }] }] };
const BILD = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/icon-192.png')).toString('base64');
const monate = PRAE.monate.map((m) => ({ jahr: m.jahr, monat: m.nr, key: m.jahr + '-' + m.nr, name: m.name }));
const K = (c, n, a) => ({ k: c.repeat(24), n, a });
let KOEPFE, WARTET, SOZ, aufrufe = [];
const TM = () => { const r = TERMINE(); r.termine[0].kannUmtragen = true; r.termine[0].zusagen = { zu: KOEPFE.filter((x) => x.a === 'zu').map((x) => x.n), ab: KOEPFE.filter((x) => x.a === 'ab').map((x) => x.n), koepfe: KOEPFE }; return r; };
const heim = [{ id: 'A', quelle: 'app', datum: iso(9), kader: ['U16 LK'], bezeichnung: 'Meisterschaft', ort: 'VS Eugendorf', beginn: '10:00', heim: true, live: {}, buffet: [] },
  { id: 'B', quelle: 'app', datum: iso(16), kader: ['2LLD'], bezeichnung: '', ort: 'MS Eugendorf', beginn: '', heim: true, live: {}, buffet: [{ id: 'B7', team: 'Kleinfeld' }] },
  { id: 'C', quelle: 'jk', datum: iso(20), kader: ['U13'], bezeichnung: '', ort: 'Seekirchen', beginn: '', heim: false, live: {}, buffet: [] }];
const VOR = () => ({ ok: true, jahr: jetzt.getFullYear(), monat: jetzt.getMonth() + 1, summe: 85, bisher: 20, einsatztage: 2, rechnungen: 1, warnungen: [], uebermittelbar: false, belege: [{ datum: '03.12.2026', betrag: 23.5, text: 'Tape' }],
  tage: [{ datum: iso(-3), gruppen: ['Kleinfeld 2:00'], turnier: '', stunden: 2, betrag: 20, fertig: true }, { datum: iso(3), gruppen: ['Kleinfeld 1:30', 'Leistungskader 2:00'], turnier: 'Turnier', stunden: 3.5, betrag: 65, fertig: false }] });
const ANTW0 = (a) => ({ ich: { ok: true, benutzer: OB }, termine: TM(), prae: Object.assign({}, PRAE, { bisher: { stunden: 61.5, lohn: 812.5, bis: iso(0) } }), praeVorschau: VOR(), news: { ok: true, news: [{ id: 'x', art: 'kaderneu', titel: 'Neu im Kader U13', text: 'Anna, Ben sind jetzt dabei.', datum: iso(0) }] }, bilder: { ok: true, bilder: {} },
  zusageSetzen: { ok: true, text: 'Anni: abgesagt (Krank). Im Protokoll vermerkt.' }, reaktivZuweisen: { ok: true, text: a.ablehnen ? 'Rita Rück bleibt inaktiv.' : 'Rita Rück ist jetzt in Kleinfeld.' },
  mitglieder: { ok: true, obmann: true, kaderListe: [{ name: 'Kleinfeld', anzahl: 3 }], mitglieder: [], kaderAlle: ['Kleinfeld', 'U18'], zahlungenOffen: [], reaktiviert: WARTET ? [{ id: 'M0080', zeile: 20, vorname: 'Rita', nachname: 'Rück', kader: [], kaderAlt: ['Kleinfeld'], am: iso(-1), wartet: true }] : [] },
  profil: { ok: true, name: OB.name, vorname: 'Sebastian', nachname: 'Ibertsberger', email: 'b@x.at', personKey: 'a'.repeat(24), spitzname: '', bild: '', sichtbar: 'vorstand', rollen: OB.rollen, spielt: ['Kleinfeld'], kader: ['Kleinfeld'], mitglied: true, id: 'M0001', weitere: [], social: SOZ, trikot: { betrag: 40 }, trikotInfo: { neu: false, nummer: 0, bezahlt: '', gruppen: [{ id: 'G2', name: 'Kleinfeld', von: 1, bis: 59 }] } },
  social: { ok: true, text: 'Gespeichert.', social: (a.links || []).map((u) => ({ p: /tiktok/.test(u) ? 'TikTok' : 'Instagram', url: u.replace(/\?.*/, '') })) },
  person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', vorname: 'Anna', nachname: 'Berger', kader: ['U13'], social: SOZ },
  events: { ok: true, heute: iso(0), buffetOrga: true, live: [], events: [{ art: 'heimspiel', datum: iso(9), beginn: '10:00', titel: 'Heimspiel U16 LK', ort: 'VS Eugendorf', live: {}, buffet: [], termin: 'T|x|U16 LK' }] },
  spieltage: { ok: true, spieltage: heim, darfEintragen: false, buffetOrga: true, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] }, team: { ok: true, gruppen: [] },
  buffet: { ok: true, orga: true, buffets: [], meinName: 'X', namen: ['X'], stand: new Date().toISOString(), kaderListe: ['Kleinfeld', 'U16 LK'], turniere: {}, vorlage: { dienste: '4x Aufbau', bring: '2x Kuchen' }, heimspiele: [{ datum: iso(9), anlass: 'Heimspiel U16 LK: Meisterschaft', halle: 'VSE' }] },
  obmann: { ok: true, stand: '', monate: [], trainer: [], budget: { stand: '', monate: [], gruppen: [], summe: {} } }, verteiler: { ok: true, verteiler: [{ kader: 'Kleinfeld', mitMail: 1, mitglieder: 1 }] }, terminExtras: { ok: true, chat: [], fahrten: [] },
  trainingsRegeln: { ok: true, trainings: [], offen: [], haupttrainer: true, zusageStandard: 'zu', standard: { frist: 24, spaet: 3 } } }[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], konten: [], buffet: [], termine: [], fehler: [] });
// Finanzen wie in ui-zg
const ANTW1 = (() => {
  const FNAMEN = ['Trainergehalt', 'Mitgliedsbeitrag', 'Sponsoren', 'Buffet-Heimspiele', 'Ausflüge / Events', 'Förderungen', 'Hallenmiete', 'Verband & Spielbetrieb', 'Material & Dressen', 'Turniere & Fahrten', 'Aus- & Fortbildung', 'Versicherung & Verwaltung', 'Spenden & Merch', 'Rücklagen'];
  const fmonate = ['Sep 26', 'Okt 26', 'Nov 26'].map((name, i) => ({ name, sollEin: i ? 0 : 23860, sollAus: 0, istEin: i ? 0 : 21350, istAus: 0 }));
  const leer = { sollEin: 0, sollAus: 0, istEin: 0, istAus: 0 };
  const B = (zeile, datum, bez, ein, aus, extras, notiz, beleg, roh) => ({ pruef: ich === OB ? 'p' + zeile : '', roh: roh || {}, zeile, datum, bez, ein, aus, extras: extras || [], notiz: notiz || '', beleg: beleg || '' });
  let buchungen = {}, offen = [], ich = OB;
  const FIN = () => ({ ok: true, stand: new Date().toISOString(), hinweis: '', kannDirekt: ich === OB, kannBeantragen: true, sheet: 'https://docs.google.com/spreadsheets/d/X/edit#gid=1',
    budget: { stand: '', gruppen: { kopf: ['Gruppe', 'SOLL Einnahmen', 'IST Einnahmen'], zeilen: FNAMEN.map((n) => [n, '0,00 €', '0,00 €']), summe: ['Summe Verein', '41.560,00 €', '21.350,00 €'] }, monate: { kopf: ['Monat', 'Trainergehalt'], zeilen: [['September 2026', '-400,00 €']], summe: null } },
    prae: [{ name: 'Bammer Philipp', jahr: 2026, monat: 11, status: 'freigegeben', summe: 300 }, { name: 'Ibertsberger Sebastian', jahr: 2026, monat: 10, status: 'überwiesen', summe: 557.5 }],
    gruppen: FNAMEN.map((n) => ({ gruppe: n, text: n === 'Sponsoren' ? 'Dauerhafte und einmalige Sponsoren. Einnahme mit Zahlungsdatum eintragen.' : '', monate: n === 'Mitgliedsbeitrag' ? fmonate : fmonate.map((m) => ({ ...leer, name: m.name })), summe: n === 'Mitgliedsbeitrag' ? { sollEin: 41560, sollAus: 0, istEin: 21350, istAus: 0 } : n === 'Trainergehalt' ? { sollEin: 0, sollAus: 19743.75, istEin: 0, istAus: 1155 } : leer,
      form: { bezeichnung: n === 'Sponsoren' ? 'Sponsor / Firma' : 'Bezeichnung', ein: true, aus: true, ausTeile: /Turniere/.test(n), notiz: true, felder: FELDER[n] || [] },
      buchungen: buchungen[n] || [], eintragen: !/Trainergehalt|Mitglieds/.test(n) })).concat([{ gruppe: 'Trainingscamp 2027', camp: true, text: '', monate: [], summe: null, buchungen: [], eintragen: true, stand: [{ name: 'Teilnehmer:innen', wert: 12 }, { name: 'Einnahmen erhalten', wert: 1200 }] }]) });
  const FELDER = { 'Sponsoren': [{ i: 2, name: 'Art', typ: 'wahl', optionen: ['dauerhaft', 'einmalig'], teil: false }, { i: 5, name: 'Kontakt', typ: 'text', optionen: [], teil: false }], 'Hallenmiete': [{ i: 6, name: 'bezahlt', typ: 'haken', optionen: [], teil: false }],
    'Turniere & Fahrten': [{ i: 2, name: 'Mannschaft', typ: 'text', optionen: [], teil: false }].concat(['Startgeld €', 'Fahrt €', 'Übernachtung €'].map((name, j) => ({ i: 3 + j, name, typ: 'zahl', optionen: [], teil: true }))) };
  return (a) => ({ ich: { ok: true, benutzer: ich }, finanzen: FIN(), antraege: { ok: true, liste: offen, kannStellen: true, kannEntscheiden: false, stand: new Date().toISOString() },
    kassaGruppen: { ok: true, gruppen: FNAMEN.slice(2).concat('Trainingscamp 2027').map((n) => ({ gruppe: n, bezeichnung: n === 'Sponsoren' ? 'Sponsor / Firma' : 'Bezeichnung', einnahmen: !/camp/.test(n), ausgaben: true, ausTeile: /Turniere/.test(n), felder: FELDER[n] || [] })) },
    kassaBuchung: { ok: true, text: 'Eingetragen.' }, kassaBuchungAendern: { ok: true, text: 'Eintrag geändert.' }, kassaBuchungLoeschen: { ok: true, text: 'Eintrag gelöscht.' }, antragStellen: { ok: true, id: 'A0009', text: 'Antrag A0009 gestellt.' }, mitgliedBezahlt: { ok: true, text: '1. Semester als bezahlt markiert.' },
    beitraegeOffen: { ok: true, kannAbhaken: true, summe: 140, stand: new Date().toISOString(), liste: [{ id: 'M0002', zeile: 12, name: 'Ida Iller', vorname: 'Ida', nachname: 'Iller', kader: 'Kleinfeld', posten: [{ text: '1. Semester (Sep–Feb)', betrag: 140, feld: 'sem1' }], offen: 140, hatEmail: true }] },
    campPlan: { ok: true, titel: 'Camp 2027', kannSchreiben: true, angemeldet: 0, wartet: 0, camp: { freigegeben: false, plaetze: 0, bis: '', von: '', tagBis: '', ort: '', kader: [], trainer: [], anKader: [], anTrainer: [], am: '', text: '' }, kaderListe: [{ name: 'U18', vorschlag: true, mail: [0, 1], ohne: [] }], trainerListe: ['Auer Michael'] },   // 0.9.88
    kassaCamp: { ok: true, freigegeben: true, plaetze: 40, eckdaten: { anzahlung: '100 €', rest: '250 €' }, kannSetzen: true, liste: [{ id: 'M1', name: 'Anna Berger', kader: 'U13', anzahlung: true, rest: false }], stand: new Date().toISOString() },
    trainergehalt: { ok: true, kannAendern: true, stand: new Date().toISOString(), rollen: [{ zeile: 4, rolle: 'Instruktor', stundensatz: 15, turniertag: 50 }], kader: [], trainer: null },
    praeFreigaben: { ok: true, liste: [], stand: new Date().toISOString() },
    obmann: { ok: true, stand: new Date().toISOString(), monate: [{ jahr: 2026, monat: 10, key: '2026-10' }, { jahr: 2026, monat: 11, key: '2026-11' }], trainer: [{ name: 'Ibertsberger Sebastian', zellen: { '2026-10': { status: 'überwiesen', summe: '557,50', am: '' }, '2026-11': { status: 'freigegeben', summe: '300,00', am: '' } } }], budget: { monate: [], gruppen: [] } }
  }[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], konten: [], buffet: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffets: [] });
})();
const K1 = 'f'.repeat(24);
const ANTW = (a) => {
  const mehr = {
    fan: { ok: true, selbst: true, heute: iso(0), kaderListe: ['U13'], lieblinge: ['U13'], name: 'Sebastian', von: 'Sebastian', folgt: [{ id: 'x', name: 'Sebastian', kader: ['U13'], erste: true }], spieltage: [{ datum: iso(3), beginn: '10:00', kader: ['U13'], bezeichnung: 'Turnier', ort: 'VS Eugendorf', heim: true, live: {} }] },   // 0.9.63
    termine: Object.assign(TM(), { kannAlles: true }),
    profil: Object.assign({}, ANTW0({ aktion: 'profil' }), { weitere: [], kindQrIds: ['M0001'] }),
    fanListe: { ok: true, kannAendern: true, liste: [{ n: 'f0001', name: 'Oma', k: K1, von: OB.name, status: 'aktiv' }] }, fanStatus: { ok: true },
    instagram: { ok: true, konto: 'usc_eugendorf_volleyball', beitraege: [], liste: [] },
    kassa: { ok: true, kannUeberweisen: true, monate, stand: new Date().toISOString(), trainer: [], budget: { stand: '', gruppen: { kopf: ['Gruppe'], zeilen: [], summe: [] }, monate: { kopf: ['Monat'], zeilen: [], summe: [] } } },
    trikot: a.ansicht === 'spieler' ? { ok: true, sponsoren: [], preis: 40, karten: [{ id: 'M0001', vorname: 'Sebastian', gruppen: [{ id: 'G2', name: 'Kleinfeld', von: 1, bis: 39, groessen: ['128'], belegt: [3], nummer: 7, varianten: VAR, stimme: '', groesse: '' }] }] } : TRIKOT,
    saisonplan: { ok: true, darf: true, saison: { jahr: 2027, kurz: '27/28', lang: '2027/28', vor: '26/27', woche: '2027-09-13' }, bloecke: [], trainer: [], rollen: [], hallen: [], hinweise: [], stand: new Date().toISOString() },
    sperren: { ok: true, sperren: [], jahreskalender: [], hallen: ['VSE', 'MSE', 'VSK'], stand: new Date().toISOString() },
    jkHallen: { ok: true, monat: iso(0).slice(0, 7), tage: [], hallen: ['VSE'], freigaben: [], stand: new Date().toISOString() }, eingaben: EING, anwesenheit: { ok: true, kaderListe: [], kader: '', stand: new Date().toISOString() }, kindQr: { ok: true, link: 'https://x.at/#k=1', gueltigBis: new Date(Date.now() + 864e5).toISOString() },
    ferienplan: { ok: true, darf: true, stand: new Date().toISOString(), ferien: [{ name: 'Weihnachtsferien', von: iso(1), bis: iso(14), feiertage: { [iso(2)]: 'Christtag' } }],
      vorlagen: [{ training: 'Ferientraining KF', kader: 'U13, U14', haupt: OB.name, ort: 'VS Eugendorf', halle: 'VSE', farbe: '#7CB342' }], termine: [], andere: [], sperren: [], hallen: [{ halle: 'VSE', name: 'VS Eugendorf' }], trainer: [OB.name] },
    spieltage: { ok: true, spieltage: heim, darfEintragen: true, buffetOrga: true, kaderWahl: ['U13'], auswahl: { kader: ['U13'], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: ['VS Eugendorf'] }
  };
  mehr.termine.termine.forEach((t) => { t.kannZusagen = true; t.meineAntwort = ''; t.kannUmtragen = true; t.zusagen = { zu: ['Anni', 'Ben'], ab: ['Dora'], koepfe: KOEPFE }; t.kannErsatz = true; t.kannBearbeiten = true; });
  if (mehr[a.aktion]) return mehr[a.aktion];
  const r = ANTW1(a); return Object.keys(r).length > 14 && r.fehler ? ANTW0(a) : r;
};

const GERAETE = { iphone: devices['iPhone 13'], klein: { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, pc: { viewport: { width: 1280, height: 800 } } };

/** Was zeigt die Tour gerade – und stimmt die Lage? */
const lage = (page) => page.evaluate(() => {
  if (!tour) return { ende: true };
  const b = document.querySelector('#tourBlase'), hand = document.querySelector('#tourHand'), s = tour.thema.tour[tour.i], art = tour.art;
  if (!art || art === 'laedt' || b.hidden || tour.pause) return { warten: true };
  const br = b.getBoundingClientRect(), n = document.querySelector('#navi').getBoundingClientRect(), W = innerWidth, H = innerHeight, el = tour.el;
  const x = { art, i: tour.i, klick: !!s.klick, bis: !!s.bis, text: b.querySelector('p:not(.tour-kopf)').textContent, probleme: [] };
  if (br.left < 0 || br.top < 0 || br.right > W + 1 || br.bottom > H + 1) x.probleme.push('Fenster ragt aus dem Bild ' + [br.left, br.top, br.right, br.bottom].map(Math.round));
  if (!document.querySelector('dialog[open]') && document.querySelector('#menue').hidden && br.bottom > n.top + 1 && br.top < n.bottom) x.probleme.push('Fenster über der unteren Leiste');
  if (el) {
    const t = tourTipp(el); x.tipp = t; x.sel = el.id || el.className || el.tagName;
    if (t.x > br.left && t.x < br.right && t.y > br.top && t.y < br.bottom) x.probleme.push('Fenster verdeckt die Stelle');
    const o = document.elementFromPoint(t.x, t.y);
    if (!o || !(el.contains(o) || o.contains(el))) x.probleme.push('Stelle nicht antippbar: ' + (o ? o.id || o.className || o.tagName : 'außerhalb'));
    const h = hand.getBoundingClientRect();
    if (hand.hidden) x.probleme.push('kein Finger'); else if (Math.abs(h.left + 20 - t.x) > 34 || Math.abs(h.top + 2 - t.y) > 20) x.probleme.push('Finger daneben ' + Math.round(h.left + 20 - t.x) + '/' + Math.round(h.top + 2 - t.y));
    if (!hand.hidden && h.bottom > br.top + 14 && h.top + 14 < br.bottom && h.right > br.left && h.left < br.right) x.probleme.push('Finger liegt auf dem Text');
  }
  return x;
});

async function durchgehen(page, id, handy, bild) {
  await page.evaluate(() => { location.hash = '#hilfe'; }); await page.waitForSelector('.tut-kapitel');
  await page.evaluate((x) => tourStarten(x), id);
  const probleme = [], weg = []; let tipps = 0, alt = '', bis = Date.now() + 40000, gleich = 0;
  while (Date.now() < bis) {
    let l = await lage(page);
    if (l.ende) return { probleme, weg, tipps };
    if (l.warten) { await page.waitForTimeout(60); continue; }
    await page.waitForTimeout(260);   // Ring und Finger gleiten 0,2 s
    let m = await lage(page); for (let n = 0; n < 3 && (m.probleme || []).length; n++) { await page.waitForTimeout(250); m = await lage(page); }   // Seite rückt beim Laden noch
    if (m.ende || m.warten || m.text !== l.text) continue; l = m;
    const k = l.art + l.i + l.text;
    if (k === alt && ++gleich > 4) { probleme.push('kommt nicht weiter: ' + l.text); return { probleme, weg, tipps }; }
    if (k !== alt) { gleich = 0; weg.push((l.art === 'weg' ? '→ ' : l.art === 'fehlt' ? '✗ ' : '• ') + l.text); l.probleme.forEach((x) => probleme.push(`Schritt ${l.i + 1} (${l.sel}): ${x}`)); if (bild) await bild(weg.length); }
    alt = k;
    if (l.art === 'fehlt') { probleme.push(`Schritt ${l.i + 1}: nichts zu sehen`); await page.click('#tourBlase [data-tour=weiter]'); continue; }
    if (l.art === 'weg' || l.klick) { tipps++; if (handy) await page.touchscreen.tap(l.tipp.x, l.tipp.y); else await page.mouse.click(l.tipp.x, l.tipp.y);
      const wahl = /Wähl hier „(.+?)“/.exec(await page.textContent('#tourBlase').catch(() => ''));   // 0.9.86: Auswahlfeld im Fanshop, die Liste zeichnet das Handy selbst
      if (wahl) await page.selectOption('#shopWahl', { label: wahl[1] });
      await page.waitForTimeout(450); continue; }
    if (l.bis) { tipps++; await page.mouse.move(l.tipp.x, l.tipp.y); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up(); await page.waitForTimeout(300); continue; }
    await page.click('#tourBlase [data-tour=weiter]', { timeout: 3000 }).catch((e) => probleme.push('Weiter nicht antippbar: ' + String(e.message).slice(0, 300)));
  }
  probleme.push('Zeit abgelaufen'); return { probleme, weg, tipps };
}

(async () => {
  const browser = await chromium.launch(), nurGeraet = process.argv[4], nurAnsicht = process.argv[5], nurTour = process.argv[6];
  for (const geraet of Object.keys(GERAETE).filter((g) => !nurGeraet || g === nurGeraet)) for (const start of ['fan', 'spieler', 'trainer', 'obmann', 'kassier'].filter((v) => !nurAnsicht || v === nurAnsicht)) {
    KOEPFE = [K('b', 'Anni', 'zu'), K('c', 'Ben', 'zu'), K('d', 'Cleo', 'zu'), K('e', 'Dora', 'ab')]; WARTET = false; SOZ = [];
    const ctx = await browser.newContext({ ...GERAETE[geraet], serviceWorkers: 'block' });
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
      { 'usce.tutorial.start': 'test', 'usce.wer': 'eltern', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': start, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de' });
    const page = await ctx.newPage(), fehler = [], offen = [];
    page.on('pageerror', (e) => fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n')[1]));
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ANTW(JSON.parse(r.request().postData()))) }));
    await page.goto(URL0 + '#hilfe'); await page.waitForSelector('.tut-kapitel');
    const touren = (await page.evaluate(() => THEMEN.filter((t) => t.tour).map((t) => t.id))).filter((x) => !nurTour || x === nurTour);
    for (const id of touren) {
      await page.evaluate((v) => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', v); localStorage.removeItem('usce.terminsicht'); appZeigen(benutzer); }, start);
      const r = await durchgehen(page, id, geraet !== 'pc', nurTour ? (n) => page.screenshot({ path: `${OUT}/zp-${geraet}-${start}-${id}-${n}.png` }) : null);
      ok(!r.probleme.length, `${geraet}/${start}: ${id} (${r.tipps} Tipps) ${r.probleme.join(' | ')}`);
      if (nurTour || process.env.WEG) console.log('    ' + r.weg.join('\n    '));
      if (await page.evaluate(() => { const x = !!document.querySelector('#tourBlase') || !!document.querySelector('dialog[open]'); if (typeof tourEnde === 'function') tourEnde(); return x; })) { ok(false, `${geraet}/${start}: ${id} räumt nicht auf`); await page.reload(); await page.waitForSelector('#seite'); }
    }
    ok(!fehler.length, `${geraet}/${start}: keine Skriptfehler ${fehler.slice(0, 3).join(' / ')}`);
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.message); process.exit(1); });
