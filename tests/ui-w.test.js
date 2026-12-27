// Aufruf: node tests/ui-w.test.js . /tmp/shots  (0.9.32: Woche 3 Tage/Tagesansicht, Spieltage für Mitglieder, durchgeführt,
// Layout-Menü, Sprache, Profilbild-Fortschritt, Trikot bezahlt, Termine vorladen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8791);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true };
const SP = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };
const tr = [{ funktion: 'Haupttrainer:in', name: OB.name }];
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, assistenz: [] }, extra || {});
let durchgefuehrt = false;
const termine = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], auswahl: { kader: [], coTrainings: false },
  trainerListe: [OB.name],
  rueckblick: [T('x', -1, durchgefuehrt ? { vergangen: true, grund: 'Durchgeführt (nachgetragen)' } : { vergangen: true, status: 'entfällt', grund: 'App (Mindestteilnehmer)', kannDurchfuehren: true })],
  termine: [0, 1, 2, 3, 4, 5, 6].map((n) => T('t' + n, n, { beginn: n % 2 ? '17:00' : '18:30' })) });

async function seite(browser, opt, b, init) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript(init || (() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); }));
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  const aufrufe = [];
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, async r => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'terminDurchgefuehrt') durchgefuehrt = true;
    if (a.aktion === 'profilBild') await new Promise((res) => setTimeout(res, 1500));
    const antw = { ich: { ok: true, benutzer: b }, termine: termine(), news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
      spieltage: { ok: true, spieltage: [{ id: 'S0001', quelle: 'app', datum: iso(5), kader: ['Kleinfeld'], bezeichnung: 'Turnier Seekirchen', ort: 'BG Seekirchen', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }], darfEintragen: false, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] },
      trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } }, events: { ok: true, heute: iso(0), events: [], live: [] },
      profil: { ok: true, name: b.name, email: b.email, rollen: b.rollen, spielt: b.spielt, vorname: 'Anna', nachname: 'Berger', id: 'M0001', mitglied: true, kader: ['Kleinfeld'], personKey: 'a'.repeat(24), weitere: [], trikot: { betrag: 40 }, trikotInfo: { bezahlt: 'bestand', nummer: 7 } },
      team: { ok: true, gruppen: [] }, extras: { ok: true, fahrten: [], chat: [] }, terminExtras: { ok: true, fahrten: [], chat: [] },
      terminDurchgefuehrt: { ok: true, text: 'Termin als durchgeführt eingetragen.' },
      profilBild: { ok: true, text: 'Profilbild gespeichert.' } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8791/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  return { ctx, page, fehler, aufrufe };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    durchgefuehrt = false;
    // 1) Trainer: Woche mit 3 Tagen, Tagesansicht per Tipp, Monat → Tag
    let { ctx, page, fehler, aufrufe } = await seite(browser, opt, OB);
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); localStorage.setItem('usce.terminsicht', 'woche'); });
    await page.goto('http://localhost:8791/#termine'); await page.reload();
    await page.waitForSelector('.wr-wisch .wr-spalte');
    const w = await page.evaluate(() => { const s = document.querySelector('.wr-wisch'), sp = s.querySelector('.wr-spalte'); return { sicht: s.clientWidth, spalte: sp.getBoundingClientRect().width, breit: s.scrollWidth }; });
    if (name === 'iphone') {
      ok(w.breit > w.sicht + 20, name + ': Woche ist breiter als der Bildschirm (wischbar)');
      ok(w.spalte > w.sicht / 4.2 && w.spalte < w.sicht / 2.5, name + ': etwa 3 Tage sichtbar (' + Math.round(w.spalte) + ' von ' + w.sicht + ' px)');
    } else ok(w.breit <= w.sicht + 2, name + ': am großen Bildschirm ganze Woche sichtbar');
    await page.screenshot({ path: `${OUT}/${name}-woche3.png` });
    await page.click(`.wr-spalte[data-iso="${iso(2)}"] [data-tag-oeffnen]`);
    await page.waitForSelector('.wr-raster-tag, [data-sicht-zurueck]');
    ok(await page.evaluate(() => localStorage.getItem('usce.terminsicht') === 'tag'), name + ': Tipp auf Wochentag öffnet Tagesansicht');
    ok(await page.$('.wr-raster-tag .wr-block') !== null, name + ': Tagesansicht zeigt den Termin des Tages');
    await page.screenshot({ path: `${OUT}/${name}-tag.png` });
    await page.click('[data-sicht-zurueck]');
    await page.waitForSelector('.wr-wisch');
    ok(await page.evaluate(() => localStorage.getItem('usce.terminsicht') === 'woche'), name + ': Zurück führt in die Woche');
    await page.click('[data-sicht="monat"]');
    await page.waitForSelector(`.mb-zelle[data-tag-oeffnen="${iso(3)}"]`);
    await page.click(`.mb-zelle[data-tag-oeffnen="${iso(3)}"]`, { position: { x: 6, y: 6 } });
    await page.waitForSelector('[data-sicht-zurueck]');
    ok(await page.evaluate(() => localStorage.getItem('usce.terminsicht') === 'tag'), name + ': Tipp auf Monatstag öffnet Tagesansicht');
    await page.click('[data-sicht-zurueck]');
    await page.waitForSelector('.mb-zelle');
    ok(true, name + ': Zurück führt in den Monat');
    // 2) abgesagter vergangener Termin → durchgeführt
    await page.evaluate(() => { location.hash = '#termine/x'; });
    await page.waitForSelector('form.durchgefuehrt button');
    await page.screenshot({ path: `${OUT}/${name}-durchgefuehrt.png` });
    page.once('dialog', (d) => d.accept());
    await page.click('form.durchgefuehrt button');
    await page.waitForFunction(() => !document.querySelector('form.durchgefuehrt'), null, { timeout: 8000 }).catch(() => {});
    ok(aufrufe.some(a => a.aktion === 'terminDurchgefuehrt' && a.id === 'x'), name + ': „Hat doch stattgefunden“ ruft terminDurchgefuehrt');
    // 3) Layout-Menü
    await page.click('#menueKnopf');
    await page.click('#menueLayout summary');
    await page.waitForSelector('#layoutInhalt input[type="color"]');
    await page.screenshot({ path: `${OUT}/${name}-layout.png` });
    await page.evaluate(() => { const i = document.querySelector('#layoutInhalt input[type="color"][data-feld="karte"]') || document.querySelectorAll('#layoutInhalt input[type="color"]')[2]; i.value = '#1a3d2b'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(200);
    const stil = await page.evaluate(() => (document.getElementById('layoutStil') || {}).textContent || '');
    ok(/1a3d2b/i.test(stil), name + ': Layout-Farbe wird angewendet');
    const sch = await page.evaluate(() => window.layoutHilfen.schrift('#1a3d2b'));
    ok(/^#f|^#e|white|#fff/i.test(sch), name + ': Schrift auf dunkler Karte automatisch hell (' + sch + ')');
    ok(await page.evaluate(() => window.layoutHilfen.kontrast(window.layoutHilfen.schrift('#ffe9a8'), '#ffe9a8') >= 4.5), name + ': Schrift auf heller Karte lesbar (Kontrast ≥ 4,5)');
    ok(await page.isVisible('#layoutSpeichern'), name + ': geänderte Farbe → Speichern unter eigenem Namen möglich');
    await page.fill('#layoutName', 'Mein Grün');
    await page.click('#layoutSpeichern button');
    await page.waitForSelector('[data-layout-wahl]');
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('usce.layout.liste'))[0].name === 'Mein Grün' && localStorage.getItem('usce.layout.name') === 'Mein Grün'), name + ': eigenes Layout unter Namen gespeichert');
    await page.click('[data-layout-verein]');
    ok(await page.evaluate(() => document.getElementById('layoutStil').textContent.trim() === '' && !localStorage.getItem('usce.layout')), name + ': Vereinslayout = Standard-Design');
    await page.click('[data-layout-wahl="0"]');
    ok(/1a3d2b/i.test(await page.evaluate(() => document.getElementById('layoutStil').textContent)), name + ': gespeichertes Layout wieder gewählt');
    await page.screenshot({ path: `${OUT}/${name}-layout-gespeichert.png` });
    const kopfGleich = await page.evaluate(() => !/\.kopf[\s,{]/.test(document.getElementById('layoutStil').textContent));
    ok(kopfGleich, name + ': Kopfzeile bleibt unberührt');
    // 4) Sprache
    await page.click('#menueSprache [data-sprache="en"]');
    await page.waitForTimeout(400);
    const txt = await page.evaluate(() => document.body.innerText);
    ok(/Settings|Calendar|Appointments|Dates|Profile|Sign out|Log out/i.test(txt), name + ': Englisch übersetzt die Oberfläche');
    ok(await page.evaluate(() => localStorage.getItem('usce.sprache') === 'en'), name + ': Sprache am Gerät gemerkt');
    await page.screenshot({ path: `${OUT}/${name}-englisch.png` });
    ok(fehler.length === 0, name + ': keine JS-Fehler (Trainer) ' + fehler.join(' | '));
    await ctx.close();

    // 5) Mitglied: Kalender-Stapel mit Spieltagen, Profil, Trikot bezahlt, Vorladen
    ({ ctx, page, fehler, aufrufe } = await seite(browser, opt, SP));
    await page.goto('http://localhost:8791/#start'); await page.reload();
    await page.waitForTimeout(2500);
    ok(aufrufe.some(a => a.aktion === 'termine' && a.spieler), name + ': Termine werden auf der Startseite im Hintergrund vorgeladen');
    ok(await page.evaluate(() => !!localStorage.getItem('usce.daten.termine-spieler')), name + ': vorgeladene Termine am Gerät gespeichert');
    const reiter = await page.$$eval('#navi a', (as) => as.map(a => (a.dataset.mitglieder || a.dataset.seite || '')).join('|'));
    ok(/spieltage/.test(reiter), name + ': Mitglied hat Spieltage im Kalender-Stapel (' + reiter + ')');
    await page.evaluate(() => { location.hash = '#spieltage'; });
    await page.waitForFunction(() => /Seekirchen/.test(document.getElementById('seite').textContent), null, { timeout: 8000 });
    ok(true, name + ': Mitglied sieht Spieltage');
    ok(!(await page.$('#stNeu')), name + ': Mitglied kann keine Spieltage anlegen');
    await page.evaluate(() => { location.hash = '#profil'; });
    await page.waitForSelector('#pbDatei', { state: 'attached' });
    ok(/gilt als bezahlt/.test(await page.textContent('#seite')), name + ': vorhandenes Trikot gilt als bezahlt');
    await page.check('#pbZustimmung');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await page.setInputFiles('#pbDatei', { name: 'a.png', mimeType: 'image/png', buffer: png }); await page.click('.zu-dialog [data-zu=ja]');
    await page.waitForSelector('#pbFortschritt:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(500);
    const p = await page.evaluate(() => Number((document.getElementById('pbFsProzent') || {}).textContent.replace(/\D/g, '')));
    ok(p > 0 && p < 100, name + ': Fortschrittsanzeige läuft (' + p + ' %)');
    await page.screenshot({ path: `${OUT}/${name}-foto-fortschritt.png` });
    await page.waitForFunction(() => /gespeichert/.test(document.getElementById('pbMeldung').textContent), null, { timeout: 8000 });
    ok(aufrufe.some(a => a.aktion === 'profilBild' && a.bild), name + ': Foto hochgeladen');
    ok(fehler.length === 0, name + ': keine JS-Fehler (Mitglied) ' + fehler.join(' | '));
    await ctx.close();

    // 6) Neue Installation ohne Anmeldung: Sprachfrage zuerst
    ({ ctx, page, fehler } = await seite(browser, opt, SP, () => {}));
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('#sprachDialog[open]', { timeout: 5000 });
    ok(true, name + ': neue Installation fragt zuerst nach der Sprache');
    await page.screenshot({ path: `${OUT}/${name}-sprachfrage.png` });
    await page.click('#sprachDialog [data-wahl="de"]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => localStorage.getItem('usce.sprache') === 'de'), name + ': Wahl Deutsch gespeichert');
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
