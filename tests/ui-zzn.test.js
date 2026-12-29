// Aufruf: node tests/ui-zzn.test.js . /tmp/shots  (0.9.120: „+ Termin“ → Training oder Spieltag)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8865;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const TR = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen: ['trainer', 'spieler'], kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true };
const MIXED = { vorlagen: [{ training: 'Hobby Mixed', kader: ['1LL Mixed', '2LL Mixed'], halle: 'VSE', frei: true }, { training: 'Mixedliga', kader: ['1LL Mixed', '2LL Mixed'], halle: 'MSE', frei: true }, { training: 'Hobby Kraiwiesen', kader: ['Hobby Kraiwiesn'], halle: 'VSK', haupt: 'Lea Leiter', weitere: [], frei: true }, { training: 'Kleinfeld', kader: ['U13', 'U14'], halle: 'MSE', haupt: 'Lea Leiter', bezahlt: true }], ferien: [{ name: 'Semesterferien', von: '2027-02-15', bis: '2027-02-20' }], trainer: ['Bergmann Bea', 'Lea Leiter'], bis: '2027-03-03',
  feiertage: { '2026-12-24': 'Heiliger Abend', '2026-12-25': 'Christtag' }, hallen: [{ halle: 'VSE', name: 'VS Eugendorf' }, { halle: 'MSE', name: 'MS Eugendorf' }, { halle: 'VSK', name: 'VS Kraiwiesen' }] };
