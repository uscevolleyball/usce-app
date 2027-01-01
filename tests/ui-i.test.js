// Aufruf: node tests/ui-i.test.js . /tmp/shots  (0.9.3: News auf der Startseite, Vereins-Veranstaltung, Ansichten Mitglied – Trainer:in – Obmann)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8773);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const BASTI = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Hobby Kraiwiesn'], hatTrainerdatei: true };
const TONI = { name: 'Trainer Toni', vorname: 'Toni', email: 't@x.at', rollen: ['trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const feier = { id: 'V|N1', typ: 'verein', datum: iso(3), beginn: '17:00', ende: '20:00', training: 'Weihnachtsfeier Verein / für alle', kader: 'Alle',
  ort: 'Volksschule Eugendorf', adresse: 'Dorf 5, 5301 Eugendorf', status: 'geplant', grund: '', hinweis: 'Weihnachtsfeier des Vereins', trainer: [], assistenz: [],
  meins: true, vergangen: false, kannZusagen: true, meineAntwort: '' };
const news = [
  { id: 'S|x', art: 'sperre', titel: 'Halle gesperrt: VS Eugendorf', datum: iso(2), von: '17:00', bis: '19:00', text: 'Gemeinderat' },
  { id: 'N1', art: 'veranstaltung', titel: feier.training, datum: feier.datum, von: '17:00', bis: '20:00', ort: feier.ort, adresse: feier.adresse, text: feier.hinweis, fuer: 'Alle', termin: 'V|N1' },
  { id: 'F|y', art: 'ferien', titel: 'Weihnachtsferien', datum: iso(9), datumBis: iso(24), text: 'Ferientrainings statt Regeltraining' }];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    let ich = BASTI;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: ich },
        news: { ok: true, news: a.ansicht === 'obmann' ? news.concat([{ id: 'N2', art: 'info', titel: 'U18-Elternabend', datum: '', text: 'nur U18', fuer: 'U18' }]) : news,
          darfBearbeiten: a.ansicht === 'obmann', kaderListe: ['Kleinfeld', 'U18'] },
        termine: { ok: true, termine: [feier], rueckblick: [], sperren: [], ferien: [], kaderListe: [], auswahl: { kader: [], spielt: ich.spielt }, von: iso(0), bis: iso(70) },
        terminSerie: { ok: true, eintraege: [].concat(a.tage).map((datum) => ({ datum, ok: true })) },
        newsSpeichern: { ok: true, id: 'N3', text: 'Veranstaltung angelegt.' },
        spielerRolle: { ok: true, benutzer: Object.assign({}, ich, { rollen: ich.rollen.concat(['spieler']) }), text: 'Spieler-Ansicht eingeschaltet.' },
        zusage: { ok: true, antwort: 'zu', text: 'Zugesagt.' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8773/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); }, BASTI);
    await page.goto('http://localhost:8773/'); await page.reload();
    await page.waitForSelector('#navi');
    // Ansichten: Mitglied zuerst und Standard
    const knoepfe = await page.$$eval('#ansichtLeiste [data-ansicht]', bs => bs.map(b => b.textContent.trim()));
    ok(knoepfe.join('|') === 'Mitglied|Trainer:in|Obmann|Kassier', name + ': Reihenfolge ' + knoepfe.join('|'));
    ok(await page.$eval('#ansichtLeiste [data-ansicht].aktiv', b => b.textContent.trim()) === 'Mitglied', name + ': Mitgliederansicht ist Standard');
    ok(!(await page.$('#mitgliedFrage')) && !(await page.$('#formSpielerRolle')), name + ': keine Hinzufügen-Karte, wenn schon Mitglied');
    // News zwischen Begrüßung und Nächste Termine
    await page.waitForSelector('.karte-news .news-eintrag');
    const reihenfolge = await page.$$eval('#seite > section, #seite > div', els => els.filter(e => e.id !== 'startUpdate').map(e => e.id || e.className));   // 0.9.18: Update-Karte (leer) steht davor
    ok(reihenfolge.filter((x) => !['startAufgaben', 'startVertretung'].includes(x)).join().startsWith('story-platz,startErstes,startNews,') && reihenfolge.indexOf('startNaechste') > 2, name + ': News direkt unter der Begrüßung ' + reihenfolge.join(','));
    const text = await page.$eval('.karte-news', e => e.textContent);
    ok(/Weihnachtsfeier Verein/.test(text) && /17:00 – 20:00/.test(text) && /Dorf 5, 5301 Eugendorf/.test(text), name + ': Weihnachtsfeier mit Zeit und Adresse');
    ok(/Halle gesperrt: VS Eugendorf/.test(text) && /Weihnachtsferien/.test(text), name + ': Hallensperre und Ferien');
    ok(!(await page.$('#knopfNewsNeu')), name + ': Mitglieder können nichts anlegen');
    ok(aufrufe.some(a => a.aktion === 'news' && a.ansicht === 'spieler'), name + ': News mit Ansicht angefragt');
    await page.screenshot({ path: `${OUT}/i-${name}-start.png`, fullPage: true });
    // Veranstaltung öffnen: Detail mit Adresse, Zusage möglich
    await page.click('.karte-news a[href^="#termine/"]');
    await page.waitForSelector('.td');
    const det = await page.$eval('.td', e => e.textContent);
    ok(/Volksschule Eugendorf, Dorf 5/.test(det) && /Weihnachtsfeier des Vereins/.test(det), name + ': Detail mit Ort, Adresse, Beschreibung');
    await page.screenshot({ path: `${OUT}/i-${name}-detail.png`, fullPage: true });
    // Obmann: anlegen
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#start'; });
    await page.reload();
    await page.waitForSelector('#knopfNewsNeu');
    ok(/U18-Elternabend/.test(await page.$eval('.karte-news', e => e.textContent)) && await page.$('[data-news-loeschen="N1"]'), name + ': Obmann sieht alles mit Löschen');
    await page.click('#knopfNewsNeu');
    await page.waitForSelector('#formNews');
    ok((await page.$$eval('#formNews input[name=kader]', xs => xs.map(x => x.value))).join() === 'Kleinfeld,U18', name + ': Kader-Auswahl aus der Antwort');
    { // 0.9.110: Serie, nicht bei „Info“
      await page.fill('#formNews [name=titel]', 'Stammtisch'); await page.fill('#formNews [name=datum]', iso(20)); await page.selectOption('#formNews [name=serie]', 'woche'); await page.fill('#formNews [name=serieBis]', iso(34));
      ok(/3 Termine eintragen/.test(await page.textContent('#formNews button[type=submit]')), name + ': Veranstaltung als Serie');
      await page.click('#formNews button[type=submit]'); await page.waitForFunction(() => /Datum und Beginn/.test(document.querySelector('#formNews .meldung').textContent)); await page.fill('#formNews [name=von]', '19:00');
      await page.screenshot({ path: `${OUT}/i-${name}-serie.png` });
      await page.click('#formNews button[type=submit]'); await page.waitForFunction(() => /3 Termine eingetragen/.test(document.body.innerText));
      const se = aufrufe.find((a) => a.aktion === 'terminSerie'); ok(se.art === 'veranstaltung' && se.daten.titel === 'Stammtisch' && !('datum' in se.daten) && se.tage.join() === [iso(20), iso(27), iso(34)].join(), name + ': Serie gesendet');
      await page.waitForFunction(() => !document.querySelector('#formNews') && document.querySelector('#knopfNewsNeu')); await page.waitForTimeout(900); await page.click('#knopfNewsNeu'); await page.waitForSelector('#formNews');
      await page.selectOption('#formNews [name=art]', 'info'); ok(!(await page.isVisible('#formNews [name=serie]')), name + ': Info ohne Serie'); await page.selectOption('#formNews [name=art]', 'veranstaltung');
    }
    await page.fill('#formNews [name=titel]', 'Vereinsturnier');
    await page.fill('#formNews [name=datum]', iso(20));
    await page.fill('#formNews [name=von]', '10:00');
    await page.fill('#formNews [name=bis]', '16:00');
    await page.fill('#formNews [name=ort]', 'MS Eugendorf');
    await page.click('#formNews button[type=submit]');
    await page.waitForFunction(() => /angelegt/.test((document.querySelector('#formNews .meldung') || {}).textContent || ''));
    const ges = aufrufe.filter(a => a.aktion === 'newsSpeichern').pop();
    ok(ges && ges.titel === 'Vereinsturnier' && ges.datum === iso(20) && ges.von === '10:00' && ges.alle === true && ges.art === 'veranstaltung', name + ': Speichern schickt die Felder');
    await page.screenshot({ path: `${OUT}/i-${name}-obmann.png`, fullPage: true });
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(breit, name + ': kein waagrechtes Scrollen');
    // Trainer:in ohne Mitgliederansicht: Abfrage, „Nein“ blendet sie dauerhaft aus
    ich = TONI;
    await page.evaluate((b) => { localStorage.clear(); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); }, TONI);
    await page.reload();
    await page.waitForSelector('#mitgliedFrage');
    ok(await page.isHidden('#ansichtLeiste'), name + ': Trainer:in hat zuerst nur die Traineransicht');
    await page.click('#knopfMitgliedNein');
    ok(!(await page.$('#mitgliedFrage')), name + ': Nein blendet die Frage aus');
    await page.reload();
    await page.waitForSelector('#startNaechste');
    ok(!(await page.$('#mitgliedFrage')), name + ': Frage kommt nach Nein nicht wieder');
    await page.evaluate(() => localStorage.removeItem('usce.mitgliedFrage'));
    await page.reload();
    await page.waitForSelector('#mitgliedFrage');
    await page.click('#formSpielerRolle button[type=submit]');
    await page.waitForFunction(() => location.hash === '#profil');   // 0.9.145: dort die Gruppe wählen
    ok(aufrufe.some(a => a.aktion === 'spielerRolle' && a.wert === true), name + ': Ja schaltet die Mitgliederansicht ein');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
