// Aufruf: node tests/ui-zs.test.js . /tmp/shots [Variante]  (0.9.63: Ansichten als Knopf-Stapel, Ansicht „Fan“ für die App-Betreuung)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8819, API = 'https://script.google.com/macros/s/TEST/exec';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const P = (rollen, x) => Object.assign({ name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen, kader: ['U18'], spielt: ['U18'], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true, shop: rollen.includes('admin') }, x);
const ADMIN = P(['obmann', 'trainer', 'spieler', 'admin']), OBMANN = P(['obmann', 'trainer', 'spieler']), TRAINER = P(['trainer', 'spieler']), KASSIER = P(['kassier', 'spieler', 'trainer']);
const FAN = { ok: true, heute: iso(0), kaderListe: ['2LLD', 'U18'], lieblinge: ['U18'], selbst: true, name: 'Max', von: 'Max', folgt: [{ id: 'x', name: 'Max', kader: ['U18'], erste: true }],
  spieltage: [{ datum: iso(4), beginn: '10:00', kader: ['U18'], bezeichnung: 'Turnier', ort: 'MS Eugendorf', heim: true, live: {} }] };
let aufrufe;
async function seite(browser, opt, b, speicher = {}, hash = '') {
  aufrufe = []; const fehler = [], ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { if (sessionStorage.da) return; sessionStorage.da = 1; Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])); },
    Object.assign({ 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein' }, speicher));
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(a.aktion === 'ich' ? { ok: true, benutzer: b } : a.aktion === 'fan' ? FAN : a.aktion === 'kassa' ? { ok: false, text: 'x' } : a.aktion === 'kalenderAbo' ? { ok: true, abo: 'A' }
      : { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffet: [], beitraege: [], gruppen: [], bilder: {}, vorname: 'Max' }) }); });
  await p.goto(`http://localhost:${PORT}/${hash}`); await p.waitForSelector('#navi:not([hidden])');
  return { p, ctx, fehler, sicht: () => p.evaluate(() => ansicht(benutzer)) };
}
const passt = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
async function wischen(p, dx, schritte = 6) {
  const b = await (await p.$('#ansichtStapel')).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y, { steps: schritte }); await p.mouse.up();
}
async function variante(browser, t, opt) {
  let s = await seite(browser, opt, ADMIN), p = s.p; await p.waitForSelector('#ansichtStapel');
  const bild = (n) => p.screenshot({ path: `${OUT}/zs-${t}-${n}.png` });
  ok(await s.sicht() === 'spieler', t + ': startet in Mitglied');
  ok((await p.$$eval('.as-karte b', (l) => l.map((x) => x.textContent).join())) === 'Fan,Mitglied,Trainer:in,Obmann,Kassier', t + ': fünf Ansichten in der Reihenfolge');
  const lage = await p.evaluate(() => { const k = document.querySelector('.kopf').getBoundingClientRect(), b = document.querySelector('#ansichtLeiste').getBoundingClientRect(), v = document.querySelector('.as-karte.vorne').getBoundingClientRect(); return { oben: b.top - k.bottom, drin: v.top > b.top && v.bottom < b.bottom, rechts: v.right <= innerWidth }; });
  ok(Math.abs(lage.oben) <= 3 && lage.drin && lage.rechts && await passt(p), t + ': liegt zwischen den Goldstrichen ' + JSON.stringify(lage)); await bild('1-stapel');
  const eng = await p.$$eval('.as-karte', (l) => l.filter((k) => { const b = k.querySelector('b').getBoundingClientRect(), [x, y] = Array.from(k.querySelectorAll('.as-pfeil')).map((e) => e.getBoundingClientRect()); return !x || !y || x.right > b.left || y.left < b.right; }).length); ok(eng === 0, t + ': Pfeile links und rechts, ohne den Namen zu berühren');   // 0.9.64
  // endlos nach links und nach rechts
  await p.evaluate(() => { bereichKarten = () => {}; });   // 0.9.123: die zwei Karten bei „Obmann“ prüft ui-bereiche
  const folge = [];
  for (let i = 0; i < 6; i++) { const vor = await s.sicht(); await wischen(p, -70); await p.waitForFunction((v) => ansicht(benutzer) !== v, vor); folge.push(await s.sicht()); }
  ok(folge.join() === 'trainer,obmann,kassier,fan,spieler,trainer', t + ': nach links endlos ' + folge);
  folge.length = 0;
  for (let i = 0; i < 6; i++) { const vor = await s.sicht(); await wischen(p, 70); await p.waitForFunction((v) => ansicht(benutzer) !== v, vor); folge.push(await s.sicht()); }
  ok(folge.join() === 'spieler,fan,kassier,obmann,trainer,spieler', t + ': nach rechts endlos ' + folge);
  // Unterwegs: der vorderste Knopf geht mit dem Finger, die Ebene wechselt nur neben dem Stapel
  const b = await (await p.$('#ansichtStapel')).boundingBox(); await p.mouse.move(b.x + b.width - 5, b.y + 15); await p.mouse.down();
  let gut = true, alt = null; for (let d = 4; d <= 120; d += 4) { await p.mouse.move(b.x + b.width - 5 - d, b.y + 15); const l = await p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => { const e = document.querySelector('[data-karte=spieler]'), r = e.getBoundingClientRect(), o = Array.from(document.querySelectorAll('.as-karte')).filter((x) => x !== e).map((x) => x.getBoundingClientRect()); f({ z: Number(e.style.zIndex), frei: o.every((x) => r.right <= x.left + 3) }); })))); if (alt && alt.z === 20 && l.z !== 20 && !l.frei && !alt.frei) gut = false; alt = l; }
  ok(gut && alt.z !== 20, t + ': Knöpfe durchdringen sich nicht'); await p.mouse.up(); await p.waitForFunction(() => ansicht(benutzer) === 'trainer');
  await wischen(p, -12); await p.waitForTimeout(700); ok(await s.sicht() === 'trainer', t + ': kleiner Ruck wechselt nicht');
  // schnelles Weiterwischen lädt nicht jede Ansicht dazwischen
  await p.evaluate(() => { window.gewechselt = []; const alt = ansichtWaehlen; ansichtWaehlen = (v) => { window.gewechselt.push(v); alt(v); }; });
  await wischen(p, -70, 3); await wischen(p, -70, 3); await p.waitForFunction(() => window.gewechselt.length); await p.waitForTimeout(600); ok(['kassier', 'obmann,kassier'].includes((await p.evaluate(() => window.gewechselt)).join()), t + ': zweimal gewischt ' + await p.evaluate(() => window.gewechselt));
  // Liste und Tastatur
  await p.click('#ansichtStapel'); ok(await p.isVisible('#ansichtListe') && await passt(p), t + ': Antippen zeigt die Liste'); await p.waitForTimeout(400); await bild('2-liste');
  await p.keyboard.press('Escape'); ok(await p.isHidden('#ansichtListe'), t + ': Esc schließt'); await p.click('#ansichtStapel'); await p.mouse.click(20, 420); ok(await p.isHidden('#ansichtListe'), t + ': daneben tippen schließt');
  await p.focus('#ansichtStapel'); await p.keyboard.press('ArrowRight'); await p.waitForFunction(() => ansicht(benutzer) === 'fan'); ok(await p.evaluate(() => document.activeElement.id) === 'ansichtStapel', t + ': Pfeiltaste, Fokus bleibt');
  // Fan-Ansicht
  await p.waitForSelector('#navi a[data-seite=fanshop]'); ok((await p.$$eval('#navi .st-titel .nur-vorlesen, #navi a.einzel .st-sub', (l) => l.map((x) => x.textContent).join())) === 'Updates,Verein,Kalender,Fanshop', t + ': Fan-Reiter');
  await p.evaluate(() => { location.hash = '#start'; }); await p.waitForSelector('#fanNaechste li'); await bild('3-fan'); aufrufe.length = 0;
  await p.evaluate(() => { location.hash = '#profil'; }); await p.waitForSelector('.fan-folge li'); ok(/mit deinem Mitgliedsprofil verknüpft/.test(await p.textContent('#fanKontoPlatz')) && !(await p.$('#formFanWeg, #fanBildDatei')), t + ': eigener Fan-Zugang, nicht löschbar'); await bild('4-fanprofil');
  await p.evaluate(() => { location.hash = '#spieltage'; }); await p.waitForSelector('#fanAbo summary'); await p.click('#fanAbo summary'); await p.waitForSelector('#fanAboLinks a'); ok(aufrufe.find((x) => x.aktion === 'kalenderAbo').ansicht === 'fan', t + ': Abo über den Fan-Zugang');
  ok(await p.isVisible('#feedbackKnopf') && await p.evaluate(() => !document.getElementById('menueStart').hidden), t + ': Menü bleibt vollständig');
  await p.reload(); await p.waitForSelector('#ansichtStapel'); ok(await s.sicht() === 'spieler', t + ': nach dem Neustart wieder Mitglied');
  await p.click('#menueKnopf'); ok((await p.$$eval('#wahlStartansicht option', (l) => l.map((x) => x.value).join())) === 'zuletzt,fan,spieler,trainer,obmann,kassier' && await p.inputValue('#wahlStartansicht') === 'spieler', t + ': Auswahl im Menü');
  await p.selectOption('#wahlStartansicht', 'obmann'); await p.reload(); await p.waitForSelector('#ansichtStapel'); ok(await s.sicht() === 'obmann', t + ': eigene Startansicht gilt');
  ok(!s.fehler.length, t + ': keine Skriptfehler ' + s.fehler.join('|')); await s.ctx.close();
  // andere Rollen
  s = await seite(browser, opt, OBMANN); ok((await s.p.$$eval('.as-karte b', (l) => l.map((x) => x.textContent).join())) === 'Mitglied,Trainer:in,Obmann,Kassier', t + ': Obmann ohne Fan-Ansicht'); await s.ctx.close();
  s = await seite(browser, opt, Object.assign({}, TRAINER, { fanFrei: true })); ok((await s.p.$$eval('.as-karte b', (l) => l.map((x) => x.textContent).join())) === 'Fan,Mitglied,Trainer:in' && await s.sicht() === 'spieler', t + ': freigeschaltete Trainer:in mit Fan-Ansicht, Start bleibt Mitglied'); await s.ctx.close();   // 0.9.77
  s = await seite(browser, opt, TRAINER); ok(!(await s.p.$('#ansichtStapel')) && (await s.p.$$('#ansichtLeiste button')).length === 2 && await s.sicht() === 'spieler', t + ': zwei Ansichten bleiben nebeneinander'); await s.p.screenshot({ path: `${OUT}/zs-${t}-5-zwei.png` }); await s.p.click('[data-ansicht=trainer]'); ok(await s.sicht() === 'trainer', t + ': Knopf wechselt'); await s.ctx.close();
  s = await seite(browser, opt, KASSIER, {}, '#kassa/antraege'); await s.p.waitForTimeout(200); ok(await s.sicht() === 'kassier' && /kassa-antraege/.test(s.p.url()), t + ': Link aus einer Nachricht öffnet die passende Ansicht'); await s.ctx.close();
  s = await seite(browser, opt, P(['trainer'])); ok(await s.sicht() === 'trainer', t + ': ohne Mitgliedsrolle bleibt Trainer:in'); await s.ctx.close();
}
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [n, o] of [['iphone', { ...devices['iPhone 13'], colorScheme: 'dark' }], ['hell', { ...devices['iPhone 13'], colorScheme: 'light' }], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 }, colorScheme: 'dark' }], ['pc', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }]]) if (!nur || nur === n) await variante(browser, n, o);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
