// Aufruf: node tests/ui-j.test.js . /tmp/shots  (0.9.6: Trainergehalt, Vorstand nur lesen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8776);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const KARL = { name: 'Kassa Karl', vorname: 'Karl', email: 'k@x.at', rollen: ['kassier'], kader: [], spielt: [] };
const PHIL = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const BASTI = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler', 'kassier'], kader: [], spielt: [], hatTrainerdatei: true };
const MARI = { name: 'Brunthaler Marianne', vorname: 'Marianne', email: 'm@x.at', rollen: ['vorstand', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true };
const MN = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monate = []; for (let i = 0; i < 12; i++) { const d = new Date(2026, 8 + i, 1); monate.push({ jahr: d.getFullYear(), monat: d.getMonth() + 1, key: d.getFullYear() + '-' + (d.getMonth() + 1), name: MN[d.getMonth()] }); }
const kassa = (kann) => ({ ok: true, kannUeberweisen: kann, monate, stand: new Date().toISOString(),
  trainer: [
    { name: 'Bammer Philipp', zellen: { '2026-10': { status: 'freigegeben', summe: 300 } } },
    { name: 'Ibertsberger Sebastian', zellen: { '2026-9': { status: 'übermittelt', summe: 92.5 }, '2026-10': { status: 'überwiesen', summe: 557.5 }, '2026-11': { status: 'freigegeben', summe: 597.5 } } },
    { name: 'Brunthaler Marianne', zellen: { '2026-11': { status: 'freigegeben', summe: 120 } } }],
  budget: { stand: 'Stand: 05.12.2026', gruppen: { kopf: ['Gruppe', 'SOLL Einnahmen', 'Saldo IST'], zeilen: [['Trainergehalt', '0,00 €', '-557,50 €']], summe: ['Summe Verein', '41.560,00 €', '20.792,50 €'] },
    monate: { kopf: ['Monat', 'Gesamtstunden', 'Trainerkosten'], zeilen: [['September 2026', '162:30', '1.661,25 €']], summe: ['Summe Saison', '1943:00', '19.743,75 €'] } } });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const gehalt = (kann) => ({ ok: true, kannAendern: kann, stand: new Date().toISOString(),
    rollen: [{ zeile: 4, rolle: 'Instruktor', stundensatz: 15, turniertag: 50 }, { zeile: 6, rolle: 'Urgestein', stundensatz: 15, turniertag: 50 }, { zeile: 8, rolle: 'Assitent', stundensatz: 5, turniertag: 25 }],
    kader: [{ zeile: 12, kader: 'Minivolleys', bonus: 5, bezahlt: true }, { zeile: 14, kader: 'Kleinfeld', bonus: 0, bezahlt: true }, { zeile: 0, kader: 'KF+', bonus: 5, bezahlt: true }, { zeile: 15, kader: 'Leistungskader', bonus: 0, bezahlt: true }, { zeile: 19, kader: 'Hobby Mixed', bonus: 0, bezahlt: false }],
    trainer: { kopf: ['Trainer:in', 'Trainer-Rolle', 'Minivolleys', 'Kleinfeld', 'U18', '2LLD', '3LLD', 'Hobby Mixed'], zeilen: [['Bammer Philipp', 'Instruktor', '20,00 €', '15,00 €', '15,00 €', '15,00 €', '15,00 €', '0,00 €']] } });
  const p2 = (n) => String(n).padStart(2, '0'), jetzt = new Date(), heute = `${jetzt.getFullYear()}-${p2(jetzt.getMonth() + 1)}-${p2(jetzt.getDate())}`;
  const hm = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
  const lauf = { id: 'L1', datum: heute, beginn: hm(new Date(jetzt - 30 * 6e4)), ende: hm(new Date(+jetzt + 60 * 6e4)), training: 'Leistungskader', kader: 'Leistungskader', ort: 'VS Eugendorf', status: 'geplant', haupt: 'Ibertsberger Sebastian',
    trainer: [{ funktion: 'Haupttrainer:in', name: 'Ibertsberger Sebastian' }, { funktion: 'Ersatztrainer:in', name: 'Scherholz Leni' }], kannErsatz: true, meins: true };
  const termineAntw = { ok: true, alle: true, termine: [lauf], rueckblick: [], sperren: [], ferien: [], kaderListe: [], trainerListe: ['Ibertsberger Sebastian', 'Scherholz Leni'], von: heute, bis: heute, auswahl: { kader: [], spielt: [] }, stand: new Date().toISOString() };
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = []; let ich = BASTI;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: ich }, news: { ok: true, news: [], darfBearbeiten: false },
        trainergehalt: gehalt(ich !== MARI), trainergehaltSpeichern: { ok: true, text: 'Instruktor: Stundensatz = 17,50 € gespeichert.' }, termine: termineAntw, terminErsatz: { ok: true, text: 'Scherholz Leni als Vertretung eingetragen (statt Ibertsberger Sebastian).' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8776/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#gehalt'; }, BASTI);
    await page.reload();
    await page.waitForSelector('.gehalt-feld', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
    ok((await page.$$eval('.gehalt-tabelle tbody th', th => th.map(x => x.textContent)))[0] === 'Urgestein', name + ': Urgestein ganz oben');
    const navi = await page.$$eval('#navi a', as => as.map(a => a.dataset.reiter).join(' ').split(' '));
    ok(!navi.includes('gehalt') && await page.$eval('#seite', (e) => e.dataset.seite) === 'obmann' && await page.$eval('#gehaltKlapp', (d) => d.open), name + ': alter Link #gehalt öffnet die Sätze unter PRAE & Gehalt ' + navi.join('|'));
    await page.fill('input[data-feld="stundensatz"][data-zeile="4"]', '17,50');
    await page.press('input[data-feld="stundensatz"][data-zeile="4"]', 'Tab');
    await page.waitForFunction(() => /gespeichert/.test(document.querySelector('#gehaltMeldung').textContent));
    const sp = aufrufe.filter(a => a.aktion === 'trainergehaltSpeichern').pop();
    ok(sp.art === 'rolle' && sp.zeile === 4 && sp.name === 'Instruktor' && sp.wert === '17,50', name + ': Speichern schickt Zeile, Name, Wert');
    await page.check('input[data-feld="bezahlt"][data-zeile="19"]');
    await page.waitForFunction(n => [...document.querySelectorAll('body')].length && true, null);
    await page.waitForTimeout(300);
    ok(aufrufe.filter(a => a.aktion === 'trainergehaltSpeichern').pop().wert === true, name + ': Häkchen bezahlt speichert');
    await page.fill('input[data-feld="bonus"][data-name="KF+"]', '6'); await page.press('input[data-feld="bonus"][data-name="KF+"]', 'Tab'); await page.waitForTimeout(300);   // 0.9.137
    const kf = aufrufe.filter(a => a.aktion === 'trainergehaltSpeichern').pop();
    ok(kf.art === 'kader' && kf.zeile === 0 && kf.name === 'KF+' && kf.wert === '6', name + ': Bonus KF+ speichert auch ohne Zeile im Sheet');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': kein waagrechtes Scrollen');
    await page.screenshot({ path: `${OUT}/l-${name}-gehalt.png`, fullPage: true });
    // 0.9.7: laufendes Training auf der Startseite
    await page.evaluate(() => { location.hash = '#start'; });
    await page.waitForSelector('.laeuft .laeuft-balken span');
    const breite = await page.$eval('.laeuft-balken', e => e.getAttribute('aria-valuenow'));
    ok(/Aktuell laufendes Training/.test(await page.textContent('#startLaeuft')) && Number(breite) >= 30 && Number(breite) <= 36, name + ': laufendes Training mit Balken ' + breite + ' %');
    await page.screenshot({ path: `${OUT}/l-${name}-laeuft.png` });
    // 0.9.7: Obmann ändert Haupttrainer:in im Termin (Ansicht Obmann)
    await page.evaluate(() => { location.hash = '#termine/L1'; });
    await page.waitForSelector('[data-tw=ersatz]'); await page.click('[data-tw=ersatz]');
    await page.click('.tw-person:has-text("Scherholz Leni")');
    await page.click('.tw-liste[data-rolle=ersatz] button[type=submit]');
    await page.waitForFunction(() => /statt Ibertsberger/.test(document.querySelector('.tt-meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'terminErsatz' && a.id === 'L1' && a.ersatz === 'Scherholz Leni'), name + ': Obmann trägt Vertretung ein');
    await page.screenshot({ path: `${OUT}/l-${name}-ersatz.png`, fullPage: true });
    ich = MARI;
    await page.evaluate((b) => { localStorage.clear(); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#gehalt'; }, MARI);
    await page.reload();
    await page.waitForSelector('.gehalt-feld', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
    ok(await page.$$eval('.gehalt-feld', els => els.every(e => e.disabled)), name + ': Vorstand: alle Felder gesperrt');
    ok(/Nur ansehen/.test(await page.textContent('#seite')), name + ': Vorstand: Hinweis');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
