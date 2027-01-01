// Aufruf: node tests/ui-recht.test.js <app-ordner> [bilder-ordner]
// 0.9.143: Impressum und Datenschutz als eigene Seite, erreichbar ohne Anmeldung aus dem Menü
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const DIR = path.resolve(process.argv[2] || '.'), BILD = process.argv[3];
const ART = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/json' };
const srv = http.createServer((q, a) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = path.join(DIR, u === '/' ? 'index.html' : u);
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'Content-Type': ART[path.extname(f)] || 'application/octet-stream' }); a.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = 'http://localhost:' + srv.address().port + '/', b = await chromium.launch();
  for (const schema of ['dark', 'light']) {
    const c = await b.newContext({ viewport: { width: 375, height: 740 }, deviceScaleFactor: 1, colorScheme: schema, serviceWorkers: 'block' }), p = await c.newPage(), fehler = [];
    p.on('pageerror', e => fehler.push(String(e))); p.on('console', m => { if (/Content Security/.test(m.text())) fehler.push(m.text()); });
    await c.route(x => !x.href.startsWith(U), r => r.abort());
    await p.addInitScript(() => localStorage.setItem('usce.sprache', 'de'));
    await p.goto(U); await p.click('#menueKnopf'); await p.waitForSelector('#menueRecht:visible');
    assert.ok(!/in Vorbereitung/.test(await p.textContent('#menueRecht')));
    await p.click('#menueRecht'); await p.waitForURL(/datenschutz\.html/);
    const t = await p.textContent('main');
    for (const s of ['Union Sportclub Eugendorf', '866768742', 'Hammermühlstraße 7', '1 Jahr ab dem Termin', 'Datenschutzbehörde']) assert.ok(t.includes(s), s);
    assert.ok(!/[[\]]|\*\*/.test(t), 'keine Platzhalter');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nichts ragt seitlich hinaus');
    if (BILD) await p.screenshot({ path: path.join(BILD, 'recht-' + schema + '.png'), fullPage: true });
    await p.click('nav a'); await p.waitForSelector('#menueKnopf'); assert.deepStrictEqual(fehler, []);
    await c.close(); console.log('ok ' + schema);
  }
  await b.close(); srv.close(); console.log('0.9.143 Impressum und Datenschutz: alle Prüfungen bestanden');
})().catch(e => { console.error('FEHLER', e); process.exit(1); });
