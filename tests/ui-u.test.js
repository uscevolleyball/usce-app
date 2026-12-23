// Aufruf: node tests/ui-u.test.js . /tmp/shots  (0.9.20: Trikots – Obmann-Reiter, Trainer, Profil)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8781);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const OBMANN = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const PNG1 = fs.readFileSync(path.join(ROOT, 'icons', fs.readdirSync(path.join(ROOT, 'icons')).find(f => f.endsWith('.png'))));
const BILD = 'data:image/png;base64,' + PNG1.toString('base64');
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], termine: [], rueckblick: [] };
const VAR = [{ id: 'V1', gruppe: 'G2', name: 'Heim schwarz-gold', bild: 'B1', status: 'frei', vonName: 'Bammer Philipp', grund: '' },
  { id: 'V2', gruppe: 'G2', name: 'Auswärts weiß', bild: 'B2', status: 'frei', vonName: 'Bammer Philipp', grund: '' },
  { id: 'V3', gruppe: 'G2', name: 'Tonis Gold-Edition mit sehr langem Namen', bild: 'B3', status: 'antrag', vonName: 'Trainer Toni', grund: '', sponsorenOk: true }];
const TRIKOT_O = { ok: true, darfVerwalten: true, darfNummern: true, preis: 40, kaderAlle: ['Minivolleys', 'U13', 'U14', 'U16 T2', '2LLD', 'Hobby Kraiwiesn'], kaderAusgeblendet: ['1LL Mixed', 'U12'], pflicht: ['Bäckerei Huber'],
  trainer: [{ email: 't@x.at', name: 'Trainer Toni' }], antraege: 1,
  sponsoren: [{ id: 'S1', name: 'Bäckerei Huber', bild: 'B9', pflicht: true }, { id: 'S2', name: 'Autohaus', bild: 'B8', pflicht: false }],
  gruppen: [{ id: 'G2', name: 'Kleinfeld', kader: ['U13', 'U14', 'U16 T2'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: ['128', '140'], design: ['t@x.at'], darfDesign: false,
    stimmen: { V1: 3, V2: 1 }, varianten: VAR,
    mitglieder: [{ id: 'M0001', name: 'Berger Anna-Katharina Maximiliane', kader: ['U13'], nummer: 7, ersatz: false, groesse: '140', stimme: 'V1' },
      { id: 'M0002', name: 'Iller Ida', kader: ['U14', 'U16 T2'], nummer: 45, ersatz: true, groesse: '', stimme: '' }, { id: 'M0003', name: 'Neu Nora', kader: ['U13'], nummer: 0, ersatz: false, groesse: '', stimme: '' }] },
  { id: 'G4', name: 'Hobby', kader: ['Hobby Kraiwiesn'], von: 0, bis: 0, ersatzVon: 0, ersatzBis: 0, groessen: [], design: [], ohneNummern: true, stimmen: {}, varianten: [], mitglieder: [] }] };
const TRIKOT_P = { ok: true, sponsoren: [], preis: 40, karten: [{ id: 'M0001', vorname: 'Philipp', gruppen: [{ id: 'G2', name: 'Kleinfeld', von: 1, bis: 39, groessen: ['128', '140'], belegt: [3, 8],
  nummer: 0, ersatz: false, groesse: '', stimme: '', stimmen: { V1: 3, V2: 1 }, varianten: VAR.slice(0, 2) }] }] };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); if (!localStorage.getItem('usce.ansicht')) localStorage.setItem('usce.startansicht', 'zuletzt'), localStorage.setItem('usce.ansicht', 'obmann'); } catch (e) { /* leer */ } });
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: OBMANN }, termine: basis, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
        profil: { ok: true, vorname: 'Philipp', nachname: 'Bammer', id: 'M0001', mitglied: true, kader: ['U13'], email: OBMANN.email },
        team: { ok: true, gruppen: [] }, trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } },
        trikot: a.ansicht === 'spieler' ? TRIKOT_P : TRIKOT_O, trikotBild: { ok: true, id: a.id, bild: BILD } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true, text: 'Gespeichert.' }) });
    });
    await page.goto('http://localhost:8781/');
    await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, OBMANN);
    await page.goto('http://localhost:8781/#start'); await page.reload(); await page.waitForSelector('#navi a');
    ok(await page.$('#navi a[data-stapel=mitglieder][data-reiter~=trikot]'), name + ': Obmann-Stapel Mitglieder enthält Trikot');
    await page.evaluate(() => { location.hash = '#trikot'; });
    await page.waitForSelector('#tr-G2', { state: 'attached' });
    ok(await page.$$eval('[data-tr-klapp]', l => l.length >= 9 && l.every(k => k.getAttribute('aria-expanded') === 'false')), name + ': alle Kader-Karten starten zugeklappt');
    ok(await page.$eval('#tr-G2 .tr-team-knopf', s => /U13/.test(s.textContent) && /Nummern/.test(s.textContent)), name + ': Team-Knopf mit Zusammenfassung');
    await page.$$eval('[data-tr-klapp][aria-expanded="false"]', l => l.forEach(k => k.click())); await page.click('details[data-knoten=ohne] > summary');
    await page.click('#trSponsoren > summary');
    ok(await page.$$eval('.tr-team-knopf[data-tr-klapp^="G2|"]', l => l.length === 3), name + ': Kleinfeld als drei Kader-Karten');
    ok(await page.$eval('.tr-team[data-kader="U14"]', d => /Iller/.test(d.textContent)), name + ': Kader-Karte zeigt Mitglieder');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('usce.trikot.offen')).includes('G2|U14')), name + ': offene Knoten gemerkt');
    ok(await page.$$eval('details[data-knoten=ohne] [data-tr-neu-kader]', l => l.map(k => k.dataset.trNeuKader).join() === 'Minivolleys,2LLD'), name + ': Kader ohne Trikot-Gruppe gelistet');
    ok(await page.$$eval('details[data-knoten=ohne] [data-tr-ein]', l => l.map(k => k.dataset.trEin).join() === '1LL Mixed,U12'), name + ': ausgeblendete Kader mit Einblenden-Knopf');
    await page.click('details[data-knoten=ohne] [data-tr-aus="2LLD"]');
    await page.waitForTimeout(300);
    ok(aufrufe.some(a => a.aktion === 'trikotAusblenden' && a.kader === '2LLD' && a.aus === true && a.ansicht === 'obmann'), name + ': Ausblenden schickt Aufruf');
    await page.waitForTimeout(900);
        await page.waitForSelector('#tr-G2 .tr-var img[src^="data:image"]');
    const txt = await page.textContent('#trInhalt');
    ok(/1 Design-Antrag wartet/.test(txt) && /Mehrheit/.test(txt) && /Ersatz 40–59/.test(txt), name + ': Antrag-Hinweis, Mehrheit, Bereiche, Hobby ohne Nummern');
    ok(await page.$$eval('#tr-G2 .tr-sieger', l => l.length === 1 && /Heim/.test(l[0].textContent)), name + ': Mehrheits-Variante gold umrandet');
    ok(!(await page.$('.tr-team[data-kader="Hobby Kraiwiesn"] form.tr-nr-form, .tr-team[data-kader="Hobby Kraiwiesn"] .tr-nr')), name + ': Hobby ohne Nummernfelder');
    const breit = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(breit <= 0, name + ': kein seitlicher Überlauf (' + breit + ' px)');
    await page.screenshot({ path: `${OUT}/u-${name}-trikot-obmann.png`, fullPage: true });
    // Nummer vergeben
    await page.fill('form.tr-nr-form[data-id=M0003] input[name=nummer]', '12');
    await page.click('form.tr-nr-form[data-id=M0003] button');
    await page.waitForFunction(() => true);
    await page.waitForTimeout(300);
    ok(aufrufe.some(a => a.aktion === 'trikotNummer' && a.id === 'M0003' && a.nummer === '12' && a.gruppe === 'G2'), name + ': Nummer 12 für Nora gesendet');
    // Sponsor hochladen
    await page.fill('#formSponsor input[name=name]', 'Gärtnerei');
    await page.setInputFiles('#formSponsor input[type=file]', { name: 'logo.png', mimeType: 'image/png', buffer: PNG1 });
    await page.click('#formSponsor button[type=submit]');
    await page.waitForFunction(() => /Gespeichert/.test(document.querySelector('#formSponsor .meldung').textContent), null, { timeout: 8000 });
    const sp = aufrufe.find(a => a.aktion === 'trikotSponsor');
    ok(sp && sp.name === 'Gärtnerei' && /^data:image\/png;base64,/.test(sp.bild) && sp.pflicht === true, name + ': Sponsorlogo als PNG mit Pflicht gesendet');
    // Antrag ablehnen mit Grund
    await page.click('[data-tr-ab=V3]');
    await page.fill('.tr-ab-form input[name=grund]', 'Sponsor fehlt');
    await page.click('.tr-ab-form button');
    await page.waitForTimeout(400);
    ok(aufrufe.some(a => a.aktion === 'trikotEntscheiden' && a.id === 'V3' && a.entscheidung === 'ab' && a.grund === 'Sponsor fehlt'), name + ': Ablehnen mit Grund');
    // Gruppe bearbeiten (nach dem Neuladen der Seite)
    await page.waitForTimeout(900); await page.waitForSelector('#tr-G2 .tr-var img[src^="data:image"]');
    await page.click('[data-tr-bearbeiten=G2]');
    await page.waitForSelector('#tr-G2 .tr-gruppe-form');
    ok(await page.$eval('#tr-G2 .tr-gruppe-form', f => f.querySelector('input[value="U14"]').checked && f.querySelector('input[name=design][value="t@x.at"]').checked && f.groessen.value === '128, 140'), name + ': Gruppenformular vorbefüllt');
    await page.screenshot({ path: `${OUT}/u-${name}-trikot-gruppe.png`, fullPage: true });
    await page.click('#tr-G2 .tr-gruppe-form button[type=submit]');
    await page.waitForTimeout(400);
    const gr = aufrufe.find(a => a.aktion === 'trikotGruppe');
    ok(gr && gr.kader.join() === 'U13,U14,U16 T2' && gr.design.join() === 't@x.at' && gr.ohneNummern === false, name + ': Gruppe gespeichert');
    // Profil (Ansicht Mitglied)
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); });
    await page.evaluate(() => { location.hash = '#profil'; }); await page.reload();
    await page.waitForSelector('.tr-profil .tr-var img[src^="data:image"]');
    const opts = await page.$$eval('.tr-profil select[name=nummer] option', l => l.map(o => o.value));
    ok(!opts.includes('3') && !opts.includes('8') && opts.includes('7') && !opts.includes('40') && opts.length === 38, name + ': Nummernliste ohne belegte und ohne Ersatz (' + opts.length + ')');
    await page.click('.tr-profil label.tr-var-wahl:nth-of-type(2)');
    await page.selectOption('.tr-profil select[name=nummer]', '11');
    await page.selectOption('.tr-profil select[name=groesse]', '140');
    await page.click('.tr-profil button[type=submit]');
    await page.waitForTimeout(400);
    const w = aufrufe.find(a => a.aktion === 'trikotWahl');
    ok(w && w.id === 'M0001' && w.gruppe === 'G2' && w.nummer === '11' && w.groesse === '140' && w.stimme === 'V2', name + ': Wahl gesendet ' + JSON.stringify(w && { n: w.nummer, s: w.stimme }));
    const breit2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(breit2 <= 0, name + ': Profil ohne seitlichen Überlauf');
    await page.locator('.tr-profil').screenshot({ path: `${OUT}/u-${name}-trikot-profil.png` });
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
