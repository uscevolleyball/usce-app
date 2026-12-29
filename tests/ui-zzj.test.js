// Aufruf: node tests/ui-zzj.test.js .  (0.9.105 Ladezeiten: App-Update lädt nur Geändertes, Terminliste rasch gezeichnet und Sprünge genau, keine Links auf gesperrte Seiten)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(process.argv[2]), PORT = Number(process.env.PORT) || 8841;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const API = 'https://script.google.com/macros/s/TEST/exec';
let neu = false, geladen = [];   // neu: Server liefert eine neue Version (sw.js und style.css geändert)
const srv = http.createServer((q, r) => {   // wie GitHub Pages: ETag und 10 Minuten HTTP-Cache
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let d = fs.readFileSync(f);
  if (p === '/config.js') d = Buffer.from(`window.USCE_CONFIG={apiUrl:'${API}'};`);
  if (neu && p === '/sw.js') d = Buffer.from(d.toString().replace(/usce-app-v\d+/, 'usce-app-v9999'));
  if (neu && p === '/style.css') d = Buffer.from(d + '\n/* neue Fassung */');
  const etag = '"' + crypto.createHash('md5').update(d).digest('hex') + '"', kopf = { ETag: etag, 'Cache-Control': 'max-age=600', 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' };
  if (q.headers['if-none-match'] === etag) { r.writeHead(304, kopf); return r.end(); }
  geladen.push({ p, n: d.length }); r.writeHead(200, kopf); r.end(d);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Trainer Toni', vorname: 'Toni', email: 't@x.at', rollen: ['trainer', 'obmann', 'kassier'], kader: [], spielt: [], hatTrainerdatei: true, wer: 'kind' };
const T = (d, j) => ({ id: `t${d}_${j}`, datum: iso(d), beginn: (15 + j) + ':00', ende: (16 + j) + ':30', training: 'Kader ' + j, kader: 'U1' + j, ort: 'MS Eugendorf', haupt: OB.name, leitung: OB.name, gefuehrtVon: '', zweit: '', status: 'geplant', grund: '', hinweis: '',
  meins: true, grundAnzeige: 'haupt', meineFunktion: 'Haupttrainer:in', trainer: [{ funktion: 'Haupttrainer:in', name: OB.name }], assistenz: [] });
const TERMINE = []; for (let d = 1; d < 70; d++) for (let j = 0; j < 1 + d % 4; j++) TERMINE.push(T(d, j));   // Tage verschieden hoch
const HEIM = { ok: true, heute: iso(0), events: [{ art: 'heimspiel', termin: 'T|x|U16 LK', titel: 'Heimspiel U16', datum: iso(6), ort: 'Eugendorf' }] };
const antwort = (a) => ({ ich: { ok: true, benutzer: OB }, news: { ok: true, news: [{ id: 'n1', art: 'absage', termin: 't1_0', titel: 'Training abgesagt', datum: iso(1), text: '' }] }, events: HEIM,
  termine: { ok: true, stand: new Date().toISOString(), von: iso(0), bis: a.saison ? '2099-01-01' : iso(70), saison: !!a.saison, ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [], coTrainings: false }, trainerListe: [], rueckblick: [], termine: TERMINE },
  terminExtras: { ok: true, chat: [], fahrten: [] },
  kassa: { ok: true, saison: '2026/27', monate: [], trainer: [], personen: [], budget: [], stand: new Date().toISOString() }, kassaBank: { ok: true, liste: [], personen: [{ name: 'Trainer Toni' }], stand: new Date().toISOString() },
}[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], fehler: [] });
async function seite(browser, ansicht, sw, hash) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: sw });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); }, { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt',
    'usce.ansicht': ansicht, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de' });
  const page = await ctx.newPage(); page.fehler = []; page.on('pageerror', (e) => page.fehler.push(e.stack.split('\n').slice(0, 3).join(' ')));
  await page.route(API, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(antwort(JSON.parse(r.request().postData()))) }));
  await page.goto(`http://localhost:${PORT}/${hash}`); await page.waitForSelector('#navi a'); return page;
}
(async () => {
  const browser = await chromium.launch();
  // 1. Update der App: nur geänderte Dateien laufen über die Leitung, die neue Fassung kommt trotz HTTP-Cache an
  let p = await seite(browser, 'trainer', 'allow', '#start');
  await p.waitForFunction(async () => (await caches.keys()).some((k) => /^usce-app-v/.test(k)) && !!(await navigator.serviceWorker.ready).active);
  const kb = () => Math.round(geladen.reduce((s, x) => s + x.n, 0) / 1024), erst = kb();
  geladen = []; neu = true;
  await p.evaluate(async () => { (await navigator.serviceWorker.getRegistration()).update(); }).catch(() => {});
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(250); if (await p.evaluate(async () => { const c = await caches.keys(); return c.includes('usce-app-v9999') && !!(await (await caches.open('usce-app-v9999')).match('./vendor/jsqr/jsQR.js')); }).catch(() => false)) break; }
  await p.waitForTimeout(500);
  const namen = [...new Set(geladen.map((x) => x.p))].sort();
  ok(namen.join() === '/style.css,/sw.js', `Update lädt nur Geändertes: ${namen.join(', ')} (${kb()} KB statt ${erst} KB beim ersten Mal)`);
  ok(await p.evaluate(async () => /neue Fassung/.test(await (await (await caches.open('usce-app-v9999')).match('./style.css')).text())), 'neue Fassung liegt im Gerät');
  ok(await p.evaluate(async () => (await (await caches.open('usce-app-v9999')).keys()).length) >= 20, 'neuer Speicher ist vollständig');
  await p.context().close(); neu = false;

  // 2. Terminliste: beginnt „rasch“, ist gleich danach vollständig ausgelegt; Sprünge treffen den Tag genau, auch sofort nach dem Öffnen
  p = await seite(browser, 'trainer', 'block', '#start'); await p.waitForTimeout(1500);
  await p.evaluate(() => { location.hash = '#termine'; }); await p.waitForSelector('[data-sicht=liste]'); await p.evaluate(() => document.querySelector('[data-sicht=liste]').click()); await p.waitForSelector('#termineListe .tk-tag');
  const lage = (d) => p.evaluate((d) => { const t = document.querySelector(`#termineListe [data-tag="${d}"]`).getBoundingClientRect().top, z = document.getElementById('zeitstrahl').getBoundingClientRect().bottom; return Math.round(t - z); }, d);
  ok(await p.evaluate(() => document.getElementById('termineListe').classList.contains('rasch')), 'erstes Zeichnen: rasch');
  await p.evaluate((d) => { springeZu(d); }, iso(40)); await p.waitForTimeout(700);
  ok(Math.abs(await lage(iso(40)) - 8) <= 2, 'Sprung sofort nach dem Öffnen trifft den Tag: ' + await lage(iso(40)));
  ok(!(await p.evaluate(() => document.getElementById('termineListe').classList.contains('rasch'))), 'danach ganz ausgelegt');
  // Termin öffnen und zurück: gleiche Stelle
  const y = await p.evaluate(() => scrollY); await p.evaluate((d) => document.querySelector(`#termineListe [data-tag="${d}"] a`).click(), iso(41)); await p.waitForSelector('[data-zurueck]'); await p.click('[data-zurueck]'); await p.waitForSelector('#termineListe .tk-tag'); await p.waitForTimeout(300);
  const y2 = await p.evaluate(() => scrollY); ok(Math.abs(y2 - y) <= 2, `zurück aus dem Termin: gleiche Stelle (${y} und ${y2})`);
  // Ohne Sprung: nach kurzer Zeit gleiche Höhe wie ganz ausgelegt
  await p.evaluate(() => { location.hash = '#start'; }); await p.waitForTimeout(300); await p.evaluate(() => { window.scrollTo(0, 0); location.hash = '#termine'; }); await p.click('[data-sicht=liste]'); await p.waitForTimeout(1200);
  ok(!(await p.evaluate(() => document.querySelector('#termineListe.rasch'))), 'nach gut einer halben Sekunde ganz ausgelegt');
  ok(!p.fehler.length, 'keine JS-Fehler ' + p.fehler.join()); await p.context().close();

  // 3. Kassier hat keine Terminseite: Titel ohne Link; Trainer:innen haben ihn
  for (const [an, soll] of [['kassier', 0], ['trainer', 1]]) {
    p = await seite(browser, an, 'block', '#events'); await p.waitForSelector('.ev-eintrag');
    ok(await p.$$eval('.ev-eintrag a[href^="#termine/"]', (l) => l.length) === soll, `${an}: Heimspiel ${soll ? 'mit' : 'ohne'} Link zum Termin`);
    await p.evaluate(() => { location.hash = '#start'; }); await p.waitForSelector('.news-eintrag');
    ok(await p.$$eval('.news-eintrag a[href^="#termine/"]', (l) => l.length) === soll, `${an}: News ${soll ? 'mit' : 'ohne'} Link zum Termin`);
    ok(!p.fehler.length, an + ': keine JS-Fehler ' + p.fehler.join());
    await p.context().close();
  }
  // 4. Reiter zusammengelegt: vier in der Kassa, Beleg und Buffet hinter Umschaltern, jede Adresse bleibt
  const leiste = (q) => q.$$eval('#unterLeiste [data-unter]', (l) => l.map((k) => k.dataset.unter + (k.classList.contains('aktiv') ? '*' : '')).join());
  const gehe = async (q, h) => { await q.evaluate((x) => { location.hash = '#' + x; }, h); await q.waitForTimeout(250); };
  p = await seite(browser, 'kassier', 'block', '#kassa');
  ok(await p.$eval('#navi [data-stapel=kassa]', (a) => a.dataset.mitglieder) === 'kassa,kassa-budget,kassa-belege,kassa-camp', 'Kassier: vier Reiter');
  for (const [h, soll] of [['kassa', 'kassa*,kassa-antraege,kassa-bank'], ['kassa-bank', 'kassa,kassa-antraege,kassa-bank*'], ['kassa/antraege', 'kassa,kassa-antraege*,kassa-bank'], ['kassa-export', 'kassa-belege,kassa-export*'], ['kassa-budget', ''], ['kassa-camp', '']]) { await gehe(p, h); ok(await leiste(p) === soll, `Kassier #${h}: ${await leiste(p) || 'kein Umschalter'}`); }
  await gehe(p, 'kassa-belege'); await p.click('[data-unter=kassa-export]'); await p.waitForSelector('#formExport'); ok(await p.evaluate(() => location.hash === '#kassa-export' && document.documentElement.scrollWidth <= innerWidth), 'Kassier: Umschalter führt zum Export');
  if (process.argv[3]) { await gehe(p, 'kassa-bank'); await p.screenshot({ path: process.argv[3] + '/zzj-kassier.png' }); } await p.context().close();
  p = await seite(browser, 'trainer', 'block', '#beleg'); await p.waitForSelector('#formBeleg');
  ok(await leiste(p) === 'eingaben,beleg*' && await p.$eval('#navi a.aktiv', (a) => a.dataset.mitglieder) === 'prae,eingaben', 'Trainer: Beleg im Reiter „Sondertrainings & Beleg“ (Abrechnung)');
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '/zzj-trainer.png' });
  const ab = await p.$$eval('#navi .st-sub', (l) => l.filter((x) => x.scrollHeight > x.clientHeight + 1).map((x) => x.textContent)); ok(!ab.length, 'untere Leiste: kein Name abgeschnitten ' + ab.join());
  await p.click('[data-unter=eingaben]'); await p.waitForSelector('#formSonder'); ok(!(await p.$('#formBeleg')), 'Trainer: Umschalter führt zu den Sondertrainings');
  await gehe(p, 'spieltage'); ok(await leiste(p) === '', 'Trainer ohne Buffet-Aufgabe: Spieltage ohne Umschalter');
  await p.evaluate(() => { benutzer.rollen.push('buffet'); }); await gehe(p, 'buffet'); ok(await leiste(p) === 'spieltage,buffet*', 'mit Buffet-Aufgabe: Umschalter bei Spieltage'); await p.context().close();

  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
