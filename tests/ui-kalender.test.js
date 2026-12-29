// Aufruf: node tests/ui-kalender.test.js . /tmp/shots  (0.9.133: Karte mit vier Knöpfen, Heute als Standard, Woche und Monat im Querformat). Alle Namen sind erfunden.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.'), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8883;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const HEUTE = new Date('2027-01-13T10:00:00+01:00');   // Mittwoch, KW 2
const iso = (n) => { const d = new Date(HEUTE); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const ORT = { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf', VSK: 'VS Kraiwiesen' };
// Standardwoche: [Training, Wochentag ab Mo, Beginn, Ende, Halle]
const W = [['Minivolleys', 0, '15:00', '16:00', 'VSE'], ['U14 LK', 0, '17:00', '19:00', 'MSE'], ['3LLD', 0, '19:00', '21:30', 'MSE'], ['Anfänger', 1, '16:00', '17:30', 'VSE'], ['Kleinfeld', 1, '17:00', '18:30', 'VSK'], ['U16', 1, '17:30', '19:30', 'VSE'], ['Mixedliga', 2, '20:00', '22:00', 'VSK'], ['U18', 2, '17:30', '19:30', 'VSE'], ['Hobby Kids', 3, '15:00', '16:30', 'VSE'],
  ['2LLD', 3, '18:00', '20:00', 'MSE'], ['Hobby Mixed', 3, '19:30', '21:30', 'VSE'], ['U20', 4, '17:00', '19:00', 'VSE'], ['Hobby Kraiwiesen', 4, '19:00', '21:00', 'VSK'], ['KF Plus', 1, '16:30', '18:00', 'MSE'], ['Anfänger 2', 1, '15:00', '16:00', 'VSK'], ['2LL Mixed', 1, '20:00', '22:00', 'VSE'], ['Spezial', 1, '19:00', '20:30', 'MSE'], ['Zusatz', 1, '18:30', '20:00', 'VSK'], ['U13', 1, '18:00', '19:00', 'MSE']];
const T = (id, datum, training, beginn, ende, halle, x) => Object.assign({ id, datum, beginn, ende, training, kader: training, ort: ORT[halle] || '', halle, haupt: 'Auer Paula', status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: [{ funktion: 'Haupttrainer:in', name: 'Auer Paula' }], assistenz: [], zusagen: { zu: ['A B', 'C D', 'E F'], ab: ['G H'] }, kannZusagen: true }, x);
const reihe = (ab, bis) => { const l = []; for (let n = ab; n <= bis; n++) { const wt = (new Date(iso(n) + 'T12:00:00').getDay() + 6) % 7; W.filter((w) => w[1] === wt).forEach((w) => l.push(T(`${w[0]}|${iso(n)}`, iso(n), w[0], w[2], w[3], w[4], n < 0 ? { vergangen: true, kannZusagen: false } : {}))); } return l; };
const extra = [T('frueh', iso(1), 'Ferientraining', '09:30', '11:00', 'VSE', { status: 'abgesagt', grund: 'Krank' }), T('wartet', iso(2), 'Mixedliga', '15:00', '16:30', 'MSE', { status: 'angefragt' }), T('ganz', iso(3), 'Turnier', '', '', '', { typ: 'turnier', ort: 'Wien' })];
const termine = (saison) => ({ ok: true, stand: HEUTE.toISOString(), saison: !!saison, von: iso(0), bis: saison ? '2027-08-31' : iso(70), ferien: [], sperren: [], kaderListe: ['U16', 'U18'], auswahl: { kader: ['U16'], spielt: ['U16'], coTrainings: false }, trainerListe: ['Auer Paula'], rueckblick: reihe(saison ? -134 : -14, -1).reverse(),
  termine: reihe(0, saison ? 230 : 70).concat(extra), mixed: { vorlagen: [{ training: 'U16', kader: 'U16' }], hallen: [], trainer: [], bis: '2027-08-31' }, spieltag: { kader: ['U16'], orte: [], bis: '2027-08-31' }, teamevent: { bis: '2027-08-31' } });

(async () => {
  const browser = await chromium.launch(), nur = process.env.NUR;
  const auf = async (geraet, rolle, hash, opt = {}) => {
    const ctx = await browser.newContext(Object.assign({ locale: 'de-AT', timezoneId: 'Europe/Vienna', serviceWorkers: 'block' }, geraet)), page = await ctx.newPage(), fehler = [], aufrufe = [], z = { kaputt: !!opt.kaputt };
    page.on('pageerror', (e) => fehler.push(e.message)); await page.clock.setFixedTime(HEUTE).catch(() => {});
    const benutzer = { email: 'x@example.org', name: 'Muster Max', vorname: 'Max', rollen: rolle === 'obmann' ? ['obmann', 'trainer', 'spieler'] : rolle === 'trainer' ? ['trainer', 'spieler'] : ['spieler'], kader: 'U16' };
    await page.addInitScript(([b, r]) => { localStorage.setItem('usce.token', 't'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.ansicht', r); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.neu.gesehen', '9'); localStorage.setItem('usce.tutorial.start', '2026-09-01'); localStorage.setItem('usce.push.frage', 'nein'); }, [benutzer, rolle]);
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route('https://script.google.com/**', async (r) => {
      const a = JSON.parse(r.request().postData() || '{}'); aufrufe.push(a); let x = { ok: true, stand: HEUTE.toISOString() };
      if (a.aktion === 'ich') x = { ok: true, benutzer }; if (a.aktion === 'termine') { x = a.saison && z.kaputt ? { ok: false, text: 'Testfehler' } : termine(a.saison); if (a.saison) await new Promise((w) => setTimeout(w, 250)); }
      if (a.aktion === 'news') x = { ok: true, news: [] }; if (a.aktion === 'terminExtras') x = { ok: true, chat: [], fahrten: [] }; if (a.aktion === 'trainingsRegeln') x = { ok: true, trainings: [], offen: [] };
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
    });
    await page.goto(URL0 + hash); return { ctx, page, fehler, aufrufe, z };
  };
  const GERAETE = { promax: devices['iPhone 14 Pro Max'], klein: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, se: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1440, height: 900 } } };
  for (const [name, g] of Object.entries(GERAETE)) {
    if (nur && !nur.split(',').includes(name)) continue;
    for (const rolle of name === 'promax' ? ['trainer', 'spieler', 'obmann'] : ['trainer']) {
      const N = `${name}/${rolle}`, s = await auf(g, rolle, '#termine'), p = s.page; p.setDefaultTimeout(6000); const bild = (n) => p.screenshot({ path: `${OUT}/kalender-${name}-${rolle}-${n}.png` });
      const titel = () => p.$eval('.kal-titel', (e) => e.innerText.replace(/\n/g, ' | ')), druck = async (sel) => { const r = await (await p.$(sel)).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up(); };
      const weg = () => p.waitForSelector('.kal-dialog', { state: 'detached' }), aktiv = () => p.$eval('.sicht-umschalter .aktiv', (e) => e.dataset.sicht);
      const passt = () => p.evaluate(() => { const f = document.querySelector('.sp-flaeche'), k = document.querySelector('.kal-kopf'), r = f.getBoundingClientRect(); const t = [...k.querySelectorAll('.kal-pille, .kal-titel, .sp-hallen, .sp-werkzeug')].filter((e) => e.offsetWidth); const lage = (e) => { let x = 0; for (let q = e; q && q !== f; q = q.offsetParent) x += q.offsetLeft; return x; };
        const l = t.filter((e) => !e.closest('.sp-werkzeug') || e.classList.contains('sp-werkzeug')).map((e) => [lage(e), lage(e) + e.offsetWidth]); return [Math.round(r.left), Math.round(r.top), Math.round(r.width) - innerWidth, Math.round(r.height) - innerHeight].join() === '0,0,0,0' && l.every((x, i) => !i || x[0] >= l[i - 1][1] - 1) && l[l.length - 1][1] <= f.clientWidth && document.querySelector('.sp-werkzeug').scrollWidth <= document.querySelector('.sp-werkzeug').clientWidth + 1; });
      await p.waitForSelector('#heuteListe .tk');
      // Karte
      ok(await p.$$eval('.sicht-umschalter', (l) => l.map((e) => [...e.closest('.karte').querySelectorAll('button')].map((b) => b.textContent.trim()).join('|')).join()) === 'Liste|Heute|Woche|Monat', `${N}: Karte mit genau vier Knöpfen`);
      ok(await aktiv() === 'heute' && await p.$$eval('#heuteListe .tk strong', (l) => l.map((e) => e.textContent).join()) === 'U18,Mixedliga', `${N}: Heute ist voreingestellt und zeigt nur heute`); await bild('heute');
      ok(!!(await p.$('#heuteListe [data-zl]')) || rolle !== 'spieler', `${N}: zu- und absagen geht in Heute`);
      await p.click('[data-sicht=liste]'); ok(await aktiv() === 'liste' && !!(await p.$('#zeitstrahl [data-heute]')) && await p.$$eval('#termineListe .tk-tag', (l) => l.length) > 20, `${N}: Liste mit Heute-Regler`); await bild('liste');
      // 0.9.134: gewählte Halle zeigt in Liste und Heute nur ihre Termine, leere Tage fallen weg
      const hallen = (w) => p.$$eval(w + ' [data-ht]', (l) => [...new Set(l.map((e) => e.dataset.ht))].join()), alle = await p.$$eval('#termineListe .tk', (l) => l.length), leere = () => p.$$eval('#termineListe .tk-tag', (l) => l.filter((t) => !t.querySelector('.tk')).length);
      await p.click('#termineInhalt [data-kalender-halle=VSK]'); ok(await hallen('#termineListe') === 'VSK' && await leere() === 0 && !!(await p.$('#heuteAnker')), `${N}: Liste zeigt nur VSK, ohne leere Tage`); await bild('liste-halle');
      await p.evaluate(() => springeZu(kalPlus(heuteIso(), 40))); await p.waitForTimeout(700); const oben = () => p.evaluate(() => { const u = document.getElementById('zeitstrahl').getBoundingClientRect().bottom + 2; return listenTage().find((x) => x.getBoundingClientRect().bottom > u).dataset.tag; }), tagVor = await oben();
      await p.evaluate(() => document.querySelector('#termineInhalt [data-kalender-halle=VSK]').click()); await p.waitForTimeout(200); ok(await oben() === tagVor && await p.$$eval('#termineListe .tk', (l) => l.length) >= alle, `${N}: Halle abwählen zeigt alles und bleibt beim selben Tag (${tagVor}, ${await oben()})`);
      await p.evaluate(() => window.scrollTo(0, 0)); await p.click('[data-sicht=heute]'); await p.click('#termineInhalt [data-kalender-halle=MSE]'); ok(/Heute steht in dieser Halle nichts/.test(await p.textContent('#heuteListe')), `${N}: Heute ohne Termin in der Halle sagt es`); await p.click('#termineInhalt [data-kalender-halle=MSE]'); ok(await p.$$eval('#heuteListe .tk', (l) => l.length) === 2, `${N}: danach wieder alle`);
      await p.click('[data-sicht=liste]'); await p.click('[data-sicht=woche]'); await p.waitForSelector('.sp-weich'); await p.click('.kal-dialog [data-kalender-halle=MSE]'); await p.click('[data-kal-zurueck]'); await weg(); ok(await hallen('#termineListe') === 'MSE', `${N}: in der Woche gewählte Halle gilt auch in der Liste`);
      await p.evaluate(() => { location.hash = '#start'; }); await p.waitForFunction(() => document.getElementById('seite').dataset.seite === 'start'); await p.evaluate(() => { location.hash = '#termine'; }); await p.waitForSelector('#heuteListe .tk'); ok(!(await p.$('#termineInhalt [data-kalender-halle].aktiv')), `${N}: nach dem Reiterwechsel wieder alle Hallen`); await p.reload(); await p.waitForSelector('#heuteListe .tk'); await p.click('[data-sicht=liste]');
      // Woche
      await p.click('[data-sicht=woche]'); await p.waitForSelector('.sp-weich'); const hoch = name !== 'pc';
      ok(await p.$eval('.kal-dialog', (d) => d.dataset.rot) === (hoch ? '90' : '0') && await passt(), `${N}: Woche füllt den Bildschirm quer, Kopfzeile passt`);
      ok(await titel() === 'KW 2 | 11. Jän – 17. Jän' && await p.$$eval('.sp-spalte', (l) => l.length) === 7 && await p.$eval('.sp-spalte.kal-heute', (e) => e.dataset.iso) === iso(0), `${N}: KW 2, sieben Tage, heute markiert ` + await titel());
      ok(await p.$$eval('.kal-block', (l) => l.length) === 21 && /✓ 3/.test(await p.textContent('.kal-block .wr-zahlen')) && await p.$eval('.sp-zeiten .sp-spur', (e) => e.textContent).then((t) => t.startsWith('910') && t.endsWith('22')), `${N}: alle Termine mit Zahlen, Raster beginnt beim frühesten`);
      ok(/⏳/.test(await p.textContent('.kal-block.tk-wartet .kal-zeit')) && !!(await p.$('.kal-block.tk-aus')) && !!(await p.$('.kal-ganz a[data-termin=ganz]')), `${N}: angefragt, abgesagt, ganztägig`); await bild('woche');
      await p.click('.kal-dialog [data-kalender-halle=VSE]'); ok(await p.$$eval('.kal-block', (l) => l.every((e) => e.classList.contains('kal-hinten') === (e.dataset.ht !== 'VSE'))), `${N}: Halle vorne, andere grau dahinter`); await bild('woche-halle'); await p.click('.kal-dialog [data-kalender-halle=VSE]'); ok(!(await p.$('.kal-hinten')), `${N}: nochmal tippen zeigt alles`);
      await p.click('[data-kal-blaettern="1"]'); ok(/^KW 3 /.test(await titel()), `${N}: nächste Woche`); await p.click('[data-kal-heute]'); ok(/^KW 2 /.test(await titel()), `${N}: Heute springt zurück`);
      await druck('.kal-block[data-termin^="U18"]'); ok(await p.$$eval('.kal-zoom .kz-karte', (l) => l.length) === 1 && await p.$('.kal-dialog'), `${N}: langer Druck vergrößert`); await bild('zoom'); await p.keyboard.press('Escape'); ok(!(await p.$('.kal-zoom')) && !!(await p.$('.kal-dialog')), `${N}: Escape schließt nur die Vergrößerung`);
      // In den Termin und zurück in die Woche
      await p.click('[data-kal-blaettern="1"]'); await p.click('.kal-block[data-termin^="U18"]'); await p.waitForSelector('.td'); ok(!(await p.$('.kal-dialog')) && p.url().includes('#termine/U18'), `${N}: Tippen öffnet den Termin`);
      await p.click('.td [data-zurueck]'); await p.waitForSelector('.kal-woche'); ok(/^KW 3 /.test(await titel()), `${N}: Zurück führt in dieselbe Woche`);
      await p.click('[data-kal-zurueck]'); await weg(); ok(await aktiv() === 'liste' && !!(await p.$('#zeitstrahl')), `${N}: Zurück führt zur Liste, woher man kam`);
      // Monat → Kalenderwoche → zurück
      const n = s.aufrufe.length; await p.click('[data-sicht=monat]'); await p.waitForSelector('.sp-weich');
      ok(await titel() === 'Jänner | 2027' && await p.$$eval('.kal-kw', (l) => l.map((e) => e.textContent).join()) === '53,1,2,3,4' && await passt(), `${N}: Jänner mit Kalenderwochen ` + await p.$$eval('.kal-kw', (l) => l.map((e) => e.textContent).join()));
      await p.waitForFunction(() => document.querySelectorAll('[data-kal-tag="2026-12-28"] .kal-balken').length > 0); ok(s.aufrufe.slice(n).filter((a) => a.aktion === 'termine' && a.saison).length === 1, `${N}: ältere Tage werden einmal nachgeladen`);
      ok(await p.$$eval('.kal-zelle', (l) => l.every((z) => { const li = z.querySelector('.kal-liste'); return li.scrollHeight <= li.clientHeight + 1; })), `${N}: Balken passen in die Tage`);
      ok(await p.$eval('[data-kal-tag="2027-01-12"]', (z) => { const m = z.querySelector('.kal-mehr'); return z.querySelectorAll('.kal-balken').length + (m ? Number(m.textContent.slice(1)) : 0); }) === 9, `${N}: voller Dienstag zählt alle neun`); await p.waitForTimeout(200); await bild('monat');
      await druck('[data-kal-tag="2027-01-12"]'); ok(await p.$$eval('.kal-zoom .kz-karte', (l) => l.length) === 9, `${N}: langer Druck zeigt den Tag`); await bild('monat-tag'); await p.click('.kal-zoom [data-m-zu]');
      await p.click('[data-kal-tag="2027-01-14"]'); ok(!!(await p.$('.kal-zoom')), `${N}: kurzer Tipp auch`); await p.click('.kal-zoom [data-m-zu]');
      await p.click('[data-kal-blaettern="1"]'); ok(await titel() === 'Februar | 2027', `${N}: nächster Monat`); await p.click('[data-kal-kw="2027-02-15"]'); ok(/^KW 7 \| 15\. Feb/.test(await titel()) && !!(await p.$('.kal-woche')), `${N}: Tipp auf KW öffnet die Woche`); await bild('kw');
      await p.click('[data-kal-zurueck]'); ok(await titel() === 'Februar | 2027' && !!(await p.$('.kal-monat')), `${N}: Zurück führt in den Monat`);
      // aus der KW in einen Termin: beide Ebenen bleiben
      await p.click('[data-kal-kw="2027-02-15"]'); await p.click('.kal-block[data-termin^="U18"]'); await p.waitForSelector('.td'); await p.goBack(); await p.waitForSelector('.kal-woche'); await p.click('[data-kal-zurueck]'); ok(await titel() === 'Februar | 2027', `${N}: auch nach einem Termin`);
      for (let i = 0; i < 9 && !(await p.$eval('[data-kal-blaettern="1"]', (e) => e.disabled)); i++) await p.click('[data-kal-blaettern="1"]'); ok(await titel() === 'August | 2027', `${N}: Ende der Saison ist Schluss`);
      if (hoch) { await p.click('.sp-drehen'); await p.waitForTimeout(450); ok(await p.$eval('.kal-dialog', (d) => d.dataset.rot) === '-90' && await passt(), `${N}: 180° gedreht`); await p.click('.sp-drehen');
        const v = p.viewportSize(), lage = () => p.evaluate(() => { const f = document.querySelector('.sp-flaeche'), s = getComputedStyle(f); return [Number(s.opacity), Math.round(new DOMMatrix(s.transform).b), f.getAnimations().length].join(); });
        await p.evaluate(() => { window.LAGEN = []; window.addEventListener('resize', () => { let n = 0; const m = () => { const s = getComputedStyle(document.querySelector('.sp-flaeche')), x = new DOMMatrix(s.transform); LAGEN.push([Number(s.opacity) > 0.05, Math.abs(x.b) < 0.01 || Math.abs(x.a) < 0.01]); if (n++ < 40) requestAnimationFrame(m); }; m(); }); });
        await p.setViewportSize({ width: v.height, height: v.width }); await p.waitForTimeout(700); const lagen = await p.evaluate(() => LAGEN);
        ok(lagen.length > 10 && !lagen[0][0] && lagen.every((x) => x[1]) && await lage() === '1,0,0', `${N}: Handy dreht selbst: unsere Fläche dreht nicht mit, erst verdeckt, dann da ${await lage()}`);
        ok(await p.$eval('.kal-dialog', (e) => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'), `${N}: Seite dahinter scheint nicht durch`); ok(await p.$eval('.kal-dialog', (d) => d.dataset.rot) === '0' && await p.$$eval('.kal-liste', (l) => l.every((x) => x.scrollHeight <= x.clientHeight + 1)), `${N}: dreht das System selbst, keine Doppeldrehung`); await p.setViewportSize(v); await p.waitForTimeout(700); ok(await p.$eval('.kal-dialog', (e) => Math.abs(e.dataset.rot)) === 90 && /^1,-?1,0$/.test(await lage()) && await passt(), `${N}: zurück ins Hochformat ${await lage()}`); }
      // Anlegen
      await p.click('[data-kal-heute]'); await p.click('[data-kal-neu]'); await p.waitForSelector('.art-dialog'); ok(await p.$$eval('.art-dialog [data-art]', (l) => l.map((e) => e.textContent.trim()).join('|')) === 'Training|Spieltag|Teamevent', `${N}: Plus bietet Training, Spieltag, Teamevent`); await bild('neu'); await p.click('.art-dialog .fb-zu');
      await p.click('[data-kal-zurueck]'); await weg(); ok(await p.$('#terminPlus'), `${N}: Plus auch auf der Seite`);
      // Reiterwechsel stellt auf Heute
      await p.evaluate(() => { location.hash = '#start'; }); await p.waitForFunction(() => document.getElementById('seite').dataset.seite === 'start'); await p.evaluate(() => { location.hash = '#termine'; }); await p.waitForSelector('#heuteListe'); ok(await aktiv() === 'heute' && !(await p.$('.kal-dialog')), `${N}: Beim Wechsel in den Reiter wieder Heute`);
      await p.click('[data-sicht=woche]'); await p.waitForSelector('.sp-weich'); await p.click('.kal-block[data-termin^="U18"]'); await p.waitForSelector('.td'); await p.evaluate(() => { location.hash = '#start'; }); await p.waitForFunction(() => document.getElementById('seite').dataset.seite === 'start'); await p.evaluate(() => { location.hash = '#termine'; }); await p.waitForSelector('#heuteListe'); await p.waitForTimeout(150); ok(!(await p.$('.kal-dialog')), `${N}: keine alte Woche nach dem Reiterwechsel`);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${N}: nichts ragt hinaus`); ok(!s.fehler.length, `${N}: keine Seitenfehler ` + s.fehler.join(' | ')); await s.ctx.close();
    }
  }
  // Anleitung führt durch die Woche im Querformat
  if (!nur || nur.includes('tour')) { const s = await auf(GERAETE.promax, 'spieler', '#termine'), p = s.page; p.setDefaultTimeout(8000); await p.waitForSelector('#heuteListe'); await p.evaluate(() => tourStarten('zoom')); await p.waitForFunction(() => /Woche/.test(document.getElementById('tourBlase').textContent)); await p.click('[data-sicht=woche]');
    await p.waitForFunction(() => document.querySelector('.kal-dialog #tourBlase:not([hidden])')); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/kalender-tour-1.png` }); ok(/gedrückt/.test(await p.textContent('#tourBlase')), 'Anleitung: erklärt das Gedrückthalten in der Woche');
    const r = await p.evaluate(() => { const e = tour.el.getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }); await p.mouse.move(...r); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up(); await p.waitForFunction(() => /schließt es wieder/.test(document.getElementById('tourBlase').textContent)); await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/kalender-tour-2.png` });
    await p.click('#tourBlase [data-tour=weiter]'); await p.waitForFunction(() => location.hash === '#hilfe' && !document.querySelector('.kal-dialog')); ok(!s.fehler.length, 'Anleitung: endet sauber ' + s.fehler.join()); await s.ctx.close(); }
  if (!nur || nur.includes('fehler')) { const s = await auf(GERAETE.promax, 'trainer', '#termine', { kaputt: true }), p = s.page; await p.waitForSelector('#heuteListe .tk'); await p.click('[data-sicht=monat]'); await p.waitForFunction(() => /konnten nicht geladen werden/.test((document.querySelector('.sp-meldung') || {}).textContent || '')); await p.waitForTimeout(500); ok(s.aufrufe.filter((a) => a.saison).length === 1, 'Fehler beim Nachladen: Meldung, kein Dauerversuch'); await s.ctx.close(); }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
