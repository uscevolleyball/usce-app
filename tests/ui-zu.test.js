// Aufruf: node tests/ui-zu.test.js .  (0.9.62: Start vom Gerät ohne Warten auf das Netz, Emblem nur bei Änderung laden,
// App-Update kommt weiterhin an, „Daten neu laden“ liest bei Obmann/Vorstand auch am Server neu)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(process.argv[2] || '.'), PORT = Number(process.env.PORT) || 8871;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const API = `http://localhost:${PORT}/api`, URL0 = `http://localhost:${PORT}/usce-app/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const S = { log: [], api: [], haengt: false, ersatz: {}, benutzer: null };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/api') {
    let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => {
      const a = JSON.parse(t || '{}'); S.api.push(a.aktion);
      const x = a.aktion === 'ich' ? { ok: true, benutzer: S.benutzer } : a.aktion === 'neuLesen' ? { ok: true } : a.aktion === 'news' ? { ok: true, news: [], punkte: [] }
        : a.aktion === 'termine' ? { ok: true, termine: [], rueckblick: [], von: '2026-12-23', bis: '2027-03-03', sperren: [], ferien: [], kaderListe: [], trainerListe: [] } : { ok: false, fehler: 'EINGABE', text: 'Test' };
      r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(x));
    }); return;
  }
  p = p.replace(/^\/usce-app/, ''); if (p.endsWith('/')) p += 'index.html';
  if (S.haengt) { S.log.push({ p, code: 0 }); return; }   // Netz „hängt“: nie eine Antwort
  const f = path.join(ROOT, p);
  let b = S.ersatz[p] || (p === '/config.js' ? Buffer.from(`window.USCE_CONFIG={apiUrl:'${API}'};`) : fs.existsSync(f) ? fs.readFileSync(f) : null);
  if (!b) { S.log.push({ p, code: 404 }); r.writeHead(404); return r.end(); }
  const etag = '"' + crypto.createHash('md5').update(b).digest('hex') + '"', kopf = { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream', ETag: etag, 'Cache-Control': 'max-age=600' };
  if (q.headers['if-none-match'] === etag) { S.log.push({ p, code: 304 }); r.writeHead(304, kopf); return r.end(); }
  S.log.push({ p, code: 200 }); r.writeHead(200, kopf); r.end(b);
}).listen(PORT);
const emblem = () => S.log.filter((x) => x.p === '/emblem/aktuell.png').map((x) => x.code);
const breit = (page) => page.evaluate(() => { const i = document.querySelector('.emblem'); return i.complete && i.classList.contains('emblem-frei') ? i.naturalWidth : 0; });

