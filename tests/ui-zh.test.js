// Aufruf: node tests/ui-zh.test.js . /tmp/shots [Variante]  (0.9.49: Fan-Zugang, Fan-QR, Instagram)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(Number(process.env.PORT) || 8804);
const URL0 = 'http://localhost:' + (process.env.PORT || 8804) + '/', API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const M = { name: 'Huber Sepp', vorname: 'Sepp', email: 's@x.at', rollen: ['spieler'], kader: [], spielt: ['U18'], mitgliedsId: 'M1', sichtbar: 'alle', kinder: [], wer: 'kind' };
const OB = Object.assign({}, M, { name: 'Bammer Philipp', vorname: 'Philipp', rollen: ['obmann', 'trainer', 'spieler'], hatTrainerdatei: true });
const FAN = { name: 'Oma <b>', vorname: 'Oma <b>', email: '', rollen: ['fan'], kader: [], spielt: [], kinder: [], fan: true, lieblinge: ['U18'] };
const K1 = 'c'.repeat(24), CODE = 'a'.repeat(64), BILD = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/icon-192.png')).toString('base64');
const SP = [{ datum: iso(-20), beginn: '10:00', kader: ['U18'], bezeichnung: 'Hinrunde', ort: 'Linz', heim: false, live: { U18: 'https://youtube.com/live/a' } },
  { datum: iso(3), beginn: '14:00', kader: ['U18', 'Kleinfeld'], bezeichnung: 'Heimturnier', ort: 'MS Eugendorf', heim: true, live: { U18: 'https://youtube.com/live/b' } },
  { datum: iso(9), beginn: '', kader: ['2LLD'], bezeichnung: 'Auswärts', ort: 'Salzburg', heim: false, live: {} }];
