// Aufruf: node tests/ui-n.test.js . /tmp/shots  (0.9.9: Tab-Leiste als Tastatur, seitlich ziehbar, gleich breite Tasten)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8778);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler', 'kassier', 'admin', 'buffet'], kader: [], spielt: ['Hobby Kraiwiesn'], hatTrainerdatei: true };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); localStorage.setItem('usce.stapel.obmann.finanzen', 'gehalt'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.stack));
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData());
      const antw = a.aktion === 'ich' ? { ok: true, benutzer: B } : { ok: true, termine: [], news: [], buffets: [], kaderListe: [], rollen: [], trainer: { kopf: [], zeilen: [] }, kader: [], stand: new Date().toISOString() };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto('http://localhost:8778/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.ansicht', 'obmann'); localStorage.setItem('usce.mitgliedFrage', '1'); }, B);
    await page.reload();
    await page.waitForSelector('#navi a', { timeout: 8000 });
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const n = document.getElementById('navi'), as = [...n.querySelectorAll('a')];
      const r = as.map(a => a.getBoundingClientRect());
      return { anzahl: as.length, breiten: r.map(x => Math.round(x.width)), voll: as.every(a => { const s = a.querySelector('span'); return s.scrollWidth <= s.clientWidth + 1; }),
        ueberlapp: r.some((x, i) => i && x.left < r[i - 1].right - 0.5), sw: n.scrollWidth, cw: n.clientWidth, texte: as.map(a => a.textContent) };
    });
    console.log(name, JSON.stringify(m));
    ok(m.anzahl >= 4, `${name}: ${m.anzahl} Reiter`);
    ok(new Set(m.breiten).size === 1, `${name}: alle Tasten gleich breit (${m.breiten[0]} px)`);
    ok(m.voll, `${name}: alle Beschriftungen vollständig lesbar`);
    ok(!m.ueberlapp, `${name}: keine Überlappung`);
    await page.screenshot({ path: `${OUT}/n-${name}-start.png` });
    if (m.sw > m.cw) {
      // Wischen: letzter Reiter antippen holt ihn ins Bild, Leiste scrollt
      await page.evaluate(() => { document.getElementById('navi').scrollLeft = 9999; });
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT}/n-${name}-gewischt.png` });
      const letzt = page.locator('#navi a').last();
      await letzt.click();
      await page.waitForTimeout(600);
      const akt = await page.evaluate(() => { const a = document.querySelector('#navi a.aktiv'), n = document.getElementById('navi').getBoundingClientRect(), r = a.getBoundingClientRect();
        return { sichtbar: r.left >= n.left - 1 && r.right <= n.right + 1, tf: getComputedStyle(a).transform }; });
      ok(akt.sichtbar, `${name}: aktive Taste sichtbar`);
      ok(akt.tf !== 'none', `${name}: aktive Taste hineingedrückt`);
      await page.screenshot({ path: `${OUT}/n-${name}-aktiv.png` });
    }
    if (name === 'pc' || m.sw > m.cw) {
      // Maus ziehen am PC (künstlich schmal, damit gescrollt werden muss)
      await page.setViewportSize({ width: 300, height: 800 });
      await page.waitForTimeout(300);
      const vorher = await page.evaluate(() => { const n = document.getElementById('navi'); n.scrollLeft = 0; return location.hash; });
      const box = await page.locator('#navi').boundingBox();
      // 0.9.19: auf einer Stapel-Taste dreht Wischen den Stapel – die Leiste selbst wird am Rand oberhalb der Tasten gezogen
      const yRand = box.y + 5;
      await page.mouse.move(box.x + 260, yRand); await page.mouse.down();
      await page.mouse.move(box.x + 150, yRand, { steps: 8 }); await page.mouse.move(box.x + 60, yRand, { steps: 8 }); await page.mouse.up();
      await page.waitForTimeout(300);
      const nach = await page.evaluate(() => ({ l: document.getElementById('navi').scrollLeft, h: location.hash }));
      if (name === 'pc') { ok(nach.l > 30, `${name}: Maus-Ziehen scrollt die Leiste (${Math.round(nach.l)} px)`); ok(nach.h === vorher, `${name}: Ziehen löst keinen Seitenwechsel aus`); }
      await page.screenshot({ path: `${OUT}/n-${name}-schmal.png` });
    }
    ok(!fehler.length, `${name}: keine JS-Fehler ${fehler.join(' | ')}`);
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
