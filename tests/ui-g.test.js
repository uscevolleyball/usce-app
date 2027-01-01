// Aufruf: node tests/ui-g.test.js . /tmp/shots  (0.9.0: Termine wie Klubraum, Detailseite, Spieler-Ansicht einschalten)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8771);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B0 = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const tr = (n) => [{ funktion: 'Haupttrainer:in', name: n }];
const T = (id, n, training, b, e, ort, extra) => Object.assign({ id, datum: iso(n), beginn: b, ende: e, training, kader: training, ort, halle: '', haupt: 'Brunthaler Marianne',
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'kader', trainer: tr('Brunthaler Marianne'), assistenz: [] }, extra || {});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    const B = JSON.parse(JSON.stringify(B0));
    let antwort = '';
    const PROFIL = { ok: true, name: B.name, vorname: 'Sebastian', nachname: 'Ibertsberger', email: B.email, kader: [], weitere: [], rollen: B.rollen };
    const termine = (a) => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(69), ferien: [], sperren: [], kaderListe: ['Hobby Kraiwiesn', 'Kleinfeld', 'Minivolleys', 'U18'],
      auswahl: { kader: [], coTrainings: false, spielt: B.spielt }, trainerListe: ['Bammer Philipp', B.name],
      rueckblick: [T('alt', -3, 'Kleinfeld', '18:00', '20:00', 'VS Eugendorf', { vergangen: true, kannAssistenz: !a.spieler, haupt: B.name })],
      termine: [T('h1', 1, 'Hobby Kraiwiesen', '19:30', '22:00', 'VS Kraiwiesen', { kannZusagen: !!a.spieler, meineAntwort: antwort, zusagen: { zu: ['Huber Sepp'].concat(antwort === 'zu' ? ['Ibertsberger Sebastian'] : []), ab: [] } }),
        T('k1', 1, 'Kleinfeld', '18:00', '20:00', 'MS Eugendorf'), T('m1', 2, 'Minivolleys', '15:30', '17:00', 'VS Eugendorf'),
        T('u1', 2, 'U18', '18:00', '20:00', 'VS Eugendorf', { status: 'entfällt', grund: 'Halle gesperrt (VSE)' }), T('k2', 8, 'Kleinfeld', '18:00', '20:00', 'MS Eugendorf'),
        T('t1', 4, 'Turnier: Salzburg', '', '', '', { typ: 'turnier' })] });
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'spielerRolle') B.rollen = a.wert ? ['obmann', 'trainer', 'spieler'] : ['obmann', 'trainer'];
      if (a.aktion === 'einstellungen' && a.spielt) B.spielt = a.spielt;
      if (a.aktion === 'zusage') antwort = a.antwort;
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(a), spielerRolle: { ok: true, benutzer: B, text: 'Spieler-Ansicht eingeschaltet.' },
        einstellungen: { ok: true, auswahl: { kader: [], coTrainings: false, spielt: B.spielt } }, zusage: { ok: true, text: 'Zugesagt.' }, profil: PROFIL, team: { ok: true, gruppen: [] } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8771/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); }, B);
    await page.goto('http://localhost:8771/#termine'); await page.reload(); await page.click('[data-sicht=liste]');
    await page.waitForSelector('.tk');
    ok((await page.$$('.tk-tag')).length >= 4, name + ': Liste nach Tagen');
    const farben = await page.$$eval('.tk', l => l.map(e => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor));
    ok(new Set(farben).size >= 4, name + ': verschiedene Kaderfarben');
    ok(await page.$eval('.tk[data-termin="u1"]', e => e.classList.contains('tk-aus') && e.textContent.includes('Halle gesperrt')), name + ': entfallen grau mit Grund');
    await page.screenshot({ path: `${OUT}/g-${name}-liste.png`, fullPage: true });
    // Detail mit Assistenz (Trainer, vergangen)
    await page.click('#letzteTage');   // 0.9.71: Vergangenes ist erst zu
    await page.click('.tk[data-termin="alt"]');
    await page.waitForSelector('.td');
    ok(await page.isVisible('.tt-assistenz .tt-zone'), name + ': Assistenz in der Detailseite');
    await page.screenshot({ path: `${OUT}/g-${name}-detail-trainer.png`, fullPage: true });
    await page.click('.td-zurueck');
    await page.waitForSelector('.tk-tag');
    // Woche
    await page.click('[data-sicht=woche]');
    await page.waitForSelector('.kal-woche');
    ok((await page.$$('.kal-block')).length >= 1 && (await page.$$('.kal-woche .sp-spalte')).length === 7, name + ': Wochenraster');
    ok(await page.$eval('.kal-block', e => e.textContent.includes(':')), name + ': Block mit Uhrzeit');
    await page.screenshot({ path: `${OUT}/g-${name}-woche.png` });
    await page.click('[data-kal-zurueck]'); await page.waitForSelector('.kal-dialog', { state: 'detached' });
    // Monat
    await page.click('[data-sicht=monat]');
    await page.waitForSelector('.kal-monat');
    ok((await page.$$('.kal-balken')).length >= 4, name + ': Monat mit Balken');
    await page.screenshot({ path: `${OUT}/g-${name}-monat.png` });
    await page.click('[data-kal-zurueck]'); await page.waitForSelector('.kal-dialog', { state: 'detached' });
    await page.click('[data-sicht=liste]');
    // Spieler-Ansicht einschalten
    await page.goto('http://localhost:8771/#start');
    await page.waitForSelector('#formSpielerRolle');
    await page.click('#formSpielerRolle button');
    await page.waitForSelector('.spielt-karte details[open]', { timeout: 6000 });   // 0.9.145: Auswahl im Profil
    ok(aufrufe.some(a => a.aktion === 'spielerRolle' && a.wert === true), name + ': Spieler-Ansicht eingeschaltet');
    ok(await page.evaluate(() => localStorage.getItem('usce.ansicht')) === 'spieler', name + ': Ansicht Spieler:in aktiv');
    await page.check('[data-spielt=training] input[value="Hobby Kraiwiesn"]');
    await page.click('[data-spielt=training] .spielt-speichern');
    await page.waitForFunction(() => document.querySelector('[data-spielt=training] .meldung').textContent === 'Gespeichert.');
    ok(aufrufe.some(a => a.aktion === 'einstellungen' && (a.spielt || []).join() === 'Hobby Kraiwiesn'), name + ': Hobby Kraiwiesn gewählt');
    await page.goto('http://localhost:8771/#termine'); await page.click('[data-sicht=liste]');
    await page.waitForSelector('.tk[data-termin="h1"]');
    await page.click('.tk[data-termin="h1"]');
    await page.waitForSelector('.td .zl');
    await page.screenshot({ path: `${OUT}/g-${name}-detail-spieler.png`, fullPage: true });
    await page.click('.td [data-zw=zu]');
    await page.waitForSelector('text=Du bist dabei');
    ok(aufrufe.some(a => a.aktion === 'zusage' && a.id === 'h1' && a.antwort === 'zu'), name + ': Zusage in der Detailseite');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
