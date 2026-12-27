// Aufruf: node tests/ui-zzk.test.js . /tmp/shots  (0.9.113: Terminanfragen – Trainer:in fragt an, grau mit Siegel im Kalender, Obmann bestätigt oder lehnt ab)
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
const MIXED = { vorlagen: [{ training: 'Hobby Mixed', kader: ['1LL Mixed', '2LL Mixed'], halle: 'VSE', frei: true }, { training: 'Mixedliga', kader: ['1LL Mixed', '2LL Mixed'], halle: 'MSE', frei: true }, { training: 'Hobby Kraiwiesen', kader: ['Hobby Kraiwiesn'], halle: 'VSK', haupt: 'Lea Leiter', weitere: [], frei: true }, { training: 'Kleinfeld', kader: ['U13', 'U14'], halle: 'MSE', haupt: 'Lea Leiter', bezahlt: true }], ferien: [{ name: 'Osterferien', von: '2027-03-22', bis: '2027-03-29' }, { name: 'Semesterferien', von: '2027-02-15', bis: '2027-02-20' }], trainer: ['Bergmann Bea', 'Lea Leiter'], bis: '2027-03-03',
  feiertage: { '2026-12-24': 'Heiliger Abend', '2026-12-25': 'Christtag', '2027-03-29': 'Ostermontag' }, feiertagOffen: ['1LL Mixed', '2LL Mixed', 'Hobby Kraiwiesn'], hallen: [{ halle: 'VSE', name: 'VS Eugendorf' }, { halle: 'MSE', name: 'MS Eugendorf' }, { halle: 'VSK', name: 'VS Kraiwiesen' }] };
