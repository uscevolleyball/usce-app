// Aufruf: node tests/ui-d.test.js . /tmp/shots  (0.6.0: Vertretung, Assistenz, Spieler-Ansicht, Obmann-Rückblick)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8768);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Hobby Kraiwiesn'], hatTrainerdatei: true };
const HT = (n) => [{ funktion: 'Haupttrainer:in', name: n }, { funktion: '2. Trainer:in', name: 'Bammer Philipp' }];
const LISTE = ['Bammer Philipp', 'Ibertsberger Sebastian', 'Huber Sepp', 'Zöschg Jakob'];
let ersatz = '', antwort = '';
const basis = { ok: true, stand: new Date().toISOString(), ferien: [{ name: 'Testferien', von: iso(-2), bis: iso(5) }, { name: 'Semesterferien', von: iso(40), bis: iso(45) }], sperren: [{ datum: iso(1), halle: 'MSE', von: '', bis: '', grund: 'Fest' }], kaderListe: ['Hobby Kraiwiesn', 'Kleinfeld', 'U18'] };
const e1 = () => ({ id: 'e1', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: B.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: HT(B.name), gefuehrtVon: ersatz, assistenz: [],
  kannAbsagen: !ersatz, kannErsatz: true, kannErsatzEntfernen: !!ersatz });
