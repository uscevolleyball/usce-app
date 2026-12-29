// Aufruf: node tests/ui-e.test.js . /tmp/shots  (0.7.0: Liste/Woche/Monat, Turnier bestätigen, Hallen, Mitglieder, Verteiler)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8769);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { shop: true, name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const tr = [{ funktion: 'Haupttrainer:in', name: B.name }];
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: B.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, assistenz: [] }, extra || {});
let absolviert = false, sperren, bezahlt = false;
const reset = () => { absolviert = false; bezahlt = false; sperren = [{ zeile: 3, datum: iso(4), halle: 'MSE', von: '', bis: '', grund: 'Gemeinde', quelle: 'E-Mail: Gemeinde', geprueft: false, ausMail: true }]; };
const termine = (a) => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], auswahl: { kader: [], coTrainings: false },
  trainerListe: ['Bammer Philipp', B.name, 'Zöschg Jakob'],
  rueckblick: [Object.assign(T('T|' + iso(-2) + '|Kleinfeld', -2, { typ: 'turnier', beginn: '', ende: '', training: 'Turnier: Salzburg', ort: '', halle: '', vergangen: true,
    absolviert, gefuehrtVon: absolviert ? B.name : '', kannAbsolviert: !a.alle }))],
  termine: [T('a', 1), T('b', 8, { status: 'entfällt', grund: 'Sperre VSE' }), T('c', 15), T('d', 35)] });
