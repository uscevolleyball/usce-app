// Aufruf: node tests/ui-b.test.js . /tmp/shots  (Phase B: Seiten mit nachgebauten Daten)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8766);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], hatTrainerdatei: true };
const termin = (id, d, b, e, tr, ort, halle, st, grund, meins, hinweis) => ({ id, datum: iso(d), tag: '', beginn: b, ende: e, training: tr, kader: tr, ort, halle, haupt: 'Ibertsberger Sebastian', status: st, grund, hinweis: hinweis || '', meins, grundAnzeige: meins ? (id === '3' ? 'kader' : 'haupt') : '',
  trainer: [{ funktion: 'Haupttrainer:in', name: 'Ibertsberger Sebastian' }, { funktion: '2. Trainer:in', name: 'Zöschg Jakob' }] });
const TERMINE = { ok: true, alle: false, stand: new Date().toISOString(), ferien: [{ name: 'Weihnachtsferien', von: iso(7), bis: iso(20) }, { name: 'Semesterferien', von: iso(8), bis: iso(24) }, { name: 'Herbstferien', von: iso(-9), bis: iso(-1) }, { name: 'Testferien', von: iso(-3), bis: iso(0) }], sperren: [{ datum: iso(1), halle: 'MSE', von: '', bis: '', grund: 'Weihnachtsfeier <b>' }],
  termine: [termin('1', 0, '16:30', '18:00', 'Minivolleys', 'VS Eugendorf', 'VSE', 'geplant', '', true), termin('2', 0, '18:00', '20:00', 'Kleinfeld', 'VS Eugendorf', 'VSE', 'geplant', '', true, 'Turnier Sa'),
    termin('3', 1, '17:00', '19:00', 'U18', 'MS Eugendorf', 'MSE', 'entfällt', 'Sperre MSE: Weihnachtsfeier', true), termin('4', 3, '15:30', '17:00', 'Minivolleys', 'VS Eugendorf', 'VSE', 'geplant', '', true)] };
TERMINE.kaderListe = ['Kleinfeld', 'Minivolleys', 'U18']; TERMINE.auswahl = { kader: ['U18'], coTrainings: false };
const ALLE = Object.assign({}, TERMINE, { alle: true, termine: TERMINE.termine.concat([termin('5', 2, '19:30', '21:30', 'Hobby Kraiwiesen', 'VS Kraiwiesen', 'VSK', 'geplant', '', false)]).sort((a, b) => (a.datum + a.beginn).localeCompare(b.datum + b.beginn)) });
const namen = ['September', 'Oktober', 'November', 'Dezember', 'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August'];
const PRAE = { ok: true, saison: '2026/27', stand: new Date().toISOString(), summe: { stunden: '318:30', lohn: '4.047,50 €' },
  monate: namen.map((n, i) => ({ nr: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8][i], jahr: i < 4 ? 2026 : 2027, name: n, stunden: ['3:30', '38:30', '34:30', '31:00'][i] || '36:00', einheiten: '20', trainingstage: '12', turniertage: i === 2 ? '4' : '0', turnierbetrag: '0,00 €', lohn: ['92,50 €', '547,50 €', '597,50 €', '355,00 €'][i] || '420,00 €', gesendet: i < 3, freigegeben: i === 1 || i === 2, ueberwiesen: i === 1, status: ['übermittelt', 'überwiesen', 'freigegeben'][i] || '', kader: i === 1 ? [{ name: 'Minivolleys', trainings: '8', stunden: '12:30' }, { name: 'Kleinfeld', trainings: '9', stunden: '18:00' }] : [] })) };