const LANG = 'Was für ein Spieltag! 🏐 '.repeat(20);
const POSTS = [1, 2, 3, 4, 5].map((n) => ({ id: '1790000000000000' + n, zeit: iso(-n) + 'T10:00:00.000Z', art: n === 2 ? 'Video' : 'Bild', text: n === 1 ? LANG : 'Beitrag <i>' + n, link: 'https://www.instagram.com/p/' + n + '/', bild: n !== 5 }));
const CODE2 = 'b'.repeat(64), F1 = { id: 'f1', name: 'Sepp', kader: ['U18'], erste: true }, F2 = { id: 'f2', name: 'Mia <i>', kader: ['2LLD'], erste: false };
let ich, aufrufe, fans, einr, folgt = [F1];
const ANTW = (a) => ({ ich: { ok: true, benutzer: ich }, fan: { ok: true, heute: iso(0), kaderListe: ['2LLD', 'Kleinfeld', 'U18'], spieltage: SP, lieblinge: folgt.length > 1 ? ['2LLD', 'U18'] : ['U18'], folgt, von: 'Sepp', bild: '', stand: new Date().toISOString() },
  kalenderAbo: { ok: true, abo: 'ABO123' }, fanFolgen: { ok: true, text: 'Du folgst jetzt Mia (2LLD).' }, fanEntfolgen: { ok: true, text: 'Du folgst Mia nicht mehr.' },
  fanPruefen: { ok: true, von: a.code === CODE2 ? 'Mia' : 'Sepp', kader: a.code === CODE2 ? ['2LLD'] : ['U18'], kaderListe: ['2LLD', 'Kleinfeld', 'U18'] }, fanEinloesen: { ok: true, token: 'F', benutzer: FAN }, fanKader: { ok: true, lieblinge: a.kader, text: 'Gespeichert.' }, fanAustreten: { ok: true, text: 'Dein Fan-Zugang ist gelöscht.' },
  fanQr: { ok: true, art: 'fan', link: 'https://x.at/#fan=' + CODE, gueltigBis: new Date(Date.now() + 7 * 864e5).toISOString() }, fanStatus: { ok: true, text: 'Oma gesperrt.' }, profilBild: { ok: true, bild: a.entfernen ? '' : a.bild }, bilder: { ok: true, bilder: { [K1]: BILD } },
  profil: { ok: true, vorname: 'Sepp', nachname: 'Huber', id: 'M1', mitglied: true, kader: ['U18'], personKey: 'b'.repeat(24), bild: '', social: [], sichtbar: 'alle' }, team: { ok: true, gruppen: [] },
  fanListe: { ok: true, alle: a.ansicht === 'obmann', kannAendern: true, liste: fans }, instaBild: { ok: true, id: a.id, bild: BILD },
  instagram: Object.assign({ ok: true, beitraege: POSTS }, a.ansicht === 'obmann' ? { einrichtung: einr } : {}),
  news: { ok: true, news: [{ id: 'IG|1', art: 'insta', titel: 'Neu auf Instagram', datum: iso(-1), text: 'Sieg!', url: 'https://www.instagram.com/p/1/', link: '#instagram', insta: POSTS[0].id }], darfBearbeiten: a.ansicht === 'obmann' }
}[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffet: [], bilder: {}, stand: new Date().toISOString() });
const IP = devices['iPhone 13'], KLEIN = { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, PC = { viewport: { width: 1280, height: 900 } };
const passt = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
async function seite(browser, opt, dunkel, b, start) {
  ich = b; aufrufe = []; const fehler = [];
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', colorScheme: dunkel ? 'dark' : 'light' });
  await ctx.addInitScript((x) => { if (sessionStorage.x) return; sessionStorage.x = 1; for (const k in x) localStorage.setItem(k, x[k]); },
    Object.assign({ 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': dunkel ? 'dunkel' : 'hell' }, b ? { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.startansicht': 'zuletzt', 'usce.ansicht': b.rollen[0] } : {}));
  const page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); if (a.aktion === 'fanFolgen') folgt = [F1, F2]; if (a.aktion === 'fanEntfolgen') folgt = [F1]; r.fulfill({ contentType: 'application/json', body: JSON.stringify(ANTW(a)) }); });
  await page.goto(URL0 + start);
  return { page, ctx, fehler, gehe: async (h, w) => { await page.evaluate((x) => { location.hash = '#' + x; }, h); await page.waitForSelector(w); await page.waitForTimeout(150); } };
}
async function variante(browser, t, opt, dunkel) {
  folgt = [F1];
  fans = [{ id: 'F0001', k: K1, name: 'Oma', status: 'Aktiv', von: '', seit: new Date().toISOString(), bis: '' }, { id: 'abc', name: '', status: 'Offen', von: '', bis: new Date().toISOString(), seit: '' }, { id: 'F0002', k: 'd'.repeat(24), name: 'Opa <u>', status: 'Gesperrt', von: 'Huber Sepp', seit: '', bis: '' }];
  einr = { token: false, am: '', fehler: '' };
  // Fan-QR einlösen
  let s = await seite(browser, opt, dunkel, null, '#fan=' + CODE), p = s.page; const bild = (n) => p.screenshot({ path: `${OUT}/zh-${t}-${n}.png` });
  await p.waitForSelector('#formFanEin'); ich = FAN; ok(await passt(p), t + ': Anmeldung passt'); await bild('1-einloesen');
  await p.click('#formFanEin button[type=submit]'); ok(/Bitte einen Namen/.test(await p.textContent('#formFanEin .meldung')), t + ': Name nötig');
  ok(/Spiele von U18/.test(await p.textContent('#ansichtEinladung')) && !(await p.$('#formFanEin [name=kader]')), t + ': zeigt den Kader statt einer Auswahl'); await p.fill('#formFanEin [name=name]', 'Oma'); await p.click('#formFanEin button[type=submit]'); await p.waitForSelector('#fanNaechste li');
  let a = aufrufe.find((x) => x.aktion === 'fanEinloesen'); ok(a.name === 'Oma' && !a.kader.length && a.code === CODE, t + ': Einlösen gesendet');
  ok((await p.$$('#fanNaechste li')).length === 1 && !(await p.$('.hallo b')), t + ': nur Spiele des Lieblingsteams, Name sicher'); await bild('2-start');
  const reiter = await p.$$eval('#navi a', (l) => l.map((x) => x.dataset.reiter).join(' ').split(' ')); ok(reiter.join() === 'updates,start,events,live,instagram,spieltage' && (await p.$$eval('#navi .st-sub', (l) => l.map((x) => x.textContent).join())) === 'Updates,Start,Kalender', t + ': Reiter ' + reiter);
  ok(await p.isHidden('#ansichtLeiste') && await p.isHidden('#feedbackKnopf') && await p.isVisible('#instaKnopf') && !(await p.$('#fanKarte')), t + ': keine Ansichten, kein Feedback, keine Fan-Einladung');
  for (const v of ['termine', 'person/x', 'hilfe', 'buffet', 'mitglieder']) { await p.evaluate((h) => { location.hash = '#' + h; }, v); await p.waitForTimeout(40); if (await p.getAttribute('#seite', 'data-seite') !== 'start') ok(false, t + ': gesperrte Seite offen ' + v); }
  await s.gehe('spieltage', '.st-eintrag'); ok((await p.$$('.st-eintrag')).length === 2 && (await p.$$('.fan-vorbei .st-eintrag')).length === 1 && !(await p.$('.st-buffet, .live-form, #stNeu')), t + ': Spieltage nur Lieblingsteams'); await bild('3-spieltage');
  await p.click('[data-fan-filter="1"]'); await p.waitForFunction(() => document.querySelectorAll('.st-eintrag').length === 3); ok(await passt(p), t + ': alle Teams');
  await s.gehe('live', '.live-liste'); ok((await p.$$('.live-liste li')).length === 2 && !!(await p.$('.fan-filter')), t + ': Livestreams'); await bild('4-live');
  await s.gehe('instagram', '.insta-beitrag'); await p.waitForSelector('.insta-bild:not([hidden])'); ok((await p.$$('.insta-beitrag')).length === 5 && !(await p.$('.insta-text i')) && await passt(p), t + ': Instagram'); await bild('5-instagram');
  await p.click('.insta-text summary'); ok(await p.isVisible('.insta-text details p'), t + ': Text aufklappen');
  const vorher = aufrufe.filter((x) => x.aktion === 'instaBild').length; await p.reload(); await p.waitForSelector('.insta-bild:not([hidden])'); ok(aufrufe.filter((x) => x.aktion === 'instaBild' && x.id === POSTS[0].id).length === 1, t + ': Bilder bleiben am Gerät gespeichert ' + vorher);
  // Kalender-Abo, Events, Updates
  await p.evaluate(() => localStorage.setItem('usce.fan.alle', '')); await s.gehe('spieltage', '#fanAbo'); await p.click('#fanAbo summary'); await p.waitForSelector('#fanAboLinks a'); const l1 = await p.getAttribute('#fanAboLinks a', 'href');
  ok(l1 === 'webcal://script.google.com/macros/s/TEST/exec?ics=ABO123&art=spieltage' && await passt(p), t + ': Abo-Link ' + l1); await bild('3b-abo'); await p.check('[name=fanAbo][value=heimspiele]'); ok(/art=heimspiele$/.test(await p.getAttribute('#fanAboLinks a', 'href')), t + ': nur Heimspiele');
  await s.gehe('events', '.ev-eintrag'); ok((await p.$$('.ev-eintrag')).length === 1 && !/Vereinsfeste/.test(await p.textContent('#evInhalt')) && !(await p.$('.st-buffet')), t + ': Events nur Heimspiele');
  await p.evaluate(() => { localStorage.setItem('usce.neu.gesehen', '0.9.61'); localStorage.removeItem('usce.neu.erst'); }); await s.gehe('updates', '#updatesInhalt .karte'); ok((await p.$$('.neu-liste li')).length === 3 && !(await p.$('[data-neu-anleitung]')), t + ': Updates nur für Fans');
  await p.evaluate(() => { location.hash = '#fanshop'; }); await p.waitForTimeout(100); ok(!(await p.$('.fs-artikel')), t + ': Fanshop erst nach Freigabe');
  // Profil: wem ich folge, weiteren Code einlösen (Bild mit echtem QR-Code, ungültiger Text, Link)
  await s.gehe('profil', '.fan-folge li'); ok((await p.textContent('.fan-folge')).includes('U18') && !(await p.$('[data-entfolgen]')), t + ': folgt Sepp'); await p.waitForSelector('#fanBildDatei', { state: 'attached' });
  await p.click('#fanScan'); await p.waitForSelector('.fan-scan[open]'); await p.waitForTimeout(300); ok(await passt(p), t + ': Scanner passt'); await bild('10-scan');
  await p.fill('.fan-scan [name=link]', 'https://example.org/'); await p.click('.fan-scan [type=submit]'); ok(/kein Fan-Code/.test(await p.textContent('[data-scan=status]')), t + ': fremder Link abgelehnt');
  const qr = await p.evaluate(async (c) => { const q = (await qrLaden())(0, 'M'); q.addData('https://uscevolleyball.github.io/usce-app/#fan=' + c); q.make(); const n = q.getModuleCount(), z = 8, k = document.createElement('canvas'); k.width = k.height = (n + 8) * z; const x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, k.height); x.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((j + 4) * z, (i + 4) * z, z, z); return k.toDataURL('image/png').split(',')[1]; }, CODE2);
  await p.setInputFiles('#fanScanBild', { name: 'qr.png', mimeType: 'image/png', buffer: Buffer.from(qr, 'base64') }); await p.waitForFunction(() => /Mia folgen/.test((document.querySelector('.fan-scan h2') || {}).textContent || ''));
  ok((await p.textContent('.fan-scan')).includes('2LLD'), t + ': QR-Code im Bild gelesen'); await bild('11-folgen'); await p.click('.fan-scan [type=submit]'); await p.waitForSelector('[data-entfolgen]'); a = aufrufe.find((x) => x.aktion === 'fanFolgen');
  ok(a.code === CODE2 && (await p.$$('.fan-folge li')).length === 2 && !(await p.$('.fan-folge i')) && /folgst jetzt/.test(await p.textContent('#fanFolgeMeldung')), t + ': folgt zwei Personen'); await bild('12-profil');
  await s.gehe('spieltage', '.st-eintrag'); ok((await p.$$('.st-eintrag')).length === 3, t + ': Kalender mit beiden Kadern'); await s.gehe('profil', '[data-entfolgen]'); await p.click('[data-entfolgen]'); await p.waitForFunction(() => document.querySelectorAll('.fan-folge li').length === 1); ok(aufrufe.some((x) => x.aktion === 'fanEntfolgen' && x.id === 'f2'), t + ': entfolgt');
  await p.evaluate((c) => { location.href = './?y=1#fan=' + c; }, CODE2); await p.waitForFunction(() => /Mia folgen/.test((document.querySelector('.fan-scan h2') || {}).textContent || '')); ok(!(await p.evaluate(() => location.hash)).includes('fan='), t + ': Link bei angemeldetem Fan'); await p.click('.fan-scan [type=button]'); await p.waitForSelector('#fanBildDatei', { state: 'attached' });
  await p.waitForTimeout(900); const fremd = aufrufe.filter((x) => !/^(ich|fan|fanPruefen|fanEinloesen|fanKader|fanFolgen|fanEntfolgen|kalenderAbo|instagram|instaBild|uebergabe|profilBild)$/.test(x.aktion)).map((x) => x.aktion); ok(!fremd.length, t + ': keine fremden Anfragen ' + fremd);
  const foto = path.join(ROOT, 'icons/icon-192.png'); await p.setInputFiles('#fanBildDatei', foto); ok(/Zustimmung/.test(await p.textContent('#fanBild .meldung')) && !aufrufe.some((x) => x.aktion === 'profilBild'), t + ': Foto nur mit Zustimmung');
  await p.check('#fanBildJa'); await p.setInputFiles('#fanBildDatei', foto); await p.click('.zu-dialog [data-zu=ja]'); await p.waitForSelector('#fanBild .ava img'); a = aufrufe.find((x) => x.aktion === 'profilBild'); ok(a.zustimmung === true && /^data:image\/jpeg/.test(a.bild) && await passt(p), t + ': Fan-Foto gesendet'); await p.$eval('#fanBild', (x) => x.scrollIntoView({ block: 'center' })); await bild('9-fanfoto');
  await p.click('#fanBildWeg'); await p.waitForFunction(() => !document.querySelector('#fanBild .ava img')); ok(aufrufe.some((x) => x.aktion === 'profilBild' && x.entfernen), t + ': Fan-Foto entfernt');
  await p.click('.fan-konto summary'); await p.click('#formFanWeg button'); await p.waitForSelector('#ansichtLogin:not([hidden])'); ok(!(await p.evaluate(() => localStorage.getItem('usce.token'))), t + ': Austritt meldet ab');
  ok(!s.fehler.length, t + ': keine Skriptfehler (Fan) ' + s.fehler.join('|')); await s.ctx.close();
  // Mitglied
  s = await seite(browser, opt, dunkel, M, '#start'); p = s.page; await p.waitForSelector('.news-insta img:not([hidden])'); ok(await p.$eval('.news-insta img', (i) => i.clientWidth >= i.closest('.karte').clientWidth - 40), t + ': Beitrag in den News'); await bild('6-news'); ok(!(await p.$('#fanKarte')), t + ': Fan-Karte nicht mehr auf der Startseite');
  await s.gehe('profil', '.fan-kopf .ava img'); ok((await p.$$('.fan-kopf')).length === 2 && (await p.$$eval('.fan-name', (l) => l.map((x) => x.textContent).join())) === 'Oma,Opa <u>' && !(await p.$('#fanListeKnopf')), t + ': Fans mit Bild und Name im Profil');
  await p.click('#fanNeu'); await p.waitForSelector('#fanQr svg'); await p.click('.fan-offen summary'); await p.click('[data-fan-kopf=F0001]'); await p.$eval('#fanKarte', (x) => x.scrollIntoView()); ok(await passt(p), t + ': Fan-Karte passt'); await bild('7-qr'); await p.$eval('.fan-koepfe', (x) => x.scrollIntoView({ block: 'center' })); await bild('8-liste');
  ok((await p.$$eval('.fan-liste button', (l) => l.map((x) => x.dataset.art).join())) === 'sperren,zurueckziehen', t + ': Mitglied sperrt und zieht zurück'); await p.click('[data-art=sperren]'); await p.waitForFunction(() => /gesperrt/.test(document.querySelector('#fanMeldung').textContent)); a = aufrufe.find((x) => x.aktion === 'fanStatus'); ok(a.id === 'F0001' && a.art === 'sperren', t + ': Sperren gesendet');
  await p.evaluate((c) => { location.href = './?x=1#fan=' + c; }, CODE); await p.waitForSelector('#knopfFanZurueck'); await p.click('#knopfFanZurueck'); await p.waitForSelector('#startNews'); ok(true, t + ': angemeldet → zurück zur App');
  ok(!s.fehler.length, t + ': keine Skriptfehler (Mitglied) ' + s.fehler.join('|')); await s.ctx.close();
  // Obmann
  s = await seite(browser, opt, dunkel, OB, '#instagram'); p = s.page; await p.waitForSelector('#instaEinrichtung .karte'); ok(/noch nicht eingerichtet/.test(await p.textContent('#instaEinrichtung')), t + ': Hinweis auf Einrichtung');
  await s.gehe('start', '#fanListeKnopf'); await p.click('#fanListeKnopf'); await p.waitForSelector('.fan-liste li'); ok((await p.$$eval('.fan-liste button', (l) => l.map((x) => x.dataset.art).join())) === 'sperren,loeschen,zurueckziehen,entsperren,loeschen' && !(await p.$('.fan-liste u')), t + ': Obmann verwaltet alle');
  ok(!s.fehler.length, t + ': keine Skriptfehler (Obmann) ' + s.fehler.join('|')); await s.ctx.close();
}
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [n, o] of [['iphone', IP], ['klein', KLEIN], ['pc', PC]]) for (const d of [true, false]) { const name = n + (d ? '-dunkel' : '-hell'); if (!nur || nur === name) await variante(browser, name, o, d); }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
