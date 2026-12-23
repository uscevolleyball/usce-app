// Aufruf: node tests/ui-zz.test.js . /tmp/shots [Variante]  (0.9.70: Zeitstrahl 1.9.–31.8. über der Terminliste)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8829, API = 'https://script.google.com/macros/s/TEST/exec';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const P = (rollen) => ({ name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen, kader: ['U18'], spielt: ['U18'], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true });
let aufrufe;
const SB = (() => { const h = new Date(), j = h.getMonth() >= 8 ? h.getFullYear() : h.getFullYear() - 1; return { von: j + '-09-01', bis: (j + 1) + '-08-31' }; })();
const tage = (von, bis) => Math.round((new Date(bis + 'T12:00') - new Date(von + 'T12:00')) / 864e5);
function termine(a) {   // jeden 3. Tag ein Training
  const t = (n) => ({ id: 't' + n, datum: iso(n), tag: '', beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Muster Max', status: 'geplant', grund: '', hinweis: '', trainer: [], gefuehrtVon: '', assistenz: [], meins: true, vergangen: n < 0 });
  const zurueck = a.saison ? tage(SB.von, iso(0)) : 14, vor = a.bisEnde ? tage(iso(0), SB.bis) : 70, l = [], rb = [];
  for (let n = 1; n <= vor; n += 3) l.push(t(n));
  for (let n = -1; n >= -zurueck; n -= 3) rb.push(t(n));
  if (a.saison && zurueck) rb.push(t(-zurueck));
  return { ok: true, saison: !!a.saison, termine: l, rueckblick: rb, sperren: [], ferien: [], kaderListe: ['U18'], trainerListe: [], auswahl: { kader: ['U18'], spielt: ['U18'] }, von: iso(0), bis: iso(vor), stand: new Date().toISOString() };
}
async function seite(browser, opt, b, ansicht, hash, speicher = {}) {
  aufrufe = []; const fehler = [], ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { if (sessionStorage.da) return; sessionStorage.da = 1; Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])); },
    Object.assign({ 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein', 'usce.startansicht': 'zuletzt', 'usce.ansicht': ansicht, 'usce.thema': opt.colorScheme === 'light' ? 'hell' : 'dunkel' }, speicher));
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); let x = { ok: true, news: [], bilder: {}, fahrten: [], chat: [], spieltage: [], events: [], live: [], personen: [], kaderListe: [], gruppen: [], liste: [] };
    if (a.aktion === 'ich') x = { ok: true, benutzer: b };
    if (a.aktion === 'termine') x = termine(a);
    if (a.aktion === 'trainingsRegeln') x = { ok: true, trainings: [], offen: [], haupttrainer: false, zusageStandard: '' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }); });
  await p.goto(`http://localhost:${PORT}/${hash}`); await p.waitForSelector('#navi:not([hidden])');
  return { p, ctx, fehler };
}