const OBM = { ok: true, stand: new Date().toISOString(), monate: [{ jahr: 2026, monat: 9, key: '2026-9' }, { jahr: 2026, monat: 10, key: '2026-10' }, { jahr: 2026, monat: 11, key: '2026-11' }, { jahr: 2026, monat: 12, key: '2026-12' }],
  trainer: [{ name: 'Bammer Philipp', zellen: { '2026-9': { status: 'überwiesen', summe: '420' }, '2026-10': { status: 'zurückgewiesen', summe: '300', begruendung: 'Turnier fehlt' } } }, { name: 'Ibertsberger Sebastian', zellen: { '2026-9': { status: 'übermittelt', summe: '92,5' }, '2026-10': { status: 'überwiesen', summe: '547,5' }, '2026-11': { status: 'freigegeben', summe: '597,5' } } }, { name: 'Zöschg Jakob', zellen: {} }],
  budget: { stand: 'Stand: 05.12.2026 18:24', monate: [{ monat: 'September 2026', stunden: '162:30', trainerkosten: '1.661,25 €' }, { monat: 'Oktober 2026', stunden: '205:00', trainerkosten: '2.037,50 €' }],
    gruppen: [{ gruppe: 'Trainergehalt', saldoSoll: '-19.743,75 €', saldoIst: '-557,50 €', abw: '19.186,25 €' }, { gruppe: 'Mitgliedsbeitrag', saldoSoll: '41.560,00 €', saldoIst: '21.350,00 €', abw: '-20.210,00 €' }, { gruppe: 'Sponsoren', saldoSoll: '0,00 €', saldoIst: '0,00 €', abw: '0,00 €' }],
    summe: { gruppe: 'Summe Verein', saldoSoll: '21.816,25 €', saldoIst: '20.792,50 €', abw: '-1.023,75 €' } } };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    let offline = false; const aufrufe = [];
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      if (offline) return r.abort();
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: B }, termine: a.alle ? ALLE : TERMINE, prae: PRAE, obmann: OBM, abmelden: { ok: true }, einstellungen: { ok: true, auswahl: { kader: a.kader, coTrainings: a.coTrainings } } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto('http://localhost:8766/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); }, B);
    await page.goto('http://localhost:8766/#start');
    await page.reload();
    await page.waitForSelector('#startNaechste .tk');
    ok((await page.$$('#startNaechste .tk')).length === 3, name + ': Start zeigt 3 nächste Trainings');
    await page.screenshot({ path: `${OUT}/${name}-b0-start.png` });
    await page.evaluate(() => { location.hash = '#termine'; }); await page.click('[data-sicht=liste]'); await page.waitForSelector('#termineInhalt .tk');
    const txt = await page.textContent('#termineInhalt');
    ok(!!(await page.$('.tk-tag.heute')), name + ': heutiger Tag hervorgehoben');
    ok(txt.includes('Weihnachtsferien') && txt.includes('Sperre MSE'), name + ': Ferien und Sperren als Hinweis');
    ok((await page.$$eval('.ferien-zeile strong', l => l.map(x => x.textContent).join())) === 'Weihnachtsferien,Testferien', name + ': Ferien nur von 7 Tage vorher bis zum letzten Ferientag (0.9.145)');
    ok((await page.innerHTML('#termineInhalt')).includes('&lt;b&gt;'), name + ': Text wird maskiert (kein HTML aus dem Sheet)');
    ok((await page.$$('.tk-aus')).length === 1, name + ': entfallenes Training markiert');
    await page.screenshot({ path: `${OUT}/${name}-b1-termine.png`, fullPage: true });
    // Detailseite: Trainer:innen mit Funktion
    const mitZweitem = await page.$$eval('#termineInhalt a.tk', l => l.map(a => a.getAttribute('href')));
    let gefunden = false;
    for (const h of mitZweitem) {
      await page.goto('http://localhost:' + new URL(page.url()).port + '/' + h); await page.waitForSelector('.td');
      const d = await page.textContent('.td');
      if (d.includes('Haupttrainer') && /2\. Trainer/.test(d) && await page.$('.tt-zweit [title="Zöschg Jakob"]')) { gefunden = true; break; }
    }
    ok(gefunden, name + ': Trainer:innen mit Funktion in der Detailseite');
    await page.click('.td-zurueck'); await page.waitForSelector('#auswahlDetails');
    ok(aufrufe.every(a => a.aktion !== 'termine' || !a.alle), name + ': Trainer-Ansicht fragt nur eigene an');
    // Auswahl speichern
    await page.click('#auswahlDetails summary');
    ok(await page.isChecked('input[name=kader][value=U18]'), name + ': gespeicherte Kader angehakt');
    await page.check('input[name=kader][value=Kleinfeld]'); await page.check('#auswahlCo');
    await page.click('#auswahlSpeichern');
    await page.waitForFunction(() => document.querySelector('#auswahlDetails summary') && !document.getElementById('auswahlSpeichern').disabled);
    const e = aufrufe.filter(a => a.aktion === 'einstellungen').pop();
    ok(e && e.coTrainings === true && e.kader.join() === 'Kleinfeld,U18', name + ': Auswahl gespeichert (Kader + Co-Trainings)');
    await page.screenshot({ path: `${OUT}/${name}-b1b-auswahl.png`, fullPage: true });
    // Ansicht wechseln
    const reiterAlle = await page.$$eval('#navi a', l => l.map(a => a.dataset.reiter).join(' ').split(' '));
    ok(['start', 'termine', 'prae', 'eingaben', 'kader', 'anwesenheit', 'spieltage', 'events', 'live'].every(k => reiterAlle.includes(k)) && (await page.$$('#navi a')).length === 5 && await page.isVisible('#profilKnopf') && !!(await page.$('#navi a[data-reiter~=prae]')) && !!(await page.$('#navi a[data-reiter~=eingaben]')) && !(await page.$('#navi a[data-reiter~=beleg]')), name + ': Trainer-Ansicht: Start, Termine, PRAE, Sondertrainings, Beleg, Kader, Anwesenheit, Spieltage, Events, Live (in 5 Stapeln, ohne Fanshop-Freigabe, Profil oben (0.9.66))');
    await page.$eval('#ansichtLeiste button[data-ansicht=obmann]', (k) => k.click()); await page.waitForSelector('.bw-dialog'); await page.waitForTimeout(900); await page.keyboard.press('Escape'); await page.waitForSelector('.bw-dialog', { state: 'detached' });
    await page.waitForSelector('#navi a[data-reiter~=obmann]');
    ok(!(await page.$('#navi a[data-reiter~=prae]')), name + ': Obmann-Ansicht ohne PRAE-Reiter');
    await page.evaluate(() => { location.hash = '#termine'; }); await page.click('[data-sicht=liste]'); await page.waitForFunction(() => document.querySelectorAll('.tk').length === 5);
    ok(aufrufe.some(a => a.aktion === 'termine' && a.alle === true), name + ': Obmann-Ansicht zeigt alle Kader');
    ok(!(await page.$('#auswahlDetails')), name + ': Auswahl nur in der Trainer-Ansicht');
    ok((await page.$$('.tk-fremd')).length === 1, name + ': fremde Trainings abgesetzt');
    await page.reload(); await page.waitForSelector('#navi a[data-reiter~=obmann]');
    ok(true, name + ': Ansicht bleibt nach Neuladen');
    await page.$eval('#ansichtLeiste button[data-ansicht=trainer]', (k) => k.click()); await page.waitForSelector('#navi a[data-reiter~=prae]');
    await page.evaluate(() => { location.hash = '#prae'; }); await page.waitForSelector('.monat');
    ok((await page.$$('.monat')).length === 12, name + ': 12 Monate');
    ok((await page.textContent('#praeInhalt')).includes('4.047,50 €'), name + ': Saisonsumme');
    await page.click('.monat details summary');
    await page.screenshot({ path: `${OUT}/${name}-b2-prae.png`, fullPage: true });
    await page.$eval('#ansichtLeiste button[data-ansicht=obmann]', (k) => k.click()); await page.waitForSelector('.bw-dialog'); await page.waitForTimeout(900); await page.keyboard.press('Escape'); await page.waitForSelector('.bw-dialog', { state: 'detached' }); await page.waitForSelector('#navi a[data-reiter~=obmann]');
    await page.evaluate(() => { location.hash = '#obmann'; }); await page.waitForSelector('.matrix', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
    ok((await page.$$('.matrix tbody tr')).length === 3, name + ': Matrix mit 3 Trainer:innen');
    await page.click('.matrix td.zelle-aus');
    ok((await page.textContent('#matrixInfo')).includes('Turnier fehlt'), name + ': Antippen zeigt Begründung');
    ok(!(await page.textContent('#obmannInhalt')).includes('Sponsoren'), name + ': Nullzeilen im Budget ausgeblendet');
    await page.screenshot({ path: `${OUT}/${name}-b3-obmann.png`, fullPage: true });
    offline = true; await page.reload(); await page.waitForSelector('.matrix', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
    await page.waitForTimeout(300);
    ok(await page.isVisible('#offlineHinweis') && (await page.textContent('#obmannInhalt')).includes('Gespeichert'), name + ': offline aus dem Gerät');
    offline = false; await page.evaluate(() => { location.hash = '#start'; }); await page.click('#menueKnopf'); await page.click('#knopfAbmelden');
    ok(await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('usce.daten.'))), name + ': Abmelden leert Daten am Gerät');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
