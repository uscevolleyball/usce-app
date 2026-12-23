// Aufruf: node tests/ui-m.test.js . /tmp/shots  (0.9.8: Absage mit Grund, Anwesenheit, Buffet-Schichtplan)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8777);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const LENA = { name: 'Lang Lena', vorname: 'Lena', email: 'l@x.at', rollen: ['spieler'], kader: [], spielt: ['U14 LK'] };
const MARI = { name: 'Brunthaler Marianne', vorname: 'Marianne', email: 'm@x.at', rollen: ['vorstand', 'trainer', 'spieler', 'buffet'], kader: [], spielt: [], hatTrainerdatei: true };
const MAX = { name: 'Moser Max', vorname: 'Max', email: 'x@x.at', rollen: ['spieler'], kader: [], spielt: ['U14 LK'], mitgliedsId: 'M0011, M0012', kinder: [{ id: 'M0011', name: 'Moser Max', vorname: 'Max', kader: ['U14 LK'] }, { id: 'M0012', name: 'Moser Mia', vorname: 'Mia', kader: ['U14 LK'] }] };
const PHIL = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const p2 = (n) => String(n).padStart(2, '0'), d0 = new Date(), iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const plus = (n) => iso(new Date(+d0 + n * 864e5));
const posten = (art, anzahl, name, zeit, ein = []) => ({ art, anzahl, name, zeit, posten: (art === 'bring' ? 'Bringen: ' : '') + name + (zeit ? ' · ' + zeit : ''), eintraege: ein, frei: anzahl - ein.length });
const buffet = (orga) => ({ ok: true, orga, meinName: 'x', namen: orga ? ['Brunthaler Marianne'] : ['Lang Lena'], stand: new Date().toISOString(),
  kaderListe: ['Kleinfeld', 'U13', 'U14 LK'], turniere: { [plus(12)]: ['Kleinfeld'] }, vorlage: { dienste: '4x Hallenaufbau | 09:00–10:00\n3x Ersatz', bring: '3x Kuchen' },
  buffets: [{ id: 'B0001', datum: plus(12), anlass: 'Turnier 3DLL', halle: 'VSE', team: 'U14 LK', info: 'Bitte 30 min früher da sein.', kannEintragen: true, vergangen: false, dienste: '', bring: '',
    kader: orga ? ['Lena Lang', 'Max Moser'] : undefined,
    posten: [posten('dienst', 4, 'Hallenaufbau', '09:00–10:00', [{ name: 'Mia Husberg / Alina Grösslinger', notiz: '', zufall: false, meins: false, kannAustragen: orga }, { name: 'Lena Lang', notiz: '', meins: true, kannAustragen: true }]),
      posten('dienst', 1, 'Bar und Kassa', '10:00–Schluss'), posten('dienst', 2, 'Pizzaiolo', '10:00–Schluss', [{ name: 'Max Moser', zufall: true, meins: false, kannAustragen: orga }]),
      posten('dienst', 1, 'Elternteil', '09:30–14:00'), posten('dienst', 4, 'Abbau', 'Ende Turnier–Schluss'), posten('dienst', 3, 'Ersatz', ''),
      posten('bring', 3, 'Kuchen', '', [{ name: 'Lena Lang', notiz: 'Cakepops', meins: true, kannAustragen: true }]), posten('bring', 3, 'Salat', '')] }] });
const anw = { ok: true, obmann: false, kader: 'U14 LK', pflicht: true, kaderListe: [{ name: 'U14 LK', anzahl: 3, pflicht: true }, { name: 'Kleinfeld', anzahl: 12, pflicht: false }],
  trainings: 10, turniere: 2, letztesTraining: plus(-1), letztesTurnier: plus(-3), seit: '2026-09-01', stand: new Date().toISOString(),
  personen: [{ name: 'Lena Lang', tr: [9, 0, 1, 0], tu: [2, 0, 0, 0] }, { name: 'Maximilian Moser-Wagenhuber', tr: [6, 3, 0, 1], tu: [1, 1, 0, 0] }, { name: 'Mia Moser', tr: [2, 0, 3, 5], tu: [0, 0, 0, 2] }] };
