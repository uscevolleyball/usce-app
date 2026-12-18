// Aufruf: node tests/ui-v.test.js . /tmp/shots  (0.9.29: Fanshop-Reiter als Entwurf, 0.9.30: Reiter Kollektionen)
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
      ok(await page.$('#navi a[data-stapel=verein][data-reiter~=fanshop]'), tag + ': Stapel Verein enthält Fanshop');
      await page.evaluate(() => { location.hash = '#fanshop'; });
      await page.waitForSelector('#fsRaster');
      const erste = await page.$eval('#seite', s => s.firstElementChild && s.firstElementChild.id);
      ok(erste === 'fsHinweis', tag + ': angepinnter Hinweis steht ganz oben');
      ok(/Nur eine Idee/.test(await page.textContent('#fsHinweis')) && /nicht möglich/.test(await page.textContent('#fsHinweis')), tag + ': Hinweis „nur eine Idee“');
      const n = await page.$$eval('#fsRaster .fs-artikel', l => l.length);
      ok(n === 33, tag + ': 33 Standardartikel (Saisoneditionen im Reiter Kollektionen) ' + n);
      ok(await page.$$eval('#fsRaster .fs-korb', l => l.length === 33 && l.every(b => b.disabled)), tag + ': „In den Warenkorb“ überall grau/ohne Funktion');
      const bilder = await page.$$eval('#fsRaster .fs-oeffnen > img', l => l.map(i => i.getAttribute('src')));
      ok(bilder.length === 33 && await page.$$eval('#fsRaster .fs-platz', l => l.length === 0), tag + ': alle 33 Artikel mit Bild ' + bilder.length);
      ok(await page.$('#fsZuKoll a[href="#kollektionen"]') && !(await page.$('#fsFilter button[data-kat="Saisoneditionen"]')), tag + ': Verweis auf Kollektionen statt Saison-Filter');
      const kaputteBilder = await page.evaluate(async () => { const l = [...document.querySelectorAll('#fsRaster .fs-oeffnen > img')]; l.forEach(i => { i.loading = 'eager'; }); await Promise.all(l.map(i => i.decode().catch(() => null))); return l.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')); });
      ok(kaputteBilder.length === 0, tag + ': alle Bilder laden ' + kaputteBilder.join(','));
      const breite = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(breite <= 0, tag + ': kein seitliches Überlaufen ' + breite);
      if (wer === MITGLIED) { await page.screenshot({ path: `${OUT}/${name}-fanshop.png` }); await page.evaluate(() => window.scrollTo(0, 520)); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/${name}-fanshop-raster.png` }); }
      // Filter
      await page.click('#fsFilter button[data-kat="Alltag"]');
      await page.waitForFunction(() => document.querySelectorAll('#fsRaster .fs-artikel').length === 5);
      ok(await page.$eval('#fsFilter button[data-kat="Alltag"]', b => b.classList.contains('aktiv')), tag + ': Filter Alltag aktiv, 5 Artikel');
      ok((await page.evaluate(() => localStorage.getItem('usce.fanshop.kat'))) === 'Alltag', tag + ': Filter am Gerät gemerkt');
      // Detail
      await page.click('#fsRaster .fs-oeffnen[data-artikel=kugelschreiber]');
      await page.waitForSelector('dialog.fs-dialog[open]');
      const dt = await page.textContent('dialog.fs-dialog');
      ok(/Kugelschreiber/.test(dt) && /€ 6,90/.test(dt) && await page.$eval('dialog.fs-dialog .fs-korb', b => b.disabled), tag + ': Detail mit Preis und grauem Warenkorb');
      ok(/Herstellung grob/.test(dt) === (ans !== 'spieler'), tag + ': Herstellkosten nur für Obmann/Kassier');
      if (wer === MITGLIED || ans === 'obmann') await page.screenshot({ path: `${OUT}/${name}-fanshop-detail-${ans}.png` });
      ok(await page.$$eval('dialog.fs-dialog .fs-koll img', l => l.length === 1), tag + ': Detail zeigt Kugelschreiber in der Kollektion');
      await page.click('dialog.fs-dialog [data-zu]');
      if (ans === 'spieler') {
        await page.click('#fsFilter button[data-kat="Bekleidung"]');
        await page.waitForSelector('#fsRaster .fs-oeffnen[data-artikel=fan-trikot-hell]');
        await page.click('#fsRaster .fs-oeffnen[data-artikel=fan-trikot-hell]');
        await page.waitForSelector('dialog.fs-dialog[open] .fs-mini');
        await page.click('dialog.fs-dialog .fs-mini button:nth-child(2)');
        ok(/fan-trikot-hell-ruecken/.test(await page.$eval('#fsHaupt img', i => i.src)), tag + ': Rückseite per Vorschau-Knopf');
        await page.screenshot({ path: `${OUT}/${name}-fanshop-trikot.png` });
        await page.click('dialog.fs-dialog [data-zu]');
      }
      ok(!(await page.$('dialog.fs-dialog')), tag + ': Detail schließt');
      await page.click('#fsFilter button[data-kat="Alle"]');
      await page.waitForFunction(() => document.querySelectorAll('#fsRaster .fs-artikel').length === 33);
      // 0.9.30: Reiter Kollektionen mit Saison-Unterreitern
      ok(await page.$('#navi a[data-stapel=verein][data-reiter~=kollektionen]'), tag + ': Stapel Verein enthält Kollektionen');
      await page.evaluate(() => { location.hash = '#kollektionen'; });
      await page.waitForSelector('#fkReiter');
      ok(await page.$eval('#seite', s => s.firstElementChild && s.firstElementChild.id) === 'fkHinweis', tag + ': Hinweis auch in Kollektionen ganz oben');
      ok(await page.$$eval('#fkReiter button', l => l.map(b => b.textContent).join(',')) === 'Standard,Frühling,Ostern,Sommer,Herbst,Winter,Weihnachten,Japan,Maskottchen,Embleme', tag + ': 10 Unterreiter');
      const soll = { standard: 31, fruehling: 9, ostern: 11, sommer: 11, herbst: 9, winter: 6, weihnachten: 4, japan: 10, maskottchen: 2, embleme: 0 };
      let teile = 0;
      for (const [k, z] of Object.entries(soll)) {
        await page.click(`#fkReiter button[data-koll=${k}]`);
        await page.waitForSelector(`#fkReiter button[data-koll=${k}].aktiv`);
        const anz = await page.$$eval('#fkRaster .fs-artikel', l => l.length);
        const kaputt = await page.evaluate(async () => { const l = [...document.querySelectorAll('#fkRaster img, #fkBilder img, #fkEdition img')]; l.forEach(i => { i.loading = 'eager'; }); await Promise.all(l.map(i => i.decode().catch(() => null))); return l.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')); });
        ok(anz === z && kaputt.length === 0 && await page.$$eval('#fkRaster .fs-korb', l => l.every(b => b.disabled)), `${tag}: ${k} ${anz} Teile, Bilder ok ${kaputt.join(',')}`);
        if (k !== 'standard' && k !== 'maskottchen') teile += anz;
        const ueber = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(ueber <= 0, `${tag}: ${k} ohne seitliches Überlaufen ${ueber}`);
      }
      ok(teile === 60, tag + ': 60 Saison-Einzelteile ' + teile);
      await page.click('#fkReiter button[data-koll=herbst]');
      await page.waitForSelector('#fkEdition');
      ok(/Aufpreis € 4,90/.test(await page.textContent('#fkEdition')), tag + ': Herbst zeigt Aufpreis');
      if (wer === MITGLIED) await page.screenshot({ path: `${OUT}/${name}-kollektionen-herbst.png`, fullPage: name === 'iphone' ? false : true });
      await page.click('#fkRaster .fs-oeffnen[data-artikel=s-herbst-hoodie]');
      await page.waitForSelector('dialog.fs-dialog[open]');
      const hd = await page.textContent('dialog.fs-dialog');
      ok(/Herbst-Hoodie/.test(hd) && /€ 59,80/.test(hd) && /Hoodie dunkel € 54,90 \+ Herbst-Edition € 4,90/.test(hd), tag + ': Herbst-Hoodie € 59,80 = Basis + Aufpreis');
      ok(/Herstellung grob/.test(hd) === (ans !== 'spieler') && await page.$eval('dialog.fs-dialog .fs-korb', b => b.disabled), tag + ': Herbst-Hoodie Warenkorb grau, Herstellung nur intern');
      if (wer === MITGLIED) await page.screenshot({ path: `${OUT}/${name}-kollektionen-detail.png` });
      await page.click('dialog.fs-dialog [data-zu]');
      ok((await page.evaluate(() => localStorage.getItem('usce.fanshop.koll'))) === 'herbst', tag + ': Unterreiter gemerkt');
      await page.click('#fkReiter button[data-koll=japan]');
      await page.waitForSelector('#fkRaster .fs-oeffnen[data-artikel=s-japan-hoodie]');
      await page.click('#fkRaster .fs-oeffnen[data-artikel=s-japan-hoodie]');
      ok(/€ 61,80/.test(await page.textContent('dialog.fs-dialog')), tag + ': Japan-Hoodie € 61,80');
      await page.click('dialog.fs-dialog [data-zu]');
      await page.click('#fkReiter button[data-koll=sommer]');
      await page.click('#fkRaster .fs-oeffnen[data-artikel=s-sommer-flip-flops]');
      ok(/geschätzt/.test(await page.textContent('dialog.fs-dialog')), tag + ': Flip-Flops als Schätzpreis markiert');
      await page.click('dialog.fs-dialog [data-zu]');
      await page.click('#fkBilder .fs-gal');
      await page.waitForSelector('dialog.fs-gross[open] img');
      await page.click('dialog.fs-gross [data-zu]');
      ok(!aufrufe.some(a => /fanshop/i.test(a)), tag + ': kein Serveraufruf für den Fanshop');
      ok(fehler.length === 0, tag + ': keine JS-Fehler ' + fehler.join(' | '));
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})();