const MG = (a) => {
  const r = { ok: true, obmann: a.ansicht !== 'trainer', kaderAlle: a.ansicht === 'trainer' ? undefined : ['Kleinfeld', 'U13', 'U18', 'U20'], kaderListe: a.ansicht === 'trainer' ? [{ name: 'Kleinfeld', anzahl: 2 }] : [{ name: 'Kleinfeld', anzahl: 2 }, { name: 'U18', anzahl: 1 }], ohneKader: 1, stand: '' };
  if (a.kader || a.alle) {
    r.kader = a.kader;
    r.mitglieder = a.ansicht === 'trainer' ? [{ vorname: 'Anna', nachname: 'Berger', jahrgang: '2014', geburtsdatum: '01.02.2014', mobil: '0660 1', kader: ['Kleinfeld'] }]
      : [{ zeile: 5, id: 'M0001', vorname: 'Anna', nachname: 'Berger', jahrgang: '2014', geburtsdatum: '01.02.2014', mobil: '0660 1', email: 'anna@example.org', kader: ['Kleinfeld', 'U13'], strasse: 'Weg 1', plz: '5301', ort: 'Eugendorf', sem1: true, sem2: bezahlt }];
  }
  return r;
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
    reset();
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'turnierAbsolviert') absolviert = a.absolviert;
      if (a.aktion === 'sperrePruefen') sperren[0].geprueft = a.wert;
      if (a.aktion === 'sperreLoeschen') sperren = [];
      if (a.aktion === 'sperreSpeichern' && !a.zeile) sperren.push({ zeile: 4, datum: a.datum, halle: a.hallen[0], von: a.von, bis: a.bis, grund: a.grund, quelle: 'App', geprueft: true });
      if (a.aktion === 'mitgliedBezahlt') bezahlt = a.wert;
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(a),
        turnierAbsolviert: { ok: true, text: 'Turnier bestätigt.' },
        sperren: { ok: true, sperren, jahreskalender: [{ datum: iso(9), hallen: ['VSE'] }], hallen: ['VSE', 'MSE', 'VSK'], stand: new Date().toISOString() },
        sperreSpeichern: { ok: true, text: '1 Sperre(n) eingetragen.' }, sperrePruefen: { ok: true, text: 'Als geprüft abgehakt.' }, sperreLoeschen: { ok: true, text: 'Sperre entfernt.' },
        mitglieder: MG(a), mitgliedSpeichern: { ok: true, text: 'Gespeichert: Kader, Ort.', geaendert: ['Kader', 'Ort'] }, mitgliedBezahlt: { ok: true, text: '2. Semester als bezahlt markiert.' },
        verteiler: { ok: true, verteiler: [{ kader: 'all Members', mitglieder: 3, mitMail: 2 }, { kader: 'Kleinfeld', mitglieder: 2, mitMail: 2 }] },
        verteilerEntwurf: { ok: true, text: '1 Entwurf mit 2 Adressen im Vereins-Gmail erstellt.' },
        eingaben: { ok: true, gruppen: ['Kleinfeld'], gesperrt: [], sondertage: [{ datum: iso(3), art: 'turnier', text: 'Turnier: X (Kleinfeld)' }], freiTage: [], belege: [], stand: '' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto('http://localhost:8769/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); }, B);
    await page.goto('http://localhost:8769/#termine'); await page.reload();
    await page.waitForSelector('.sicht-umschalter');

    // Turnier bestätigen (Liste → Detail)
    await page.click('[data-sicht=liste]');
    await page.click('#letzteTage');   // 0.9.71: Vergangenes ist erst zu
    ok(await page.isVisible('text=Turnier: Salzburg'), name + ': Turnier im Rückblick');
    const tLink = await page.$eval('a.tk[data-termin^="T|"]', a => a.getAttribute('href'));
    ok(await page.$eval('a.tk[data-termin^="T|"]', a => a.textContent.includes('ganztägig')), name + ': Turnier ganztägig');
    await page.click('a.tk[data-termin^="T|"]'); await page.waitForSelector('form.turnier');
    await page.check('form.turnier input[name=absolviert]');
    await page.check('form.turnier input[value="Bammer Philipp"]');
    await page.click('form.turnier button[type=submit]');
    await page.waitForSelector('text=Turnier bestätigt – ändern', { timeout: 6000 });
    ok(aufrufe.some(a => a.aktion === 'turnierAbsolviert' && a.absolviert && a.namen.join() === 'Bammer Philipp'), name + ': Turnier bestätigt mit Assistenz');
    await page.click('.td-zurueck'); await page.waitForSelector('.sicht-umschalter');

    // Woche
    await page.click('[data-sicht=woche]');
    await page.waitForSelector('.kal-woche');
    ok((await page.$$('.kal-woche .sp-spalte')).length === 7, name + ': Woche mit 7 Tagen');
    ok(await page.$eval('.kal-titel', s => /^KW \d+/.test(s.textContent)), name + ': Kalenderwoche im Titel');
    await page.click('[data-kal-blaettern="1"]');
    ok(await page.$$eval('.kal-block strong', s => s.length >= 1), name + ': nächste Woche mit Termin');
    await page.screenshot({ path: path.join(OUT, name + '-woche.png') });
    await page.click('[data-kal-zurueck]'); await page.waitForSelector('.kal-dialog', { state: 'detached' });
    // Monat
    await page.click('[data-sicht=monat]');
    await page.waitForSelector('.kal-monat');
    ok((await page.$$('.kal-zelle')).length % 7 === 0, name + ': Monatsraster vollständige Wochen');
    ok(await page.$('.kal-zelle.kal-heute') !== null, name + ': heute markiert');
    if (!(await page.$('.kal-balken[data-termin="b"]'))) await page.click('[data-kal-blaettern="1"]');
    ok(await page.$eval('.kal-balken[data-termin="b"]', e => e.classList.contains('tk-aus')), name + ': entfallener Termin grau durchgestrichen');
    await page.screenshot({ path: path.join(OUT, name + '-monat.png') });
    await page.waitForTimeout(2000);
    const nTermine = aufrufe.filter(a => a.aktion === 'termine').length;
    await page.click('[data-kal-heute]');
    await page.waitForTimeout(300);
    ok(aufrufe.filter(a => a.aktion === 'termine').length === nTermine, name + ': Blättern ohne Serveranfrage');
    await page.reload(); await page.waitForSelector('#heuteListe');
    ok(!(await page.$('.kal-dialog')), name + ': nach Neuladen steht Heute');
    await page.click('[data-sicht=liste]');

    // Eingaben ohne Turnier
    await page.evaluate(() => { location.hash = '#eingaben'; }); await page.waitForSelector('#formSonder');
    ok(!(await page.$('#formSonder option[value=turnier]')), name + ': Eingaben ohne Turnier-Option');
    ok(!(await page.$('form.entfernen[data-art=turnier]')), name + ': Turniertag nicht entfernbar');

    // Trainer: Kader
    await page.evaluate(() => { location.hash = '#kader'; }); await page.waitForSelector('.kader-knopf');
    await page.click('.kader-knopf');
    await page.waitForSelector('.mitglied'); await page.waitForTimeout(800);
    await page.$eval('.mitglied summary', s => s.click());
    ok(!(await page.isVisible('text=anna@example.org')) && await page.isVisible('a[href^="tel:"]'), name + ': Trainer sieht Telefon, keine Mail');
    ok(aufrufe.some(a => a.aktion === 'mitglieder' && a.ansicht === 'trainer'), name + ': Trainer-Anfrage');
    ok(await page.evaluate(() => !Object.keys(localStorage).some(k => /mitglied/.test(k))), name + ': Mitgliederdaten nicht am Gerät gespeichert');

    // Obmann: Hallen
    await page.$eval('#ansichtLeiste button[data-ansicht=obmann]', (k) => k.click()); await page.waitForSelector('.bw-dialog'); await page.waitForTimeout(900); await page.keyboard.press('Escape'); await page.waitForSelector('.bw-dialog', { state: 'detached' });
    const reiterAlle = await page.$$eval('#navi a', l => l.map(a => a.dataset.reiter).join(' ').split(' '));
    ok(reiterAlle.length === 14 && (await page.$$('#navi a')).length === 5, name + ': Obmann: 14 Reiter auf 5 Tasten (0.9.94 ohne Fanshop) ' + reiterAlle.join(' '));
    ok(!!(await page.$('#ansichtLeiste button[data-ansicht=kassier]')), name + ': Obmann kann in die Ansicht Kassier');
    await page.evaluate(() => { location.hash = '#hallen'; }); await page.waitForSelector('#formSperre');
    // 0.9.10: Datum/Von/Bis bleiben in der Karte und überlappen nicht
    const fb = await page.evaluate(() => { const k = document.querySelector('#formSperre').getBoundingClientRect(), g = (n) => document.querySelector('#formSperre [name=' + n + ']').getBoundingClientRect();
      const d = g('datum'), v = g('von'), b = g('bis'); return { drin: [d, v, b].every(x => x.left >= k.left - 1 && x.right <= k.right + 1), frei: v.right <= b.left + 0.5 }; });
    ok(fb.drin && fb.frei, name + ': Datum/Von/Bis innerhalb der Karte, ohne Überlappung ' + JSON.stringify(fb));
    ok(await page.isVisible('text=1 zu prüfen'), name + ': offene Sperre gezählt');
    await page.click('form.sperre-pruefen button');
    await page.waitForSelector('text=Wieder offen', { timeout: 5000 });
    ok(aufrufe.some(a => a.aktion === 'sperrePruefen' && a.wert === true && a.halle === 'MSE'), name + ': abgehakt');
    await page.fill('#formSperre input[name=datum]', iso(2));
    await page.check('#formSperre input[value=VSE]');
    await page.fill('#formSperre input[name=von]', '17:00'); await page.fill('#formSperre input[name=bis]', '19:00');
    await page.fill('#formSperre input[name=grund]', 'Elternabend');
    await page.click('#formSperre button[type=submit]');
    await page.waitForFunction(() => document.querySelectorAll('.sperre').length === 2, null, { timeout: 5000 });
    ok(aufrufe.some(a => a.aktion === 'sperreSpeichern' && a.hallen.join() === 'VSE' && a.von === '17:00'), name + ': Sperre mit Zeit gesendet');
    // ganztägig: Zeitfelder verschwinden, gesendet wird ohne Zeit
    await page.fill('#formSperre input[name=von]', '08:00');
    await page.check('#formSperre input[name=ganz]');
    ok(await page.$eval('#formSperre .zeiten', z => z.hidden), name + ': ganztägig blendet Von/Bis aus');
    await page.check('#formSperre input[value=MSE]');
    await page.fill('#formSperre input[name=grund]', 'Turnier');
    const vorher = aufrufe.length;
    await page.click('#formSperre button[type=submit]');
    await page.waitForFunction((n) => window.__n === undefined, vorher).catch(() => {});
    await page.waitForTimeout(800);
    ok(aufrufe.slice(vorher).some(a => a.aktion === 'sperreSpeichern' && a.von === '' && a.bis === '' && a.grund === 'Turnier'), name + ': ganztägige Sperre ohne Zeit gesendet');
    await page.screenshot({ path: path.join(OUT, name + '-hallen.png'), fullPage: true });
    await page.click('form.sperre-loeschen button');
    ok(await page.isVisible('text=Wirklich entfernen?'), name + ': Entfernen fragt nach');
    ok(!aufrufe.some(a => a.aktion === 'sperreLoeschen'), name + ': erst beim zweiten Tippen');

    // Obmann: Mitglieder + Verteiler
    await page.evaluate(() => { location.hash = '#mitglieder'; }); await page.click('#mgBereiche [data-bereich=damen]'); await page.waitForSelector('.mg-kader');
    await page.click('.mg-kader summary >> text=Kleinfeld'); await page.click('.mg-kader[open] .mg-person');   // 0.9.114: Karte je Kader, Person öffnet das Menü
    await page.click('.mg-dialog .fin-unter > summary');
    ok(await page.isVisible('text=anna@example.org'), name + ': Obmann sieht E-Mail');
    await page.check('.bezahlt-haken[data-feld=sem2]');
    await page.waitForSelector('text=als bezahlt markiert');
    ok(aufrufe.some(a => a.aktion === 'mitgliedBezahlt' && a.feld === 'sem2' && a.wert === true && a.id === 'M0001'), name + ': Beitrag abgehakt');
    // 0.9.10: Mitglied bearbeiten + Kader zuweisen
    await page.click('.mg-dialog .bearbeiten-auf');
    ok(await page.isVisible('.mg-form [data-wahl=U18]'), name + ': alle Kader zur Auswahl');
    ok(await page.getAttribute('.mg-form [data-wahl=Kleinfeld]', 'aria-pressed') === 'true', name + ': eigener Kader angehakt');
    ok(await page.inputValue('.mitglied-bearbeiten input[name=geburtsdatum]') === '2014-02-01', name + ': Geburtsdatum vorbefüllt');
    await page.click('.mg-form [data-wahl=U18]');
    await page.click('.mg-form [data-wahl=U13]');
    await page.fill('.mitglied-bearbeiten input[name=ort]', 'Seekirchen');
    await page.screenshot({ path: path.join(OUT, name + '-mitglied-bearbeiten.png'), fullPage: false });
    await page.click('.mitglied-bearbeiten button[type=submit]');
    await page.waitForSelector('text=Gespeichert: Kader, Ort');
    const sp = aufrufe.find(a => a.aktion === 'mitgliedSpeichern');
    ok(sp && sp.id === 'M0001' && sp.kader.join() === 'Kleinfeld,U18' && sp.ort === 'Seekirchen' && sp.geburtsdatum === '2014-02-01', name + ': Mitglied gespeichert ' + JSON.stringify(sp && sp.kader));
    await page.waitForSelector('.mg-dialog', { state: 'detached' }); await page.waitForTimeout(500);
    await page.waitForSelector('#formVerteiler');
    await page.selectOption('#formVerteiler select', 'Kleinfeld');
    await page.fill('#formVerteiler input[name=betreff]', 'Training');
    await page.click('#formVerteiler button[type=submit]');
    await page.waitForSelector('text=Entwurf mit 2 Adressen');
    ok(aufrufe.some(a => a.aktion === 'verteilerEntwurf' && a.kader === 'Kleinfeld'), name + ': Verteiler-Entwurf');
    await page.screenshot({ path: path.join(OUT, name + '-mitglieder.png'), fullPage: true });

    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(breit, name + ': kein seitliches Scrollen');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
