// Aufruf: node tests/ui-zza.test.js . /tmp/shots  (0.9.78: „+ Teamevent“ – anlegen mit mehreren Kadern, ändern, löschen, ohne Recht unsichtbar)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8878;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const TR = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen: ['trainer', 'spieler'], kader: ['U18', 'Kleinfeld'], spielt: ['U18'], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true };
const KADER = ['2LLD', '3LLD', 'Anfänger', 'Hobby Kids', 'KF+', 'Kleinfeld', 'Minivolleys', 'U16 LK', 'U18', 'U20'];
const zeile = (id, a) => ({ id, typ: 'verein', datum: a.datum, tag: '', beginn: a.beginn, ende: a.ende || a.beginn, training: 'Teamevent: ' + a.beschreibung, teamevent: a.beschreibung, kader: a.kader.join(', '), ort: a.ort, adresse: '', halle: '', haupt: '', trainer: [], assistenz: [], status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', kannTeamevent: true, kannZusagen: true, meineAntwort: '' });
const TRAINING = { id: 'r1', datum: '2027-01-14', tag: 'Do', beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'VS Eugendorf', halle: 'VSE', haupt: 'Bergmann Bea', trainer: [], assistenz: [], status: 'geplant', grund: '', hinweis: '', meins: true };
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (darf) => {
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ablehnen: '', termine: [TRAINING, { ...TRAINING, id: 'r2', datum: '2027-01-15', training: 'Kleinfeld', kader: 'Kleinfeld', status: 'entfällt', grund: 'Trainerin krank' }, { ...TRAINING, id: 'fern', datum: '2027-07-10', training: 'Sommercamp' }] };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(TR), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      await ctx.addInitScript((mit) => { window.__geteilt = []; window.open = (u) => { window.__geteilt.push(u); return null; }; Object.defineProperty(navigator, 'share', { configurable: true, value: mit ? async (d) => { window.__geteilt.push(d.text); } : undefined }); }, name !== 'pc');
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.clock.install({ time: new Date('2026-12-24T15:00:00+01:00') }); await s.page.clock.resume();
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        let x = { ok: true };
        const grenze = a.bisEnde ? '2027-08-31' : '2027-03-04';
        if (a.aktion === 'ich') x = { ok: true, benutzer: TR };
        if (a.aktion === 'termine') x = { ok: true, saison: !!a.saison, termine: s.termine.filter((t) => t.datum <= grenze), rueckblick: [], von: '2026-12-24', bis: grenze, sperren: [], ferien: [], kaderListe: KADER, auswahl: { kader: TR.kader, spielt: TR.spielt }, trainerListe: [], ...(darf ? { teamevent: { bis: '2027-08-31' } } : {}) };
        if (a.aktion === 'zusage') { s.termine.find((t) => t.id === a.id).meineAntwort = a.antwort; x = { ok: true, antwort: a.antwort, text: 'Zugesagt.' }; }
        if (a.aktion === 'codePruefen') x = { ok: true, token: 'T', benutzer: TR };
        if (a.aktion === 'news') x = { ok: true, news: [], punkte: [] };
        if (a.aktion === 'events') x = { ok: true, heute: '2026-12-24', live: [], events: [{ art: 'heimspiel', datum: '2027-01-16', beginn: '10:00', titel: 'Heimspiel U18: Meisterschaft', ort: 'MS Eugendorf', kader: ['U18'], live: { U18: 'https://youtu.be/abc' }, buffet: [], termin: 'T|2027-01-16|U18' }, { art: 'veranstaltung', datum: '2027-01-08', beginn: '18:00', titel: 'Teamevent: Weihnachtsfeier', ort: '', text: '', termin: 'V|N9', fuer: 'U18' }] };
        if (a.aktion === 'terminExtras') x = { ok: true, fahrten: [], chat: [] };
        if (a.aktion === 'teameventSpeichern' && s.ablehnen) x = { ok: false, fehler: 'EINGABE', text: s.ablehnen };
        else if (a.aktion === 'teameventSpeichern') { const id = a.id || 'V|N' + s.aufrufe.length; s.termine = s.termine.filter((t) => t.id !== id).concat(zeile(id, a)); x = { ok: true, id, text: 'Teamevent angelegt.' }; }
        if (a.aktion === 'teameventLoeschen') { s.termine = s.termine.filter((t) => t.id !== a.id); x = { ok: true, text: 'Teamevent gelöscht.' }; }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.zu = () => ctx.close(); return s;
    };
    let s = await auf(true), p = s.page;
    const meldung = (re) => p.waitForFunction((q) => new RegExp(q).test(document.querySelector('.fe-dialog .meldung').textContent), re), gespeichert = () => s.aufrufe.filter((x) => x.aktion === 'teameventSpeichern');
    await p.goto(URL0 + '#termine'); await p.click('[data-sicht=liste]'); await p.waitForSelector('#terminPlus'); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/zza-${name}-kalender.png` });
    await p.click('#terminPlus'); await p.waitForSelector('#formTeamevent');
    ok(await p.$$eval('#formTeamevent [name=kader]', (l) => l.length === 10 && l[0].value === 'U18' && l[1].value === 'Kleinfeld' && !l.some((x) => x.checked)), `${name}: alle Kader, eigene zuerst`);
    await p.click('.fe-speichern'); await meldung('Beschreibung'); await p.fill('[name=beschreibung]', 'Weihnachtsfeier');
    await p.click('.fe-speichern'); await meldung('Tag wählen'); await p.fill('[name=datum]', '2027-01-08');
    await p.click('.fe-speichern'); await meldung('einen Kader'); await p.check('#formTeamevent [name=kader][value="U18"]'); await p.check('#formTeamevent [name=kader][value="2LLD"]');
    await p.fill('[name=ende]', '01:00'); await p.click('.fe-speichern'); await meldung('Mitternacht'); await p.fill('[name=ende]', '');
    ok(!gespeichert().length && /Teamevent: Weihnachtsfeier.*Fr\. 8\.1\. · ab 18:00.*U18, 2LLD/s.test(await p.textContent('.fe-vorschau')), `${name}: Pflichtfelder geprüft, Vorschau stimmt`);
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zza-${name}-dialog.png` });
    ok(await p.$eval('.fe-dialog', (d) => d.scrollWidth <= d.clientWidth + 1), `${name}: Dialog nicht zu breit`);
    s.ablehnen = 'Teamevents gehen bis 31.08.2027.'; await p.click('.fe-speichern'); await meldung('gehen bis');
    ok(await p.$eval('#formTeamevent', (f) => f.beschreibung.value === 'Weihnachtsfeier' && !f.querySelector('.fe-speichern').disabled), `${name}: abgelehnt, Eingaben bleiben`);
    s.ablehnen = ''; await p.click('.fe-speichern'); await p.waitForSelector('.fe-dialog', { state: 'detached' }); await p.waitForSelector('[data-termin^="V|"]');
    const a = gespeichert().pop(), id = s.termine.find((x) => x.typ === 'verein').id; ok(a.kader.join() === 'U18,2LLD' && a.ort === '' && a.ende === '' && a.id === '', `${name}: ohne Ort und Ende gespeichert, zwei Kader`);
    ok(/Teamevent: Weihnachtsfeier.*ab 18:00/s.test(await p.textContent('[data-termin^="V|"]')), `${name}: steht in der Liste`);
    await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/zza-${name}-liste.png` });
    await p.goto(URL0 + '#termine/r1'); await p.waitForSelector('.td-zurueck'); ok(!(await p.$('.td-stift')) && !!(await p.$('.td-teilen')), `${name}: Training ohne Stift, mit Teilen`);
    await p.goto(URL0 + '#termine/' + encodeURIComponent(id)); await p.waitForSelector('.td-stift'); await p.screenshot({ path: `${OUT}/zza-${name}-termin.png` }); await p.click('.td-stift'); await p.waitForSelector('#formTeamevent');
    ok(await p.$eval('#formTeamevent', (f) => [f.beschreibung.value, f.datum.value, f.beginn.value, f.ende.value, [...f.querySelectorAll('[name=kader]:checked')].map((x) => x.value)].join('|')) === 'Weihnachtsfeier|2027-01-08|18:00||U18,2LLD', `${name}: Ändern übernimmt die Werte`);
    await p.fill('[name=ort]', 'Gasthof Neuwirt'); await p.fill('[name=ende]', '22:00'); await p.click('.fe-speichern');
    await p.waitForFunction(() => /18:00 – 22:00.*Gasthof Neuwirt/s.test((document.querySelector('.td') || {}).textContent || '')); ok(gespeichert().pop().id === id, `${name}: geändert, Termin bleibt offen`);
    // 0.9.81: Zu-/Absage in der Traineransicht
    ok((await p.$$eval('.td .zl button', (l) => l.map((x) => x.dataset.zw).join())) === 'zu,ab', `${name}: Knöpfe beim Teamevent`); await p.click('.td [data-zw="zu"]');
    await p.waitForSelector('.td .zl-zu'); ok(s.aufrufe.some((x) => x.aktion === 'zusage' && x.id === id && x.antwort === 'zu'), `${name}: zugesagt`);
    await p.$eval('.td .zl', (x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/zza-${name}-zusage.png` });
    // 0.9.80: teilen – am Handy das Teilen-Fenster, sonst WhatsApp im Browser
    const geteilt = async () => { const x = await p.evaluate(() => window.__geteilt.pop()); return x && x.startsWith('https://wa.me/?text=') ? 'WA ' + decodeURIComponent(x.slice(20)) : x; }, vor = name === 'pc' ? 'WA ' : '';
    await p.click('.td-teilen'); let g = await geteilt();
    ok(g === vor + `🎉 Teamevent: Weihnachtsfeier\n📅 Freitag, 8. Jänner 2027, 18:00–22:00 Uhr\n📍 Gasthof Neuwirt\n👥 U18, 2LLD\n\nZu- oder absagen in der Vereinsapp:\n${URL0}?geteilt=1#termine/${encodeURIComponent(id)}`, `${name}: Teamevent geteilt ${JSON.stringify(g)}`);
    ok(await p.$eval('.td-oben', (x) => x.scrollWidth <= x.clientWidth + 1), `${name}: Kopfzeile passt`); await p.screenshot({ path: `${OUT}/zza-${name}-teilen.png` });
    await p.goto(URL0 + '#termine/r1'); await p.waitForFunction(() => /18:00 – 20:00/.test((document.querySelector('.td') || {}).textContent || '')); await p.click('.td-teilen'); g = await geteilt();
    ok(g === vor + `🏐 U18\n📅 Donnerstag, 14. Jänner 2027, 18:00–20:00 Uhr\n📍 VS Eugendorf\n\nZu- oder absagen in der Vereinsapp:\n${URL0}?geteilt=1#termine/r1`, `${name}: Training geteilt ${JSON.stringify(g)}`);
    await p.goto(URL0 + '#termine/r2'); await p.waitForFunction(() => /Entfällt/.test((document.querySelector('.td') || {}).textContent || '')); await p.click('.td-teilen'); g = await geteilt();
    ok(/^(WA )?❌ Entfällt: Kleinfeld\n/.test(g) && !/krank/.test(g) && /In der Vereinsapp ansehen/.test(g), `${name}: Ausfall geteilt, ohne Grund ${JSON.stringify(g)}`);
    // 0.9.81: geteilter Link im Browser – Frage nur am Handy, Adresse aufgeräumt, abschaltbar; Termin hinter dem geladenen Zeitraum wird nachgeladen
    await p.goto(URL0 + '?geteilt=1#termine/fern'); await p.waitForSelector('.td');
    if (name === 'pc') { await p.waitForTimeout(400); ok(!(await p.$('.link-frage')), 'pc: keine Frage'); } else {
      await p.waitForSelector('.link-frage[open]'); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/zza-${name}-frage.png` });
      ok(/iPhone sie leider nicht/.test(await p.textContent('.link-frage')) && await p.$eval('.link-frage', (x) => x.scrollWidth <= x.clientWidth + 1), `${name}: Frage nach der App`); await p.click('[data-link-weiter]');
    }
    await p.waitForFunction(() => /Sommercamp/.test((document.querySelector('.td') || {}).textContent || '')); ok(p.url() === URL0 + '#termine/fern', `${name}: ferner Termin gefunden, Adresse ${p.url()}`);
    if (name !== 'pc') { await p.goto(URL0 + '?geteilt=1#termine/r1'); await p.click('[data-link-nie]'); await p.goto(URL0 + '?geteilt=1#termine/r1'); await p.waitForSelector('.td-teilen'); await p.waitForTimeout(400); ok(!(await p.$('.link-frage')), `${name}: nicht mehr gefragt`); }
    await p.goto(URL0 + '#termine/gibtsnicht'); await p.waitForFunction(() => /nicht \(mehr\) in der Liste/.test(document.querySelector('#termineInhalt').textContent)); ok(true, `${name}: unbekannter Termin`);
    await p.goto(URL0 + '#events'); await p.waitForSelector('[data-ev]'); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/zza-${name}-events.png` });
    await p.click('[data-ev="0"]'); g = await geteilt(); ok(g === vor + '🏐 Heimspiel U18: Meisterschaft\n📅 Samstag, 16. Jänner 2027, ab 10:00 Uhr\n📍 MS Eugendorf\n🔴 Livestream U18: https://youtu.be/abc', `${name}: Heimspiel geteilt ${JSON.stringify(g)}`);
    await p.click('[data-ev="1"]'); g = await geteilt(); ok(/👥 U18\n\nZu- oder absagen.*V%7CN9$/s.test(g), `${name}: Event aus der Liste geteilt`);
    await p.goto(URL0 + '#termine/' + encodeURIComponent(id)); await p.waitForSelector('.td-stift');
    await p.click('.td-stift'); await p.click('[data-te-weg]'); ok(!s.aufrufe.some((x) => x.aktion === 'teameventLoeschen'), `${name}: Löschen fragt nach`);
    await p.click('[data-te-weg]'); await p.waitForFunction(() => location.hash === '#termine'); await p.click('[data-sicht=liste]'); await p.waitForFunction(() => document.querySelector('[data-termin="r1"]') && !document.querySelector('[data-termin^="V|"]')); ok(true, `${name}: gelöscht`);
    // weit in der Zukunft: Die ganze Saison wird nachgeladen, das neue Teamevent ist zu sehen
    await p.click('#terminPlus'); await p.fill('[name=beschreibung]', 'Grillfest'); await p.fill('[name=datum]', '2027-06-25'); await p.check('#formTeamevent [name=kader][value="U18"]'); await p.click('.fe-speichern');
    await p.waitForFunction(() => /Grillfest/.test(document.querySelector('#termineListe').textContent)); ok(!s.fehler.length, `${name}: Juni-Termin sichtbar, keine JS-Fehler ${s.fehler.join(' | ')}`); await s.zu();
    // Anmeldung über einen geteilten Link: danach gleich beim Termin
    s = await auf(false); await s.page.goto(URL0); await s.page.evaluate(() => { localStorage.removeItem('usce.token'); localStorage.setItem('usce.token', ''); }); await s.page.goto(URL0 + '?geteilt=1#termine/r1');
    if (name !== 'pc') await s.page.click('[data-link-weiter]');
    await s.page.fill('#eingabeEmail', 'b@x.at'); await s.page.press('#eingabeEmail', 'Enter'); await s.page.fill('#eingabeCode', '123456'); await s.page.press('#eingabeCode', 'Enter');
    await s.page.waitForFunction(() => location.hash === '#termine/r1' && /18:00 – 20:00/.test((document.querySelector('.td') || {}).textContent || '')); ok(!s.fehler.length, `${name}: nach der Anmeldung beim Termin ${s.fehler.join()}`); await s.zu();
    s = await auf(false); await s.page.goto(URL0 + '#termine'); await s.page.click('[data-sicht=liste]'); await s.page.waitForSelector('[data-termin="r1"]'); ok(!(await s.page.$('#terminPlus')) && !s.fehler.length, `${name}: ohne Recht kein Knopf`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
