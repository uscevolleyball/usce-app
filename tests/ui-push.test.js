// Aufruf: node tests/ui-push.test.js . /tmp/shots  (braucht Playwright)
// Benachrichtigungen: Menüzustände, Ein-/Ausschalten mit nachgebautem Firebase-SDK, Service-Worker-Anzeige
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8767);
const URL0 = 'http://localhost:8767/';
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const FB = "{apiKey:'k',authDomain:'usce-app.firebaseapp.com',projectId:'usce-app',messagingSenderId:'1',appId:'1:1:web:1'}";
const BEN = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'basti@example.org', rollen: ['obmann', 'trainer'], kader: [], hatTrainerdatei: true };
const FCM = 'fcm-TEST-' + 'x'.repeat(30);

async function seite(browser, opt, konfig, mitStub = true) {
  const ctx = await browser.newContext(opt);
  await ctx.grantPermissions(['notifications'], { origin: URL0.slice(0, -1) });
  await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  const anfragen = [];
  page.on('console', m => { if (m.type() === 'warning') console.log('KONSOLE', m.text()); });
  await page.addInitScript(([b]) => { localStorage.setItem('usce.token', 'T'.repeat(64)); localStorage.setItem('usce.benutzer', b); }, [JSON.stringify(BEN)]);
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}',${konfig}};` }));
  if (mitStub) {
    // Headless-Chromium verweigert Benachrichtigungen immer → Erlaubnis-Dialog nachbauen
    await page.addInitScript(() => {
      let erlaubnis = 'default';
      window.Notification = class { static get permission() { return erlaubnis; } static async requestPermission() { erlaubnis = 'granted'; return erlaubnis; } };
    });
    await ctx.route('**/vendor/firebase/firebase-app.js', r => r.fulfill({ contentType: 'text/javascript',
      body: 'export const getApps=()=>window.__apps||[];export const initializeApp=c=>{window.__fbKonfig=c;return (window.__apps=[{c}])[0];};' }));
    await ctx.route('**/vendor/firebase/firebase-messaging.js', r => r.fulfill({ contentType: 'text/javascript',
      body: `export const getMessaging=a=>({a});export async function getToken(m,o){window.__getToken={vapid:o.vapidKey,reg:!!(o.serviceWorkerRegistration&&o.serviceWorkerRegistration.pushManager)};return '${FCM}';}export async function deleteToken(){window.__geloescht=true;return true;}` }));
  }
  await page.route(API, r => {
    const a = JSON.parse(r.request().postData()); anfragen.push(a);
    const antw = { ich: { ok: true, benutzer: BEN }, pushAnmelden: { ok: true, aktiv: true, eingerichtet: true }, pushAbmelden: { ok: true },
      pushTest: { ok: true, text: 'Testnachricht an 1 Gerät geschickt.' }, abmelden: { ok: true } }[a.aktion] || { ok: true, termine: [], sperren: [], ferien: [] };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
  });
  await page.goto(URL0);
  await page.waitForSelector('#navi:not([hidden])');
  return { ctx, page, fehler, anfragen };
}
const pushOeffnen = async (page) => { await page.click('#menueKnopf'); await page.click('#menuePush summary'); await page.waitForSelector('#pushInhalt p'); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  // 1) Ohne Firebase-Werte: in Vorbereitung
  let s = await seite(browser, { viewport: { width: 400, height: 800 } }, "firebase:null,vapidKey:''");
  await pushOeffnen(s.page);
  ok((await s.page.textContent('#pushInhalt')).includes('in Vorbereitung') && !(await s.page.$('#pushEin')), 'ohne Konfiguration: in Vorbereitung, kein Knopf');
  await s.ctx.close();

  // 2) iPhone im Browser (nicht installiert): Hinweis Startbildschirm
  s = await seite(browser, { ...devices['iPhone 13'], serviceWorkers: 'block' }, `firebase:${FB},vapidKey:'VAPID'`);
  await pushOeffnen(s.page);
  ok((await s.page.textContent('#pushInhalt')).includes('Startbildschirm') && !(await s.page.$('#pushEin')), 'iPhone-Browser: erst auf den Startbildschirm');
  await s.ctx.close();

  // 3) Einschalten, testen, ausschalten
  s = await seite(browser, { viewport: { width: 400, height: 820 } }, `firebase:${FB},vapidKey:'VAPID'`);
  const p = s.page;
  await p.evaluate(() => navigator.serviceWorker.ready);
  await pushOeffnen(p);
  ok((await p.textContent('#pushInhalt')).includes('PRAE'), 'Obmann: Hinweis nennt auch PRAE');
  await p.screenshot({ path: `${OUT}/push-1-aus.png` });
  await p.click('#pushEin');
  await p.waitForSelector('#pushTest');
  const an = s.anfragen.find(a => a.aktion === 'pushAnmelden');
  ok(an && an.fcm === FCM && an.token === 'T'.repeat(64) && /Browser|App/.test(an.geraet), 'Gerät mit FCM-Token angemeldet');
  const gt = await p.evaluate(() => window.__getToken), kf = await p.evaluate(() => window.__fbKonfig);
  ok(gt.vapid === 'VAPID' && gt.reg && kf.projectId === 'usce-app', 'getToken mit VAPID-Schlüssel und eigenem Service Worker');
  ok(await p.evaluate(() => localStorage.getItem('usce.push')) === FCM, 'Token am Gerät gemerkt');
  await p.screenshot({ path: `${OUT}/push-2-an.png` });
  await p.click('#pushTest');
  await p.waitForFunction(() => document.getElementById('pushMeldung').textContent.includes('Testnachricht an 1'));
  ok(true, 'Testnachricht: Rückmeldung angezeigt');
  await p.click('#pushAus');
  await p.waitForSelector('#pushEin');
  ok(s.anfragen.some(a => a.aktion === 'pushAbmelden' && a.fcm === FCM) && await p.evaluate(() => window.__geloescht && !localStorage.getItem('usce.push')), 'Ausschalten meldet ab und löscht Token');

  // Abmelden aus der App meldet auch das Gerät ab (vor der Sitzung)
  await p.click('#pushEin'); await p.waitForSelector('#pushTest');
  s.anfragen.length = 0;
  await p.click('#knopfAbmelden');
  await p.waitForFunction(() => !document.getElementById('ansichtLogin').hidden);
  await p.waitForTimeout(300);
  ok(s.anfragen.map(a => a.aktion).join(',') === 'pushAbmelden,abmelden', 'Abmelden: erst Gerät, dann Sitzung (' + s.anfragen.map(a => a.aktion) + ')');
  ok(!s.fehler.length, 'keine Skriptfehler ' + s.fehler.join(' | '));
  await s.ctx.close();

  // 4) Echtes (mitgeliefertes) SDK lässt sich laden
  s = await seite(browser, { viewport: { width: 400, height: 800 } }, `firebase:${FB},vapidKey:'VAPID'`, false);
  const exp = await s.page.evaluate(async () => {
    const [a, m] = await Promise.all([import('./vendor/firebase/firebase-app.js'), import('./vendor/firebase/firebase-messaging.js')]);
    return [typeof a.initializeApp, typeof m.getToken, typeof m.deleteToken, await m.isSupported()];
  });
  ok(exp.join(',') === 'function,function,function,true', 'Firebase-SDK aus vendor/ lädt ohne fremde Server: ' + exp);
  await s.ctx.close();
  await browser.close(); srv.close();

  // 5) Service Worker: Push zeigt Nachricht, Tipp öffnet Seite
  const handler = {}, gezeigt = [], geoeffnet = [];
  const self = { location: { origin: 'https://x' }, registration: { scope: 'https://x/usce-app/', showNotification: (t, o) => { gezeigt.push([t, o]); return Promise.resolve(); } },
    clients: { matchAll: async () => [], openWindow: async u => geoeffnet.push(u), claim() {} }, skipWaiting() {},
    addEventListener: (n, f) => { handler[n] = f; } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), { self, caches: {}, fetch() {}, URL, Request: class {}, Promise, console });
  let warten;
  handler.push({ data: { json: () => ({ data: { titel: 'Training abgesagt: U18', text: 'Di 16.12., 17:00 – krank', url: './#termine', tag: 'termin-t2' }, from: '1' }) }, waitUntil: x => { warten = x; } });
  await warten;
  ok(gezeigt[0][0] === 'Training abgesagt: U18' && gezeigt[0][1].body.includes('krank') && gezeigt[0][1].tag === 'termin-t2', 'SW zeigt FCM-Datennachricht an');
  handler.push({ data: { json: () => { throw new Error('kein JSON'); }, text: () => 'roh' }, waitUntil: x => { warten = x; } });
  await warten;
  ok(gezeigt[1][0] === 'USC Eugendorf Volleyball' && gezeigt[1][1].body === 'roh', 'SW zeigt auch unlesbare Nachricht (iOS verlangt Anzeige)');
  let zu = false;
  handler.notificationclick({ notification: { close: () => { zu = true; }, data: gezeigt[0][1].data }, waitUntil: x => { warten = x; } });
  await warten;
  ok(zu && geoeffnet[0] === 'https://x/usce-app/#termine', 'Tipp öffnet die App auf der richtigen Seite');
})().catch(e => { console.error(e); process.exitCode = 1; srv.close(); });
