// Aufruf: node tests/ui-zzc.test.js . /tmp/shots  (0.9.84: Zu erledigen, Vertretung gesucht, Folgen einer Hallensperre)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8797;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const T = (id, n, x) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: B.name, status: 'geplant', grund: '', hinweis: '',
  meins: true, grundAnzeige: 'haupt', trainer: [{ funktion: 'Haupttrainer:in', name: B.name }], assistenz: [], kannErsatz: true, kannZweit: true, kannAbsagen: true, kannVertretung: true }, x || {});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }], ['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]].filter((x) => !process.argv[4] || x[0] === process.argv[4])) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', colorScheme: name === 'pc' ? 'light' : 'dark' });
    await ctx.addInitScript((b) => { try { for (const [k, v] of Object.entries({ 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.startansicht': 'zuletzt' })) if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch (e) { /* leer */ } }, B);
    const page = await ctx.newPage(), fehler = [], aufrufe = []; page.on('pageerror', (e) => fehler.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
    const st = { offen: true, gesucht: null, belegt: false, folgen: [], aufgaben: null };
    const FOLGEN = [{ id: 'h1', art: 'aus', datum: iso(8), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', grund: 'Sperre VSE: Gemeinde', frei: ['MSE'] },
      { id: 'h2', art: 'aus', datum: iso(8), beginn: '20:00', ende: '21:30', training: 'U18', kader: 'U18', ort: 'VS Eugendorf', halle: 'VSE', grund: 'Sperre VSE: Gemeinde', frei: [] },
      { id: 'h3', art: 'an', datum: iso(9), beginn: '18:00', ende: '20:00', training: 'U20', kader: 'U20', ort: 'MS Eugendorf', halle: 'MSE', grund: '', frei: [] }];
    const AUFGABEN = [{ art: 'vertretung', anzahl: 1, titel: 'Vertretung gesucht', text: 'U18 (Mo, 28.12. 18:00)', link: '#termine/a' }, { art: 'sperre', anzahl: 2, titel: '2 Trainings wegen Hallensperre melden', text: 'Kleinfeld (Fr, 01.01. 18:00), U18 (Fr, 01.01. 20:00)', link: '#hallen' },
      { art: 'prae', anzahl: 3, titel: '3 PRAE freigeben', text: 'Muster Mia (November), Beispiel Ben (November), Probe Pia (November)', link: '#obmann' }, { art: 'zahlung', anzahl: 1, titel: 'Zahlung bestätigen', text: 'Anna Beispiel 140,00 €', link: '#mitglieder' }, { art: 'trikot', anzahl: 1, titel: 'Trikot bestätigen', text: 'Ole Beispiel (Nr. 7)', link: '#trikot' }];
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'vertretungSuchen') st.gesucht = a.aus ? null : { von: B.name, text: a.text };
      if (a.aktion === 'sperreSpeichern') st.folgen = FOLGEN;
      if (a.aktion === 'sperrMelden') st.folgen = [];
      const news = { ok: true, news: [{ id: 'S|1', art: 'sperre', titel: 'Halle gesperrt: VS Eugendorf', datum: iso(8), von: '', bis: '', text: 'Gemeinde' }], darfBearbeiten: a.ansicht === 'obmann' };
      if (a.aufgaben) news.aufgaben = st.aufgaben || AUFGABEN;
      if (a.ansicht === 'trainer' && st.offen) news.vertretung = [{ id: 'v1', datum: iso(3), beginn: '18:30', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', haupt: 'Beispiel Ben', von: 'Beispiel Ben', text: 'Trainingsplan schicke ich dir' }];
      const antw = { ich: { ok: true, benutzer: B }, news, instagram: { ok: true, beitraege: [] }, terminExtras: { ok: true, chat: [], fahrten: [] },
        termine: { ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], auswahl: { kader: [], coTrainings: false }, trainerListe: ['Beispiel Ben', B.name], rueckblick: [],
          termine: [T('a', 1, st.gesucht ? { vertretungGesucht: st.gesucht } : {}), T('b', 8)] },
        sperren: { ok: true, folgen: st.folgen, sperren: [], jahreskalender: [], hallen: ['VSE', 'MSE', 'VSK'], stand: new Date().toISOString() },
        jkHallen: { ok: true, monat: iso(0).slice(0, 7), hallen: ['VSE', 'MSE', 'VSK'], tage: [], freigaben: [] },
        vertretungSuchen: { ok: true, gefragt: 2, text: a.aus ? 'Suche beendet.' : 'Suche läuft. 2 Trainer:innen werden gefragt.' },
        vertretungZusagen: st.belegt ? { ok: false, fehler: 'STATUS', text: 'Schon erledigt: Beispiel Mia übernimmt dieses Training.' } : { ok: true, text: 'Danke, du übernimmst U18.' },
        sperreSpeichern: { ok: true, text: '1 Sperre(n) eingetragen.', folgen: FOLGEN }, sperrMelden: { ok: true, personen: 14, text: '1 Training verlegt. 14 Personen werden benachrichtigt.' } }[a.aktion] || { ok: true };
      if (a.aktion === 'vertretungZusagen') st.offen = false;
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    const URL0 = `http://localhost:${PORT}/`, oeffne = async (an, hash) => { await page.goto(URL0); await page.evaluate((x) => localStorage.setItem('usce.ansicht', x), an); await page.goto(URL0 + hash); await page.waitForTimeout(200); aufrufe.length = 0; await page.reload(); };
    const breit = async (m) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: ${m} nicht breiter als der Bildschirm`);
    const letzte = (x) => aufrufe.filter((y) => y.aktion === x).pop();

    // Obmann: Zu erledigen vor den News, Zeilen führen zur Aktion
    await oeffne('obmann', '#start'); await page.waitForSelector('.aufgabe');
    ok(await page.locator('.aufgabe').count() === 5 && aufrufe.some((x) => x.aktion === 'news' && x.aufgaben === true), `${name}: fünf Aufgaben`);
    ok(await page.evaluate(() => document.querySelector('.karte-aufgaben').getBoundingClientRect().top < document.querySelector('.karte-news').getBoundingClientRect().top), `${name}: über den News`);
    ok(aufrufe.filter((x) => x.aktion === 'news').length === 1, `${name}: News nur einmal geladen`);
    ok(await page.evaluate(() => [...document.querySelectorAll('.aufgabe')].every((x) => x.getBoundingClientRect().height >= 44)), `${name}: Zeilen groß genug zum Tippen`);
    await breit('Zu erledigen'); await page.screenshot({ path: `${OUT}/zzc-${name}-aufgaben.png` });
    await page.click('.aufgabe[href="#hallen"]'); await page.waitForSelector('#formSperre'); ok(true, `${name}: Tipp öffnet Hallen`);

    // Hallensperre → Fenster mit Folgen
    ok(!await page.locator('#sperrFolgen section').count(), `${name}: ohne Folgen keine Karte`);
    await page.check('#formSperre input[value=VSE]'); await page.check('#formSperre input[name=ganz]'); await page.click('#formSperre button[type=submit]');
    await page.waitForSelector('.sf-dialog[open]');
    ok(await page.locator('.sf-liste li').count() === 3 && await page.locator('.sf-liste select').count() === 1 && await page.locator('.sf-an').count() === 1, `${name}: drei Trainings, eins verlegbar, eins findet doch statt`);
    await page.selectOption('.sf-liste select', 'MSE');
    ok(await page.evaluate(() => { const d = document.querySelector('.sf-dialog'); return d.scrollWidth <= d.clientWidth + 1; }), `${name}: Fenster ohne Querrollen`);
    await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/zzc-${name}-folgen.png` });
    // Schließen lässt es offen stehen
    await page.click('.sf-dialog [data-zu]'); await page.waitForSelector('#sperrFolgen .pb-knopf', { timeout: 6000 });
    ok(/2 Trainings entfallen .*1 Training findet doch statt/.test(await page.textContent('#sperrFolgen')), `${name}: Karte „noch nicht benachrichtigt“`);
    await page.screenshot({ path: `${OUT}/zzc-${name}-karte.png` });
    await page.waitForTimeout(1500);
    await page.click('#sperrFolgen .pb-knopf'); await page.selectOption('.sf-liste select', 'MSE'); await page.uncheck('.sf-liste li:nth-child(2) input');
    await page.click('.sf-dialog button[value=melden]'); await page.waitForSelector('.sf-dialog', { state: 'detached' });
    ok(JSON.stringify(letzte('sperrMelden').termine) === JSON.stringify([{ id: 'h1', art: 'aus', halle: 'MSE' }, { id: 'h3', art: 'an', halle: '' }]) && letzte('sperrMelden').still === false, `${name}: Auswahl kommt an`);
    ok(/14 Personen/.test(await page.textContent('.kurz-meldung')), `${name}: Rückmeldung`);
    await page.waitForFunction(() => !document.querySelector('#sperrFolgen section')); ok(true, `${name}: Karte weg`);
    // Nichts offen
    st.aufgaben = []; await oeffne('obmann', '#start'); await page.waitForFunction(() => /nichts offen/.test((document.querySelector('.karte-aufgaben') || {}).textContent || '')); ok(true, `${name}: nichts offen`);

    // Trainer: Suche starten und beenden
    await oeffne('trainer', '#termine/a'); await page.waitForSelector('.vertretung', { state: 'attached' });
    await page.click('summary:has-text("Ich kann nicht")'); await page.fill('.vertretung input', 'Bin auf Dienstreise');
    await page.locator('.vertretung').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/zzc-${name}-suchen.png` }); await breit('Termin');
    await page.click('.vertretung button'); await page.waitForSelector('.vertretung-aus');
    ok(letzte('vertretungSuchen').text === 'Bin auf Dienstreise' && letzte('vertretungSuchen').id === 'a' && /Bin auf Dienstreise/.test(await page.textContent('.vertretung-aus')), `${name}: Suche läuft`);
    await page.locator('.vertretung-aus').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/zzc-${name}-laeuft.png` });
    await page.click('.vertretung-aus button'); await page.waitForSelector('.vertretung', { state: 'attached' }); ok(letzte('vertretungSuchen').aus === true, `${name}: Suche beendet`);

    // Trainer: Anfrage annehmen; zweites Mal war jemand schneller
    for (const schneller of [false, true]) {
      st.offen = true; st.belegt = schneller; await oeffne('trainer', '#start'); await page.waitForSelector('.vt-anfrage', { timeout: 8000 }).catch(async (e) => { console.error(fehler, JSON.stringify(aufrufe).slice(0, 900), await page.evaluate(() => location.hash + document.getElementById('seite').innerHTML.slice(0, 900))); throw e; });
      ok(!await page.locator('.karte-aufgaben').count(), `${name}: keine Aufgaben in der Traineransicht`);
      if (!schneller) { await breit('Anfrage'); await page.screenshot({ path: `${OUT}/zzc-${name}-anfrage.png` }); }
      await page.click('.vt-anfrage button'); await page.waitForSelector('.vt-anfrage', { state: 'detached' });
      ok((schneller ? /Schon erledigt/ : /du übernimmst/).test(await page.textContent('.kurz-meldung')) && letzte('vertretungZusagen').id === 'v1', `${name}: ${schneller ? 'jemand war schneller' : 'übernommen'}`);
    }
    ok(!fehler.length, `${name}: keine Skriptfehler ${fehler.join(' | ')}`);
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
