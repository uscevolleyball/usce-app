// Aufruf: node tests/ui-zb.test.js . /tmp/shots  (0.9.40: Anwesenheit – Tipp auf Person zeigt Verlauf mit Absagegrund)
//
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8794);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true };
const SP = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };
const tr = [{ funktion: 'Haupttrainer:in', name: OB.name }];
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, assistenz: [] }, extra || {});
let durchgefuehrt = false, regelnOffen = false;
const regelnAntwort = () => ({ ok: true, trainings: [{ training: 'Kleinfeld', kader: ['Kleinfeld'], haupt: [OB.name], regel: regelnOffen ? { min: 4, max: 0, frist: 24, spaet: 3 } : { min: 4, grund: true }, vorschlagGrund: true }],
  offen: regelnOffen ? ['Kleinfeld'] : [], standard: { frist: 24, spaet: 3 } });
const termine = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], auswahl: { kader: [], coTrainings: false },
  trainerListe: [OB.name],
  rueckblick: [T('x', -1, durchgefuehrt ? { vergangen: true, grund: 'Durchgeführt (nachgetragen)' } : { vergangen: true, status: 'entfällt', grund: 'App (Mindestteilnehmer)', kannDurchfuehren: true })],
  termine: [0, 1, 2, 3, 4, 5, 6].map((n) => T('t' + n, n, { beginn: '15:00', ende: '16:30', zusagen: { zu: ['A', 'B', 'C'], ab: ['D'] } })).concat([T('u0', 0, { beginn: '17:00', ende: '19:00', training: 'Minivolleys', kader: 'Minivolleys' })]) });

async function seite(browser, opt, b, init) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript(init || (() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); }));
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  const aufrufe = [];
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, async r => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'terminDurchgefuehrt') durchgefuehrt = true;
    if (a.aktion === 'profilBild') await new Promise((res) => setTimeout(res, 1500));
    const antw = { ich: { ok: true, benutzer: b }, termine: termine(), news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
      mitglieder: { ok: true, obmann: false, kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }], stand: '', kader: a.kader || undefined,
        mitglieder: a.kader ? [{ vorname: 'Anna', nachname: 'Berger', jahrgang: '2014', kader: ['Kleinfeld'], kopf: { k: 'b'.repeat(24), n: 'Anni' } }, { vorname: 'Ben', nachname: 'Huber', jahrgang: '2013', kader: ['Kleinfeld'], kopf: null }] : undefined },
      trainingsRegelSpeichern: { ok: true, text: 'Gespeichert.' }, einladungen: { ok: true, kaderListe: ['Kleinfeld'], personen: [] }, probeListe: { ok: true, kaderListe: ['Kleinfeld'], liste: [] },
      person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', stufe: 'trainer', vorname: 'Anna', nachname: 'Berger', kader: ['Kleinfeld'] },
      spieltage: { ok: true, spieltage: [{ id: 'S0000', quelle: 'app', datum: iso(-20), kader: ['Kleinfeld'], bezeichnung: 'Turnier Hallein', ort: 'Hallein', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }, { id: 'S0001', quelle: 'app', datum: iso(5), kader: ['Kleinfeld'], bezeichnung: 'Turnier Seekirchen', ort: 'BG Seekirchen', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }], darfEintragen: false, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] },
      anwesenheit: a.kader ? { ok: true, obmann: false, kader: a.kader, kaderListe: [{ name: 'U18 T1', anzahl: 2 }], stand: new Date().toISOString(), seit: '2026-09-01', trainings: 3, turniere: 0, letztesTraining: iso(-1), letztesTurnier: '',
        personen: [{ name: 'Emma Radauer', tr: [1, 1, 1, 0], tu: [0, 0, 0, 0], kopf: null, verlauf: [{ d: iso(-1), b: '18:00', f: 'tr', n: '2LLD', a: 0, g: '', s: false }, { d: iso(-3), b: '18:00', f: 'tr', n: '2LLD', a: 1, g: 'Krank: Fieber', s: false }, { d: iso(-5), b: '18:00', f: 'tr', n: '2LLD', a: 2, g: 'Schule / Arbeit: Schularbeit', s: true }] },
          { name: 'Isabell Bubnik', tr: [0, 0, 0, 3], tu: [0, 0, 0, 0], kopf: null, verlauf: [] }] } : { ok: true, obmann: false, kaderListe: [{ name: 'U18 T1', anzahl: 2 }], stand: '' },
      trainingsRegeln: regelnAntwort(), events: { ok: true, heute: iso(0), events: [], live: [] },
      profil: { ok: true, name: b.name, email: b.email, rollen: b.rollen, spielt: b.spielt, vorname: 'Anna', nachname: 'Berger', id: 'M0001', mitglied: true, kader: ['Kleinfeld'], personKey: 'a'.repeat(24), weitere: [], trikot: { betrag: 40 }, trikotInfo: { bezahlt: 'bestand', nummer: 7 } },
      team: { ok: true, gruppen: [] }, extras: { ok: true, fahrten: [], chat: [] }, terminExtras: { ok: true, fahrten: [], chat: [] },
      terminDurchgefuehrt: { ok: true, text: 'Termin als durchgeführt eingetragen.' },
      profilBild: { ok: true, text: 'Profilbild gespeichert.' } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8794/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  return { ctx, page, fehler, aufrufe };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const { ctx, page, fehler } = await seite(browser, opt, OB);
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); localStorage.setItem('usce.anwKader', 'U18 T1'); });
    await page.goto('http://localhost:8794/#anwesenheit'); await page.reload();
    await page.waitForSelector('.anw-zeile');
    ok(await page.$eval('.anw-zeile .anw-verlauf', (v) => v.hidden), name + ': Verlauf zunächst zu');
    await page.click('.anw-zeile .anw-name');
    ok(await page.$eval('.anw-zeile', (z) => z.getAttribute('aria-expanded') === 'true' && !z.querySelector('.anw-verlauf').hidden), name + ': Tipp öffnet den Verlauf');
    const zeilen = await page.$$eval('.anw-zeile .anw-verlauf li', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    ok(zeilen.length === 3 && /zugesagt/.test(zeilen[0]) && /Krank: Fieber/.test(zeilen[1]) && /Schularbeit/.test(zeilen[2]) && /spät/.test(zeilen[2]), name + ': Termine mit Absagegrund (' + zeilen.join(' | ') + ')');
    ok(await page.$eval('.anw-liste', (l) => { const r = l.getBoundingClientRect(); return [...l.querySelectorAll('.anw-pfeil')].every((p) => p.getBoundingClientRect().right <= r.right + 0.5); }), name + ': Pfeil nicht abgeschnitten');
    await (await page.$('.anw-liste')).screenshot({ path: `${OUT}/${name}-anw-verlauf.png` });
    await page.click('.anw-zeile .anw-name');
    ok(await page.$eval('.anw-zeile .anw-verlauf', (v) => v.hidden), name + ': zweiter Tipp schließt');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.message); process.exitCode = 1; srv.close(); });
