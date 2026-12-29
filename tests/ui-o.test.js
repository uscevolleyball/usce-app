// Aufruf: node tests/ui-o.test.js . /tmp/shots  (0.9.14: Krank-Knopf, Anmeldefrist/Ampel, Trainingsregeln + Pflichtabfrage)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8775);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['trainer', 'spieler'], kader: [], spielt: ['U13'], hatTrainerdatei: true };
let regel = null, antwort = '', grund = '';
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'] };
const sp = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'U13 Training', kader: 'U13', ort: 'VS Eugendorf', halle: 'VSE', haupt: 'Bammer Philipp',
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [{ funktion: 'Haupttrainer:in', name: 'Bammer Philipp' }],
  kannZusagen: true, regel: { min: 6, max: 12, frist: 24, zu: 4 } }, extra);
const termine = (a) => a.spieler
  ? Object.assign({}, basis, { spieler: true, auswahl: { spielt: ['U13'] }, rueckblick: [], termine: [
    sp('a1', 1, { meineAntwort: antwort, meinGrund: grund, fristText: 'Mo 05.10. 18:00', nachFrist: true, ampel: { benutzt: 2, limit: 3, farbe: 'gelb' } }),
    sp('a3', 1, { beginn: '19:00', meineAntwort: '', fristText: 'Mo 05.10. 19:00', nachFrist: true, spaetGesperrt: true, ampel: { benutzt: 3, limit: 3, farbe: 'rot' } }),
    sp('a4', 5, { meineAntwort: '', fristText: 'Do 08.10. 18:00', nachFrist: false, ampel: { benutzt: 0, limit: 3, farbe: 'gruen' } })] })
  : Object.assign({}, basis, { auswahl: { kader: [], coTrainings: false }, trainerListe: [], rueckblick: [], termine: [sp('a4', 5, { kannZusagen: false, grundAnzeige: 'haupt' })] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    regel = null; antwort = ''; grund = '';
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'trainingsRegelSpeichern') regel = { min: Number(a.min), max: Number(a.max) || 0, frist: Number(a.frist), spaet: Number(a.spaet), auto: a.auto };
      if (a.aktion === 'zusage') { antwort = a.antwort; grund = a.grund || ''; }
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(a), news: { ok: true, news: [] },
        trainingsRegeln: { ok: true, trainings: [{ training: 'U13 Training', kader: ['U13'], haupt: ['Bammer Philipp'], regel }], offen: regel ? [] : ['U13 Training'], standard: { frist: 24, spaet: 3 } },
        trainingsRegelSpeichern: { ok: true, text: 'Gespeichert.' },
        zusage: { ok: true, text: a.antwort === 'ab' ? 'Abgesagt (Krank).' : 'Gespeichert.' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8775/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); localStorage.setItem('usce.mitgliedFrage', '1'); }, B);
    await page.goto('http://localhost:8775/#termine'); await page.reload(); await page.click('[data-sicht=liste]');
    // Pflichtabfrage
    await page.waitForSelector('dialog.regel-dialog', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT, name + '-regel-pflicht.png') });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(await page.isVisible('dialog.regel-dialog'), name + ': Pflichtabfrage lässt sich nicht wegdrücken');
    ok(await page.$eval('dialog.regel-dialog', d => d.scrollWidth <= d.clientWidth + 1), name + ': Dialog ohne seitliches Überlaufen');
    await page.click('dialog.regel-dialog form button[type=submit]');
    ok(await page.isVisible('dialog.regel-dialog'), name + ': ohne Minimum bleibt der Dialog offen');
    await page.fill('dialog.regel-dialog input[name=min]', '6');
    await page.fill('dialog.regel-dialog input[name=max]', '12');
    await page.click('dialog.regel-dialog form button[type=submit]');
    ok(await page.isVisible('dialog.regel-dialog'), name + ': ohne Begründungs-Wahl bleibt der Dialog offen');
    await page.check('dialog.regel-dialog input[name=grund][value=nein]');
    await page.click('dialog.regel-dialog form button[type=submit]');
    await page.waitForSelector('dialog.regel-dialog', { state: 'detached', timeout: 5000 });
    const s = aufrufe.find(a => a.aktion === 'trainingsRegelSpeichern');
    ok(s && s.min === '6' && s.max === '12' && s.frist === '24' && s.spaet === '3' && s.auto === true, name + ': Regel gespeichert ' + JSON.stringify(s));
    await page.click('#regelnDetails summary');
    await page.waitForSelector('#regelnInhalt [data-regel]');
    ok(/mind\. 6 · höchstens 12 · Frist 24 h/.test(await page.textContent('#regelnInhalt')), name + ': Regel in der Termine-Karte');
    await page.screenshot({ path: path.join(OUT, name + '-regel-karte.png'), fullPage: true });

    // Ansicht Mitglied: Frist, Ampel, Krank
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); });
    await page.goto('http://localhost:8775/#termine/a1'); await page.reload(); await page.waitForSelector('.td .zl');
    ok(await page.$$eval('.td .ampel i.voll', l => l.length) === 2 && await page.isVisible('.td .ampel-gelb'), name + ': Ampel gelb, 2 von 3');
    ok(/Anmeldefrist vorbei/.test(await page.textContent('.td .regel-zeile')) && /4 zugesagt · mind\. 6 · höchstens 12/.test(await page.textContent('.td .regel-zeile')), name + ': Frist + Teilnehmer');
    ok(await page.isVisible('text=zählt als Spätmeldung'), name + ': Spätmeldungs-Hinweis');
    await page.screenshot({ path: path.join(OUT, name + '-termin-ampel.png'), fullPage: true });
    await page.click('.td [data-zw=ab]'); await page.click('.td [data-zw=g-krank]');
    await page.waitForFunction(() => /Nicht dabei · Krank/.test((document.querySelector('.td .zl-stand') || {}).textContent), null, { timeout: 6000 });
    const z = aufrufe.filter(a => a.aktion === 'zusage').pop();
    ok(z.antwort === 'ab' && z.grund === 'krank', name + ': Krank = Absage mit Grund krank');
    ok((await page.$$('.td .zl .knopf')).length === 1, name + ': nach der Antwort nur noch „Ändern“');
    await page.goto('http://localhost:8775/#termine/a3'); await page.waitForSelector('.td .zl');
    ok(await page.$eval('.td [data-zw=zu]', b => b.disabled) && await page.isVisible('.td .ampel-rot'), name + ': Rot = Zusage gesperrt');
    ok(await page.$eval('.td [data-zw=ab]', b => !b.disabled), name + ': Absagen bleibt möglich');
    await page.screenshot({ path: path.join(OUT, name + '-termin-rot.png'), fullPage: true });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': kein seitliches Scrollen');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
