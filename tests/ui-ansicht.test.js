// Aufruf: node tests/ui-ansicht.test.js . /tmp/shots  (braucht Playwright)
// Termine als Liste, Kalenderwoche und Monat
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8769);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const BEN = { name: 'Trainer Tom', vorname: 'Tom', email: 't@x.at', rollen: ['trainer'], kader: [], hatTrainerdatei: true };
const h = new Date(); h.setHours(0, 0, 0, 0);
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const plus = n => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
const termin = (n, id, beginn, training, status = 'geplant', grund = '') => ({ id, datum: iso(plus(n)), tag: 'x', beginn, ende: '20:00', training, kader: training, ort: 'VS Eugendorf', halle: 'VSE',
  haupt: 'Trainer Tom', status, grund, hinweis: '', trainer: [{ funktion: 'Haupttrainer:in', name: 'Trainer Tom' }], meins: true, grundAnzeige: 'haupt', meineFunktion: 'Haupttrainer:in',
  kannAbsagen: status === 'geplant', kannZuruecknehmen: false });
const TERMINE = [termin(0, 'a', '18:00', 'Kleinfeld'), termin(0, 'b', '19:30', 'U18'), termin(2, 'c', '17:00', 'U15', 'abgesagt', 'krank'),
  termin(9, 'd', '18:00', 'Kleinfeld'), termin(40, 'e', '18:00', 'Kleinfeld'), termin(65, 'f', '18:00', 'Kleinfeld')];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  let tage = null;
  await page.addInitScript(([b]) => { localStorage.setItem('usce.token', 'T'.repeat(64)); localStorage.setItem('usce.benutzer', b); }, [JSON.stringify(BEN)]);
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, r => {
    const a = JSON.parse(r.request().postData());
    if (a.aktion === 'termine') tage = a.tage;
    const antw = a.aktion === 'ich' ? { ok: true, benutzer: BEN }
      : a.aktion === 'termine' ? { ok: true, von: iso(h), bis: iso(plus(69)), termine: TERMINE, sperren: [{ datum: iso(plus(9)), halle: 'VSE', von: '', bis: '', grund: 'Feier' }],
        ferien: [{ name: 'Weihnachtsferien', von: iso(plus(5)), bis: iso(plus(7)) }], kaderListe: [], auswahl: { kader: [], coTrainings: false }, trainerListe: [], rueckblick: [] }
      : { ok: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
  });
  await page.goto('http://localhost:8769/#termine');
  await page.waitForSelector('#terminAnsicht');
  ok(tage === 70, 'Termine für 10 Wochen angefragt (' + tage + ')');
  ok(await page.getAttribute('#terminAnsicht', 'data-modus') === 'liste' && (await page.$$('#terminAnsicht .termin')).length === 6, 'Standard: Liste wie bisher');

  await page.click('[data-ta-modus=woche]');
  ok(await page.getAttribute('#terminAnsicht', 'data-modus') === 'woche', 'Woche gewählt');
  const kopf = await page.textContent('.ta-kopf strong');
  ok(/^KW \d+ · /.test(kopf), 'Wochenkopf mit KW: ' + kopf);
  ok((await page.$$('.ta-wtag')).length === 7, '7 Tage in der Woche');
  ok(await page.isDisabled('[data-ta-nav="woche-1"]'), 'vor dem geladenen Zeitraum kein Zurück');
  await page.screenshot({ path: `${OUT}/ansicht-woche.png`, fullPage: true });
  await page.click(`.ta-wtag[data-ta-tag="${iso(h)}"]`);
  ok((await page.textContent('.ta-detail-titel')).includes(h.getDate() + '.') && (await page.$$('#taDetail .termin')).length === 2, 'Tag gewählt: nur dessen Trainings');
  await page.click('.ta-link[data-ta-tag=""]');
  ok(!(await page.$('.ta-detail-titel')), 'zurück zur ganzen Woche');
  await page.click('[data-ta-nav="woche+1"]');
  ok((await page.textContent('.ta-kopf strong')) !== kopf, 'nächste Woche');

  await page.click('[data-ta-modus=monat]');
  const n = (await page.$$('.ta-mtag')).length;
  ok(n % 7 === 0 && n >= 28, 'Monatsgitter in ganzen Wochen (' + n + ')');
  const heuteFeld = `.ta-mtag[data-ta-tag="${iso(h)}"]`;
  ok((await page.$$(heuteFeld + ' .ta-punkte i')).length === 2, 'heute: 2 Punkte');
  ok(await page.$eval(heuteFeld, e => e.classList.contains('ta-heute')), 'heute markiert');
  if (plus(2).getMonth() === h.getMonth()) ok(!!(await page.$(`.ta-mtag[data-ta-tag="${iso(plus(2))}"] .ta-punkte i.ta-faellt`)), 'abgesagt rot');
  if (plus(9).getMonth() === h.getMonth()) ok(!!(await page.$(`.ta-mtag[data-ta-tag="${iso(plus(9))}"] .ta-sperre-mark`)), 'Sperre markiert');
  await page.click(heuteFeld);
  ok((await page.$$('#taDetail .termin')).length === 2, 'Tag im Monat zeigt Details');
  await page.screenshot({ path: `${OUT}/ansicht-monat.png`, fullPage: true });
  await page.click('[data-ta-nav="monat+1"]');
  ok(!(await page.$('#taDetail')), 'nächster Monat ohne Tagesauswahl');

  await page.reload();
  await page.waitForSelector('#terminAnsicht');
  ok(await page.getAttribute('#terminAnsicht', 'data-modus') === 'monat', 'Ansicht bleibt am Gerät gespeichert');
  await page.evaluate(() => document.documentElement.setAttribute('data-thema', 'hell'));
  await page.screenshot({ path: `${OUT}/ansicht-monat-hell.png` });
  ok(!fehler.length, 'keine Skriptfehler ' + fehler.join(' | '));
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exitCode = 1; srv.close(); });
