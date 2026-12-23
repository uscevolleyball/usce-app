// Aufruf: node tests/ui-zy.test.js . /tmp/shots [Variante]  (0.9.67: „Zusagen“ oder „Absagen“ – Frage, Schalter im Menü, automatische Antwort im Termin)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8828, API = 'https://script.google.com/macros/s/TEST/exec';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const P = (rollen) => ({ name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen, kader: ['U18'], spielt: ['U18'], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true });
let aufrufe, wahl, eigene, haupt, offen, kaputt;
const NAMEN = ['Anna', 'Ben', 'Max'];
function termine(a) {
  const std = wahl, auto = std === 'zu' ? 'zu' : '', z = (n) => (n === 'Max' && eigene ? eigene : auto), mit = NAMEN.filter((n) => z(n));
  const t = { id: 't1', datum: iso(3), tag: '', beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Muster Max', status: 'geplant', grund: '', hinweis: '', trainer: [{ funktion: 'Haupttrainer:in', name: 'Muster Max' }],
    gefuehrtVon: '', assistenz: [], leitung: 'Muster Max', meins: true, meineFunktion: '', standard: std };
  if (mit.length) t.zusagen = { zu: mit.filter((n) => z(n) === 'zu'), ab: mit.filter((n) => z(n) === 'ab'), abText: [], koepfe: mit.map((n, i) => ({ k: String(i).repeat(24), n, a: z(n), auto: 1 })) };
  if (a.spieler) { t.kannZusagen = true; t.meineAntwort = eigene || auto; t.meineAuto = !eigene && !!auto; t.meinGrund = eigene === 'ab' ? 'krank' : ''; } else { t.grundAnzeige = 'haupt'; t.kannUmtragen = !!mit.length; }
  return { ok: true, termine: [t], rueckblick: [], sperren: [], ferien: [], kaderListe: ['U18'], trainerListe: ['Muster Max'], auswahl: { kader: ['U18'], spielt: ['U18'] }, von: iso(0), bis: iso(42), stand: new Date().toISOString() };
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
    if (a.aktion === 'trainingsRegeln') x = { ok: true, trainings: haupt ? [{ training: 'U18', kader: ['U18'], haupt: ['Muster Max'], regel: null }] : [], offen: offen ? ['U18'] : [], haupttrainer: haupt, zusageStandard: wahl, standard: { frist: 24, spaet: 3 } };
    if (a.aktion === 'trainingsRegelSpeichern') { offen = false; x = { ok: true, text: 'Gespeichert.' }; }
    if (a.aktion === 'zusageStandard') { if (kaputt) x = { ok: false, fehler: 'X', text: 'Server streikt.' }; else { wahl = a.m; x = { ok: true, m: wahl, text: 'Gespeichert.' }; } }
    if (a.aktion === 'zusage') { eigene = a.antwort; x = { ok: true, antwort: eigene || (wahl === 'zu' ? 'zu' : ''), auto: !eigene && wahl === 'zu', text: eigene ? 'Gespeichert.' : 'Antwort zurückgenommen.' }; }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }); });
  await p.goto(`http://localhost:${PORT}/${hash}`); await p.waitForSelector('#navi:not([hidden])');
  return { p, ctx, fehler };
}
const passt = (p) => p.evaluate(() => { const m = document.getElementById('menue'); return document.documentElement.scrollWidth <= document.documentElement.clientWidth && m.scrollWidth <= m.clientWidth + 1; });
const schalter = (p) => p.evaluate(() => ({ sicht: !!document.getElementById('menueStandard').getClientRects().length, m: document.getElementById('standardSchalter').dataset.m, an: [...document.querySelectorAll('#menueStandard .an')].map((x) => x.textContent).join(), text: document.getElementById('standardText').textContent }));
async function variante(browser, t, opt) {
  const foto = (p, n) => p.screenshot({ path: `${OUT}/zy-${t}-${n}.png` });
  const T = P(['trainer', 'spieler']);
  // Erste Anmeldung: Frage steht in der Einrichtung vor den Trainings
  wahl = ''; eigene = ''; haupt = true; offen = true; kaputt = false;
  let s = await seite(browser, opt, T, 'trainer', '#termine'), p = s.p;
  await p.waitForSelector('dialog.regel-dialog[open] .standard-form'); await foto(p, 'erst');
  ok(await p.$eval('.regel-dialog h2', (e) => e.textContent) === 'Einrichtung für Trainer:innen' && await p.$$eval('.regel-dialog form', (l) => l[0].classList.contains('standard-form') && l.length === 2) && !(await p.$('.standard-form input:checked')), t + ': Ersteinrichtung mit der Frage, nichts vorgewählt');
  await p.click('.standard-form button[type=submit]'); ok(!aufrufe.some((a) => a.aktion === 'zusageStandard'), t + ': ohne Auswahl wird nichts gespeichert');
  await p.keyboard.press('Escape'); ok(await p.isVisible('.regel-dialog'), t + ': nicht wegklickbar');
  await p.locator('.standard-form').scrollIntoViewIfNeeded(); await foto(p, 'frage');
  await p.check('.standard-form input[value=zu]'); await p.click('.standard-form button[type=submit]'); await p.waitForSelector('.standard-form.erledigt'); await p.waitForTimeout(1100);
  ok(await p.isVisible('.regel-dialog'), t + ': bleibt offen, bis auch die Trainingsregel gespeichert ist');
  await p.fill('.regel-form:not(.standard-form) input[name=min]', '6'); await p.check('.regel-form:not(.standard-form) input[value=nein]'); await p.click('.regel-form:not(.standard-form) button[type=submit]');
  await p.waitForSelector('.regel-dialog', { state: 'detached' }); ok(true, t + ': danach zu');
  // Liste der Termine zeigt sofort die automatischen Zusagen
  await p.waitForFunction(() => /✓ 3/.test(document.getElementById('termineInhalt').textContent)); ok(true, t + ': Termine sofort neu');
  // Schalter im Menü
  await p.click('#menueKnopf'); await p.locator('#menueStandard').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); let x = await schalter(p);
  ok(x.sicht && x.m === 'zu' && x.an === 'Absagen' && /gilt als zugesagt/.test(x.text) && await passt(p), t + ': Schalter steht auf Absagen ' + JSON.stringify(x)); await foto(p, 'menue');
  await p.click('#standardSchalter'); await p.waitForFunction(() => /Gespeichert/.test(document.getElementById('standardMeldung').textContent)); x = await schalter(p);
  ok(x.m === 'offen' && x.an === 'Zusagen' && wahl === 'offen' && /bleibt uneingetragen/.test(x.text), t + ': umgelegt auf Zusagen'); await p.waitForTimeout(300); await foto(p, 'menue-ab');
  const n = aufrufe.length; await p.click('[data-standard=offen]'); ok(!aufrufe.slice(n).some((a) => a.aktion === 'zusageStandard'), t + ': gleiche Seite nochmal – keine Anfrage');
  kaputt = true; await p.click('[data-standard=zu]'); await p.waitForSelector('#standardMeldung.fehler'); x = await schalter(p); ok(x.m === 'offen' && wahl === 'offen', t + ': Fehler – Schalter springt zurück'); kaputt = false;
  await p.click('[data-standard=zu]'); await p.waitForFunction(() => !document.querySelector('#standardMeldung.fehler') && /Gespeichert/.test(document.getElementById('standardMeldung').textContent));
  await p.evaluate(() => { menueOeffnen(false); location.hash = '#termine/t1'; }); await p.waitForSelector('.td-koepfe[data-zone="zu"]');
  await p.waitForFunction(() => /3 Zusagen/.test(document.getElementById('termineInhalt').textContent) && /gilt automatisch als zugesagt/.test(document.getElementById('termineInhalt').textContent)); ok(await passt(p), t + ': Termin zeigt die Automatik'); await foto(p, 'termin-trainer');
  // Tutorial führt zum Schalter
  await p.evaluate(() => { location.hash = '#start'; tourStarten('t-standard'); }); await p.waitForFunction(() => /Öffne das Menü/.test(document.body.textContent)); await p.click('#menueKnopf');
  await p.waitForFunction(() => /Schalter nach links/.test(document.body.textContent)); await p.waitForTimeout(700); await foto(p, 'tour');
  ok(await p.evaluate(() => { const r = document.getElementById('standardSchalter').getBoundingClientRect(), e = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !!e && !!e.closest('#menueStandard'); }), t + ': Tour verdeckt den Schalter nicht');
  ok(!s.fehler.length, t + ': keine Skriptfehler ' + s.fehler.join('|')); await s.ctx.close();
  // Schon eingerichtet, nur die neue Frage offen
  wahl = ''; offen = false; s = await seite(browser, opt, T, 'spieler', '#start'); p = s.p; await p.waitForSelector('dialog.regel-dialog[open] .standard-form');
  ok(await p.$$eval('.regel-dialog form', (l) => l.length) === 1 && !(await p.$('.te-liste')), t + ': bestehende Trainer:in – nur die eine Frage'); await foto(p, 'nurfrage');
  await p.check('.standard-form input[value=offen]'); await p.click('.standard-form button[type=submit]'); await p.waitForSelector('.regel-dialog', { state: 'detached' }); ok(wahl === 'offen' && !s.fehler.length, t + ': gespeichert'); await s.ctx.close();
  // Gewählt → keine Frage mehr; ohne eigenes Training und als Mitglied kein Schalter
  s = await seite(browser, opt, T, 'spieler', '#start'); await s.p.waitForTimeout(1800); ok(!(await s.p.$('.regel-dialog')), t + ': keine Frage mehr'); await s.p.evaluate(() => sitzungBeenden('')); ok(await s.p.isHidden('#menueStandard') && await s.p.evaluate(() => zusageStandard === null), t + ': nach dem Abmelden weg'); await s.ctx.close();
  haupt = false; wahl = ''; s = await seite(browser, opt, T, 'spieler', '#start'); await s.p.waitForTimeout(1800); ok(!(await s.p.$('.regel-dialog')) && await s.p.evaluate(() => document.getElementById('menueStandard').hidden), t + ': kein eigenes Training – keine Frage, kein Schalter'); await s.ctx.close();
  // Mitglied: automatisch zugesagt, absagen, zurücknehmen
  wahl = 'zu'; eigene = ''; s = await seite(browser, opt, P(['spieler']), 'spieler', '#termine/t1'); p = s.p; await p.waitForSelector('form.zusage[data-auto]');
  ok(/automatisch zugesagt/.test(await p.textContent('.auto-hinweis')) && await p.getAttribute('.zusage [value=zu]', 'aria-pressed') === 'true' && /zugesagt \(automatisch\)/.test(await p.textContent('#termineInhalt')), t + ': Mitglied sieht „automatisch zugesagt“'); await foto(p, 'mitglied-zu');
  await p.click('.zusage [value=krank]'); await p.waitForFunction(() => !document.querySelector('form.zusage[data-auto]') && document.querySelector('.zusage [value=krank].gewaehlt')); ok(eigene === 'ab', t + ': Krank meldet ab');
  await p.waitForTimeout(1600); await p.click('.zusage [value=krank]'); await p.waitForSelector('form.zusage[data-auto]'); ok(eigene === '' && await p.getAttribute('.zusage [value=zu]', 'aria-pressed') === 'true', t + ': zurückgenommen = wieder automatisch zugesagt'); await p.waitForTimeout(1600);
  await p.click('.zusage [value=zu]'); await p.waitForFunction(() => !document.querySelector('form.zusage[data-auto]')); ok(eigene === 'zu', t + ': Tipp auf Zusagen bestätigt'); await s.ctx.close();
  wahl = 'offen'; eigene = ''; s = await seite(browser, opt, P(['spieler']), 'spieler', '#termine/t1'); p = s.p; await p.waitForSelector('form.zusage'); ok(!(await p.$('.auto-hinweis')) && !(await p.$('.zusage .gewaehlt')) && await passt(p), t + ': Mitglied ist uneingetragen'); await foto(p, 'mitglied-offen');
  await p.click('.zusage [value=ab]'); ok(await p.isVisible('.absage-grund'), t + ': Absagen mit Grund geht'); await p.click('.zusage [value=zu]'); await p.waitForSelector('.zusage [value=zu].gewaehlt'); ok(eigene === 'zu' && !s.fehler.length, t + ': zugesagt ' + s.fehler.join('|')); await s.ctx.close();
}
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [n, o] of [['iphone', { ...devices['iPhone 13'], colorScheme: 'dark' }], ['hell', { ...devices['iPhone 13'], colorScheme: 'light' }], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 }, colorScheme: 'dark' }], ['pc', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }]]) if (!nur || nur === n) await variante(browser, n, o);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