const zeile = (id, x = {}) => Object.assign({ id, datum: '2027-01-14', tag: 'Do', beginn: '18:00', ende: '19:30', training: 'Kleinfeld', kader: 'U13', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Bergmann Bea', trainer: [{ funktion: 'Haupttrainer:in', name: 'Bergmann Bea' }], status: 'geplant', grund: '', hinweis: '', gefuehrtVon: '', assistenz: [], grundAnzeige: 'kader', meins: true, vergangen: false }, x);
const anfrage = (id, x = {}) => Object.assign({ id, art: 'neu', training: 'Kleinfeld', kader: 'U13', datum: '2027-01-12', bis: '', wochentage: null, anzahl: 0, beginn: '18:00', ende: '19:30', ort: 'MS Eugendorf', trainer: 'Bergmann Bea, Lea Leiter', bezahlt: true, bisher: '', wer: 'Bergmann Bea', status: 'offen', grund: '' }, x);
const grau = (a) => zeile('ANF|' + a.id + '|' + a.datum, { anfrage: a.id, datum: a.datum, beginn: a.beginn, ende: a.ende, status: 'angefragt' });
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (obmann) => {
      const U = Object.assign({}, TR, obmann ? { rollen: ['obmann', 'trainer'] } : {}), ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ablehnen: '', anfragen: [] };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': obmann ? 'obmann' : 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.clock.install({ time: new Date('2027-01-11T09:00:00+01:00') }); await s.page.clock.resume();
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: U };
        if (a.aktion === 'termine') x = { ok: true, termine: [zeile('r1')].concat(s.anfragen.filter((q) => q.status === 'offen').map(grau)), rueckblick: [], von: '2027-01-11', bis: '2027-03-03', sperren: [], ferien: [], kaderListe: ['U13'], trainerListe: MIXED.trainer, mixed: { ...MIXED, fragen: !obmann }, anfragen: s.anfragen, auswahl: { kader: [], spielt: [] }, stand: new Date().toISOString() };
        if (a.aktion === 'news') x = { ok: true, news: [], punkte: [], ...(a.aufgaben ? { aufgaben: s.anfragen.length ? [{ art: 'anfrage', anzahl: 1, titel: 'Termin bestätigen', text: 'Kleinfeld', link: '#termine' }] : [] } : {}) };
        if (a.aktion === 'terminExtras') x = { ok: true, fahrten: [], chat: [] };
        if (a.aktion === 'mixedSpeichern' || a.aktion === 'reiheAnlegen') { s.anfragen = [anfrage('TA1', a.von ? { art: 'reihe', datum: a.von, bis: a.bis, wochentage: a.wochentage, anzahl: 3 } : { datum: a.datum })]; x = { ok: true, anfrage: 'TA1', text: 'Anfrage an den Obmann geschickt.' }; }
        if (a.aktion === 'terminAnfrage') { if (s.ablehnen && a.was === 'ja') x = { ok: false, fehler: 'BELEGT', text: s.ablehnen }; else { s.anfragen = s.anfragen.filter((q) => q.id !== a.id); x = { ok: true, text: a.was === 'ja' ? 'Bestätigt.' : 'Abgelehnt.', nicht: [], hinweise: [] }; } }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.zu = () => ctx.close(); return s;
    };
    const breit = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    let s = await auf(false), p = s.page, bild = (n) => p.waitForTimeout(200).then(() => p.screenshot({ path: `${OUT}/zzk-${name}-${n}.png` }));
    await p.goto(URL0 + '#termine'); await p.waitForSelector('#mixedPlus'); ok(!(await p.$('.karte-anfragen')), `${name}: ohne Anfragen keine Karte`);
    await p.click('#mixedPlus'); await p.waitForSelector('#formMixed'); const knopf = () => p.$eval('.fe-speichern', (x) => x.textContent.trim());
    ok(await knopf() === 'Eintragen' && !(await p.isVisible('.mx-anfrage')), `${name}: Mixed einzeln gilt sofort`);
    // 0.9.126: Feiertag nur, wenn alle angehakten Kader Erwachsenengruppen sind
    const feld = async (k, an) => { await p.setChecked(`#formMixed [name=kader][value="${k}"]`, an); return p.textContent('#formMixed .meldung'); };
    await p.fill('#formMixed [name=datum]', '2027-03-29'); ok(!(await feld('2LL Mixed', true)), `${name}: Mixed am Feiertag geht`); ok(/Ostermontag.*Erwachsenengruppen/.test(await feld('U13', true)), `${name}: mit U13 nicht`); await p.click('.fe-speichern'); ok(!s.aufrufe.some((x) => x.aktion === 'mixedSpeichern'), `${name}: nichts gesendet`);
    ok(!/Osterferien/.test(await p.textContent('#formMixed .meldung')), `${name}: Feiertag geht vor Ferien`);
    await feld('U13', false); await p.selectOption('#formMixed [name=training]', '0'); ok(!(await feld('2LL Mixed', true)), `${name}: ohne U13 wieder frei`); await feld('2LL Mixed', false);
    await p.fill('#formMixed [name=datum]', '2027-01-12'); await p.selectOption('[name=serie]', 'woche'); await p.fill('[name=serieBis]', '2027-01-26'); ok(await knopf() === 'Beim Obmann anfragen' && await p.isVisible('.mx-anfrage'), `${name}: Mixed-Serie fragt an`);
    await p.selectOption('[name=serie]', ''); ok(await knopf() === 'Eintragen', `${name}: zurück auf einzeln`); await p.check('#formMixed [name=kader][value="U13"]');
    ok(await knopf() === 'Beim Obmann anfragen' && /Obmann prüft/.test(await p.textContent('.mx-anfrage')), `${name}: bezahlter Kader fragt an`); await p.$eval('.fe-speichern', (x) => x.scrollIntoView({ block: 'end' })); await bild('dialog');
    await p.click('.fe-speichern'); await p.waitForSelector('.fe-dialog', { state: 'detached' }); await p.waitForSelector('.karte-anfragen'); await p.waitForSelector('.tk-wartet', { state: 'attached' });
    ok(/Wartet auf die Bestätigung/.test(await p.textContent('.karte-anfragen')) && /Nicht freigegeben/.test(await p.textContent('.tk-wartet')) && !(await p.$('.tk-aus')) && await breit(p), `${name}: Anfrage und Siegel`); await bild('trainer');
    await p.$eval('.tk-wartet', (x) => x.scrollIntoView({ block: 'center' })); await bild('liste');
    for (const q of ['woche', 'tag', 'monat']) { await p.click(`[data-sicht="${q}"]`); if (q === 'tag') await p.evaluate(() => { kalenderTag = '2027-01-12'; termineNeuZeichnen(); }); await p.waitForSelector('.tk-wartet'); await p.$eval('.tk-wartet', (x) => x.scrollIntoView({ block: 'center' })); await bild(q); }
    ok(true, `${name}: grau in Woche, Tag und Monat`); await p.click('[data-sicht="liste"]');
    await p.goto(URL0 + '#termine/' + encodeURIComponent('ANF|TA1|2027-01-12')); await p.waitForSelector('.td .tk-siegel'); ok(/Noch nicht freigegeben/.test(await p.textContent('.td')) && !(await p.$('#terminExtras')) && !(await p.$('.td-teilen')) && !(await p.$('.td-stift')) && !/0 Zusagen/.test(await p.textContent('.td')), `${name}: Termin ohne Aktionen`); await bild('detail');
    await p.click('[data-ta-weg="zurueck"]'); await p.waitForFunction(() => location.hash === '#termine' && !document.querySelector('.karte-anfragen') && !document.querySelector('.tk-wartet')); ok(s.aufrufe.some((x) => x.aktion === 'terminAnfrage' && x.was === 'zurueck'), `${name}: zurückgezogen`);
    s.anfragen = [anfrage('TA9', { status: 'abgelehnt', grund: 'Halle belegt' })]; await p.reload(); await p.waitForSelector('.karte-anfragen'); ok(/Nicht bestätigt: Halle belegt/.test(await p.textContent('.karte-anfragen')) && !(await p.$('[data-ta-weg]')), `${name}: Ablehnung mit Grund`);
    ok(!s.fehler.length, `${name}: keine JS-Fehler Trainer ${s.fehler.join(' | ')}`); await s.zu();
    // Obmann
    s = await auf(true); p = s.page; s.anfragen = [anfrage('TA1', { datum: '2027-01-12' }), anfrage('TA2', { art: 'reihe', datum: '2027-01-13', bis: '2027-02-10', wochentage: [3], anzahl: 5 }), anfrage('TA3', { art: 'aendern', datum: '2027-01-15', bisher: 'Do, 14.01., 18:00–19:30, MS Eugendorf' })];
    await p.goto(URL0 + '#start'); await p.waitForSelector('.aufgabe[href="#termine"]'); await p.click('.aufgabe[href="#termine"]'); await p.waitForSelector('.karte-anfragen');
    ok((await p.$$('.ta-anfrage')).length === 3 && /Serie: .*5 Termine/.test(await p.textContent('[data-id=TA2]')) && /Bisher: Do/.test(await p.textContent('[data-id=TA3]')) && await breit(p), `${name}: Obmann sieht alle`); await bild('obmann');
    s.ablehnen = 'In dieser Halle ist zu dieser Zeit schon U18.'; await p.click('[data-id=TA1] [type=submit]'); await p.waitForFunction(() => /schon U18/.test(document.querySelector('[data-id=TA1] .meldung').textContent)); ok((await p.$$('.ta-anfrage')).length === 3, `${name}: belegt, Anfrage bleibt`);
    s.ablehnen = ''; await p.click('[data-id=TA1] [type=submit]'); await p.waitForFunction(() => !document.querySelector('[data-id=TA1]')); ok(s.aufrufe.some((x) => x.aktion === 'terminAnfrage' && x.was === 'ja' && x.id === 'TA1'), `${name}: bestätigt`);
    await p.click('[data-id=TA2] [data-ta-nein]'); await p.fill('[data-id=TA2] [name=grund]', 'Halle belegt'); await bild('ablehnen'); await p.press('[data-id=TA2] [name=grund]', 'Enter'); ok(!s.aufrufe.some((x) => x.id === 'TA2'), `${name}: Enter im Grund bestätigt nicht`);
    await p.click('[data-id=TA2] [data-ta-weg=nein]'); await p.waitForFunction(() => !document.querySelector('[data-id=TA2]')); ok(s.aufrufe.some((x) => x.id === 'TA2' && x.was === 'nein' && x.grund === 'Halle belegt'), `${name}: abgelehnt mit Grund`);
    await p.click('#mixedPlus'); await p.waitForSelector('#formMixed'); await p.check('#formMixed [name=kader][value="U13"]'); ok(await p.$eval('.fe-speichern', (x) => x.textContent.trim()) === 'Eintragen', `${name}: Obmann trägt direkt ein`);
    ok(!s.fehler.length, `${name}: keine JS-Fehler Obmann ${s.fehler.join(' | ')}`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
