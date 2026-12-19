// Aufruf: node tests/ui-zm.test.js . /tmp/shots  (0.9.45: offenes Menü scrollt selbst, Seite dahinter gesperrt – iOS-Fehler 19.12.)
//
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8796);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); localStorage.setItem('usce.sprache', 'de'); });
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', (e) => fehler.push(e.message + ' @ ' + (String(e.stack).split('\n')[1] || '').trim()));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => {
    const a = JSON.parse(r.request().postData());
    const antw = { ich: { ok: true, benutzer: OB }, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
      termine: { ok: true, stand: new Date().toISOString(), termine: [], rueckblick: [], ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [], coTrainings: false } } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8796/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, OB);
  await page.goto('http://localhost:8796/#start'); await page.reload(); await warte(2500);
  // Lange Seite, damit dahinter etwas zu scrollen wäre
  await page.evaluate(() => { const d = document.createElement('div'); d.style.height = '3000px'; d.id = 'testLang'; document.body.appendChild(d); window.scrollTo(0, 200); });
  const cdp = await ctx.newCDPSession(page);
  const wisch = async (x, y1, x2, y2) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y1 }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (x2 - x) * i / 10, y: y1 + (y2 - y1) * i / 10 }] }); await warte(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await warte(400);
  };
  const lage = () => page.evaluate(() => ({ y: window.scrollY, m: document.getElementById('menue').scrollTop, hash: location.hash }));

  // Kontrolle: ohne Menü scrollt die Seite beim Wischen
  let a = await lage(); await wisch(200, 500, 200, 300); let b = await lage();
  ok(b.y > a.y, `ohne Menü scrollt die Seite (${a.y} → ${b.y})`);

  await page.evaluate(() => window.scrollTo(0, 200)); await warte(100);
  await page.tap('#menueKnopf'); await warte(200);
  ok(await page.isVisible('#menue'), 'Menü offen');
  ok(await page.evaluate(() => document.documentElement.classList.contains('menue-offen') && getComputedStyle(document.body).overflowY === 'hidden'), 'Seite dahinter gesperrt (overflow hidden)');
  const box = await page.locator('#menue').boundingBox();
  const vh = page.viewportSize().height;
  ok(box.y + box.height <= vh, `Menü passt in den sichtbaren Bereich (${Math.round(box.y + box.height)} ≤ ${vh})`);
  ok(await page.evaluate(() => { const m = document.getElementById('menue'); return m.scrollHeight > m.clientHeight; }), 'Menü ist länger als der Platz → muss selbst scrollen');

  // Im Menü nach oben wischen: Menü scrollt, Seite nicht
  a = await lage(); await wisch(box.x + box.width / 2, box.y + box.height - 40, box.x + box.width / 2, box.y + 60); b = await lage();
  ok(b.m > a.m, `Menü scrollt selbst (${a.m} → ${b.m})`);
  ok(b.y === a.y, `Seite dahinter bleibt stehen (${a.y} → ${b.y})`);
  await page.screenshot({ path: path.join(OUT, 'menue-gescrollt.png') });

  // Weiter über das Ende hinaus wischen: nichts geht an die Seite
  a = await lage(); await wisch(box.x + box.width / 2, box.y + box.height - 40, box.x + box.width / 2, box.y + 40); b = await lage();
  ok(b.y === a.y, 'am Menü-Ende: Seite bleibt stehen');
  // Am Anfang nach unten wischen
  await page.evaluate(() => { document.getElementById('menue').scrollTop = 0; }); await warte(50);
  a = await lage(); await wisch(box.x + box.width / 2, box.y + 60, box.x + box.width / 2, box.y + box.height - 40); b = await lage();
  ok(b.y === a.y, 'am Menü-Anfang: Seite bleibt stehen');

  // Auf dem abgedunkelten Hintergrund (links neben dem Menü) wischen: weder Scrollen noch Reiterwechsel
  a = await lage(); await wisch(20, 500, 20, 250); b = await lage();
  ok(b.y === a.y, 'Hintergrund senkrecht: Seite bleibt stehen');
  a = await lage(); await wisch(30, 450, 380, 450); b = await lage();
  ok(b.hash === a.hash && b.y === a.y, `Hintergrund waagrecht: kein Reiterwechsel (${a.hash} → ${b.hash})`);
  ok(await page.isVisible('#menue'), 'Menü bleibt beim Wischen offen');

  // Schließen (Tipp auf den Hintergrund): Sperre weg, Seite scrollt wieder
  await page.tap('#menueHintergrund', { position: { x: 15, y: 400 } }); await warte(200);
  ok(await page.evaluate(() => !document.documentElement.classList.contains('menue-offen')), 'Menü zu: Sperre aufgehoben');
  a = await lage(); await wisch(200, 500, 200, 300); b = await lage();
  ok(b.y > a.y, `nach dem Schließen scrollt die Seite wieder (${a.y} → ${b.y})`);
  ok(fehler.length === 0, 'keine Skriptfehler' + (fehler.length ? ': ' + fehler.join(' | ') : ''));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exitCode = 1; srv.close(); });
