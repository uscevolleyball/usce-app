// Aufruf: node tests/ui-absage.test.js . /tmp/shots [Variante]  (späte Absage: angemeldet und weniger als 12 h bis zum Training = Grund nötig)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8891, API = 'https://script.google.com/macros/s/TEST/exec';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const JETZT = new Date('2026-12-28T12:00:00+01:00').getTime(), H = 3600000;
const B = { name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen: ['spieler'], kader: [], spielt: ['U18'], mitgliedsId: 'M1', kinder: [] };
async function seite(browser, opt, t0, speicher = {}) {
  const s = { zusagen: [], fehler: [], streng: false, t: Object.assign({ id: 't1', datum: '2026-12-28', tag: 'Mo', beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Trainer Tim', status: 'geplant', grund: '', hinweis: '', trainer: [], assistenz: [], leitung: 'Trainer Tim', meins: true, standard: 'offen', kannZusagen: true, meineAntwort: 'zu', meinGrund: '', grundAb: JETZT - 6 * H }, t0) };
  s.ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await s.ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    Object.assign({ 'usce.token': 'T', 'usce.benutzer': JSON.stringify(B), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'spieler', 'usce.thema': opt.colorScheme === 'light' ? 'hell' : 'dunkel' }, speicher));
  const p = s.p = await s.ctx.newPage(); p.on('pageerror', (e) => s.fehler.push(e.message));
  await p.clock.install({ time: JETZT }); await p.clock.resume();
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, (r) => {
    const a = JSON.parse(r.request().postData()); let x = { ok: true, news: [], fahrten: [], chat: [], events: [], live: [], spieltage: [] };
    if (a.aktion === 'ich') x = { ok: true, benutzer: B };
    if (a.aktion === 'termine') x = { ok: true, spieler: true, termine: [s.t], rueckblick: [], sperren: [], ferien: [], kaderListe: ['U18'], auswahl: { kader: [], spielt: ['U18'] }, von: '2026-12-28', bis: '2027-03-01', stand: '' };
    if (a.aktion === 'zusage') {
      s.zusagen.push(a);
      if (s.streng && a.antwort !== 'zu' && !a.grund) x = { ok: false, fehler: 'GRUND', text: 'Wir brauchen eine Begründung.' };
      else { s.t = { ...s.t, meineAntwort: a.antwort, meinGrund: a.grund || '', meineAuto: false }; x = { ok: true, antwort: a.antwort, text: 'Gespeichert.' }; }
    }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
  });
  await p.goto(`http://localhost:${PORT}/#termine/t1`); await p.waitForSelector('.zl-gross');
  s.zu = async () => { ok(!s.fehler.length, 'keine Skriptfehler ' + s.fehler.join('|')); await s.ctx.close(); };
  return s;
}
const text = (p, q) => p.$eval(q, (e) => e.textContent);
const zw = (w) => `.zl-gross [data-zw="${w}"]`;
async function variante(browser, n, opt) {
  // Angemeldet, 6 h vorher
  let s = await seite(browser, opt), p = s.p;
  ok(/12 Stunden.*Begründung/.test(await text(p, '.zl-gross .spaet-hinweis')), n + ': Hinweis vor dem Absagen');
  await p.click(zw('aendern')); await p.click(zw('ab')); ok(await p.isVisible('.zl-gross .zl-gruende'), n + ': Gründe offen');
  ok(!(await p.$(zw('g-'))) && await p.isVisible('.zl-gross .spaet-hinweis'), n + ': „Ohne Angabe“ fehlt, der Hinweis sagt warum');
  await p.click(zw('g-sonstiges')); await p.click(zw('senden')); ok(!s.zusagen.length && /kurz schreiben/.test(await text(p, '.zl-gross .meldung')), n + ': „Sonstiges“ braucht Text');
  await p.$eval('.zl-gross', (e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/absage-${n}.png` });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), n + ': nicht zu breit');
  await p.fill('[name=zltext]', 'Zug verpasst'); await p.click(zw('senden')); await p.waitForSelector('.zl-gross .zl-ab'); await p.waitForTimeout(200);
  ok(s.zusagen.length === 1 && s.zusagen[0].grund === 'sonstiges' && s.zusagen[0].kommentar === 'Zug verpasst', n + ': mit Grund gesendet'); await s.zu();
  // Zusage still zurücknehmen führt zu den Gründen; der Tipp auf „Krank“ reicht
  s = await seite(browser, opt); p = s.p; await p.click(zw('aendern')); await p.click(zw('weg')); ok(await p.isVisible('.zl-gross .zl-gruende') && !s.zusagen.length, n + ': Zusage zurücknehmen fragt nach dem Grund');
  await p.click(zw('g-krank')); await p.waitForSelector('.zl-gross .zl-ab'); await p.waitForTimeout(200); ok(s.zusagen.length === 1 && s.zusagen[0].grund === 'krank', n + ': Krank mit einem Tipp'); await s.zu();
  // Nicht angemeldet oder noch früh genug: wie bisher freiwillig
  for (const [was, t] of [['nicht angemeldet', { meineAntwort: '' }], ['13 h vorher', { grundAb: JETZT + H }]]) {
    s = await seite(browser, opt, t); p = s.p; ok(!(await p.$('.spaet-hinweis')), n + ': ' + was + ' – kein Hinweis');
    if (t.grundAb) await p.click(zw('aendern'));
    await p.click(zw('ab')); await p.click(zw('g-')); await p.waitForSelector('.zl-gross .zl-ab'); await p.waitForTimeout(200); ok(s.zusagen.length === 1 && s.zusagen[0].grund === '', n + ': ' + was + ' – ohne Grund'); await s.zu();
  }
  // Gründe waren schon offen, dann läuft die Zeit ab
  s = await seite(browser, opt, { grundAb: JETZT + H }); p = s.p; await p.click(zw('aendern')); await p.click(zw('ab')); await p.waitForSelector(zw('g-'));
  await p.evaluate((ms) => { const echt = Date.now; Date.now = () => echt() + ms; }, 2 * H);
  await p.click(zw('g-')); await p.waitForTimeout(200); ok(!s.zusagen.length && /Grund wählen/.test(await text(p, '.zl-gross .meldung')) && !(await p.$(zw('g-'))), n + ': Zeit beim Tippen zählt'); await s.zu();
  // Uhr am Gerät geht falsch: der Server lehnt ab, dann braucht es den Grund
  s = await seite(browser, opt, { grundAb: JETZT + H }); p = s.p; s.streng = true; await p.click(zw('aendern')); await p.click(zw('ab')); await p.click(zw('g-')); await p.waitForSelector('.zl-gross .meldung.fehler');
  ok(await p.isVisible('.zl-gross .zl-gruende') && !(await p.$(zw('g-'))) && /Begründung/.test(await text(p, '.zl-gross .meldung')), n + ': Server verlangt den Grund, Gründe bleiben offen');
  await p.click(zw('g-schule')); await p.waitForSelector('.zl-gross .zl-ab'); await p.waitForTimeout(200); ok(s.zusagen.length === 2 && s.zusagen[1].grund === 'schule', n + ': danach mit Grund gesendet'); await s.zu();
  // Automatisch zugesagt zählt als angemeldet; eigene Zusage zurücknehmen bleibt erlaubt, weil sie automatisch weiter gilt
  s = await seite(browser, opt, { standard: 'zu', meineAuto: true }); p = s.p; await p.click(zw('ab')); ok(await p.isVisible('.zl-gross .zl-gruende') && !(await p.$(zw('g-'))) && !s.zusagen.length, n + ': automatisch zugesagt – Grund nötig'); await s.zu();
  s = await seite(browser, opt, { standard: 'zu' }); p = s.p; await p.click(zw('aendern')); await p.click(zw('weg')); await p.waitForTimeout(300); ok(s.zusagen.length === 1 && s.zusagen[0].antwort === '', n + ': gilt automatisch weiter – ohne Grund'); await s.zu();
}
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [n, o] of [['iphone', { ...devices['iPhone 13'], colorScheme: 'dark' }], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 }, colorScheme: 'light' }], ['pc', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }]]) if (!nur || nur === n) await variante(browser, n, o);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