const lage = (p) => p.evaluate(() => {
  const r = (e) => e && e.getBoundingClientRect(), kopf = Math.max(...[...document.querySelectorAll('.kopf, .kopf .emblem, .kopf > .ansicht-leiste:not([hidden])')].map((x) => r(x).bottom)), navi = r(document.getElementById('navi')).top;
  const da = [...document.querySelectorAll('.tk[data-termin]')].filter((e) => r(e).bottom > kopf && r(e).top < navi).map((e) => e.dataset.termin);
  const h = r(document.querySelector('.zs-mitte .heute-knopf')), pf = r(document.querySelector('.zs-pfeil')), li = r(document.querySelector('.zs-linie')), a = r(document.querySelector('[data-anfang]')), e = r(document.querySelector('[data-ende]')), aus = r(document.getElementById('vergangenesAus'));
  return { kopf, da, alle: [...document.querySelectorAll('.tk[data-termin]')].map((x) => x.dataset.termin), pfeil: (pf.left + pf.width / 2 - li.left) / li.width, knopfMitte: h.left + h.width / 2 - pf.left - pf.width / 2, ueber: h.bottom <= pf.top + 1,
    frei: h.left >= 0 && h.right <= innerWidth && a.right < li.left && e.left > li.right, texte: [a.width, e.width].every((x) => x > 30), aus: aus && aus.top >= kopf - 1 && aus.bottom < navi, ausDa: !!aus, heute: document.querySelectorAll('[data-heute]').length, breit: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
});
const ruhe = async (p) => { let y = -1; for (let i = 0; i < 40; i++) { const n = await p.evaluate(() => scrollY); if (n === y) return; y = n; await p.waitForTimeout(120); } };
async function variante(browser, t, opt) {
  const foto = (p, n) => p.screenshot({ path: `${OUT}/zz-${t}-${n}.png` });
  for (const ansicht of ['trainer', 'spieler', 'obmann']) {
    const { p, ctx, fehler } = await seite(browser, opt, P(['obmann', 'trainer', 'spieler']), ansicht, '#termine'), T = t + '/' + ansicht;
    await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(300);
    await p.locator('#zeitstrahl').scrollIntoViewIfNeeded(); await ruhe(p); await foto(p, ansicht + '-1-anfang');
    let l = await lage(p); const soll = tage(SB.von, iso(0)) / tage(SB.von, SB.bis);
    ok(Math.abs(l.pfeil - soll) < 0.02 && Math.abs(l.knopfMitte) < 1.5 && l.ueber, `${T}: Pfeil an der heutigen Stelle, „Heute“ darüber (${l.pfeil.toFixed(3)} / ${soll.toFixed(3)})`);
    ok(l.frei && l.texte && l.breit && l.heute === 1, T + ': nichts überdeckt, kein zweiter Heute-Knopf ' + JSON.stringify([l.frei, l.texte, l.breit, l.heute]));
    ok(!aufrufe.some((a) => a.bisEnde), T + ': beim Öffnen nur der kurze Zeitraum');
    // Anfang
    await p.click('[data-anfang]'); await p.waitForFunction((id) => document.querySelector(`[data-termin="${id}"]`), 't' + -tage(SB.von, iso(0))); await p.waitForTimeout(250); await ruhe(p); await foto(p, ansicht + '-2-sept');
    l = await lage(p); ok(l.da[0] === 't' + -tage(SB.von, iso(0)), `${T}: steht beim 1. September (${l.da[0]})`);
    ok(l.aus && l.alle.includes('t-1') && l.alle.includes('t-61'), T + ': alles bis heute offen, „Vergangenes ausblenden“ sichtbar');
    await p.evaluate(() => scrollBy(0, 1500)); await ruhe(p); await foto(p, ansicht + '-3-mitte'); ok((await lage(p)).aus, T + ': Knopf bleibt beim Rollen durch Vergangenes sichtbar');
    const y = await p.evaluate(() => scrollY); await p.evaluate(() => termineStill()); await p.waitForTimeout(300); ok(Math.abs(await p.evaluate(() => scrollY) - y) < 3, T + ': leises Nachladen verschiebt nichts');
    // Heute
    await p.evaluate(() => document.querySelector('[data-heute]').click()); await p.waitForTimeout(600); await ruhe(p); l = await lage(p); ok(l.da[0] === 't1', `${T}: Heute (${l.da[0]})`);
    // Ausblenden, bleibt nach Neustart
    await p.evaluate(() => document.getElementById('vergangenesAus').click()); await ruhe(p); l = await lage(p); await foto(p, ansicht + '-4-aus');
    ok(!l.ausDa && l.alle[0] === 't1' && l.da.includes('t1'), T + ': Vergangenes weg, Knopf weg, Liste beginnt heute');
    await p.reload(); await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(300); ok((await lage(p)).alle[0] === 't1', T + ': bleibt ausgeblendet');
    // Ende
    await p.click('[data-ende]'); const n = tage(iso(0), SB.bis), letzter = 't' + (n - (n - 1) % 3); await p.waitForFunction((id) => document.querySelector(`[data-termin="${id}"]`), letzter); await p.waitForTimeout(250); await ruhe(p); await foto(p, ansicht + '-5-ende');
    l = await lage(p); ok(l.da.includes(letzter) && l.alle[0] === 't1' && aufrufe.some((a) => a.bisEnde === true), `${T}: letzter Termin der Saison sichtbar`);
    ok(await p.isVisible('#saisonEnde'), T + ': Hinweis Saisonende');
    // Termin öffnen und zurück: gleiche Stelle
    const vor = await p.evaluate(() => scrollY); await p.evaluate((id) => document.querySelector(`[data-termin="${id}"]`).click(), letzter); await p.waitForSelector('[data-zurueck]'); await p.click('[data-zurueck]'); await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(500); await ruhe(p);
    ok(Math.abs(await p.evaluate(() => scrollY) - vor) < 60, T + ': zurück an derselben Stelle');
    // andere Ansichten behalten ihren Heute-Knopf
    await p.evaluate(() => document.querySelector('[data-sicht=woche]').click()); ok(await p.locator('.sicht-zeile [data-heute]').count() === 1 && !(await p.$('#zeitstrahl')), T + ': Woche unverändert');
    ok(!fehler.length, T + ': keine Skriptfehler ' + fehler.join(' | ')); await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch(), nur = process.argv[4];
  const v = { iphone: { ...devices['iPhone 13'] }, hell: { ...devices['iPhone 13'], colorScheme: 'light' }, klein: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1280, height: 850 } } };
  for (const k of Object.keys(v)) if (!nur || nur === k) await variante(browser, k, v[k]);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
