// Aufruf: node tests/ui-c.test.js . /tmp/shots  (Phase C: Eingaben, Absagen, Übermitteln mit nachgebauten Antworten)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8767);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], hatTrainerdatei: true };
const tr = [{ funktion: 'Haupttrainer:in', name: 'Ibertsberger Sebastian' }];
let abgesagt = false, trotz = false;
const termine = () => ({ ok: true, alle: false, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [], coTrainings: false },
  termine: [
    { id: 'a', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: B.name, status: abgesagt ? 'abgesagt' : 'geplant', grund: abgesagt ? 'krank' : '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, kannAbsagen: !abgesagt, kannZuruecknehmen: abgesagt },
    { id: 'f', datum: iso(3), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: B.name, status: trotz ? 'geplant' : 'entfällt', grund: trotz ? 'Findet trotz Feiertag: Christtag statt' : 'Feiertag: Christtag', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, kannAbsagen: trotz, kannZuruecknehmen: false, kannTrotzdem: !trotz, trotzdemGesetzt: trotz },
    { id: 'b', datum: iso(2), beginn: '17:00', ende: '19:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Zöschg Jakob', status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'co', meineFunktion: '2. Trainer:in', trainer: tr, kannAbsagen: false, kannZuruecknehmen: false }] });
const d = new Date(), vj = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(), vm = d.getMonth() === 0 ? 12 : d.getMonth();   // Vormonat
const PRAE = { ok: true, saison: '2026/27', stand: new Date().toISOString(), summe: { stunden: '10:00', lohn: '100,00 €' },
  monate: [{ nr: vm, jahr: vj, name: 'Vormonat', stunden: '10:00', einheiten: '5', turniertage: '0', lohn: '100,00 €', status: '', kader: [] },
    { nr: d.getMonth() + 1, jahr: d.getFullYear(), name: 'Dieser Monat', stunden: '1:00', einheiten: '1', turniertage: '0', lohn: '10,00 €', status: '', kader: [] }] };
