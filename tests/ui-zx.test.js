// Aufruf: node tests/ui-zx.test.js . /tmp/shots [Variante]  (0.9.66: Profilbild in der Kopfzeile statt Reiter „Profil“)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8826, API = 'https://script.google.com/macros/s/TEST/exec';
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
const svg = (f) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="${f}"/><circle cx="5" cy="4" r="2" fill="#fff"/><path d="M1 10a4 4 0 0 1 8 0" fill="#fff"/></svg>`).toString('base64');
const BLAU = svg('#2b6cb0'), GRUEN = svg('#2f855a');
let aufrufe, bild = BLAU;
async function seite(browser, opt, b, speicher = {}, hash = '') {
  aufrufe = []; const fehler = [], ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { if (sessionStorage.da) return; sessionStorage.da = 1; Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])); },
    Object.assign({ 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein' }, speicher));
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(a.aktion === 'ich' ? { ok: true, benutzer: b } : a.aktion === 'fan' ? FAN : a.aktion === 'profilBild' ? { ok: true, bild: bild = a.bild ? GRUEN : '', text: 'Gespeichert.' } : a.aktion === 'profil' ? { ok: true, mitglied: true, id: a.fuer || 'M1', vorname: 'Max', nachname: 'Muster', kader: ['U18'], sichtbar: 'vorstand', weitere: [], social: [], personKey: 'k', bild } : a.aktion === 'kassa' ? { ok: false, text: 'x' } : a.aktion === 'kalenderAbo' ? { ok: true, abo: 'A' }
      : { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffet: [], beitraege: [], gruppen: [], bilder: {}, vorname: 'Max' }) }); });
  await p.goto(`http://localhost:${PORT}/${hash}`); await p.waitForSelector('#navi:not([hidden])');
  return { p, ctx, fehler, sicht: () => p.evaluate(() => ansicht(benutzer)) };
}
const passt = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
const lage = (p) => p.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, o: b.top, u: b.bottom }; };
  const k = r('#profilKnopf'), trifft = (a) => !!(a && k && a.l < k.r && a.r > k.l && a.o < k.u && a.u > k.o);
  const karten = Array.from(document.querySelectorAll('#ansichtLeiste button, .as-karte')).filter((e) => e.getClientRects().length).map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, o: b.top, u: b.bottom }; });
  const kopf = r('.kopf'), e = document.elementFromPoint((k.l + k.r) / 2, (k.o + k.u) / 2), text = document.querySelector('.as-karte.vorne b'), t = text && text.getBoundingClientRect(), pf = text && Array.from(text.parentElement.querySelectorAll('.as-pfeil')).map((x) => x.getBoundingClientRect());
  return { rund: Math.abs((k.r - k.l) - (k.u - k.o)) < 1, breite: k.r - k.l, rechts: k.r <= innerWidth - 4, frei: !trifft(r('#menueKnopf')) && !trifft(r('.emblem')) && !karten.some(trifft) && !trifft(r('#reiterLeiste a')),
    daneben: !karten.length || karten.every((x) => x.r <= k.l), oben: e && e.closest('#profilKnopf') !== null, text: !t || (pf[0].right <= t.left + 1 && pf[1].left >= t.right - 1), k, kopf };
});
const gut = (l) => l.rund && l.breite >= 44 && l.rechts && l.frei && l.daneben && l.oben && l.text;
async function variante(browser, t, opt) {
  const foto = (p, n) => p.screenshot({ path: `${OUT}/zx-${t}-${n}.png` });
  const reiter = (p) => p.$$eval('#navi a', (l) => l.map((x) => x.dataset.reiter).join(' ').split(' '));
  const src = (p) => p.$eval('#profilKnopf', (e) => (e.querySelector('img') ? e.querySelector('img').src : e.textContent));
  const Z = { 'usce.startansicht': 'zuletzt' };
  // Admin: fünf Ansichten, das Bild ist in jeder da
  bild = BLAU;
  let s = await seite(browser, opt, ADMIN, Z), p = s.p;
  ok(await src(p) === 'M', t + ': zuerst der Anfangsbuchstabe'); await p.waitForSelector('#profilKnopf img', { timeout: 9000 }); ok(await src(p) === BLAU, t + ': dann das eigene Bild');
  await p.evaluate(() => { bereichKarten = () => {}; });   // 0.9.123: die zwei Karten bei „Obmann“ prüft ui-bereiche
  for (const v of ['spieler', 'trainer', 'obmann', 'kassier', 'fan']) {
    await p.evaluate((x) => { location.hash = '#start'; ansichtWaehlen(x); }, v); await p.waitForTimeout(150); const l = await lage(p);
    ok(gut(l) && await passt(p) && !(await reiter(p)).includes('profil') && await src(p) === BLAU, t + ': ' + v + ' – Bild oben neben den Ansichten, kein Reiter Profil ' + (gut(l) ? '' : JSON.stringify(l)));
    if (v === 'trainer' || v === 'spieler') await foto(p, 'admin-' + v);
    await p.click('#profilKnopf'); await p.waitForSelector(v === 'fan' ? '.fan-folge li' : '#formProfil');
    ok(await s.sicht() === v && await p.getAttribute('#profilKnopf', 'aria-current') === 'page' && !(await p.$('#navi a.aktiv')), t + ': ' + v + ' – Antippen öffnet das Profil, Ansicht bleibt');
  }
  await p.evaluate(() => { ansichtWaehlen('obmann'); location.hash = '#profil'; }); await p.waitForSelector('#pbDatei', { state: 'attached' }); await foto(p, 'profil');
  const namen = await p.evaluate(() => [['Instagram', 'www.instagram.com/basti_ib'], ['Instagram', 'www.instagram.com/p/Abc12'], ['TikTok', 'www.tiktok.com/@max.m'], ['TikTok', 'vm.tiktok.com/ZM1'], ['Facebook', 'www.facebook.com/max.muster'], ['Facebook', 'www.facebook.com/profile.php?id=12'], ['YouTube', 'www.youtube.com/@usce'], ['YouTube', 'www.youtube.com/channel/UC1'], ['Snapchat', 'www.snapchat.com/add/maxi'], ['X', 'x.com/max'], ['LinkedIn', 'www.linkedin.com/in/max-muster'], ['Instagram', 'www.instagram.com/%zz']].map(([a, u]) => socialName({ p: a, url: 'https://' + u })).join());
  ok(namen === '@basti_ib,,@max.m,,max.muster,,@usce,,@maxi,@max,max-muster,', t + ': Kontonamen aus Links ' + namen);
  await p.evaluate(() => { socialKarte([{ p: 'Instagram', url: 'https://www.instagram.com/ein_ziemlich_langer_name_1234567' }, { p: 'Instagram', url: 'https://www.instagram.com/basti_ib' }, { p: 'TikTok', url: 'https://www.tiktok.com/@max' }, { p: 'YouTube', url: 'https://www.youtube.com/channel/UC1' }]); document.querySelector('.social-liste').scrollIntoView({ block: 'center' }); });
  ok(await passt(p) && (await p.$$eval('.social-liste .social-name', (l) => l.map((x) => x.textContent).slice(1).join())) === '@basti_ib,@max,YouTube', t + ': Social Media mit Logo und Namen'); await foto(p, 'social');
  // neues Foto und Entfernen wirken sofort oben
  await p.check('#pbZustimmung'); await p.setInputFiles('#pbDatei', path.join(ROOT, 'icons/icon-192.png')); await p.click('.zu-dialog [data-zu=ja]'); await p.waitForFunction((x) => { const i = document.querySelector('#profilKnopf img'); return i && i.src === x; }, GRUEN); ok(true, t + ': neues Foto steht sofort oben');
  await p.waitForTimeout(1400); await p.waitForSelector('#pbEntfernen'); await p.click('#pbEntfernen'); await p.waitForFunction(() => document.getElementById('profilKnopf').textContent === 'M'); ok(true, t + ': entfernt → Anfangsbuchstabe');
  await p.evaluate(() => sitzungBeenden('')); ok(!(await p.$('#profilKnopf')) && !(await p.evaluate(() => Object.keys(localStorage).some((k) => /kopfbild/.test(k)))), t + ': nach dem Abmelden weg, auch vom Gerät');
  ok(!s.fehler.length, t + ': keine Skriptfehler ' + s.fehler.join('|')); await s.ctx.close(); bild = BLAU;
  // nach dem Neustart sofort da
  s = await seite(browser, opt, P(['spieler']), { ...Z, 'usce.daten.kopfbild.': BLAU }); p = s.p; ok(await src(p) === BLAU, t + ': beim Öffnen sofort da');
  let l = await lage(p); ok(gut(l) && await passt(p), t + ': eine Ansicht – links neben dem Menü ' + (gut(l) ? '' : JSON.stringify(l))); await foto(p, 'eine');
  await p.evaluate(() => { document.getElementById('navi').hidden = true; }); ok(await p.isHidden('#profilKnopf'), t + ': ohne Leiste (Einladung, Anmeldung) kein Bild'); await s.ctx.close();
  for (const [n, r] of [['zwei', ['trainer', 'spieler']], ['drei', ['kassier', 'trainer', 'spieler']], ['nurkassier', ['kassier']], ['obmann', ['obmann']]]) {
    s = await seite(browser, opt, P(r), Z); l = await lage(s.p); ok(gut(l) && await passt(s.p), t + ': ' + n + ' ' + (gut(l) ? '' : JSON.stringify(l))); await foto(s.p, n);
    await s.p.click('#profilKnopf'); await s.p.waitForSelector('#formProfil'); ok(!s.fehler.length, t + ': ' + n + ' – Profil öffnet'); await s.ctx.close();
  }
  // Elternteil mit zwei Kindern und Trainerrolle: Profil braucht „Für …“, also Ansicht Mitglied
  s = await seite(browser, opt, P(['trainer', 'spieler'], { kinder: [{ id: 'M1', vorname: 'Anna' }, { id: 'M2', vorname: 'Ben' }] }), { ...Z, 'usce.ansicht': 'trainer', 'usce.kind': 'M2' }); p = s.p;
  await p.click('#profilKnopf'); await p.waitForSelector('#formProfil'); ok(await s.sicht() === 'spieler' && await p.isVisible('#kindLeiste') && aufrufe.some((a) => a.aktion === 'profil' && a.fuer === 'M2') && await src(p) === BLAU, t + ': Eltern – Ansicht Mitglied mit Umschalter „Für“'); await s.ctx.close();
  // Fan-Konto
  s = await seite(browser, opt, { name: 'Oma Muster', vorname: 'Oma', email: '', rollen: ['fan'], fan: true, kader: [], spielt: [], kinder: [], lieblinge: ['U18'] }, Z); p = s.p; l = await lage(p);
  ok(gut(l) && !(await reiter(p)).includes('profil') && await src(p) === 'O', t + ': Fan-Konto – Bild oben, kein Reiter Profil'); await foto(p, 'fan'); await p.click('#profilKnopf'); await p.waitForSelector('.fan-folge li'); ok(!s.fehler.length, t + ': Fan-Profil öffnet'); await s.ctx.close();
}
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [n, o] of [['iphone', { ...devices['iPhone 13'], colorScheme: 'dark' }], ['hell', { ...devices['iPhone 13'], colorScheme: 'light' }], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 }, colorScheme: 'dark' }], ['pc', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }]]) if (!nur || nur === n) await variante(browser, n, o);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