const WAHL = { kader: ['1LL Mixed', '2LL Mixed', 'Hobby Kraiwiesn', 'U13', 'U14'], orte: ['Oberndorf Stadthalle', 'MS Henndorf'], bis: '2027-08-31' };
const APP = { id: 'S0001', datum: '2027-01-23', kader: ['U13'], bezeichnung: 'Spieltag', ort: 'Oberndorf Stadthalle', beginn: '10:00', treffpunkt: '09:00, Parkplatz', gegner: 'Hallein', von: 'Bergmann Bea' };
const zeile = (id, x = {}) => Object.assign({ id, datum: '2027-01-14', tag: 'Do', beginn: '18:00', ende: '19:30', training: 'Kleinfeld', kader: 'U13', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Bergmann Bea', trainer: [{ funktion: 'Haupttrainer:in', name: 'Bergmann Bea' }], status: 'geplant', grund: '', hinweis: '', gefuehrtVon: '', assistenz: [], grundAnzeige: 'kader', meins: true, vergangen: false }, x);
const anfrage = (id, x = {}) => Object.assign({ id, art: 'neu', training: 'Kleinfeld', kader: 'U13', datum: '2027-01-12', bis: '', wochentage: null, anzahl: 0, beginn: '18:00', ende: '19:30', ort: 'MS Eugendorf', trainer: 'Bergmann Bea, Lea Leiter', bezahlt: true, bisher: '', wer: 'Bergmann Bea', status: 'offen', grund: '' }, x);
const grau = (a) => zeile('ANF|' + a.id + '|' + a.datum, { anfrage: a.id, datum: a.datum, beginn: a.beginn, ende: a.ende, status: 'angefragt' });
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (obmann) => {
      const U = Object.assign({}, TR, obmann ? { rollen: ['obmann', 'trainer'] } : {}), ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ablehnen: '', anfragen: [], spiele: [], antwort: null };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': obmann ? 'obmann' : 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.clock.install({ time: new Date('2027-01-11T09:00:00+01:00') }); await s.page.clock.resume();
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: U };
        if (a.aktion === 'termine') x = { ok: true, termine: [zeile('r1')].concat(s.spiele, s.anfragen.filter((q) => q.status === 'offen').map(grau)), rueckblick: [], von: '2027-01-11', bis: '2027-03-03', sperren: [], ferien: [], kaderListe: ['U13'], trainerListe: MIXED.trainer, mixed: { ...MIXED, fragen: !obmann }, spieltag: { ...WAHL, fragen: obmann ? [] : ['U13', 'U14'] }, anfragen: s.anfragen, auswahl: { kader: [], spielt: [] }, stand: new Date().toISOString() };
        if (a.aktion === 'news') x = { ok: true, news: [], punkte: [], ...(a.aufgaben ? { aufgaben: s.anfragen.length ? [{ art: 'anfrage', anzahl: 1, titel: 'Termin bestätigen', text: 'Kleinfeld', link: '#termine' }] : [] } : {}) };
        if (a.aktion === 'spieltage') x = { ok: true, darfEintragen: true, auswahl: { ...WAHL, fragen: [] }, spieltage: [{ id: 'S0001', quelle: 'app', datum: '2027-01-23', kader: ['U13'], bezeichnung: 'Spieltag', ort: 'Oberndorf Stadthalle', beginn: '10:00', treffpunkt: '09:00, Parkplatz', gegner: 'Hallein', heim: false, buffet: [], live: {}, app: APP, darfAendern: true }, { id: 'JK|2027-01-30', quelle: 'jk', datum: '2027-01-30', kader: ['U14'], bezeichnung: 'Turnier', ort: '', beginn: '', heim: false, buffet: [], live: {}, app: null }] };
        if (/^spieltag(Speichern|Loeschen)$/.test(a.aktion)) x = s.antwort || { ok: true, id: 'S0001', termin: 'T|' + a.datum + '|U13', text: 'Spieltag gespeichert.', hinweise: [] };
        if (a.aktion === 'terminExtras') x = { ok: true, fahrten: [], chat: [] };
        if (a.aktion === 'mixedSpeichern' || a.aktion === 'reiheAnlegen') { s.anfragen = [anfrage('TA1', a.von ? { art: 'reihe', datum: a.von, bis: a.bis, wochentage: a.wochentage, anzahl: 3 } : { datum: a.datum })]; x = { ok: true, anfrage: 'TA1', text: 'Anfrage an den Obmann geschickt.' }; }
        if (a.aktion === 'terminAnfrage') { if (s.ablehnen && a.was === 'ja') x = { ok: false, fehler: 'BELEGT', text: s.ablehnen }; else { s.anfragen = s.anfragen.filter((q) => q.id !== a.id); x = { ok: true, text: a.was === 'ja' ? 'Bestätigt.' : 'Abgelehnt.', nicht: [], hinweise: [] }; } }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.zu = () => ctx.close(); return s;
    };
    const breit = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    let s = await auf(false), p = s.page; const bild = (n) => p.waitForTimeout(200).then(() => p.screenshot({ path: `${OUT}/zzn-${name}-${n}.png` })), F = '#formSpieltag ', letzte = (x) => s.aufrufe.filter((a) => a.aktion === x).pop();
    await p.goto(URL0 + '#termine'); await p.waitForSelector('#terminPlus'); await p.click('#terminPlus'); await p.waitForSelector('.art-dialog');
    ok((await p.$$eval('.art-wahl button', (l) => l.map((x) => x.textContent.trim()).join())) === 'Training,Spieltag' && !(await p.$('#formMixed')), `${name}: zuerst Training oder Spieltag`); await bild('auswahl');
    await p.click('[data-art=training]'); await p.waitForSelector('#formMixed'); ok(!(await p.$('.art-dialog')), `${name}: Training wie bisher`); await p.click('.fe-dialog .fb-zu');
    await p.click('#terminPlus'); await p.click('[data-art=spieltag]'); await p.waitForSelector(F);
    ok(await p.isVisible(F + '[name=halle]') && !(await p.isVisible(F + '[name=ort]')) && !(await p.$(F + '[name=serie]')) && (await p.$$eval(F + '[name=halle] option', (l) => l.map((x) => x.value).join())) === ',VSE,MSE', `${name}: Heimspiel mit VSE/MSE, keine Serie`); await bild('heim');
    const meld = () => p.textContent(F + '.meldung'), los = () => p.click(F + '.fe-speichern'), nein = async (re) => { await los(); const m = await meld(); ok(re.test(m) && !letzte('spieltagSpeichern'), `${name}: ${m}`); };
    await nein(/Tag/); await p.fill(F + '[name=datum]', '2027-01-23'); await nein(/Halle/); await p.click(F + '.sp-arten label:nth-child(2)'); ok(await p.isVisible(F + '[name=ort]') && !(await p.isVisible(F + '[name=halle]')), `${name}: Auswärts fragt wo`);
    await nein(/wo gespielt/); await p.fill(F + '[name=ort]', 'Oberndorf Stadthalle'); await nein(/Spielbeginn/); await p.fill(F + '[name=beginn]', '10:00'); await nein(/trefft/); await p.fill(F + '[name=treffZeit]', '10:30'); await nein(/vor dem/);
    await p.fill(F + '[name=treffZeit]', '09:00'); await p.fill(F + '[name=treffWo]', 'Parkplatz'); await nein(/Kader/); await p.check(F + '[value="2LL Mixed"]'); ok(/Eintragen/.test(await p.textContent(F + '.fe-speichern')) && !(await p.isVisible(F + '.mx-anfrage')), `${name}: Mixed ohne Freigabe`);
    await p.check(F + '[value="U13"]'); await p.uncheck(F + '[value="2LL Mixed"]'); await p.fill(F + '[name=gegner]', 'Hallein'); ok(/anfragen/.test(await p.textContent(F + '.fe-speichern')) && await p.isVisible(F + '.mx-anfrage') && /Auswärtsspiel gegen Hallein/.test(await p.textContent(F + '.fe-vorschau')), `${name}: bezahlter Kader fragt den Obmann`);
    await bild('auswaerts'); ok(await p.$eval('.fe-dialog', (x) => x.scrollWidth <= x.clientWidth + 1), `${name}: Formular ohne Überlauf`);
    s.antwort = { ok: false, fehler: 'BELEGT', text: 'U13 hat an diesem Tag schon einen Spieltag.' }; await los(); await p.waitForFunction(() => /schon einen/.test(document.querySelector('#formSpieltag .meldung').textContent)); ok(await p.isEnabled(F + '.fe-speichern'), `${name}: Ablehnung bleibt im Formular`);
    s.antwort = { ok: true, anfrage: 'TA1', text: 'Anfrage an den Obmann geschickt.' }; s.anfragen = [anfrage('TA1', { art: 'spieltag', training: 'Auswärtsspiel gegen Hallein', datum: '2027-01-23', beginn: '10:00', ende: '', ort: 'Oberndorf Stadthalle', treffpunkt: '09:00, Parkplatz', trainer: '', bezahlt: false, hinweis: 'An diesem Tag steht in dieser Halle auch: Kleinfeld.' })];
    await los(); await p.waitForSelector('.karte-anfragen'); const d = letzte('spieltagSpeichern'); ok(d.kader.join() === 'U13' && d.ort === 'Oberndorf Stadthalle' && d.beginn === '10:00' && d.treffpunkt === '09:00, Parkplatz' && d.gegner === 'Hallein' && d.id === '' && d.datum === '2027-01-23', `${name}: gesendet ${JSON.stringify(d)}`);
    ok(/ab 10:00/.test(await p.textContent('.karte-anfragen')) && /Treffpunkt 09:00 Uhr, Parkplatz/.test(await p.textContent('.karte-anfragen')), `${name}: Anfrage ${await p.textContent('.karte-anfragen')}`);
    // eingetragen: Detail, Wochenansicht, ändern
    const T = 'T|2027-01-23|U13', spiel = (x) => zeile(T, { typ: 'turnier', datum: '2027-01-23', beginn: '10:00', ende: '10:00', training: 'Auswärtsspiel gegen Hallein', ort: 'Oberndorf Stadthalle', halle: '', treffpunkt: '09:00, Parkplatz', gegner: 'Hallein', spieltag: APP, ...x });
    s.anfragen = []; s.antwort = null; s.spiele = [spiel()]; await p.goto(URL0 + '#termine/' + encodeURIComponent(T)); await p.reload(); await p.waitForSelector('.td-kopf'); let t = await p.textContent('.td');
    ok(/ab 10:00/.test(t) && /Treffpunkt/.test(t) && /09:00 Uhr, Parkplatz/.test(t) && /Oberndorf/.test(t), `${name}: Detail ${t.replace(/\s+/g, ' ').slice(0, 200)}`); await bild('detail');
    await p.click('.td-stift'); await p.waitForSelector(F); ok(await p.inputValue(F + '[name=ort]') === 'Oberndorf Stadthalle' && await p.inputValue(F + '[name=treffZeit]') === '09:00' && await p.inputValue(F + '[name=treffWo]') === 'Parkplatz' && await p.inputValue(F + '[name=bezeichnung]') === '' && await p.isChecked(F + '[value="U13"]'), `${name}: Formular gefüllt`);
    await p.fill(F + '[name=datum]', '2027-01-24'); s.spiele = [spiel({ id: 'T|2027-01-24|U13', datum: '2027-01-24' })]; await los(); await p.waitForFunction(() => decodeURIComponent(location.hash) === '#termine/T|2027-01-24|U13'); ok(letzte('spieltagSpeichern').id === 'S0001', `${name}: geändert, Ansicht geht mit`);
    s.spiele = [spiel({ id: 'T|2027-01-16|U13', datum: '2027-01-16' })]; await p.goto(URL0 + '#termine'); await p.reload(); await p.click('[data-sicht=woche]'); await p.waitForSelector('.sp-weich .kal-woche'); const wb = await p.$('.kal-block[data-termin^="T|"]'); if (wb) { const h = await wb.evaluate((e) => ({ height: e.offsetHeight })); ok(h.height > 20 && /ab 10:00/.test(await wb.textContent()), `${name}: Woche ${h.height}`); } else ok(false, `${name}: Woche ohne Spieltag`); await bild('woche');
    // Reiter Spieltage: dasselbe Formular
    await p.goto(URL0 + '#spieltage'); await p.waitForSelector('.st-eintrag'); ok((await p.$$('[data-st]')).length === 1 && /gegen Hallein/.test(await p.textContent('.st-liste')) && /Treffpunkt 09:00/.test(await p.textContent('.st-liste')) && await breit(p), `${name}: Reiter Spieltage`); await bild('reiter');
    await p.click('[data-st]'); await p.waitForSelector(F); await p.click('[data-sp-weg]'); ok(!letzte('spieltagLoeschen'), `${name}: Löschen fragt nach`); await p.click('[data-sp-weg]'); await p.waitForFunction(() => !document.querySelector('#formSpieltag')); ok(letzte('spieltagLoeschen').id === 'S0001', `${name}: gelöscht`);
    await p.click('#stNeu'); await p.waitForSelector(F); ok(await p.inputValue(F + '[name=beginn]') === '' && await p.isChecked(F + '[value=heim]'), `${name}: neu ist leer`); ok(!s.fehler.length, `${name}: keine Fehler ${s.fehler}`); await s.zu();
    // Obmann: Bestätigungskarte
    s = await auf(true); p = s.page; s.anfragen = [anfrage('TA1', { art: 'spieltag', training: 'Heimspiel gegen Hallein', datum: '2027-01-23', beginn: '10:00', ende: '', trainer: '', bezahlt: false, treffpunkt: '09:00', hinweis: 'An diesem Tag steht in dieser Halle auch: Kleinfeld 17:00–18:30.' })];
    await p.goto(URL0 + '#termine'); await p.waitForSelector('.ta-anfrage'); ok(/steht in dieser Halle auch/.test(await p.textContent('.ta-anfrage')) && await breit(p), `${name}: Obmann sieht den Hinweis`); await bild('obmann'); await p.click('.ta-anfrage [type=submit]'); await p.waitForFunction(() => !document.querySelector('.ta-anfrage')); ok(letzte('terminAnfrage').was === 'ja' && !s.fehler.length, `${name}: bestätigt ${s.fehler}`); await s.zu();
  }));
  await browser.close();
srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