let sonder = [{ datum: iso(5), art: 'turnier', text: 'Turnier Salzburg' }, { datum: iso(-3), art: 'ausfall', text: 'Urlaub' }];
const EING = () => ({ ok: true, stand: new Date().toISOString(), gruppen: ['Kleinfeld', 'U18'], gesperrt: [], sondertage: sonder, freiTage: [{ datum: iso(3), grund: 'Feiertag: Christtag', trainings: [{ gruppe: 'Kleinfeld', beginn: '18:00', ende: '20:00', trotzdem: trotz }] }], belege: [{ datum: iso(-10), betrag: 23.5, text: 'Tape', url: 'https://drive.google.com/x' }] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    abgesagt = false; trotz = false;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'terminAbsagen') abgesagt = true;
      if (a.aktion === 'terminZuruecknehmen') abgesagt = false;
      if (a.aktion === 'trotzdem') trotz = !!a.wert;
      if (a.aktion === 'sondertag') sonder = sonder.concat([{ datum: a.datum, art: a.art, text: a.art === 'zusatz' ? a.gruppe + ' ' + a.beginn + '–' + a.ende : a.text }]);
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(), prae: PRAE, eingaben: EING(),
        trotzdem: { ok: true, text: 'Training findet trotzdem statt.' },
        terminAbsagen: { ok: true, text: 'Training abgesagt. In deiner Stundenliste als Ausfall vermerkt.' }, terminZuruecknehmen: { ok: true, text: 'Absage zurückgenommen.' },
        sondertag: { ok: true, text: 'Turnier eingetragen.' }, terminSerie: { ok: true, eintraege: [].concat(a.tage).map((datum) => ({ datum, ok: true })) }, sondertagEntfernen: { ok: true, text: 'Entfernt.' },
        praeVorschau: { ok: true, summe: 235, einsatztage: 2, rechnungen: 1, warnungen: ['Letzte Zurückweisung: Turnier fehlt'] },
        praeUebermitteln: { ok: true, text: 'PRAE übermittelt. Der Monat ist jetzt gesperrt.' },
        belegHochladen: { ok: true, text: 'Beleg gespeichert: 12,30 €.' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto('http://localhost:8767/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); }, B);
    await page.goto('http://localhost:8767/#termine'); await page.reload(); await page.click('[data-sicht=liste]');
    await page.waitForSelector('.tk');
    const offen = async (id) => { await page.goto('http://localhost:8767/#termine/' + id); await page.waitForSelector('.td'); };
    await offen('b');
    ok(!(await page.$('.td details.aktion')), name + ': kein Absagen als 2. Trainer:in');
    await offen('a');
    ok((await page.$$('.td details.aktion')).length === 1, name + ': Absagen nur beim eigenen geplanten Training (Haupttrainer:in)');
    await page.click('.td details.aktion summary');
    await page.screenshot({ path: `${OUT}/${name}-c1-absagen.png`, fullPage: true });
    await page.click('form.absage button'); // ohne Grund → Browser verhindert
    ok(!aufrufe.some(a => a.aktion === 'terminAbsagen'), name + ': Grund ist Pflicht');
    await page.fill('form.absage input[name=grund]', 'krank');
    await page.click('form.absage button');
    await page.waitForFunction(() => (document.querySelector('form.absage .meldung') || {}).textContent.includes('abgesagt'));
    const ab = aufrufe.find(a => a.aktion === 'terminAbsagen');
    ok(ab && ab.id === 'a' && ab.grund === 'krank' && ab.ausfall === true, name + ': Absage mit Grund und Ausfall-Vermerk gesendet');
    await page.waitForSelector('form.zuruecknehmen', { timeout: 5000 });
    ok(!!(await page.$('.td-kopf.tk-aus')) && (await page.textContent('#termineInhalt')).includes('abgesagt'), name + ': nach Neuladen als abgesagt angezeigt');
    await page.screenshot({ path: `${OUT}/${name}-c2-abgesagt.png`, fullPage: true });
    await page.click('form.zuruecknehmen button');
    await page.waitForSelector('.td details.aktion', { timeout: 5000 });
    ok(aufrufe.some(a => a.aktion === 'terminZuruecknehmen' && a.id === 'a'), name + ': Absage zurückgenommen');

    // Feiertag: trotzdem stattfinden lassen
    await offen('f');
    ok(!!(await page.$('form.trotzdem')), name + ': Feiertags-Training bietet „Findet trotzdem statt“');
    await page.click('form.trotzdem button');
    await page.waitForFunction(() => { const b = document.querySelector('form.trotzdem button'); return b && b.textContent.includes('Doch nicht'); }, null, { timeout: 5000 });
    ok(aufrufe.some(a => a.aktion === 'trotzdem' && a.id === 'f' && a.wert === true), name + ': Entscheidung gesendet, Termin wieder geplant');
    await page.screenshot({ path: `${OUT}/${name}-c2b-trotzdem.png`, fullPage: true });
    // Eingaben
    await page.evaluate(() => { location.hash = '#eingaben'; }); await page.waitForSelector('#formSonder');
    ok(await page.isVisible('#sonderZusatz'), name + ': Zusatztraining zeigt Gruppe und Zeiten');
    ok((await page.textContent('#eingabenInhalt')).includes('Turnier Salzburg'), name + ': kommende Sondertage gelistet');
    ok(await page.isChecked('input.trotzdem-haken'), name + ': Haken „findet trotzdem statt“ aus der Trainerdatei');
    await page.uncheck('input.trotzdem-haken');
    await page.waitForFunction(() => document.getElementById('freiTageMeldung').textContent.includes('trotzdem'));
    ok(aufrufe.some(a => a.aktion === 'trotzdem' && a.gruppe === 'Kleinfeld' && a.wert === false), name + ': Haken entfernen gesendet');
    await page.screenshot({ path: `${OUT}/${name}-c3-eingaben.png`, fullPage: true });
    await page.selectOption('#formSonder select[name=gruppe]', 'U18');
    await page.fill('#formSonder input[name=datum]', iso(7));
    await page.click('#formSonder button[type=submit]');
    await page.waitForFunction(() => document.querySelector('#formSonder .meldung').textContent.includes('eingetragen'));
    const so = aufrufe.find(a => a.aktion === 'sondertag');
    ok(so && so.art === 'zusatz' && so.gruppe === 'U18' && so.beginn === '18:00' && so.datum === iso(7), name + ': Zusatztraining gesendet');
    await page.waitForFunction(() => document.getElementById('eingabenInhalt').textContent.includes('U18 18:00'), null, { timeout: 5000 });
    { // 0.9.110: Serie
      const vorher = await page.$('#formSonder [name=serieBis]') && !(await page.isVisible('#formSonder [name=serieBis]'));
      await page.selectOption('#formSonder select[name=gruppe]', 'U18'); await page.fill('#formSonder input[name=datum]', iso(8)); await page.selectOption('#formSonder [name=serie]', 'woche'); await page.fill('#formSonder [name=serieBis]', iso(22));
      ok(vorher && /3 Tage eintragen/.test(await page.textContent('#formSonder button[type=submit]')) && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ': Sondertraining als Serie, ' + await page.textContent('#formSonder .fe-serie'));
      await page.screenshot({ path: `${OUT}/c-${name}-serie.png` });
      await page.click('#formSonder button[type=submit]'); await page.waitForFunction(() => /3 Termine eingetragen/.test(document.body.innerText));
      const se = aufrufe.find((a) => a.aktion === 'terminSerie'); ok(se.art === 'sondertag' && se.daten.art === 'zusatz' && se.daten.gruppe === 'U18' && se.tage.join() === [iso(8), iso(15), iso(22)].join(), name + ': Serie gesendet ' + JSON.stringify(se));
      await page.waitForFunction(() => document.querySelector('#formSonder') && !document.querySelector('#formSonder [name=serie]').value);
    }
    await page.selectOption('#formSonder select[name=art]', 'ausfall');
    ok(!(await page.isVisible('#sonderZusatz')), name + ': Urlaub ohne Zeitfelder');
    ok((await page.textContent('#sonderHinweis')).includes('alle deine Gruppen'), name + ': Hinweis zum Ausfall');
    await page.click('form.entfernen button');
    await page.waitForTimeout(300);
    ok(aufrufe.some(a => a.aktion === 'sondertagEntfernen'), name + ': Eintrag entfernen');
    // Beleg (0.9.18: eigener Reiter „Beleg“, „Eingaben“ heißt jetzt „Sondertrainings“)
    ok((await page.evaluate(() => SEITEN.eingaben.titel)) === 'Sondertrainings & Beleg' && !(await page.$('#eingabenInhalt #formBeleg')), name + ': Seite Sondertrainings ohne Beleg-Formular');
    await page.evaluate(() => { location.hash = '#beleg'; }); await page.waitForSelector('#formBeleg');
    ok(!(await page.$('#formSonder')), name + ': Reiter Beleg nur mit Beleg-Formular');
    await page.setInputFiles('#formBeleg input.einf-datei', { name: 'rechnung.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') });
    await page.fill('#formBeleg input[name=betrag]', '12,30');
    await page.fill('#formBeleg input[name=text]', 'Tape');
    await page.click('#formBeleg button[type=submit]');
    await page.waitForFunction(() => document.querySelector('#formBeleg .meldung').textContent.includes('gespeichert'));
    const be = aufrufe.find(a => a.aktion === 'belegHochladen');
    ok(be && be.mime === 'application/pdf' && Buffer.from(be.daten, 'base64').toString() === '%PDF-1.4 test' && be.betrag === '12,30', name + ': Beleg als Base64 gesendet');
    await page.screenshot({ path: `${OUT}/${name}-c4-beleg.png`, fullPage: true });

    // PRAE übermitteln
    await page.evaluate(() => { location.hash = '#prae'; }); await page.waitForSelector('form.uebermitteln');
    ok((await page.$$('form.uebermitteln button[type=submit]:not([disabled])')).length === 1, name + ': Übermitteln nur für abgelaufene, offene Monate');
    await page.click('form.uebermitteln button[type=submit]:not([disabled])');
    await page.waitForSelector('form.uebermitteln .vorschau:not([hidden])');
    ok((await page.textContent('form.uebermitteln:has(button[type=submit]:not([data-gesperrt])) .vorschau')).includes('235,00 €') && !aufrufe.some(a => a.aktion === 'praeUebermitteln'), name + ': erst Vorschau mit Summe und Warnung');
    await page.screenshot({ path: `${OUT}/${name}-c5-prae-vorschau.png`, fullPage: true });
    await page.click('form.uebermitteln button[type=submit]:not([disabled])');
    await page.waitForFunction(() => document.querySelector('form.uebermitteln:has(button[type=submit]:not([data-gesperrt])) .meldung').textContent.includes('übermittelt'));
    const ue = aufrufe.find(a => a.aktion === 'praeUebermitteln');
    ok(ue && ue.jahr === vj && ue.monat === vm, name + ': zweites Tippen übermittelt');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
