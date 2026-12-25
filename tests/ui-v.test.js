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
const OBMANN = { shop: true, name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const MITGLIED = { shop: true, name: 'Huber Sepp', vorname: 'Sepp', email: 's@x.at', rollen: ['spieler'], kader: [], spielt: ['U13'], mitgliedsId: 'M0002', wer: 'kind' };
const FAN = Object.assign({}, OBMANN, { vorname: 'Fanny', fanFrei: true });
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], termine: [], rueckblick: [] };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    for (const [wer, ans] of [[MITGLIED, 'spieler'], [OBMANN, 'spieler'], [FAN, 'fan']]) {
      const tag = name + '/' + wer.vorname + '/' + ans;
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
      await ctx.addInitScript((a) => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', a); localStorage.setItem('usce.mitgliedFrage', 'nein'); } catch (e) { /* leer */ } }, ans);
      const page = await ctx.newPage();
      const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
      const aufrufe = [], wer2 = Object.assign({}, wer);
      await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, r => {
        const a = JSON.parse(r.request().postData()); aufrufe.push(a.aktion);
        const antw = { ich: { ok: true, benutzer: wer2 }, termine: basis, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} }, fan: { ok: true, heute: '2026-12-25', spieltage: [], lieblinge: [], folge: [], kaderListe: ['U13'] }, events: { ok: true, heute: '', events: [], live: [] }, kassa: { ok: true, trainer: [], monate: [] },
          trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } } }[a.aktion];
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
      });
      await page.goto('http://localhost:8782/');
      await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); }, wer);
      await page.goto('http://localhost:8782/#start'); await page.reload(); await page.waitForSelector('#navi a');
      ok(await page.$('#navi a.einzel[data-seite=fanshop]') && !(await page.$('#navi a[data-reiter~=kollektionen]')), tag + ': Fanshop ist eine einzelne Taste');
      const soll = { fanshop: 30, 'shop-fruehling': 9, 'shop-ostern': 9, 'shop-sommer': 9, 'shop-herbst': 9, 'shop-winter': 9, 'shop-weihnachten': 9, 'shop-sonder': 9, 'shop-maskottchen': 14, kollektionen: 10 };
      // 0.9.52: Fenster „in Arbeit“ beim Öffnen, nicht beim Wechsel zwischen den Editionen, nach dem Verlassen wieder
      await page.evaluate(() => { location.hash = '#fanshop'; }); await page.waitForSelector('dialog.fs-arbeit[open]'); await page.waitForTimeout(250);
      if (ans === 'spieler') await page.screenshot({ path: `${process.argv[3]}/v-arbeit-${tag.replace(/\W+/g, '-')}.png` });
      ok(/in Arbeit/.test(await page.textContent('dialog.fs-arbeit')), tag + ': Fenster „in Arbeit“ beim Öffnen');
      await page.click('dialog.fs-arbeit [data-zu]');
      for (const [k, z] of Object.entries(soll)) {
        await page.evaluate((h) => { location.hash = '#' + h; }, k);
        await page.waitForSelector(k === 'kollektionen' ? '.fs-kollektion' : '#fsRaster .fs-artikel'); await page.waitForTimeout(150);
        ok(await page.$eval('#seite', e => (e.querySelector('.karte') || {}).id) === 'fsHinweis' && /nicht möglich/.test(await page.textContent('#fsHinweis')), `${tag}: ${k}: Hinweis „in Arbeit“ ganz oben`);
        ok(await page.inputValue('#shopWahl') === k && (await page.$$('#shopWahl option')).length === 10 && !!(await page.$('#navi a.aktiv[data-seite=fanshop]')), `${tag}: ${k}: Auswahlfeld zeigt die Edition`);
        ok(!(await page.$('dialog')), `${tag}: ${k}: kein Fenster beim Editionswechsel`);
        ok(!/€|Preis|Vorschlag/.test(await page.textContent('#seite')), `${tag}: ${k}: keine Preise`);
        const n = await page.$$eval(k === 'kollektionen' ? '.fs-kollektion' : '#fsRaster .fs-artikel', l => l.length);
        const kaputt = await page.evaluate(async () => { const l = [...document.querySelectorAll('#seite .fs-oeffnen > img, #seite .fs-edition img')]; l.forEach(i => { i.loading = 'eager'; }); await Promise.all(l.map(i => i.decode().catch(() => null))); return l.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')); });
        ok(n === z && kaputt.length === 0, `${tag}: ${k}: ${n} von ${z}, Bilder laden ${kaputt.join(',')}`);
        ok(await page.$$eval('#seite .fs-korb', l => l.every(x => x.disabled)), `${tag}: ${k}: Warenkorb überall grau`);
        ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${tag}: ${k}: kein seitliches Überlaufen`);
      }
      await page.evaluate(() => { location.hash = '#fanshop'; }); await page.waitForSelector('#fsRaster .fs-oeffnen');
      await page.click('#fsRaster .fs-oeffnen'); await page.waitForSelector('dialog.fs-dialog[open]');
      const dt = await page.textContent('dialog.fs-dialog');
      ok(/T-Shirt/.test(dt) && !/€|preis|\d,\d\d|Herstellung/i.test(dt) && await page.$eval('dialog.fs-dialog .fs-korb', x => x.disabled), tag + ': Detail ohne Preis, mit grauem Warenkorb');
      await page.click('dialog.fs-dialog [data-zu]'); ok(!(await page.$('dialog.fs-dialog')), tag + ': Detail schließt');
      await page.evaluate(() => { location.hash = '#start'; }); await page.waitForTimeout(150); await page.evaluate(() => { location.hash = '#kollektionen'; }); await page.waitForSelector('dialog.fs-arbeit[open]');
      await page.evaluate(() => { location.hash = '#start'; }); await page.waitForTimeout(150); ok(!(await page.$('dialog')), tag + ': Fenster kommt beim nächsten Öffnen wieder und schließt beim Verlassen');
      await page.evaluate(() => { location.hash = '#hilfe'; }); await page.waitForSelector('.tut-thema'); ok(/Fanshop/.test(await page.textContent('#seite')), tag + ': Anleitung mit Fanshop');
      // nicht freigeschaltet: kein Stapel, keine Seite, keine Anleitung
      await page.evaluate(() => { delete benutzer.shop; localStorage.setItem('usce.benutzer', JSON.stringify(benutzer)); }); delete wer2.shop;
      await page.goto('http://localhost:8782/#fanshop'); await page.reload(); await page.waitForSelector('#navi a'); await page.waitForTimeout(300);
      ok(!(await page.$('#navi a[data-seite=fanshop], .fs-artikel, dialog')) && await page.$eval('#seite', e => e.dataset.seite) === 'start', tag + ': ohne Freigabe kein Fanshop');
      await page.evaluate(() => { location.hash = '#hilfe'; }); await page.waitForSelector('.tut-thema'); ok(!/Fanshop/.test(await page.textContent('#seite')), tag + ': Anleitung ohne Fanshop');
      ok(!aufrufe.some(a => /fanshop/i.test(a)), tag + ': kein Serveraufruf für den Fanshop');
      ok(fehler.length === 0, tag + ': keine JS-Fehler ' + fehler.join(' | '));
      await ctx.close();
    }
  }
  // 0.9.94 (Basti 25.12.): nicht in den Ansichten Trainer:in, Obmann und Kassier; Anleitung bleibt; ein Link führt zur Ansicht Mitglied
  for (const ans of ['trainer', 'obmann', 'kassier']) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await ctx.addInitScript(([a, b]) => { if (location.protocol === 'about:') return; const l = localStorage; if (l.getItem('usce.token')) return; Object.entries({ 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': a, 'usce.mitgliedFrage': 'nein' }).forEach(([k, v]) => l.setItem(k, v)); }, [ans, OBMANN]);
    const page = await ctx.newPage(), fehler = []; page.on('pageerror', e => fehler.push(e.message));
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => { const a = JSON.parse(r.request().postData()).aktion; r.fulfill({ contentType: 'application/json', body: JSON.stringify(a === 'ich' ? { ok: true, benutzer: OBMANN } : a === 'termine' ? basis : { ok: false, text: 'Test' }) }); });
    await page.goto('http://localhost:8782/#start'); await page.waitForSelector('#navi a');
    ok(await page.evaluate(() => ansicht(benutzer)) === ans && !(await page.$('#navi a[data-seite=fanshop]')), ans + ': keine Taste Fanshop');
    await page.screenshot({ path: `${OUT}/ohne-shop-${ans}.png` });
    await page.evaluate(() => { location.hash = '#fanshop'; }); await page.waitForTimeout(200);
    ok(await page.$eval('#seite', e => e.dataset.seite) === 'start' && !(await page.$('dialog')), ans + ': Seite Fanshop nicht erreichbar');
    await page.evaluate(() => { location.hash = '#hilfe'; }); await page.waitForSelector('.tut-thema'); ok(/Fanshop \(Entwurf\)/.test(await page.textContent('#seite')), ans + ': Anleitung nennt den Fanshop weiter');
    await page.evaluate(() => { location.hash = '#start'; ansichtWaehlen('spieler'); }); await page.waitForSelector('#navi a[data-seite=fanshop]'); ok(true, ans + ': nach Wechsel zu Mitglied ist er da');
    await page.evaluate((a) => localStorage.setItem('usce.ansicht', a), ans); await page.goto('about:blank'); await page.goto('http://localhost:8782/#fanshop'); await page.waitForSelector('dialog.fs-arbeit[open]');
    ok(await page.evaluate(() => ansicht(benutzer)) === 'spieler', ans + ': Link #fanshop öffnet die Ansicht Mitglied');
    ok(!fehler.length, ans + ': keine JS-Fehler ' + fehler.join('|')); await ctx.close();
  }
  await browser.close(); srv.close();
})();
