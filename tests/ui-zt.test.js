// Aufruf: node tests/ui-zt.test.js . /tmp/shots  (0.9.60/0.9.108: „+ Termin“ unter „+ Teamevent“ – anlegen, ändern, löschen, Fehler, ohne Recht unsichtbar)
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
const zeile = (id, a, x = {}) => Object.assign({ id, datum: a.datum, tag: 'Mo', beginn: a.beginn, ende: a.ende, training: a.training, kader: a.kader.join(', '), ort: 'VS Eugendorf', halle: a.halle, haupt: a.haupt, trainer: [{ funktion: 'Haupttrainer:in', name: a.haupt }], status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', assistenz: [], belegt: [] }, x);
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (darf) => {
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ablehnen: '', belegt: [], termine: [zeile('r1', { datum: '2027-01-14', beginn: '20:30', ende: '22:00', training: 'Hobby Mixed', kader: ['1LL Mixed', '2LL Mixed'], halle: 'VSE', haupt: 'Bergmann Bea' })] };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(TR), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.clock.install({ time: new Date('2026-12-23T09:00:00+01:00') }); await s.page.clock.resume();
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: TR };
        if (a.aktion === 'termine') x = { ok: true, termine: s.termine, rueckblick: [], von: '2026-12-23', bis: '2027-03-03', sperren: [{ datum: '2027-01-20', halle: 'VSE' }], ferien: [], kaderListe: ['1LL Mixed'], trainerListe: MIXED.trainer, ...(darf ? { mixed: MIXED, teamevent: { bis: '2027-08-31' } } : {}) };
        if (a.aktion === 'news') x = { ok: true, news: [], punkte: [] };
        if (a.aktion === 'terminExtras') x = { ok: true, fahrten: [], chat: [] };
        if (a.aktion === 'mixedSpeichern' && s.ablehnen) x = { ok: false, fehler: 'BELEGT', text: s.ablehnen };
        else if (a.aktion === 'mixedSpeichern') { const id = 'mx_' + a.datum + a.beginn.replace(':', ''); s.termine = s.termine.filter((t) => t.id !== a.id).concat(zeile(id, a, { kannMixed: true })); x = { ok: true, id, text: 'Training eingetragen.' }; }
        if (a.aktion === 'terminSerie') { x = { ok: true, eintraege: a.tage.map((datum) => { if (s.belegt.includes(datum)) return { datum, ok: false, text: 'In dieser Halle ist schon U18.' }; const id = 'se_' + datum; s.termine = s.termine.concat(zeile(id, { ...a.daten, datum }, { kannMixed: true })); return { datum, ok: true, id }; }) }; }
        if (a.aktion === 'reiheAnlegen') { const nicht = s.belegt.map((datum) => ({ datum, text: 'In dieser Halle ist schon U18.' })); s.termine = s.termine.concat(zeile('se_' + a.von, { ...a, datum: a.von }, { kannReihe: true, trainerKoepfe: {} })); x = { ok: true, anzahl: 7, erster: a.von, nicht, hinweise: [], text: '7 Termine eingetragen, neue Zeile im Tab „Trainings“.' }; if (s.ablehnen) x = { ok: false, text: s.ablehnen }; }
        if (a.aktion === 'reiheLoeschen') { s.termine = s.termine.filter((t) => t.id !== a.id); x = { ok: true, text: 'Serie gelöscht.' }; }
        if (a.aktion === 'mixedLoeschen') { s.termine = s.termine.filter((t) => t.id !== a.id); x = { ok: true, text: 'Training gelöscht.' }; }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.zu = () => ctx.close(); return s;
    };
    let s = await auf(true), p = s.page;
    await p.goto(URL0 + '#termine'); await p.click('[data-sicht=liste]'); await p.waitForSelector('#terminPlus');
    await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/zt-${name}-kalender.png` });
    await p.click('#terminPlus'); await p.click('[data-art=training]'); await p.waitForSelector('#formMixed');
    ok(await p.evaluate(() => document.querySelectorAll('#terminPlus').length === 1), `${name}: ein Knopf für alle Arten`);
    const stand = () => p.$eval('#formMixed', (f) => [f.training.selectedOptions[0].text, [...f.querySelectorAll('[name=kader]:checked')].map((x) => x.value).join('+'), f.datum.value, f.beginn.value, f.ende.value, f.halle.value, f.haupt.value].join('|')), meldung = (re) => p.waitForFunction((q) => new RegExp(q).test(document.querySelector('.fe-dialog .meldung').textContent), re);
    ok(await stand() === 'Hobby Mixed|||20:00|22:00|VSE|Bergmann Bea', `${name}: Vorschlag ${await stand()}`);
    await p.click('.fe-speichern'); await meldung('Tag wählen'); await p.fill('#formMixed [name=datum]', '2026-12-24'); await meldung('Heiliger Abend'); await p.click('.fe-speichern'); await meldung('Heiliger Abend');
    await p.fill('#formMixed [name=datum]', '2027-01-11'); await p.click('.fe-speichern'); await meldung('einen Kader');
    await p.check('#formMixed [name=kader][value="Hobby Kraiwiesn"]'); ok(await stand() === 'Hobby Kraiwiesen|Hobby Kraiwiesn|2027-01-11|20:00|22:00|VSK|Lea Leiter' && !(await p.isVisible('.mx-haupt-zeile')) && (await p.$$eval('[name=person]:checked', (l) => l.map((x) => x.value).join())) === 'Lea Leiter', `${name}: Kraiwiesen angehakt ${await stand()}`);
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-hobby.png` });
    // 0.9.116: Kader aus verschiedenen Trainings gemeinsam
    await p.check('#formMixed [name=kader][value="2LL Mixed"]'); ok(await stand() === 'Hobby Kraiwiesen|2LL Mixed+Hobby Kraiwiesn|2027-01-11|20:00|22:00|VSK|Lea Leiter' && !(await p.isVisible('.mx-haupt-zeile')) && !(await p.textContent('.mx-info')), `${name}: zwei Kader gemeinsam ${await stand()}`);
    await p.$eval('[name=kader][value="2LL Mixed"]', (x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-mehrere.png` });
    await p.check('#formMixed [name=kader][value="U13"]'); ok(/^Kleinfeld\|2LL Mixed\+Hobby Kraiwiesn\+U13\|2027-01-11\|20:00\|22:00\|VSK/.test(await stand()) && await p.isVisible('.mx-haupt-zeile') && /PRAE/.test(await p.textContent('.mx-info')), `${name}: bezahlter Kader dazu, Halle bleibt ${await stand()}`);
    await p.selectOption('#formMixed [name=training]', { label: 'Hobby Kraiwiesen' }); ok(/^Kleinfeld\|2LL Mixed\+Hobby Kraiwiesn\+U13/.test(await stand()), `${name}: Auswahl bleibt beim Wechsel des Trainings ${await stand()}`);
    for (const k of ['U13', '2LL Mixed', 'Hobby Kraiwiesn']) await p.uncheck(`#formMixed [name=kader][value="${k}"]`);
    await p.check('#formMixed [name=kader][value="1LL Mixed"]'); ok(await stand() === 'Hobby Mixed|1LL Mixed|2027-01-11|20:00|22:00|VSE|Bergmann Bea', `${name}: zurück zu Mixed ${await stand()}`);
    await p.fill('#formMixed [name=ende]', '19:00'); await p.click('.fe-speichern'); await meldung('nach dem Beginn'); await p.fill('#formMixed [name=ende]', '22:00'); await p.fill('#formMixed [name=beginn]', '19:00'); await p.$eval('[name=beginn]', (x) => x.dispatchEvent(new Event('change', { bubbles: true })));
    ok(!s.aufrufe.some((x) => x.aktion === 'mixedSpeichern'), `${name}: Pflichtfelder geprüft`);
    ok(await p.$eval('[name=ende]', (x) => x.value) === '21:00' && /11\.1\..*19:00–21:00/.test(await p.textContent('.fe-vorschau')), `${name}: Ende wandert mit, Vorschau stimmt`);
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-dialog.png` });
    ok(await p.$eval('.fe-dialog', (d) => d.scrollWidth <= d.clientWidth + 1), `${name}: Dialog nicht zu breit`);
    s.ablehnen = 'In dieser Halle ist zu dieser Zeit schon U18 (18:00–20:00).'; await p.click('.fe-speichern'); await p.waitForFunction(() => /schon U18/.test(document.querySelector('.fe-dialog .meldung').textContent));
    ok(await p.$eval('[name=beginn]', (x) => x.value) === '19:00' && !(await p.$eval('.fe-speichern', (x) => x.disabled)), `${name}: abgelehnt, Eingaben bleiben`);
    s.ablehnen = ''; await p.click('.fe-speichern'); await p.waitForSelector('.fe-dialog', { state: 'detached' }); await p.waitForSelector('[data-termin="mx_2027-01-111900"]');
    const a = s.aufrufe.filter((x) => x.aktion === 'mixedSpeichern').pop(); ok(a.kader.join() === '1LL Mixed' && a.id === '' && a.halle === 'VSE', `${name}: gespeichert und im Kalender`);
    { // 0.9.111: Trainer:innen mit Schlüssel statt Haupttrainer:in, beim Ändern auf Wunsch für die ganze Reihe
      await p.click('#terminPlus'); await p.click('[data-art=training]'); await p.waitForSelector('#formMixed'); ok(await p.isVisible('.mx-haupt-zeile') && !(await p.$('[name=alle]')) && !(await p.$$('[name=person]:checked')).length, `${name}: Mixed ohne Vorauswahl`);
      await p.fill('#formMixed [name=datum]', '2027-01-12'); await p.check('#formMixed [name=kader][value="2LL Mixed"]');
      await p.check('[name=person][value="Lea Leiter"]'); await p.check('[name=person][value="Bergmann Bea"]');
      ok(!(await p.isVisible('.mx-haupt-zeile')) && /🔑 Bergmann Bea, Lea Leiter/.test(await p.textContent('.fe-vorschau')) && await p.$eval('.fe-dialog', (x) => x.scrollWidth <= x.clientWidth + 1), `${name}: zwei mit Schlüssel`);
      await p.$eval('.mx-keys', (x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-schluessel.png` });
      await p.click('.fe-speichern'); await p.waitForSelector('.fe-dialog', { state: 'detached' }); const k = s.aufrufe.filter((x) => x.aktion === 'mixedSpeichern').pop(); ok(k.personen.join() === 'Bergmann Bea,Lea Leiter' && !('alle' in k), `${name}: Schlüssel gesendet`);
      const id = 'mx_2027-01-122000'; Object.assign(s.termine.find((x) => x.id === id), { spielerTraining: true, trainerKoepfe: {}, trainer: k.personen.map((n) => ({ name: n, funktion: 'Verantwortlich 🔑' })) });
      await p.goto(URL0 + '#start'); await p.goto(URL0 + '#termine'); await p.reload(); await p.goto(URL0 + '#termine/' + id); await p.waitForFunction(() => document.querySelectorAll('.td-koepfe .tkopf').length === 2); ok(/Trainer:innen/.test(await p.textContent('.td-koepfe')) && (await p.textContent('.td-koepfe')).split('🔑').length === 3 && !/Ersatz/.test(await p.textContent('.td')), `${name}: Termin zeigt beide mit Schlüssel`);
      await p.click('.td-stift'); await p.waitForSelector('#formMixed'); ok((await p.$$('[name=person]:checked')).length === 2 && /Dienstag, 20:00–22:00 Uhr/.test(await p.textContent('.mx-alle')), `${name}: Ändern übernimmt die Haken`);
      await p.uncheck('[name=person][value="Bergmann Bea"]'); await p.check('[name=alle]'); await p.$eval('.mx-alle', (x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-alle.png` });
      await p.click('.fe-speichern'); await p.waitForSelector('.fe-dialog', { state: 'detached' }); const g = s.aufrufe.filter((x) => x.aktion === 'mixedSpeichern').pop(); ok(g.alle === true && g.personen.join() === 'Lea Leiter' && g.haupt === 'Lea Leiter', `${name}: für die ganze Reihe gesendet`);
      s.termine = s.termine.filter((x) => x.id !== id); await p.goto(URL0 + '#termine'); await p.reload(); await p.click('[data-sicht=liste]'); await p.waitForSelector('#terminPlus');
    }
    // 0.9.110: Serie
    const serie = () => p.$eval('.fe-serie', (x) => x.textContent);
    await p.click('#terminPlus'); await p.click('[data-art=training]'); await p.waitForSelector('#formMixed'); ok(!(await p.isVisible('[name=serieBis]')) && !(await p.isVisible('.fe-wochentage')), `${name}: Standard ist ein einzelner Tag`);
    await p.fill('#formMixed [name=datum]', '2027-01-06'); await p.check('#formMixed [name=kader][value="1LL Mixed"]');
    await p.selectOption('[name=serie]', 'woche'); await p.click('.fe-speichern'); await meldung('bis wann');
    await p.fill('[name=serieBis]', '2027-02-03'); ok(/^4 Termine: Mi\. 6\.1\., Mi\. 13\.1\., Mi\. 27\.1\., Mi\. 3\.2\. · Ausgelassen: Mi\. 20\.1\. \(Halle gesperrt\)$/.test(await serie()) && /4 Trainings eintragen/.test(await p.textContent('.fe-speichern')), `${name}: wöchentlich ${await serie()}`);
    await p.selectOption('[name=serie]', 'tage'); await p.click('[data-wt="5"]'); ok(/^9 Termine: Mi\. 6\.1\. bis Mi\. 3\.2\.|^8 Termine/.test(await serie()) && await p.$eval('.fe-dialog', (d) => d.scrollWidth <= d.clientWidth + 1), `${name}: mehrere Wochentage ${await serie()}`);
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-serie.png` });
    s.belegt = ['2027-01-13']; await p.click('.fe-speichern'); await p.waitForSelector('.serie-ergebnis'); const re = s.aufrufe.filter((x) => x.aktion === 'reiheAnlegen');
    ok(re.length === 1 && re[0].von === '2027-01-06' && re[0].bis === '2027-02-03' && re[0].wochentage.slice().sort().join() === '3,5' && /7 Termine eingetragen, neue Zeile/.test(await p.textContent('.serie-ergebnis')) && /13\.1\..*schon U18/.test(await p.textContent('.serie-ergebnis li')), `${name}: Serie auf einmal gesendet, belegter Tag genannt`);
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-ergebnis.png` });
    await p.click('.serie-ergebnis button'); await p.waitForSelector('[data-termin="se_2027-01-06"]', { state: 'attached' }); ok(!(await p.$('dialog[open]')), `${name}: Serie im Kalender`);
    s.ablehnen = 'Mixedliga steht schon im Tab.'; await p.click('#terminPlus'); await p.click('[data-art=training]'); await p.waitForSelector('#formMixed'); await p.fill('#formMixed [name=datum]', '2027-01-13'); await p.check('#formMixed [name=kader][value="1LL Mixed"]'); await p.selectOption('[name=serie]', 'woche'); await p.fill('[name=serieBis]', '2027-01-14'); await p.click('.fe-speichern'); await meldung('steht schon im Tab'); ok(!(await p.$eval('.fe-speichern', (x) => x.disabled)), `${name}: abgelehnt, das Formular bleibt offen`);
    s.ablehnen = ''; s.belegt = [];
    // 0.9.112: bezahlter Kader – weitere Trainer:innen, Ferien, Stundenhinweis
    await p.selectOption('[name=serie]', ''); await p.uncheck('#formMixed [name=kader][value="1LL Mixed"]'); await p.check('#formMixed [name=kader][value="U13"]');
    ok(await stand() === 'Kleinfeld|U13|2027-01-13|20:00|22:00|MSE|Bergmann Bea' && await p.isVisible('.mx-haupt-zeile') && /Weitere Trainer/.test(await p.textContent('.mx-keys legend')) && /PRAE/.test(await p.textContent('.mx-info')) && !(await p.isVisible('[name=person][value="Bergmann Bea"]')), `${name}: Kleinfeld ${await stand()}`);
    await p.fill('#formMixed [name=datum]', '2027-02-16'); await meldung('Semesterferien.*Ferientrainings'); await p.fill('#formMixed [name=datum]', '2027-02-09'); await p.check('[name=person][value="Lea Leiter"]');
    await p.selectOption('[name=serie]', 'woche'); await p.fill('[name=serieBis]', '2027-02-23'); ok(/^2 Termine.*16\.2\. \(Semesterferien\)/.test(await serie()) && /neue Zeile/.test(await p.textContent('.mx-info')) && await p.$eval('.fe-dialog', (x) => x.scrollWidth <= x.clientWidth + 1), `${name}: Ferien ausgelassen ${await serie()}`);
    await p.$eval('.mx-keys', (x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-kleinfeld.png` });
    await p.click('.fe-speichern'); await p.waitForSelector('.fe-dialog', { state: 'detached' }); const kf = s.aufrufe.filter((x) => x.aktion === 'reiheAnlegen').pop(); ok(kf.haupt === 'Bergmann Bea' && kf.personen.join() === 'Lea Leiter' && kf.wochentage.join() === '2', `${name}: Haupttrainer:in und weitere gesendet`);
    await p.goto(URL0 + '#termine/se_2027-02-09'); await p.waitForSelector('[data-reihe-weg]'); await p.click('[data-reihe-weg]'); ok(!s.aufrufe.some((x) => x.aktion === 'reiheLoeschen'), `${name}: Serie löschen fragt nach`);
    await p.$eval('[data-reihe-weg]', (x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zt-${name}-serieweg.png` });
    await p.click('[data-reihe-weg]'); await p.waitForFunction(() => location.hash === '#termine'); ok(s.aufrufe.some((x) => x.aktion === 'reiheLoeschen' && x.id === 'se_2027-02-09'), `${name}: Serie gelöscht`);
    s.termine = s.termine.filter((t) => !/^se_/.test(t.id));
    // Stift nur beim selbst angelegten Training
    await p.goto(URL0 + '#termine/r1'); await p.waitForSelector('.td-zurueck'); ok(!(await p.$('.td-stift')), `${name}: reguläres Training ohne Stift`);
    await p.goto(URL0 + '#termine/mx_2027-01-111900'); await p.waitForSelector('.td-stift'); await p.click('.td-stift'); await p.waitForSelector('#formMixed');
    ok(await p.$eval('#formMixed', (f) => [...f.querySelectorAll('[name=kader]:checked')].map((x) => x.value).join() + f.beginn.value + f.datum.value) === '1LL Mixed19:002027-01-11', `${name}: Ändern übernimmt die Werte`);
    await p.screenshot({ path: `${OUT}/zt-${name}-aendern.png` });
    await p.fill('#formMixed [name=beginn]', '18:00'); await p.click('.fe-speichern'); await p.waitForFunction(() => /1800$/.test(decodeURIComponent(location.hash))); await p.waitForFunction(() => /18:00/.test((document.querySelector('.td') || {}).textContent || ''));
    ok(true, `${name}: verschoben, Termin bleibt offen`);
    await p.click('.td-stift'); await p.click('[data-mx-weg]'); ok(!s.aufrufe.some((x) => x.aktion === 'mixedLoeschen'), `${name}: Löschen fragt nach`);
    await p.click('[data-mx-weg]'); await p.waitForFunction(() => location.hash === '#termine'); await p.click('[data-sicht=liste]'); await p.waitForFunction(() => document.querySelector('[data-termin="r1"]') && !document.querySelector('[data-termin^="mx_"]'));
    ok(!s.fehler.length, `${name}: gelöscht, keine JS-Fehler ${s.fehler.join(' | ')}`); await s.zu();
    s = await auf(false); await s.page.goto(URL0 + '#termine'); await s.page.click('[data-sicht=liste]'); await s.page.waitForSelector('[data-termin="r1"]'); ok(!(await s.page.$('#terminPlus')) && !s.fehler.length, `${name}: ohne Recht kein Knopf`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