const lk = { id: 'lk2', datum: plus(1), beginn: '17:00', ende: '19:00', training: 'Leistungskader', kader: 'U14 LK, U16 LK', ort: 'MS Eugendorf', status: 'geplant', haupt: 'Bammer Philipp',
  trainer: [{ funktion: 'Haupttrainer:in', name: 'Bammer Philipp' }], meins: true, kannZusagen: true, pflicht: true, meineAntwort: '' };
const termine = { ok: true, termine: [lk], rueckblick: [], sperren: [], ferien: [], kaderListe: [], trainerListe: [], von: plus(0), bis: plus(30), auswahl: { kader: [], spielt: ['U14 LK'] }, stand: new Date().toISOString() };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = []; let ich = LENA;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: ich }, termine, anwesenheit: anw, buffet: buffet(ich === MARI),
        news: { ok: true, news: ich === LENA ? [{ id: 'Z|lk3', art: 'pflicht', titel: 'Bitte zu- oder absagen: Leistungskader', datum: plus(3), von: '17:00', bis: '19:00', termin: 'lk3', text: 'In deinem Kader gilt An-/Abmeldepflicht.' },
          { id: 'BN|B0001', art: 'buffet', titel: 'Buffet-Dienst U14 LK · Turnier 3DLL', datum: plus(12), von: '09:00', buffet: 'B0001', text: 'Noch 12 Dienstplätze frei.' }]
          : [{ id: 'A|lk2|l', art: 'absage', titel: 'Absage: Lang Lena', datum: plus(1), von: '17:00', bis: '19:00', termin: 'lk2', text: 'Leistungskader · Krank: Fieber' }], darfBearbeiten: false },
        zusage: { ok: true, text: 'Abgesagt (Krank).' }, buffetSpeichern: { ok: true, text: 'Lena Lang eingetragen: Bar und Kassa.', anzahl: 5 } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    const als = async (b, ansicht, hash) => {
      ich = b;
      await page.goto('http://localhost:8777/');
      await page.evaluate(([b, a, h]) => { localStorage.clear(); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', a); location.hash = h; }, [b, ansicht, hash]);
      await page.reload();
    };
    // Spielerin: Startseite ohne „Angemeldet als“, Pflicht- und Buffet-Hinweis
    await als(LENA, 'spieler', '#start');
    await page.waitForSelector('.news-pflicht');
    ok(!/Angemeldet als/.test(await page.textContent('#seite')), name + ': Zeile „Angemeldet als“ ist weg');
    ok(await page.$('.news-buffet a[href="#buffet/B0001"]'), name + ': Buffet-News verlinkt den Schichtplan');
    await page.screenshot({ path: `${OUT}/m-${name}-start-spieler.png` });
    // Absage braucht Grund
    await page.evaluate(() => { location.hash = '#termine/lk2'; });
    await page.waitForSelector('form.zusage');
    await page.click('form.zusage button[value=ab]');
    ok(await page.isVisible('.absage-grund'), name + ': Absagen öffnet Grund-Auswahl');
    await page.click('form.zusage button[value=absenden]');
    ok(/Grund/.test(await page.textContent('form.zusage .meldung')) && !aufrufe.some(a => a.aktion === 'zusage'), name + ': ohne Grund wird nichts gesendet');
    await page.selectOption('select[name=abgrund]', 'krank');
    await page.fill('input[name=abtext]', 'Fieber');
    await page.screenshot({ path: `${OUT}/m-${name}-absage.png` });
    await page.click('form.zusage button[value=absenden]');
    await page.waitForFunction(() => /Abgesagt/.test(document.querySelector('form.zusage .meldung').textContent));
    const z = aufrufe.filter(a => a.aktion === 'zusage').pop();
    ok(z.antwort === 'ab' && z.grund === 'krank' && z.kommentar === 'Fieber', name + ': Absage mit Grund gesendet');
    // Buffet als Spielerin
    await page.evaluate(() => { location.hash = '#buffet/B0001'; });
    await page.waitForSelector('.bf-posten');
    ok((await page.$$('.bf-posten')).length === 8 && !(await page.$('[data-bf-zufall]')), name + ': Schichtplan ohne Orga-Knöpfe');
    ok(await page.$$eval('.bf-meins', x => x.length) === 2, name + ': eigene Einträge hervorgehoben');
    await page.evaluate(() => { document.querySelectorAll('.bf-eintragen')[1].open = true; });
    await page.click('.bf-eintragen[open] button[type=submit]');
    await page.waitForTimeout(300);
    const e = aufrufe.filter(a => a.aktion === 'buffetSpeichern').pop();
    ok(e && e.art === 'eintragen' && e.posten === 'Bar und Kassa · 10:00–Schluss' && e.name === 'Lang Lena', name + ': selbst eintragen ' + JSON.stringify(e));
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': Buffet ohne waagrechtes Scrollen');
    await page.screenshot({ path: `${OUT}/m-${name}-buffet-spieler.png`, fullPage: true });
    // Marianne: Orga
    await als(MARI, 'trainer', '#buffet');
    await page.waitForSelector('[data-bf-zufall]');
    const navi = await page.$$eval('#navi a', as => as.map(a => a.dataset.reiter).join(' ').split(' '));
    ok(navi.includes('buffet') && navi.includes('anwesenheit'), name + ': Marianne hat Buffet + Anwesenheit ' + navi.join('|'));
    await page.click('[data-bf-zufall]');
    await page.waitForTimeout(300);
    ok(aufrufe.filter(a => a.aktion === 'buffetSpeichern').pop().art === 'zufall', name + ': Zufalls-Knopf');
    await page.waitForTimeout(700);
    await page.click('#knopfBuffetNeu');
    await page.fill('#formBuffet input[name=datum]', plus(12));
    await page.dispatchEvent('#formBuffet input[name=datum]', 'change');
    const dis = await page.$$eval('#formBuffet select[name=team] option[disabled]', o => o.map(x => x.value));
    ok(dis.join() === 'Kleinfeld', name + ': Team mit eigenem Turnier ausgegraut');
    ok(/Hallenaufbau/.test(await page.inputValue('#formBuffet textarea[name=dienste]')), name + ': Vorlage vorausgefüllt');
    await page.selectOption('#formBuffet select[name=team]', 'U14 LK');
    await page.fill('#formBuffet input[name=anlass]', 'Turnier 3DLL');
    await page.screenshot({ path: `${OUT}/m-${name}-buffet-formular.png`, fullPage: true });
    await page.click('#formBuffet button[type=submit]');
    await page.waitForTimeout(300);
    const neu = aufrufe.filter(a => a.aktion === 'buffetSpeichern').pop();
    ok(neu.team === 'U14 LK' && neu.datum === plus(12) && /Ersatz/.test(neu.dienste), name + ': Buffet anlegen schickt Daten');
    // Eltern-Zugang mit zwei Kindern: Umschalter
    await als(MAX, 'spieler', '#start');
    await page.waitForSelector('#kindLeiste:not([hidden]) button');
    ok((await page.$$eval('#kindLeiste button', b => b.map(x => x.textContent))).join() === 'Max,Mia' && /Hallo Max/.test(await page.textContent('#seite')), name + ': Umschalter je Kind, Gruß für Max');
    await page.click('#kindLeiste button[data-kind=M0012]');
    await page.waitForFunction(() => /Hallo Mia/.test(document.querySelector('#seite').textContent));
    await page.waitForTimeout(300);
    ok(aufrufe.slice(-3).every(a => a.fuer === 'M0012'), name + ': Anfragen gehen für Mia');
    await page.screenshot({ path: `${OUT}/m-${name}-kinder.png` });
    // Philipp: Absage-News + Anwesenheit
    await als(PHIL, 'trainer', '#start');
    await page.waitForSelector('.news-absage');
    ok(/Krank: Fieber/.test(await page.textContent('.news-absage')), name + ': Haupttrainer sieht Absage mit Grund');
    await page.evaluate(() => { location.hash = '#anwesenheit'; });
    await page.waitForSelector('.anw-balken');
    ok((await page.$$('.anw-liste')).length === 2 && (await page.$$('.anw-krank')).length >= 2, name + ': zwei Diagramme mit Krank-Anteil');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': Anwesenheit ohne waagrechtes Scrollen');
    await page.screenshot({ path: `${OUT}/m-${name}-anwesenheit.png`, fullPage: true });
    await page.click('[data-anw-kader="Kleinfeld"]');
    await page.waitForTimeout(200);
    ok(aufrufe.filter(a => a.aktion === 'anwesenheit').pop().kader === 'Kleinfeld', name + ': Kader wechseln');
    ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