const e2 = (obm) => ({ id: 'e2', datum: iso(-1), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: B.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: HT(B.name), gefuehrtVon: '', assistenz: ['Zöschg Jakob'], vergangen: true, kannAssistenz: !obm });
const termine = (a) => {
  if (a.spieler) return Object.assign({}, basis, { spieler: true, auswahl: { spielt: ['Hobby Kraiwiesn'] }, rueckblick: [], termine: [
    { id: 'k1', datum: iso(2), beginn: '19:00', ende: '21:00', training: 'Hobby Kraiwiesn', kader: 'Hobby Kraiwiesn', ort: 'VS Kraiwiesen', halle: 'VSK', haupt: 'Huber Sepp',
      status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [{ funktion: 'Verantwortlich 🔑', name: 'Huber Sepp' }], spielerTraining: true,
      meineAntwort: antwort, kannZusagen: true, zusagen: { zu: antwort === 'zu' ? ['Ibertsberger Sebastian', 'Huber Sepp'] : ['Huber Sepp'], ab: antwort === 'ab' ? ['Ibertsberger Sebastian'] : [] } }] });
  if (a.alle) return Object.assign({}, basis, { alle: true, rueckblick: [e2(true)], termine: [e1()] });
  return Object.assign({}, basis, { auswahl: { kader: [], coTrainings: false }, trainerListe: LISTE, rueckblick: [e2(false)], termine: [e1()] });
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    ersatz = ''; antwort = '';
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'terminErsatz') ersatz = a.ersatz;
      if (a.aktion === 'ersatzEntfernen') ersatz = '';
      if (a.aktion === 'zusage') antwort = a.antwort;
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(a),
        terminErsatz: { ok: true, text: 'Vertretung durch ' + a.ersatz + ' eingetragen.' }, ersatzEntfernen: { ok: true, text: 'Vertretung entfernt.' },
        assistenz: { ok: true, text: 'Assistenz: ' + (a.namen || []).join(', ') + '.' }, zusage: { ok: true, text: 'Gespeichert.' },
        profil: { ok: true, name: B.name, vorname: 'Sebastian', nachname: 'Ibertsberger', email: B.email, kader: [], weitere: [], rollen: B.rollen }, team: { ok: true, gruppen: [] },
        einstellungen: { ok: true, auswahl: { kader: [], coTrainings: false, spielt: a.spielt || [] } } }[a.aktion] || { ok: false, text: 'unbekannt' };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto('http://localhost:8768/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); }, B);
    await page.goto('http://localhost:8768/#termine'); await page.reload(); await page.click('[data-sicht=liste]');
    const offen = async (id) => { await page.goto('http://localhost:8768/#termine/' + id); await page.waitForSelector('.td'); };
    await page.waitForSelector('.tk');
    await offen('e1');
    await page.waitForSelector('.tw-liste[data-rolle=ersatz]', { state: 'attached' });

    // Umschalter mit drei Ansichten
    ok((await page.$$eval('#ansichtLeiste [data-ansicht]', bs => bs.map(b => b.textContent))).join('|') === 'Mitglied|Trainer:in|Obmann|Kassier', name + ': Umschalter mit vier Ansichten (Obmann sieht Kassier, 0.9.5)');

    // Vertretung
    const opts = await page.$$eval('.tw-liste[data-rolle=ersatz] .tw-person strong', os => os.map(o => o.textContent));
    ok(opts.indexOf('Ibertsberger Sebastian') < 0 && opts.indexOf('Bammer Philipp') >= 0, name + ': Auswahl ohne mich selbst');
    await page.click('[data-tw=ersatz]');
    await page.click('.tw-liste[data-rolle=ersatz] .tw-person:has-text("Bammer Philipp")');
    await page.click('.tw-liste[data-rolle=ersatz] button[type=submit]');
    await page.waitForFunction(() => document.querySelector('.tkopf-vertreten'), null, { timeout: 5000 });
    ok(aufrufe.some(a => a.aktion === 'terminErsatz' && a.id === 'e1' && a.ersatz === 'Bammer Philipp'), name + ': Vertretung gesendet');
    ok(await page.$eval('#termineInhalt .td .tt-haupt', li => li.querySelector('.tkopf-ist').textContent.includes('Ersatz') && li.querySelector('.tkopf-vertreten').title === 'Ibertsberger Sebastian'),
      name + ': Vertretung hervorgehoben, Haupttrainer durchgestrichen');
    ok(!(await page.$('.td form.absage')) && !!(await page.$('[data-ersatz-weg]')) && !(await page.$('form.ersatz, form.ersatz-weg')), name + ': mit Vertretung kein Absagen, dafür Entfernen');

    // Rückblick + Assistenz (0.9.54: Bilderleiste, ohne gepflegte Rolle „Assistent“ stehen alle zur Wahl)
    await page.goto('http://localhost:8768/#termine'); await page.click('[data-sicht=liste]'); await page.waitForSelector('#termineListe'); await page.evaluate(() => vergangenesZeigen()); await page.waitForSelector('.tk[data-termin=e2]');
    ok(await page.$eval('.tk[data-termin=e2]', a => a.classList.contains('tk-alt')), name + ': vergangenes Training in der Liste');
    await offen('e2');
    const frei = await page.$$eval('.tt-assistenz .tt-person', l => l.map(x => x.dataset.name));
    ok(frei.join() === 'Zöschg Jakob,Bammer Philipp,Huber Sepp', name + ': Assistenz-Auswahl ohne Leitung (' + frei + ')');
    ok(await page.$eval('.tt-assistenz .kw-drin .tt-person', i => i.dataset.name) === 'Zöschg Jakob', name + ': bisherige Assistenz eingetragen');
    await page.screenshot({ path: path.join(OUT, name + '-trainer.png'), fullPage: true });
    await page.click('.tt-assistenz .kw-frei .tt-person[data-name="Huber Sepp"]'); await page.click('.tt-assistenz .kw-speichern');
    await page.waitForFunction(() => /Assistenz:/.test(document.querySelector('.tt-meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'assistenz' && a.namen.join() === 'Zöschg Jakob,Huber Sepp'), name + ': Assistenz gesendet');

    // Obmann: Rückblick mit Hervorhebung, keine Aktionen
    await page.$eval('#ansichtLeiste button[data-ansicht=obmann]', (k) => k.click()); await page.waitForSelector('.bw-dialog'); await page.waitForTimeout(900); await page.keyboard.press('Escape'); await page.waitForSelector('.bw-dialog', { state: 'detached' });
    await page.evaluate(() => { location.hash = '#termine'; });
    await page.click('[data-sicht=liste]'); await page.waitForSelector('#termineListe'); await page.evaluate(() => vergangenesZeigen()); await page.waitForSelector('.tk[data-termin=e2]');
    ok(!(await page.$('#termineInhalt form')), name + ': Obmann-Ansicht ohne Formulare');
    await offen('e2');
    ok(!(await page.$('#termineInhalt form')), name + ': Obmann-Detail ohne Formulare');
    ok(await page.$eval('.tt-assistenz', s => /Jakob/.test(s.textContent)) && await page.$eval('.tt-zweit', s => /Philipp/.test(s.textContent)) && !(await page.$('.tt button, .tt input')), name + ': Haupttrainer, 2. Trainer, Assistenz nur zum Ansehen');
    await page.screenshot({ path: path.join(OUT, name + '-obmann.png'), fullPage: true });

    // Spieler:in
    await page.$eval('#ansichtLeiste button[data-ansicht=spieler]', (k) => k.click());
    await page.evaluate(() => { location.hash = '#termine'; });
    await page.waitForSelector('.tk[data-termin=k1]');
    ok(!(await page.$('#navi a[data-reiter~=prae]')), name + ': Spieler-Ansicht ohne PRAE');
    ok(aufrufe.some(a => a.aktion === 'termine' && a.spieler === true), name + ': fragt Spieler-Termine an');
    // 0.9.145: über den Terminen nur noch die laufenden Ferien als eine Zeile, an freien Tagen gleich der nächste Termin
    ok(!(await page.$('text=Wo ich spiele')) && !(await page.$('#auswahlDetails')) && !/Sperre MSE|Semesterferien/.test(await page.textContent('#termineInhalt')), name + ': Auswahl, Sperren und spätere Ferien weg');
    const fz = await page.$eval('.karte-ferien', k => ({ h: k.offsetHeight, n: k.querySelectorAll('.ferien-zeile').length }));
    ok(fz.n === 1 && fz.h <= 40, name + ': Ferien in einer Zeile ' + JSON.stringify(fz));
    await page.click('[data-sicht=heute]');
    ok(/Heute steht nichts am Plan/.test(await page.textContent('#heuteListe')) && !/Nächster Termin/.test(await page.textContent('#heuteListe')) && !!(await page.$('#heuteListe [data-termin=k1]')), name + ': Heute frei → nächster Termin');
    const hz = await page.$$eval('.heute-feld, .heute-zeile .chip', l => l.map(x => { const r = x.getBoundingClientRect(); return { t: Math.round(r.top), h: Math.round(r.height), zu: x.scrollWidth > x.clientWidth + 1 }; }));
    ok(hz.length === 4 && hz.every(x => x.t === hz[0].t && x.h === hz[0].h && !x.zu), name + ': Heute und die drei Hallen in einer Zeile ' + JSON.stringify(hz));
    await page.screenshot({ path: path.join(OUT, name + '-heute.png') });
    await page.click('.tk[data-termin=k1]');
    await page.waitForSelector('.td .zl');
    ok(/🔑\s*Huber Sepp/.test(await page.textContent('.td')), name + ': Kraiwiesen mit Verantwortlichen (🔑)');
    const kn = await page.$$eval('.td .zl button', bs => bs.map(x => { const r = x.getBoundingClientRect(); return { y: Math.round(r.top), w: Math.round(r.width), sichtbar: getComputedStyle(x).visibility !== 'hidden' && r.width > 0 }; }));
    console.log(name + ' Zusage-Knöpfe ' + JSON.stringify(kn));
    ok(kn.length === 2 && kn.every(k => k.sichtbar && k.w >= 80) && kn.every(k => k.y === kn[0].y), name + ': Dabei/Nicht dabei nebeneinander');
    await page.click('.td [data-zw=zu]');
    await page.waitForSelector('text=Du bist dabei', { timeout: 5000 });
    ok(aufrufe.some(a => a.aktion === 'zusage' && a.antwort === 'zu'), name + ': Zusage gesendet');
    ok(await page.waitForSelector('text=2 Zusagen', { timeout: 5000 }).then(() => true, () => false), name + ': Zähler aktualisiert');
    await page.screenshot({ path: path.join(OUT, name + '-spieler.png'), fullPage: true });
    await page.click('.td [data-zw=aendern]'); await page.click('.td [data-zw=weg]');
    await page.waitForFunction(() => !document.querySelector('.td [data-zl-laeuft]') && !document.querySelector('.td .zl-stand'), null, { timeout: 5000 });
    ok(aufrufe.filter(a => a.aktion === 'zusage').pop().antwort === '', name + ': zurücknehmen löscht Antwort zurück');
    await page.evaluate(() => { location.hash = '#profil'; }); await page.waitForSelector('.spielt-karte');
    const wo = () => page.$$eval('.spielt-karte summary', l => l.map(x => x.textContent.trim()).join('|'));
    ok(await wo() === 'Mein Trainingskader · Hobby Kraiwiesn|Mein Turnierkader · keiner', name + ': Trainings- und Turnierkader im Profil');
    ok((await page.$$eval('.spielt-karte', l => l.map(k => Array.from(k.querySelectorAll('input')).map(i => i.value).join()).join('|'))) === 'Hobby Kraiwiesn,Kleinfeld|U18' && await page.evaluate(() => ['U14', 'U14 LK', '1LLD', '3LLD LK', '2LL Mixed'].every(istTurnierkader) && !['Leistungskader', 'Kleinfeld', 'KF+', 'Minivolleys', 'Anfänger', 'Hobby Mixed'].some(istTurnierkader)), name + ': Kader richtig aufgeteilt');
    await page.waitForTimeout(400); await page.$eval('#profilSpielt', k => k.scrollIntoView({ block: 'center' })); await page.screenshot({ path: path.join(OUT, name + '-profil.png') });
    await page.click('[data-spielt=training] summary'); await page.click('[data-spielt=turnier] summary');
    await page.uncheck('input[name=spielt][value="Hobby Kraiwiesn"]');
    await page.check('input[name=spielt][value="U18"]');
    await page.click('[data-spielt=turnier] .spielt-speichern');
    await page.waitForFunction(() => document.querySelector('[data-spielt=turnier] .meldung').textContent === 'Gespeichert.');
    ok(await wo() === 'Mein Trainingskader · keiner|Mein Turnierkader · U18', name + ': beide Karten nach dem Speichern aktuell');
    await page.waitForTimeout(300);
    ok(aufrufe.some(a => a.aktion === 'einstellungen' && a.spielt && a.spielt.join() === 'U18' && a.kader === undefined), name + ': Spieler-Auswahl gespeichert, Trainer-Auswahl unberührt');

    // Breite: nichts ragt aus dem Bildschirm
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(breit, name + ': kein seitliches Scrollen');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
