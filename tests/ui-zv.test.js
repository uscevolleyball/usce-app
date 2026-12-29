// Aufruf: node tests/ui-zv.test.js . /tmp/shots  (0.9.73: wegen Ferien entfallene Standardtrainings erscheinen nirgends)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8833, API = 'https://script.google.com/macros/s/TEST/exec';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const T = (id, n, training, status = 'geplant', grund = '') => ({ id, datum: iso(n), tag: '', beginn: '18:00', ende: '20:00', training, kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Muster Max', status, grund, hinweis: '', trainer: [], gefuehrtVon: '', assistenz: [], meins: true, vergangen: n < 0 });
const antwort = { ok: true, saison: false, rueckblickAb: iso(-14), von: iso(0), bis: iso(70), stand: new Date().toISOString(), sperren: [], ferien: [], kaderListe: ['U18'], trainerListe: [], auswahl: { kader: ['U18'], spielt: ['U18'] },
  rueckblick: [T('a', -2, 'AltFerien', 'entfällt', 'Ferien: Herbstferien'), T('b', -3, 'AltNormal')],
  termine: [T('f0', 0, 'FerienHeute', 'entfällt', 'Ferien: Weihnachtsferien'), T('t0', 0, 'Ferientraining KF'), T('f1', 1, 'FerienMorgen', 'entfällt', 'Ferien: Weihnachtsferien'), T('x', 2, 'FeiertagTag', 'entfällt', 'Feiertag: Christtag'), T('h', 3, 'HalleZu', 'entfällt', 'Halle gesperrt (MSE)'), T('m', 4, 'VonHand', 'abgesagt', 'Ferien: Trainer verreist'), T('n', 5, 'Normal')] };
(async () => {
  const browser = await chromium.launch();
  for (const rolle of ['trainer', 'spieler', 'obmann']) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }), b = { name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: ['U18'], spielt: ['U18'], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true }, fehler = [];
    await ctx.addInitScript((x) => Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])), { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein', 'usce.startansicht': 'zuletzt', 'usce.ansicht': rolle });
    const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await p.route(API, (r) => { const a = JSON.parse(r.request().postData()); let x = { ok: true, news: [], bilder: {}, fahrten: [], chat: [], spieltage: [], events: [], live: [], personen: [], kaderListe: [], gruppen: [], liste: [] };
      if (a.aktion === 'ich') x = { ok: true, benutzer: b }; if (a.aktion === 'termine') x = antwort; if (a.aktion === 'trainingsRegeln') x = { ok: true, trainings: [], offen: [], haupttrainer: false, zusageStandard: '' };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }); });
    const text = () => p.evaluate(() => document.getElementById('seite').innerText);
    await p.goto(`http://localhost:${PORT}/#start`); await p.waitForSelector('#startNaechste .tk');
    let t = await p.evaluate(() => document.getElementById('startNaechste').innerText);
    ok(!/FerienHeute|FerienMorgen/.test(t) && /Ferientraining KF/.test(t) && /HalleZu/.test(t), rolle + ': Startseite zeigt die nächsten drei echten Termine');
    await p.goto(`http://localhost:${PORT}/#termine`); await p.click('[data-sicht=liste]'); await p.waitForSelector('#zeitstrahl'); t = await text();
    ok(!/FerienHeute|FerienMorgen/.test(t), rolle + ': Liste ohne Ferienausfälle');
    ok(['Ferientraining KF', 'FeiertagTag', 'HalleZu', 'VonHand', 'Normal'].every((x) => t.includes(x)), rolle + ': Ferientraining, Feiertag, Sperre und Absage von Hand bleiben');
    await p.screenshot({ path: `${OUT}/zv-${rolle}.png` });
    await p.evaluate(() => vergangenesZeigen()); t = await text(); ok(/AltNormal/.test(t) && !/AltFerien/.test(t), rolle + ': Vergangenes ohne Ferienausfälle');
    for (const s of ['heute', 'woche', 'monat']) { await p.evaluate((x) => document.querySelector(`[data-sicht=${x}]`).click(), s); await p.waitForTimeout(400); const h = await p.evaluate(() => (document.querySelector('.kal-dialog') || document.getElementById('seite')).innerHTML); ok(!/FerienHeute|FerienMorgen/.test(h) && (s === 'heute' || /Ferientraining KF/.test(h)), `${rolle}: ${s} ohne Ferienausfälle`); if (s !== 'heute') { await p.click('[data-kal-zurueck]'); await p.waitForSelector('.kal-dialog', { state: 'detached' }); } }
    ok(!fehler.length, rolle + ': keine Skriptfehler ' + fehler.join(' | ')); await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