(async () => {
  const browser = await chromium.launch();
  const start = async (rollen, sw) => {
    S.benutzer = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen, kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind' };
    const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: sw ? 'allow' : 'block' });
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
      { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.ansicht': rollen[0], 'usce.token': 'T', 'usce.benutzer': JSON.stringify(S.benutzer), 'usce.mitgliedFrage': 'nein' });
    return ctx;
  };

  // ── Start und Emblem ──
  const ctx = await start(['spieler'], true), fehler = [];
  let page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message));
  await page.goto(URL0); await page.waitForSelector('#navi:not([hidden])');
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(() => navigator.serviceWorker.controller);
  ok(emblem().filter((c) => c === 200).length === 1, 'erster Besuch: Emblem einmal geladen ' + emblem());
  await page.waitForFunction(() => document.querySelector('.emblem').classList.contains('emblem-frei'));
  await page.close();
  page = await ctx.newPage(); await page.goto(URL0); await page.waitForTimeout(4000);   // einmal über den Service Worker
  await page.close();

  S.log = []; page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message));
  await page.goto(URL0); await page.waitForTimeout(4000);
  ok(await breit(page) > 0 && String(emblem()) === '304', 'weiterer Start: Emblem aus dem Gerät, nur eine Nachfrage (304) ' + emblem());
  ok(!S.log.some((x) => /index\.html|app\.js/.test(x.p)), 'weiterer Start: Seite und Programm ohne Netz ' + S.log.map((x) => x.p + ' ' + x.code));

  // neues Saisonemblem, App kommt wieder in den Vordergrund
  const alt = await page.evaluate(() => document.querySelector('.emblem').src);
  S.ersatz['/emblem/aktuell.png'] = fs.readFileSync(path.join(ROOT, 'icons/icon-192.png')); S.log = [];
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(800);
  ok(await breit(page) === 192 && await page.evaluate(() => document.querySelector('.emblem').src) !== alt, 'neues Emblem erscheint ohne Neustart ' + await breit(page));
  await page.close(); page = await ctx.newPage(); await page.goto(URL0);
  await page.waitForFunction(() => document.querySelector('.emblem').classList.contains('emblem-frei'));
  ok(await breit(page) === 192, 'neues Emblem bleibt beim nächsten Start');
  await page.close();

  // Netz hängt: die App steht trotzdem sofort da
  S.haengt = true; page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message));
  const t0 = Date.now(); await page.goto(URL0, { waitUntil: 'commit' }); await page.waitForSelector('#navi:not([hidden])', { timeout: 5000 }).catch(() => {});
  ok(await page.isVisible('#navi') && Date.now() - t0 < 3000, 'hängendes Netz: App offen nach ' + (Date.now() - t0) + ' ms');
  await page.close(); S.haengt = false;

  // Link mit Zusatz (Einladung, Termin) öffnet ebenfalls die App; andere Dateien bleiben sie selbst
  page = await ctx.newPage(); await page.goto(URL0 + '?x=1#termine'); await page.waitForSelector('#navi:not([hidden])');
  ok(await page.evaluate(() => location.search + location.hash) === '?x=1#termine', 'Link mit Zusatz öffnet die App');
  await page.close(); page = await ctx.newPage(); const r = await page.goto(URL0 + 'manifest.webmanifest').catch(() => null);
  ok(!r || !/text\/html/.test(r.headers()['content-type']), 'andere Datei wird nicht durch die App ersetzt'); await page.close();

  // App-Update: neue Version auf dem Server → sofort alte Version, danach von selbst die neue
  const neu = (f, a, b) => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), n = s.replace(a, b); if (n === s) throw new Error('Ersatz ' + f); S.ersatz['/' + f] = Buffer.from(n); };
  neu('sw.js', /usce-app-v\d+/, 'usce-app-v9999'); neu('app.js', /APP_VERSION = '[^']+'/, "APP_VERSION = '9.9.9'"); neu('index.html', '<body', '<body data-probe="neu"');
  S.log = []; page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message)); await page.goto(URL0);
  await page.waitForFunction(() => document.getElementById('version').textContent === '9.9.9', null, { timeout: 15000 }).catch(() => {});
  ok(await page.evaluate(() => document.getElementById('version').textContent + document.body.dataset.probe) === '9.9.9neu', 'App-Update kommt von selbst an (Seite und Programm gemeinsam)');
  await page.waitForTimeout(3500);
  ok(await breit(page) === 192 && !emblem().includes(200), 'Emblem bleibt beim App-Update am Gerät ' + emblem());
  ok(!fehler.length, 'keine Skriptfehler ' + fehler.join(' | '));
  await ctx.close(); S.ersatz = {};

  // ── Daten neu laden ──
  for (const [rollen, soll] of [[['obmann'], true], [['spieler'], false], [['vorstand'], true]]) {
    const c = await start(rollen, false); page = await c.newPage(); await page.goto(URL0 + '#termine'); await page.waitForSelector('#navi:not([hidden])'); await page.waitForTimeout(1200);
    S.api = []; await page.click('#menueKnopf'); await page.click('#knopfNeuLaden'); await page.waitForTimeout(700);
    const i = S.api.indexOf('neuLesen');
    ok(soll ? i >= 0 && S.api.slice(i + 1).length > 0 : i < 0 && S.api.includes('termine'), rollen[0] + ': Daten neu laden → ' + S.api.join(', '));
    await c.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER:', e); process.exit(1); });
