// Aufruf: node tests/ui-zi.test.js . /tmp/shots [Variante]  (0.9.73: Ferienplan – Serie wöchentlich oder an Wochentagen bis Ferienende)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8834, API = 'https://script.google.com/macros/s/TEST/exec';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const JETZT = new Date(2027, 6, 5, 9, 0);   // Mo. 5.7.2027
const plan = () => ({ ok: true, darf: true, stand: JETZT.toISOString(), ferien: [{ name: 'Sommerferien', von: '2027-07-10', bis: '2027-09-12', feiertage: { '2027-08-15': 'Mariä Himmelfahrt', '2027-07-28': 'Testfeiertag' } }],
  vorlagen: [{ training: 'Ferientraining KF', kader: 'Kleinfeld', haupt: 'Muster Max', halle: 'MSE', farbe: '#7CB342' }], hallen: [{ halle: 'VSE', name: 'VS Eugendorf' }, { halle: 'MSE', name: 'MS Eugendorf' }], trainer: ['Muster Max', 'Obermann Paul'],
  termine: [{ id: 'alt', datum: '2027-07-21', beginn: '18:00', ende: '20:00', training: 'Ferientraining X', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Obermann Paul', status: 'geplant', grund: '', farbe: '#F4511E', personen: ['Obermann Paul'] }],
  andere: [], sperren: [{ datum: '2027-08-04', halle: 'MSE', von: '', bis: '', grund: 'Ball' }] });
const V = { iphone: { ...devices['iPhone 13'] }, klein: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }, hell: { ...devices['iPhone 13'], colorScheme: 'light' }, pc: { viewport: { width: 1280, height: 850 } } };
(async () => {
  const browser = await chromium.launch(), nur = process.argv[4];
  for (const v of Object.keys(V)) {
    if (nur && nur !== v) continue;
    const ctx = await browser.newContext({ ...V[v], serviceWorkers: 'block' }), b = { name: 'Obermann Paul', vorname: 'Paul', email: 'm@x.at', rollen: ['obmann', 'trainer'], kader: ['U18'], spielt: [], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true }, fehler = [], serien = [], einzeln = []; let stand = plan(), art = 'gut';
    await ctx.addInitScript((x) => Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])), { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann', 'usce.thema': v === 'hell' ? 'hell' : 'dunkel' });
    const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message)); await p.clock.setFixedTime(JETZT);
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await p.route(API, async (r) => { const a = JSON.parse(r.request().postData()); let x = { ok: true, news: [], termine: [], rueckblick: [], bilder: {}, personen: [], kaderListe: [], liste: [], spieltage: [], events: [] };
      if (a.aktion === 'ich') x = { ok: true, benutzer: b }; if (a.aktion === 'ferienplan') x = stand;
      if (a.aktion === 'ferienSpeichern') { einzeln.push(a); x = { ok: true, id: 'e1', text: 'Ferientraining eingetragen.', hinweise: [] }; }
      if (a.aktion === 'ferienSerie') { serien.push(a); if (art === 'weg') return r.abort();
        x = { ok: true, hinweise: [], text: '', eintraege: a.tage.map((d, i) => (art === 'teils' && !i ? { datum: d, ok: false, id: '', text: 'Halle belegt.' } : { datum: d, ok: true, id: 's' + d, text: '' })) };
        stand = Object.assign({}, stand, { termine: stand.termine.concat(x.eintraege.filter((e) => e.ok).map((e) => ({ ...stand.termine[0], id: e.id, datum: e.datum, training: a.training, kader: a.kader, haupt: a.haupt, personen: [a.haupt], beginn: a.beginn, ende: a.ende, halle: a.halle }))) }); }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }); });
    await p.goto(`http://localhost:${PORT}/#ferien`); await p.waitForSelector('#fePlus:not([disabled])');
    const oeffnen = async (tag) => { await p.click('#fePlus'); await p.waitForSelector('#formFerien'); await p.waitForTimeout(350); await p.selectOption('[name=training]', '0'); await p.selectOption('[name=datum]', tag); };
    const lage = () => p.evaluate(() => { const d = document.querySelector('.fe-dialog'), k = [...d.querySelectorAll('[data-wt]')]; return { text: d.querySelector('.fe-serie').textContent, knopf: d.querySelector('.fe-speichern').textContent.trim(), kopf: d.querySelector('.fe-vorschau').innerText, chips: k.filter((x) => x.offsetWidth).length, an: k.filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.textContent).join(), breit: d.scrollWidth <= d.clientWidth + 1 }; });
    await oeffnen('2027-07-14'); let l = await lage(); ok(!l.text && l.knopf === 'Eintragen' && !l.chips, v + ': Standard ist ein einzelner Tag');
    await p.selectOption('[name=serie]', 'woche'); l = await lage();   // Mi 14.7.–8.9. = 9 Tage, minus belegt 21.7., Feiertag 28.7., Sperre 4.8.
    ok(/^6 Termine: Mi\. 14\.7\., Mi\. 11\.8\./.test(l.text) && /Mi\. 21\.7\. \(schon belegt\), Mi\. 28\.7\. \(Testfeiertag\), Mi\. 4\.8\. \(Halle gesperrt\)/.test(l.text) && /Mi\. 8\.9\./.test(l.text) && l.knopf === '6 Trainings eintragen' && !l.chips, `${v}: wöchentlich (${l.text})`);
    await p.selectOption('[name=serie]', 'tage'); l = await lage(); ok(l.chips === 7 && l.an === 'Mi' && l.breit, `${v}: Wochentage, der gewählte Tag ist schon an (${l.an})`);
    await p.click('[data-wt="1"]'); await p.click('[data-wt="5"]'); l = await lage(); ok(l.an === 'Mo,Mi,Fr' && /^23 Termine: Mi\. 14\.7\. bis Fr\. 10\.9\. · Ausgelassen/.test(l.text) && /23× ab Mi\. 14\.7\./.test(l.kopf), `${v}: mehrere Wochentage (${l.text.slice(0, 30)}, ${l.kopf.replace(/\n/g, ' | ')})`);
    await p.screenshot({ path: `${OUT}/zi-${v}-serie.png` });
    await p.click('.fe-speichern'); await p.waitForTimeout(200); ok(await p.locator('[data-fe^=neu-], [data-fe^=s2027]').count() >= 2, v + ': Blöcke stehen sofort im Plan');
    await p.waitForFunction(() => /23 Ferientrainings eingetragen/.test(document.body.innerText));
    ok(serien.map((a) => a.tage.length).join() === '10,10,3' && serien.every((a) => a.training === 'Ferientraining KF' && a.halle === 'MSE' && a.beginn && !('datum' in a) && !('id' in a)), v + ': in Teilen gesendet ' + serien.map((a) => a.tage.length));
    ok(await p.evaluate(() => feDaten.termine.length === 24 && !feDaten.termine.some((t) => t.wartet || /^neu-/.test(t.id))), v + ': alle gespeichert'); await p.waitForTimeout(1000); await p.screenshot({ path: `${OUT}/zi-${v}-plan.png` });
    // Wochentage abwählen, teilweiser und ganzer Fehler
    await oeffnen('2027-07-13'); await p.selectOption('[name=serie]', 'tage'); await p.click('[data-wt="2"]'); await p.click('.fe-speichern'); ok(/mindestens einen Wochentag/.test(await p.locator('#formFerien .meldung').innerText()), v + ': ohne Wochentag geht nichts');
    art = 'teils'; await p.selectOption('[name=serie]', 'woche'); await p.click('.fe-speichern'); await p.waitForSelector('.kurz-meldung.fehler'); ok(/^8 von 9 eingetragen.*13\.7\.: Halle belegt/.test(await p.locator('.kurz-meldung.fehler').innerText()), v + ': teilweise gespeichert wird genau gemeldet');
    await p.waitForTimeout(400); ok(await p.evaluate(() => feDaten.termine.length === 32), v + ': Plan zeigt den echten Stand');
    art = 'weg'; await oeffnen('2027-07-15'); await p.selectOption('[name=serie]', 'woche'); await p.click('.fe-speichern'); await p.waitForFunction(() => /^0 von/.test((document.querySelector('.kurz-meldung.fehler') || {}).innerText || '')); await p.waitForTimeout(400); ok(await p.evaluate(() => feDaten.termine.length === 32), v + ': ohne Verbindung bleibt nichts Falsches stehen');
    // Ändern: keine Serie
    await p.evaluate(() => ferienAntippen(feDaten.termine.find((t) => t.id === 'alt'))); await p.waitForSelector('#formFerien'); ok(!(await p.$('[name=serie]')) && await p.locator('.fe-speichern').innerText().then((t) => /Speichern/.test(t)), v + ': beim Ändern keine Serie');
    // 0.9.126: Feiertag – ohne Vorlage für Erwachsene gesperrt, mit ihr nur für diese
    await p.click('.fb-zu'); await p.evaluate(() => { ferienHin('2027-07-28'); ferienZeichnen('2027-07-28'); }); ok(!(await p.$('[data-fe-tag="2027-07-28"]')) && await p.$('[data-fe-tag="2027-07-29"]'), v + ': Feiertag gesperrt');
    await p.evaluate(() => { feDaten.vorlagen.push({ training: 'Ferientraining 2LLD', kader: '2LLD', haupt: 'Obermann Paul', halle: 'VSE', farbe: '#3949AB', feiertagOffen: true }); ferienZeichnen('2027-07-28'); });
    await p.evaluate(() => { const x = document.querySelector('[data-fe-tag="2027-07-28"]'), q = x.getBoundingClientRect(); x.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: q.left + 9, clientY: q.top + 610 })); }); await p.waitForSelector('#formFerien'); await p.waitForTimeout(350);
    await p.selectOption('[name=training]', '0'); await p.click('.fe-speichern'); ok(await p.inputValue('[name=datum]') === '2027-07-28' && /Testfeiertag ist ein Feiertag/.test(await p.textContent('.fe-hinweise')) && /Erwachsenengruppen/.test(await p.textContent('#formFerien .meldung')), v + ': Nachwuchs am Feiertag abgelehnt'); await p.screenshot({ path: `${OUT}/zi-${v}-feiertag.png` });
    await p.selectOption('[name=training]', '1'); ok(!(await p.textContent('.fe-hinweise')), v + ': 2LLD am Feiertag ohne Hinweis'); await p.click('.fe-speichern'); await p.waitForSelector('#formFerien', { state: 'detached' }); ok(einzeln.length === 1 && einzeln[0].datum === '2027-07-28' && einzeln[0].kader === '2LLD', v + ': 2LLD am Feiertag gesendet');
    ok(!fehler.length, v + ': keine Skriptfehler ' + fehler.join(' | ')); await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
