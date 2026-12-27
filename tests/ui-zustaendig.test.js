// Aufruf: node tests/ui-zustaendig.test.js . /tmp/shots  (braucht Playwright)
// 0.9.119: Menü › Benachrichtigungen – welcher Obmann bekommt die Nachrichten zu Bestätigungen?
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8793);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = 'basti@example.org', P = 'philipp@example.org';

async function seite(browser, rollen, breite, alt) {
  const ben = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: B, rollen, kader: [], hatTrainerdatei: true };
  const ctx = await browser.newContext({ viewport: { width: breite, height: 800 }, deviceScaleFactor: 2, serviceWorkers: 'block' }), page = await ctx.newPage();
  const fehler = [], anfragen = [], stand = { nachwuchs: [P], erwachsen: [P], mixed: [B] }, name = { nachwuchs: 'Nachwuchs', erwachsen: 'Damen', mixed: 'Mixed, Hobby' };
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.addInitScript((b) => { const s = { 'usce.token': 'T'.repeat(64), 'usce.benutzer': b, 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9' }; Object.keys(s).forEach((k) => localStorage.setItem(k, s[k])); }, JSON.stringify(ben));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}',firebase:null,vapidKey:''};` }));
  await page.route(API, (r) => {
    const a = JSON.parse(r.request().postData()); let x = { ok: true, termine: [], sperren: [], ferien: [] };
    if (a.aktion === 'ich') x = { ok: true, benutzer: ben };
    if (a.aktion === 'zustaendig') {
      anfragen.push(a);
      if (a.bereich) stand[a.bereich] = a.mails;
      x = alt ? { ok: false, fehler: 'AKTION', text: 'Unbekannte Aktion' } : { ok: true, obleute: [{ email: P, name: 'Bammer Philipp' }, { email: B, name: 'Ibertsberger Sebastian' }], bereiche: Object.keys(stand).map((k) => ({ id: k, name: name[k], mails: stand[k] })) };
    }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
  });
  await page.goto('http://localhost:8793/'); await page.waitForSelector('#navi:not([hidden])');
  await page.click('#menueKnopf'); await page.click('#menuePush summary'); await page.waitForSelector('#pushInhalt p'); await page.waitForTimeout(400);
  return { ctx, page, fehler, anfragen };
}
const chip = (bereich, mail) => `.chip[data-bereich="${bereich}"][data-mail="${mail}"]`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const breite of [360, 1100]) {
    const s = await seite(browser, ['obmann', 'trainer'], breite), p = s.page;
    const an = () => p.$$eval('#pushZustaendig .chip.aktiv', (l) => l.map((x) => x.dataset.bereich + ':' + x.textContent).join(','));
    ok(await an() === 'nachwuchs:Philipp,erwachsen:Philipp,mixed:Sebastian', breite + ': Aufteilung angezeigt ' + await an());
    ok(await p.evaluate(() => { const z = document.getElementById('pushZustaendig'); return z.scrollWidth <= z.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; }), breite + ': nichts ragt hinaus');
    await p.locator('#pushZustaendig').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/zustaendig-${breite}.png` });
    await p.click(chip('mixed', B));
    ok((await p.textContent('#zustMeldung')).includes('Mindestens eine Person') && s.anfragen.length === 1, breite + ': letzte Person bleibt, nichts gesendet');
    await p.click(chip('nachwuchs', B)); await p.waitForFunction(() => document.getElementById('zustMeldung').textContent === 'Gespeichert.');
    ok(await an() === 'nachwuchs:Philipp,nachwuchs:Sebastian,erwachsen:Philipp,mixed:Sebastian', breite + ': Vertretung dazu ' + await an());
    ok(JSON.stringify(s.anfragen[1].mails) === JSON.stringify([P, B]), breite + ': beide Adressen gesendet');
    ok(!s.fehler.length, breite + ': keine Skriptfehler ' + s.fehler); await s.ctx.close();
  }
  let s = await seite(browser, ['trainer'], 360);
  ok(!s.anfragen.length && !(await s.page.$('#pushZustaendig .chip')), 'Trainer:in sieht nichts davon'); await s.ctx.close();
  s = await seite(browser, ['obmann'], 360, true);
  ok(!(await s.page.$('#pushZustaendig .chip')) && !s.fehler.length, 'altes Backend: Block fehlt einfach'); await s.ctx.close();
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exitCode = 1; srv.close(); });
