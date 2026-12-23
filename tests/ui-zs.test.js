// Aufruf: node tests/ui-zs.test.js . /tmp/shots  (0.9.59: Ferienplan – Feiertage gesperrt, „+“ mit 2-Stunden-Block, Flug an den Platz, Ändern, Löschen, Fehler, Anzeige im Trainerkalender)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8864;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const OBM = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true };
const LESER = Object.assign({}, OBM, { rollen: ['vorstand', 'trainer', 'spieler'] });
const plan = (darf) => ({ ok: true, darf, stand: '2026-12-23T08:00:00Z',
  ferien: [{ name: 'Weihnachtsferien', von: '2026-12-24', bis: '2027-01-06', feiertage: { '2026-12-24': 'Heiliger Abend', '2026-12-25': 'Christtag', '2026-12-26': 'Stefanitag', '2026-12-31': 'Silvester', '2027-01-01': 'Neujahr', '2027-01-06': 'Heilige Drei Könige' } },
    { name: 'Pfingstferien', von: '2027-05-15', bis: '2027-05-17', feiertage: { '2027-05-16': 'Pfingstsonntag', '2027-05-17': 'Pfingstmontag' } }],
  vorlagen: [{ training: 'Ferientraining KF', kader: 'U13, U14', haupt: 'Toni Trainer', ort: 'VS Eugendorf', halle: 'VSE', farbe: '#7CB342' }, { training: 'Ferientraining 2LLD', kader: '2LLD, U20', haupt: 'Lea Leiter', ort: 'MS Eugendorf', halle: 'MSE', farbe: '#3949AB' }],
  termine: [{ id: 'a1', datum: '2026-12-28', beginn: '18:00', ende: '20:00', training: 'Ferientraining 2LLD', kader: '2LLD, U20', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Lea Leiter', status: 'geplant', grund: '', farbe: '#3949AB', fest: false }],
  andere: [], sperren: [{ datum: '2026-12-29', halle: 'VSE', von: '08:00', bis: '14:00', grund: 'Reinigung' }],
  hallen: [{ halle: 'VSE', name: 'VS Eugendorf' }, { halle: 'MSE', name: 'MS Eugendorf' }, { halle: 'VSK', name: 'VS Kraiwiesen' }], trainer: ['Lea Leiter', 'Toni Trainer'] });
const TT = { id: 'f1', datum: '2026-12-28', tag: 'Mo', beginn: '18:00', ende: '20:00', training: 'Ferientraining KF', kader: 'U13, U14', ort: 'VS Eugendorf', halle: 'VSE', haupt: 'Bergmann Bea', trainer: [{ funktion: 'Haupttrainer:in', name: 'Bergmann Bea' }], status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', kannErsatz: true, kannZweit: true, kannAssistenz: true, belegt: [], ferientraining: true, farbe: '#7CB342', assistenz: [] };
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (wer, ansicht, extra = {}) => {
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ablehnen: '' };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.ansicht': ansicht, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(wer), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message + (e.stack || '').split('\n').slice(1, 3).join(' ')));
      await s.page.clock.install({ time: new Date('2026-12-23T09:00:00+01:00') }); await s.page.clock.resume();
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        const antw = { ich: { ok: true, benutzer: wer }, ferienplan: plan(wer === OBM), termine: { ok: true, termine: [TT], rueckblick: [], von: '2026-12-23', bis: '2027-02-20', sperren: [], ferien: [], kaderListe: [], trainerListe: ['Bergmann Bea', 'Lea Leiter', 'Toni Trainer'], assistentenListe: ['Lea Leiter'], auswahl: { kader: [], spielt: [] }, stand: '2026-12-23T08:00:00Z' },
          ferienSpeichern: s.ablehnen ? { ok: false, fehler: 'EINGABE', text: s.ablehnen } : { ok: true, id: a.datum + '_X_' + String(a.beginn).replace(':', ''), text: a.id ? 'Ferientraining geändert.' : 'Ferientraining eingetragen.' }, terminExtras: { ok: true, chat: [], fahrten: [] }, ferienLoeschen: { ok: true, text: 'Ferientraining gelöscht.' } };
        if (/^ferien[SL]/.test(a.aktion)) await new Promise((w) => setTimeout(w, 900));
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(Object.assign({}, antw[a.aktion] || { ok: true, news: [], liste: [], personen: [], bilder: {}, termine: [], rueckblick: [], events: [], live: [], kaderListe: [] }, extra[a.aktion])) }).catch(() => {});
      });
      s.zu = () => ctx.close();
      return s;
    };
    let s = await auf(OBM, 'obmann'), p = s.page;
    await p.goto(URL0 + '#ferien'); await p.waitForSelector('#fePlus:not([disabled])');
    ok(await p.$$eval('.fe-raster .wr-spalte', (l) => l.map((x) => x.dataset.iso).join()) === '2026-12-24,2026-12-25,2026-12-26,2026-12-27', `${name}: erste Woche nur mit Ferientagen`);
    ok(await p.$$eval('.fe-feiertag', (l) => l.length) === 3 && await p.$$eval('[data-fe-tag]', (l) => l.map((x) => x.dataset.feTag).join()) === '2026-12-27', `${name}: Feiertage grau und nicht belegbar`);
    ok(await p.$$eval('.wr-stunde', (l) => l[0].textContent + l[l.length - 1].textContent) === '8:0023:00', `${name}: 8 bis 24 Uhr`);
    const pl = await p.evaluate(() => { const k = document.querySelector('.fe-karte').getBoundingClientRect(), b = document.querySelector('#fePlus').getBoundingClientRect(), s = document.querySelector('.fe-raster .wr-spalte').getBoundingClientRect(), w = document.querySelector('.fe-wisch').getBoundingClientRect(); return { rechts: k.right - b.right, oben: b.top - k.top, sicht: (w.width - 40) / s.width, breit: document.documentElement.scrollWidth <= innerWidth }; });
    ok(pl.rechts < 40 && pl.oben < 40 && pl.breit && (name === 'pc' || Math.abs(pl.sicht - 3) < 0.05), `${name}: „+“ rechts oben, 3 Tage sichtbar ${JSON.stringify(pl)}`);
    await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/zs-${name}-woche1.png` });
    await p.click('[data-blaettern="1"]'); ok(await p.isVisible('[data-fe="a1"]') && await p.$$eval('.fe-raster .wr-spalte', (l) => l.length) === 7, `${name}: nächste Woche mit Eintrag`);
    // Neuer Block
    await p.click('#fePlus'); await p.waitForSelector('.fe-dialog[open]');
    ok(await p.$eval('#formFerien', (f) => `${f.datum.value} ${f.beginn.value} ${f.ende.value}`) === '2026-12-28 20:00 22:00', `${name}: Block mit 2 Stunden am ersten sichtbaren Tag, 18 Uhr ist belegt → danach`);
    ok(await p.$$eval('#formFerien [name=datum] option', (l) => l.filter((o) => o.disabled).map((o) => o.value).join()) === '2026-12-24,2026-12-25,2026-12-26,2026-12-31,2027-01-01,2027-01-06', `${name}: Feiertage in der Auswahl gesperrt`);
    await p.click('.fe-speichern'); ok(/Ferientraining wählen/.test(await p.textContent('.fe-dialog .meldung')) && !s.aufrufe.some((a) => a.aktion === 'ferienSpeichern'), `${name}: ohne Auswahl kein Speichern`);
    await p.selectOption('[name=training]', { label: 'Ferientraining KF' });
    ok(await p.$eval('#formFerien', (f) => f.halle.value + f.haupt.value) === 'VSEToni Trainer' && /U13, U14/.test(await p.textContent('.fe-kader')), `${name}: Halle und Haupttrainer:in vorgeschlagen`);
    await p.selectOption('[name=beginn]', '19:00'); ok(!(await p.textContent('.fe-hinweise')), `${name}: gleichzeitig mit anderer Halle und Trainer:in erlaubt`);
    await p.selectOption('[name=haupt]', 'Lea Leiter'); ok(/Lea Leiter ist zu dieser Zeit schon bei Ferientraining 2LLD \(18:00–20:00\)/.test(await p.textContent('.fe-hinweise')), `${name}: gleiche Trainer:in gemeldet`);
    await p.selectOption('[name=haupt]', 'Toni Trainer'); await p.selectOption('[name=halle]', 'MSE');
    await p.click('.fe-speichern'); ok(/In dieser Halle ist/.test(await p.textContent('.fe-dialog .meldung')) && !s.aufrufe.some((a) => a.aktion === 'ferienSpeichern'), `${name}: gleiche Halle nicht speicherbar`);
    await p.selectOption('[name=halle]', 'VSE'); await p.selectOption('[name=datum]', '2026-12-29'); await p.selectOption('[name=beginn]', '10:00');
    ok(await p.$eval('[name=ende]', (x) => x.value) === '12:00' && /gesperrt \(08:00–14:00\): Reinigung/.test(await p.textContent('.fe-hinweise')), `${name}: Ende zieht mit, Sperre gemeldet`);
    await p.click('.fe-speichern'); ok(/gesperrt/.test(await p.textContent('.fe-dialog .meldung')) && await p.isVisible('.fe-dialog'), `${name}: gesperrte Halle nicht speicherbar`);
    await p.selectOption('[name=beginn]', '17:00'); await p.waitForTimeout(150);
    await p.screenshot({ path: `${OUT}/zs-${name}-block.png` });
    const dlg = await p.evaluate(() => { const d = document.querySelector('.fe-dialog'), k = document.querySelector('.fe-speichern').getBoundingClientRect(); return { breit: d.scrollWidth <= d.clientWidth, unten: k.bottom <= innerHeight }; });
    ok(dlg.breit && (dlg.unten || name === 'klein'), `${name}: Block passt auf den Bildschirm ${JSON.stringify(dlg)}`);
    await p.click('.fe-speichern'); await p.waitForSelector('.fe-flug'); await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/zs-${name}-flug.png` });
    ok(await p.$$eval('.fe-wartet[data-fe^="neu-"]', (l) => l.length) === 1, `${name}: Block sofort im Plan, Speichern läuft dahinter`);
    await p.waitForSelector('[data-fe="2026-12-29_X_1700"]'); await p.waitForTimeout(700);
    const b = await p.evaluate(() => { const x = document.querySelector('[data-fe="2026-12-29_X_1700"]'), r = x.getBoundingClientRect(), s = x.closest('.wr-spalte'), w = document.querySelector('.fe-wisch').getBoundingClientRect(); return { iso: s.dataset.iso, oben: parseFloat(x.style.top), hoch: r.height, farbe: getComputedStyle(x).backgroundColor, sicht: r.left >= w.left && r.right <= w.right + 1 && r.top >= w.top && r.bottom <= w.bottom && r.bottom <= document.querySelector('#navi').getBoundingClientRect().top + (innerWidth > 900 ? 9999 : 0), kopf: s.querySelector('.wr-kopf').getBoundingClientRect().top - w.top, weg: !document.querySelector('.fe-flug') && x.style.visibility === '' }; });
    ok(b.iso === '2026-12-29' && b.oben === 486 && Math.abs(b.hoch - 106) < 1 && b.farbe === 'rgb(124, 179, 66)' && b.sicht && b.kopf >= 0 && b.kopf < 2 && b.weg, `${name}: richtig gelandet ${JSON.stringify(b)}`);
    const sa = s.aufrufe.find((a) => a.aktion === 'ferienSpeichern'); ok(sa.training === 'Ferientraining KF' && sa.datum === '2026-12-29' && sa.beginn === '17:00' && sa.ende === '19:00' && sa.halle === 'VSE' && sa.haupt === 'Toni Trainer' && !sa.id, `${name}: richtig gespeichert`);
    await p.screenshot({ path: `${OUT}/zs-${name}-gelandet.png` });
    // Tipp ins freie Feld, Mitternacht
    await p.$eval('[data-fe-tag="2026-12-30"]', (x) => { const r = x.getBoundingClientRect(); x.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 10, clientY: r.top + 15.5 * 54 })); });
    ok(await p.$eval('#formFerien', (f) => `${f.datum.value} ${f.beginn.value} ${f.ende.value}`) === '2026-12-30 22:00 24:00', `${name}: freies Feld angetippt, höchstens bis 24 Uhr`);
    await p.click('.fe-dialog .fb-zu');
    // Ändern mit Ablehnung vom Server: alter Stand zurück, Block öffnet sich mit Meldung
    s.ablehnen = 'Halle gerade gesperrt worden.'; await p.click('[data-fe="a1"]'); await p.selectOption('[name=beginn]', '19:00'); await p.click('.fe-speichern');
    await p.waitForFunction(() => /gerade gesperrt/.test((document.querySelector('.fe-dialog .meldung') || {}).textContent || ''));
    ok(await p.$eval('[name=beginn]', (x) => x.value) === '19:00' && /18:00/.test(await p.textContent('[data-fe="a1"]')), `${name}: Ablehnung → alter Stand, Eingaben bleiben`);
    s.ablehnen = ''; await p.click('[data-fe-weg]'); ok(/Wirklich/.test(await p.textContent('[data-fe-weg]')) && !s.aufrufe.some((a) => a.aktion === 'ferienLoeschen'), `${name}: Löschen fragt nach`);
    await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/zs-${name}-aendern.png` });
    await p.click('[data-fe-weg]'); await p.waitForSelector('[data-fe="a1"]', { state: 'detached' }); await p.waitForFunction(() => /gelöscht/.test((document.querySelector('.kurz-meldung') || {}).textContent || '')); ok(s.aufrufe.some((a) => a.aktion === 'ferienLoeschen' && a.id === 'a1'), `${name}: gelöscht`);
    // Pfingsten: Samstag, Sonntag | Montag
    await p.selectOption('#feFerien', '2027-05-15'); ok(await p.$$eval('.fe-raster .wr-spalte', (l) => l.length) === 2 && await p.$$eval('[data-fe-tag]', (l) => l.length) === 1, `${name}: kurze Ferien`);
    ok(!s.fehler.length, `${name}: keine JS-Fehler ${s.fehler.join(' | ')}`);
    // Stift im Termin führt in den Ferienplan
    await p.goto(URL0 + '#termine/f1'); await p.waitForSelector('.td-stift'); await p.click('.td-stift'); await p.waitForFunction(() => location.hash === '#ferien' && document.querySelector('.kurz-meldung'));
    ok(!s.fehler.length, `${name}: Stift führt in den Ferienplan ${s.fehler.join(' | ')}`); await s.zu();
    // Vorstand: nur ansehen
    s = await auf(LESER, 'obmann'); await s.page.goto(URL0 + '#ferien'); await s.page.waitForSelector('.fe-raster');
    ok(!(await s.page.$('#fePlus')) && /Nur ansehen/.test(await s.page.textContent('#seite')), `${name}: Vorstand sieht den Plan, ohne „+“`); await s.zu();
    // Trainer:in: Standardkalender, kein Ferienplan
    s = await auf(OBM, 'trainer'); p = s.page; await p.goto(URL0 + '#termine'); await p.waitForSelector('.tk[data-termin="f1"], .wr-block[data-termin="f1"]', { timeout: 8000 }).catch(() => {});
    const k = await p.$eval('[data-termin="f1"]', (x) => [x.textContent, getComputedStyle(x).getPropertyValue('--farbe').trim()]).catch(() => ['', '']);
    ok(/Ferientraining KF/.test(k[0]) && k[1] === '#7CB342' && !(await p.$('.reiter-leiste a[href="#ferien"]')), `${name}: im Trainerkalender in der Sheet-Farbe ${k}`);
    await p.screenshot({ path: `${OUT}/zs-${name}-trainer.png` });
    await p.goto(URL0 + '#termine/f1'); await p.waitForSelector('[data-tw="ersatz"]');
    ok(/2\. Trainer/.test(await p.textContent('#seite')) && /Assistenz/.test(await p.textContent('#seite')), `${name}: 2. Trainer:in und Assistenz im Ferientermin`);
    await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/zs-${name}-termin.png`, fullPage: true }); ok(!s.fehler.length, `${name}: Trainer ohne JS-Fehler ${s.fehler.join(' | ')}`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
