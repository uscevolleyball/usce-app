// Aufruf: node tests/ui-v.test.js . /tmp/shots  (0.9.46: Fanshop-Stapel mit Editionen und Kollektionen, Katalog V2)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8782);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const OBMANN = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const MITGLIED = { name: 'Huber Sepp', vorname: 'Sepp', email: 's@x.at', rollen: ['spieler'], kader: [], spielt: ['U13'], mitgliedsId: 'M0002', wer: 'kind' };
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], termine: [], rueckblick: [] };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    for (const [wer, ans] of [[MITGLIED, 'spieler'], [OBMANN, 'obmann'], [OBMANN, 'kassier']]) {
      const tag = name + '/' + wer.vorname + '/' + ans;
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
      await ctx.addInitScript((a) => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); localStorage.setItem('usce.ansicht', a); localStorage.setItem('usce.mitgliedFrage', 'nein'); } catch (e) { /* leer */ } }, ans);
      const page = await ctx.newPage();
      const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
      const aufrufe = [];
      await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, r => {
        const a = JSON.parse(r.request().postData()); aufrufe.push(a.aktion);
        const antw = { ich: { ok: true, benutzer: wer }, termine: basis, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} }, events: { ok: true, heute: '', events: [], live: [] }, kassa: { ok: true, trainer: [], monate: [] },
          trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } } }[a.aktion];
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
      });
      await page.goto('http://localhost:8782/');
      await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); }, wer);
      await page.goto('http://localhost:8782/#start'); await page.reload(); await page.waitForSelector('#navi a');
      ok(await page.$('#navi a[data-stapel=fanshop][data-reiter~=fanshop][data-reiter~=kollektionen]'), tag + ': eigener Stapel Fanshop');
      const soll = { fanshop: 30, 'shop-fruehling': 9, 'shop-ostern': 9, 'shop-sommer': 9, 'shop-herbst': 9, 'shop-winter': 9, 'shop-weihnachten': 9, 'shop-sonder': 9, 'shop-maskottchen': 14, kollektionen: 10 };
      for (const [k, z] of Object.entries(soll)) {
        await page.evaluate((h) => { location.hash = '#' + h; }, k);
        await page.waitForSelector(k === 'kollektionen' ? '.fs-kollektion' : '#fsRaster .fs-artikel'); await page.waitForTimeout(150);
        ok(await page.$eval('#seite', e => (e.querySelector('.karte') || {}).id) === 'fsHinweis' && /nicht möglich/.test(await page.textContent('#fsHinweis')), `${tag}: ${k}: Hinweis „nur eine Idee“ ganz oben`);
        const n = await page.$$eval(k === 'kollektionen' ? '.fs-kollektion' : '#fsRaster .fs-artikel', l => l.length);
        const kaputt = await page.evaluate(async () => { const l = [...document.querySelectorAll('#seite .fs-oeffnen > img, #seite .fs-edition img')]; l.forEach(i => { i.loading = 'eager'; }); await Promise.all(l.map(i => i.decode().catch(() => null))); return l.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')); });
        ok(n === z && kaputt.length === 0, `${tag}: ${k}: ${n} von ${z}, Bilder laden ${kaputt.join(',')}`);
        ok(await page.$$eval('#seite .fs-korb', l => l.every(x => x.disabled)), `${tag}: ${k}: Warenkorb überall grau`);
        ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${tag}: ${k}: kein seitliches Überlaufen`);
      }
      await page.evaluate(() => { location.hash = '#fanshop'; }); await page.waitForSelector('#fsRaster .fs-oeffnen');
      await page.click('#fsRaster .fs-oeffnen'); await page.waitForSelector('dialog.fs-dialog[open]');
      const dt = await page.textContent('dialog.fs-dialog');
      ok(/T-Shirt/.test(dt) && /26,90/.test(dt) && await page.$eval('dialog.fs-dialog .fs-korb', x => x.disabled), tag + ': Detail mit Preis und grauem Warenkorb');
      ok(/Herstellung grob/.test(dt) === (ans !== 'spieler'), tag + ': Herstellkosten nur für Obmann/Kassier');
      await page.click('dialog.fs-dialog [data-zu]'); ok(!(await page.$('dialog.fs-dialog')), tag + ': Detail schließt');
      ok(!aufrufe.some(a => /fanshop/i.test(a)), tag + ': kein Serveraufruf für den Fanshop');
      ok(fehler.length === 0, tag + ': keine JS-Fehler ' + fehler.join(' | '));
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})();
