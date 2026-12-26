// Aufruf: node tests/ui-zzi.test.js . /tmp/shots  (0.9.104: Kader ohne Antwort im Termin, von dort zu Zusagen/Absagen ziehen und zurück)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8839;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Trainer Toni', vorname: 'Toni', email: 't@x.at', rollen: ['trainer'], kader: [], spielt: [], hatTrainerdatei: true, wer: 'kind' };
const NAMEN = ['Anna', 'Ben', 'Cleo', 'Dora', 'Emil', 'Fritz', 'Greta', 'Hanna', 'Ida', 'Jonas', 'Klara', 'Leo-Maximilian'], KEY = (n) => (NAMEN.indexOf(n) + 1).toString(16).repeat(24).slice(0, 24);
let EVENT = false, STAND, STANDARD, ALT, FEHLER, aufrufe, gerollt = 0;
/** Antwort wie vom Server: Personen einmal in pool, je Termin nur Nummern; ohne Antworten gibt es kein t.zusagen. */
function termine() {
  const pool = NAMEN.map((n) => ({ k: KEY(n), n })), k = NAMEN.filter((n) => STAND[n]).map((n) => ({ k: KEY(n), n, a: STAND[n] })), offen = NAMEN.map((n, i) => i).filter((i) => !STAND[NAMEN[i]]);
  const t = { id: 't1', datum: iso(5), beginn: '18:00', ende: '20:00', training: 'Hobby Kids', kader: 'Hobby Kids', ort: 'MS Eugendorf', haupt: OB.name, leitung: OB.name, gefuehrtVon: '', zweit: '', status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt',
    trainer: [{ funktion: 'Haupttrainer:in', name: OB.name }], assistenz: [], standard: STANDARD, kannUmtragen: true, kannErsatz: true, kannZweit: true, kannAbsagen: true, kannVertretung: true, belegt: {} };
  // 0.9.109: Teamevent – ohne Trainer:in, ohne Automatik, mehrere Kader
  if (EVENT) { Object.assign(t, { id: 'V|N1', typ: 'verein', training: 'Teamevent: Mixed-Training', teamevent: 'Mixed-Training', kannTeamevent: true, kader: '1LL Mixed, 2LL Mixed', ort: '', haupt: '', leitung: '', trainer: [], meins: true });
    ['standard', 'kannErsatz', 'kannZweit', 'kannAbsagen', 'kannVertretung', 'belegt'].forEach((x) => delete t[x]); }
  if (k.length) t.zusagen = { zu: k.filter((x) => x.a === 'zu').map((x) => x.n), ab: k.filter((x) => x.a === 'ab').map((x) => x.n), koepfe: k };
  const r = { ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Hobby Kids'], auswahl: { kader: [], coTrainings: false }, trainerListe: [OB.name, 'Trainer Tina'], rueckblick: [], termine: [t] };
  if (!ALT && STANDARD !== 'zu') { r.pool = pool; if (offen.length) t.pool = offen; }
  return r;
}
const BILD = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/icon-192.png')).toString('base64');
const antwort = (a) => {
  if (a.aktion === 'zusageSetzen') {
    if (FEHLER) return { ok: false, text: 'Das können nur Trainer:innen dieses Trainings oder der Obmann.' };
    STAND[NAMEN.find((n) => KEY(n) === a.k)] = a.antwort === 'offen' ? '' : a.antwort; return { ok: true, antwort: a.antwort, text: 'Im Protokoll vermerkt.' };
  }
  return { ich: { ok: true, benutzer: OB }, termine: termine(), bilder: { ok: true, bilder: { [KEY('Anna')]: BILD, [KEY('Ida')]: BILD } }, news: { ok: true, news: [] }, terminExtras: { ok: true, chat: [], fahrten: [] },
    trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } } }[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], fehler: [] };
};
async function seite(browser, opt, thema) {
  aufrufe = [];
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); }, { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt',
    'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
  const page = await ctx.newPage(); page.fehler = []; page.on('pageerror', (e) => page.fehler.push(e.message));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); r.fulfill({ contentType: 'application/json', body: JSON.stringify(antwort(a)) }); });
  await page.goto(`http://localhost:${PORT}/#termine/${EVENT ? 'V%7CN1' : 't1'}`); await page.waitForSelector('.um-hinweis'); await page.waitForTimeout(300);
  return page;
}
const mitte = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 40) }; });
const zonen = (page) => page.$$eval('.td-koepfe[data-zone]', (l) => Object.fromEntries(l.map((z) => [z.dataset.zone, [...z.querySelectorAll('figcaption')].map((x) => x.textContent)])));
/** Echte Berührung bzw. Maus: halten, ziehen, loslassen. nach = null: nur halten. */
async function ziehen(page, touch, name, zone, bild, tief) {
  const sel = `.pkopf-link[href="#person/${KEY(name)}"]`;
  await page.$eval('.td-koepfe[data-zone=zu]', (e) => window.scrollBy(0, e.getBoundingClientRect().top - 190)); await page.waitForTimeout(120);
  // Bild ins freie Fenster holen (kleines Handy: das Zielfeld ist dann nicht zu sehen, der Rand muss mitrollen)
  await page.$eval(sel, (e) => { const y = e.getBoundingClientRect().top; if (y > innerHeight - 230) window.scrollBy(0, y - innerHeight + 230); });
  if (tief) await page.$eval(sel, (e) => window.scrollBy(0, e.getBoundingClientRect().top - kopfUnten() - 70)); await page.waitForTimeout(120);
  const von = await mitte(page, sel); let nach = zone ? await mitte(page, `[data-zone=${zone}]`) : von;
  const oben = await page.evaluate(() => kopfUnten()), verdeckt = touch && zone && nach.y < oben + 5; if (verdeckt) nach.y = oben + 12;
  if (touch) {
    const c = await page.context().newCDPSession(page), send = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    await send('touchStart', von); await page.waitForTimeout(420);
    if (zone) for (let i = 1; i <= 8; i++) { await send('touchMove', { x: von.x + (nach.x - von.x) * i / 8, y: von.y + (nach.y - von.y) * i / 8 }); await page.waitForTimeout(16); }
    if (verdeckt) {   // am oberen Rand warten, bis das Feld hereingerollt ist, dann darauf loslassen
      await page.waitForTimeout(900); nach = await mitte(page, `[data-zone=${zone}]`); gerollt++; ok(nach.y > oben, `Rand rollt mit, „${zone}“ kommt unter der Kopfzeile hervor`); await send('touchMove', nach); await page.waitForTimeout(40);
    }
    if (bild) await page.screenshot({ path: bild });
    await send('touchEnd');
  } else {
    await page.mouse.move(von.x, von.y); await page.mouse.down(); if (zone) await page.mouse.move(nach.x, nach.y, { steps: 8 }); else await page.waitForTimeout(420);
    if (bild) await page.screenshot({ path: bild });
    await page.mouse.up();
  }
  await page.waitForSelector('.um-dialog[open]');
}
const senden = async (page) => { const n = aufrufe.filter((a) => a.aktion === 'zusageSetzen').length; await page.click('.um-dialog [type=submit]'); await page.waitForFunction(() => !/wird gespeichert/.test((document.querySelector('.um-meldung') || {}).textContent) && /\S/.test((document.querySelector('.um-meldung') || {}).textContent)); await page.waitForTimeout(150);
  const l = aufrufe.filter((a) => a.aktion === 'zusageSetzen'); return l.length === n + 1 ? l[n] : null; };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const GROSS = { ...devices['iPhone 13'], viewport: { width: 440, height: 956 } }, KLEIN = { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } };
  for (const [gn, g, touch] of [['iphone', devices['iPhone 13'], true], ['gross', GROSS, true], ['klein', KLEIN, true], ['pc', { viewport: { width: 1280, height: 900 } }, false]]) for (const thema of ['dunkel', 'hell']) {
    const n = gn + '-' + thema; STAND = {}; STANDARD = 'offen'; ALT = FEHLER = false;
    const page = await seite(browser, g, thema);
    let z = await zonen(page);
    ok(Object.keys(z).join() === 'zu,ab,offen' && !z.zu.length && !z.ab.length && z.offen.length === 12, `${n}: Zusagen, Absagen, darunter der ganze Kader ohne Antwort`);
    ok(await page.$eval(`[data-pk="${KEY('Ida')}"]`, (e) => !!e.querySelector('img')), `${n}: Profilbild im Kader`);
    await ziehen(page, touch, 'Anna', 'zu', `${OUT}/zzi-ziehen-${n}.png`);
    ok(!(await page.$('.um-dialog select')) && /Anna auf „Zusagen“/.test(await page.textContent('.um-dialog')), `${n}: Rückfrage Zusage`);
    let a = await senden(page); ok(a && a.k === KEY('Anna') && a.antwort === 'zu' && a.id === 't1', `${n}: Zusage gesendet`);
    await ziehen(page, touch, 'Ben', 'ab'); await page.selectOption('.um-dialog select', 'krank'); a = await senden(page);
    ok(a && a.antwort === 'ab' && a.grund === 'krank', `${n}: Absage mit Grund gesendet`);
    z = await zonen(page); ok(z.zu.join() === 'Anna' && z.ab.join() === 'Ben' && z.offen.length === 10 && !z.offen.includes('Anna'), `${n}: jede Person genau einmal ${JSON.stringify(z)}`);
    await page.$eval('.td-koepfe[data-zone=zu]', (e) => window.scrollBy(0, e.getBoundingClientRect().top - 190)); await page.screenshot({ path: `${OUT}/zzi-fertig-${n}.png` });
    await ziehen(page, touch, 'Ben', 'zu'); a = await senden(page); ok(a && a.antwort === 'zu', `${n}: von Absagen zu Zusagen`);
    await ziehen(page, touch, 'Ben', 'offen'); ok(/Antwort von Ben entfernen/.test(await page.textContent('.um-dialog')), `${n}: Rückfrage Entfernen`);
    a = await senden(page); z = await zonen(page); ok(a && a.antwort === 'offen' && z.offen.length === 11 && z.offen.includes('Ben'), `${n}: zurück in den Kader`);
    // nur gehalten: fragt, wohin
    await ziehen(page, touch, 'Cleo', null); await page.click('.um-dialog [data-wohin=ab]'); await page.waitForSelector('.um-dialog select'); a = await senden(page);
    ok(a && a.k === KEY('Cleo') && a.antwort === 'ab', `${n}: gehalten ohne Ziehen, Auswahl Absagen`);
    // Zusagen nicht im Bild: Am Rand rollt die Seite mit
    if (touch) { await ziehen(page, touch, 'Leo-Maximilian', 'zu', '', true); a = await senden(page); ok(a && a.k === KEY('Leo-Maximilian') && a.antwort === 'zu', `${n}: Ziehen über den Bildrand hinaus`); }
    // Server lehnt ab → alter Stand
    FEHLER = true; await ziehen(page, touch, 'Dora', 'zu'); await senden(page); z = await zonen(page);
    ok(z.offen.includes('Dora') && !z.zu.includes('Dora') && /nur Trainer/.test(await page.textContent('.um-meldung')), `${n}: abgelehnt, Bild wieder im Kader`); FEHLER = false;
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && [...document.querySelectorAll('.td *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)), `${n}: nichts breiter als der Bildschirm`);
    ok(!page.fehler.length, `${n}: keine Skriptfehler ${page.fehler.join('|')}`); await page.context().close();
  }
  // automatisch zugesagt bzw. älterer Server: kein Feld ohne Antwort
  STAND = Object.fromEntries(NAMEN.map((x) => [x, 'zu'])); STANDARD = 'zu';
  let page = await seite(browser, devices['iPhone 13'], 'dunkel'); ok(Object.keys(await zonen(page)).join() === 'zu,ab', 'Automatik: kein Feld ohne Antwort'); await page.context().close();
  STAND = { Anna: 'zu' }; STANDARD = 'offen'; ALT = true;
  page = await seite(browser, devices['iPhone 13'], 'dunkel'); ok(Object.keys(await zonen(page)).join() === 'zu,ab' && /auf „Absagen“ bzw/.test(await page.textContent('.um-hinweis')), 'älterer Server: wie bisher');
  ok(!page.fehler.length, 'keine Skriptfehler ' + page.fehler.join('|'));
  await page.context().close();
  // 0.9.109: Teamevent mit zwei Kadern
  EVENT = true; ALT = false; for (const [n, g, touch] of [['iphone', devices['iPhone 13'], true], ['pc', { viewport: { width: 1280, height: 900 } }, false]]) {
    STAND = { Anna: 'zu' }; page = await seite(browser, g, 'dunkel'); let z = await zonen(page);
    ok(Object.keys(z).join() === 'zu,ab,offen' && z.zu.join() === 'Anna' && z.offen.length === 11, `Teamevent ${n}: Zusagen, Absagen, ohne Antwort`);
    await ziehen(page, touch, 'Ben', 'ab'); await page.selectOption('.um-dialog select', 'urlaub'); let a = await senden(page); ok(a && a.id === 'V|N1' && a.antwort === 'ab' && a.grund === 'urlaub', `Teamevent ${n}: Absage eingetragen`);
    await ziehen(page, touch, 'Cleo', 'zu'); a = await senden(page); ok(a && a.k === KEY('Cleo') && a.antwort === 'zu', `Teamevent ${n}: Zusage eingetragen`);
    await ziehen(page, touch, 'Ben', 'offen'); a = await senden(page); ok(a && a.antwort === 'offen', `Teamevent ${n}: zurück auf ohne Antwort`);
    await ziehen(page, touch, 'Dora', 'ab'); await senden(page); z = await zonen(page); ok(z.zu.join() === 'Anna,Cleo' && z.ab.join() === 'Dora' && z.offen.length === 9, `Teamevent ${n}: jede Person genau einmal`);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/zzi-teamevent-${n}.png` });
    ok(!page.fehler.length, `Teamevent ${n}: keine Skriptfehler ${page.fehler.join('|')}`); if (n === 'iphone') await page.context().close();
  }
  ok(gerollt > 0, 'Mitrollen kam im Test vor (' + gerollt + ')');
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
