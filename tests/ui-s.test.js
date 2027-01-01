// Aufruf: node tests/ui-s.test.js . /tmp/shots  (0.9.18: Termin bearbeiten als Obmann)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8779);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U18'] };
const termin = (id, n) => ({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Bammer Philipp',
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [{ funktion: 'Haupttrainer:in', name: 'Bammer Philipp' }] });
const termine = () => Object.assign({}, basis, { trainerListe: ['Bammer Philipp', 'Ibertsberger Sebastian', 'Walter Wolf'], rueckblick: [termin('alt', -3)], termine: [termin('a1', 1), termin('a2', 8), Object.assign(termin('st', 2), { kannBearbeiten: true }), Object.assign(termin('ft', 3), { training: 'Ferientraining U18', ende: '24:00', ferientraining: true, kannBearbeiten: true })] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const tb = a.id === 'st' ? (a.vorschau ? { ok: true, vorschau: true, anfrage: true, anzahl: 12, was: 'Beginn → 17:00', hinweise: [] } : { ok: true, anfrage: 'TA1', text: 'Anfrage an den Obmann geschickt.' }) : a.vorschau ? { ok: true, vorschau: true, anzahl: a.zukunft ? 12 : 1, was: 'Ort → VS Eugendorf, Beginn → 18:30' } : { ok: true, anzahl: a.zukunft ? 12 : 1, text: a.zukunft ? '12 Termine geändert (dieser und 11 künftige): Ort → VS Eugendorf.' : 'Termin geändert: Ort → VS Eugendorf.' };
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(), news: { ok: true, news: [] }, trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } },
        terminExtras: { ok: true, chat: [], fahrten: [] }, bilder: { ok: true, bilder: {} }, terminBearbeiten: tb }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8779/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, B);
    await page.goto('http://localhost:8779/#termine/a1'); await page.reload();
    await page.waitForSelector('.td-stift');
    ok(true, name + ': Stift im Termin (Obmann)');
    const lage = await page.evaluate(() => { const s = document.querySelector('.td-stift').getBoundingClientRect(), k = document.querySelector('.td').getBoundingClientRect(); return k.right - s.right < 40 && s.top - k.top < 60; });
    ok(lage, name + ': Stift oben rechts');
    await page.screenshot({ path: `${OUT}/${name}-tb-termin.png` });
    // einzeln: 1 Bestätigung
    await page.click('.td-stift');
    await page.waitForSelector('dialog.tb-dialog[open]');
    ok(await page.inputValue('#formTerminBearbeiten [name=ort]') === 'MS Eugendorf' && await page.inputValue('#formTerminBearbeiten [name=haupt]') === 'Bammer Philipp', name + ': Formular vorausgefüllt');
    ok(await page.$$eval('#formTerminBearbeiten select[name=ort] option', l => l.map(o => o.value).join() === 'VS Eugendorf,MS Eugendorf,VS Kraiwiesen'), name + ': Ort als Auswahl mit den drei Hallen');
    await page.selectOption('#formTerminBearbeiten [name=ort]', 'VS Eugendorf');
    await page.fill('#formTerminBearbeiten [name=beginn]', '18:30');
    await page.screenshot({ path: `${OUT}/${name}-tb-form.png` });
    await page.click('#formTerminBearbeiten button[type=submit]');
    await page.waitForSelector('.tb-frage:not([hidden]) [data-ja]');
    ok((await page.textContent('.tb-frage')).includes('Nur für diesen Termin'), name + ': einzeln → eine Frage');
    await page.click('.tb-frage [data-ja]');
    await page.waitForSelector('.tb-frage [data-ok]');
    const s1 = aufrufe.filter(a => a.aktion === 'terminBearbeiten' && !a.vorschau);
    ok(s1.length === 1 && s1[0].zukunft === false && s1[0].ort === 'VS Eugendorf' && s1[0].beginn === '18:30' && s1[0].id === 'a1', name + ': einzeln gespeichert');
    await page.click('.tb-frage [data-ok]');
    ok(!(await page.$('dialog.tb-dialog')), name + ': Dialog zu');
    // zukünftige: 2 Bestätigungen, Abbrechen in Stufe 2 speichert nichts
    await page.waitForSelector('.td-stift'); await page.click('.td-stift');
    await page.waitForSelector('dialog.tb-dialog[open]');
    await page.selectOption('#formTerminBearbeiten [name=ort]', 'VS Eugendorf');
    await page.check('#formTerminBearbeiten [name=umfang][value=zukunft]');
    await page.click('#formTerminBearbeiten button[type=submit]');
    await page.waitForSelector('.tb-frage:not([hidden]) [data-ja]');
    ok((await page.textContent('.tb-frage')).includes('11 künftige'), name + ': Frage 1 nennt Anzahl');
    await page.click('.tb-frage [data-ja]');
    await page.waitForFunction(() => /100 %/.test(document.querySelector('.tb-frage').textContent));
    await page.screenshot({ path: `${OUT}/${name}-tb-sicher.png` });
    ok(true, name + ': zweite Frage „100 % sicher“');
    await page.click('.tb-frage [data-nein]');
    ok(await page.isVisible('#formTerminBearbeiten') && aufrufe.filter(a => a.aktion === 'terminBearbeiten' && !a.vorschau).length === 1, name + ': Abbrechen → nichts gespeichert, zurück im Formular');
    await page.click('#formTerminBearbeiten button[type=submit]');
    await page.waitForSelector('.tb-frage:not([hidden]) [data-ja]'); await page.click('.tb-frage [data-ja]');
    await page.waitForFunction(() => /100 %/.test(document.querySelector('.tb-frage').textContent)); await page.click('.tb-frage [data-ja]');
    await page.waitForSelector('.tb-frage [data-ok]');
    const s2 = aufrufe.filter(a => a.aktion === 'terminBearbeiten' && !a.vorschau);
    ok(s2.length === 2 && s2[1].zukunft === true && s2[1].sicher === true, name + ': künftige mit „sicher“ gespeichert');
    await page.click('.tb-frage [data-ok]');
    // 0.9.32: vergangener Termin hat den Stift (nur dieser Termin); Trainer-Ansicht ohne Stift
    await page.goto('http://localhost:8779/#termine/alt'); await page.waitForSelector('.td');
    ok(!!(await page.$('.td-stift')), name + ': 0.9.32 vergangener Termin mit Stift');
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); });
    await page.goto('http://localhost:8779/#termine/a1'); await page.reload(); await page.waitForSelector('.td');
    ok(!(await page.$('.td-stift')), name + ': Trainer-Ansicht ohne Stift');
    // 0.9.75: eigenes Ferientraining bearbeiten – nur Ort und Zeit, nur dieser Termin
    await page.evaluate(() => { location.hash = '#termine/ft'; }); await page.waitForSelector('.td-stift'); await page.click('.td-stift'); await page.waitForSelector('dialog.tb-dialog[open]');
    ok(await page.evaluate(() => !/ferien/.test(location.hash)) && !(await page.isVisible('#formTerminBearbeiten [name=haupt]')) && !(await page.isVisible('.tb-umfang')) && await page.inputValue('#formTerminBearbeiten [name=ende]') === '00:00', name + ': Ferientraining: Ort und Zeit, kein Ferienplan');
    await page.screenshot({ path: `${OUT}/${name}-tb-ferien.png` });
    await page.fill('#formTerminBearbeiten [name=ende]', '21:00'); await page.click('#formTerminBearbeiten button[type=submit]'); await page.waitForSelector('.tb-frage:not([hidden]) [data-ja]'); await page.click('.tb-frage [data-ja]'); await page.waitForSelector('.tb-frage [data-ok]');
    const s3 = aufrufe.filter(a => a.aktion === 'terminBearbeiten' && !a.vorschau).pop(); ok(s3.id === 'ft' && s3.ende === '21:00' && s3.zukunft === false, name + ': Ferientraining gespeichert'); await page.click('.tb-frage [data-ok]');
    // 0.9.142: eigenes Standardtraining als Serie ändern, geht an den Obmann
    await page.evaluate(() => { location.hash = '#termine/st'; }); await page.waitForSelector('.td-stift[data-bearbeiten=st]'); await page.click('.td-stift'); await page.waitForSelector('dialog.tb-dialog[open]');
    ok(!(await page.isVisible('#formTerminBearbeiten [name=haupt]')) && await page.isVisible('.tb-umfang'), name + ': Haupttrainer:in wählt einzeln oder alle künftigen');
    await page.fill('#formTerminBearbeiten [name=beginn]', '17:00'); await page.check('#formTerminBearbeiten [value=zukunft]'); await page.screenshot({ path: `${OUT}/${name}-tb-serie.png` }); await page.click('#formTerminBearbeiten button[type=submit]'); await page.waitForSelector('.tb-frage:not([hidden]) [data-ja]');
    ok(/Beim Obmann anfragen\?.*12 Termine/s.test(await page.innerText('.tb-frage')), name + ': Anfrage angekündigt'); await page.screenshot({ path: `${OUT}/${name}-tb-anfrage.png` }); await page.click('.tb-frage [data-ja]'); await page.waitForSelector('.tb-frage [data-ok]');
    const s4 = aufrufe.filter(a => a.aktion === 'terminBearbeiten' && !a.vorschau).pop(); ok(s4.id === 'st' && s4.zukunft === true && s4.sicher === true && /Angefragt/.test(await page.innerText('.tb-frage')), name + ': Serie angefragt'); await page.click('.tb-frage [data-ok]');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': kein Überlauf');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' / '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exitCode = 1; srv.close(); });
