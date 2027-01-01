// Aufruf: node tests/ui-zzb.test.js . /tmp/shots  (0.9.82: Instagram-Storys – Kreis ganz oben, Vollbild, blättern, anhalten, gesehen, abgelaufen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8893;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const ICH = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true };
const FAN = { name: 'Oma', vorname: 'Oma', email: 'fan@x.at', rollen: ['fan'], fan: { id: 'F1' }, kader: [], spielt: [] };
const bild = (t, f) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="${f}"/><circle cx="540" cy="1050" r="330" fill="#d5ae49"/><text x="540" y="520" font-size="150" font-weight="bold" font-family="sans-serif" fill="#fff" text-anchor="middle">${t}</text></svg>`).toString('base64');
const vor = (std) => new Date(Date.now() - std * 3600000).toISOString(), link = (n) => 'https://www.instagram.com/stories/usc_eugendorf_volleyball/' + n;
const STORYS = [{ id: '1', zeit: vor(7), art: 'Bild', text: '', link: link(1), bild: true }, { id: '2', zeit: vor(3), art: 'Video', text: '', link: link(2), bild: true }, { id: '3', zeit: vor(0.4), art: 'Video', text: '', link: link(3), bild: false }];
const POSTS = [1, 2].map((n) => ({ id: '9' + n, zeit: vor(n * 20), art: 'Bild', text: 'Beitrag ' + n, link: 'https://www.instagram.com/p/' + n + '/', bild: true }));
// alter Server (vor 0.9.82) schickt noch mehrere Beiträge mit Bild: trotzdem nur ein Hinweis
const NEWS = POSTS.map((p) => ({ id: 'IG|' + p.id, art: 'insta', titel: 'Neu auf Instagram', datum: p.zeit.slice(0, 10), text: p.text, url: p.link, link: '#instagram', insta: p.id })).concat({ id: 'N1', art: 'info', titel: 'Hallenputz', datum: vor(0).slice(0, 10), text: 'Bitte helfen' });
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['dunkel', { ...devices['iPhone 14 Pro'] }, 'dunkel', ICH, 'spieler'], ['klein-hell', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, 'hell', ICH, 'obmann'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel', ICH, 'trainer'], ['fan', { ...devices['iPhone 14 Pro'] }, 'hell', FAN, 'fan']].map(async ([t, opt, thema, wer, sicht]) => {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), aufrufe = [], fehler = [];
    let storys = STORYS;
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
      { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': sicht, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(wer), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
    const page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message));
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: wer }, instagram: { ok: true, beitraege: POSTS, storys }, news: { ok: true, news: NEWS }, instaBild: { ok: true, id: a.id, bild: a.id === '1' ? bild('MATCHDAY', '#1d4a27') : bild('SIEG 3:1', '#5a1d3a') }, fan: { ok: true, heute: vor(0).slice(0, 10), spieltage: [], lieblinge: [] } };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw[a.aktion] || { ok: true, news: [], liste: [], personen: [], bilder: {}, termine: [], rueckblick: [], events: [], live: [], kaderListe: [] }) }).catch(() => {});
    });
    await page.goto(URL0 + '#start'); await page.waitForSelector('.story-kreis.neu');
    ok(await page.evaluate(() => { const s = document.querySelector('.story-kreis').getBoundingClientRect(), k = document.querySelector('#seite .karte').getBoundingClientRect(), r = document.querySelector('.story-ring').getBoundingClientRect(); return s.bottom <= k.top && Math.abs(r.width - r.height) < 1 && s.left >= 0 && document.documentElement.scrollWidth <= innerWidth; }), t + ': Kreis rund und über allen Karten');
    await page.waitForSelector('.news-insta');
    ok((await page.$$('.news-insta')).length === 1 && !(await page.$('#seite .insta-blase, #seite .insta-bild')) && await page.getAttribute('.news-insta a', 'href') === '#instagram', t + ': Start zeigt keine Beiträge, nur einen Hinweis');
    ok(await page.evaluate((h) => instaNurHinweis([{ art: 'insta', datum: h[1] }]).length === 0 && instaNurHinweis([{ art: 'insta', datum: h[0] }, { art: 'info' }]).length === 2, [vor(48).slice(0, 10), vor(24 * 5).slice(0, 10)]), t + ': Hinweis nur 3 Tage');
    await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/zzb-${t}-start.png` });
    await page.click('.story-kreis'); await page.waitForSelector('.story-bild:not([hidden])');
    ok(await page.evaluate(() => { const d = document.querySelector('.story-dialog').getBoundingClientRect(); return d.left === 0 && d.top === 0 && d.width === innerWidth && d.height === innerHeight; }), t + ': öffnet im Vollbild');
    // 0.9.147: Safari zeigt den Fokusrahmen auch beim automatischen Fokus – auf den Tippflächen läge er mitten im Bild
    ok(await page.evaluate(() => document.activeElement.className === 'story-dialog' && getComputedStyle(document.activeElement).outlineStyle === 'none'), t + ': beim Öffnen kein Rahmen im Bild');
    ok(await page.textContent('.story-zeit') === 'vor 7 Std.' && await page.getAttribute('.story-unten a', 'href') === link(1) && await page.textContent('.story-unten a') === 'Auf Instagram ansehen', t + ': Zeit und Link');
    await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/zzb-${t}-story.png` });
    const { width: b, height: h } = page.viewportSize(), jetzt = () => page.$$eval('.story-balken i', (l) => l.map((x) => x.className || '-').join());
    // gedrückt halten hält an, blättert beim Loslassen nicht
    await page.mouse.move(b * 0.7, h / 2); await page.mouse.down(); await page.waitForTimeout(7000);
    ok(await jetzt() === 'jetzt,-,-' && await page.$('.story-dialog.steht'), t + ': gedrückt halten hält an ' + await jetzt());
    await page.mouse.up(); await page.waitForTimeout(150); ok(await jetzt() === 'jetzt,-,-' && !(await page.$('.story-dialog.steht')), t + ': Loslassen läuft weiter');
    await page.waitForFunction(() => document.querySelectorAll('.story-balken i')[1].className === 'jetzt', null, { timeout: 7000 }); ok(true, t + ': blättert von selbst weiter');
    ok(/Video auf Instagram/.test(await page.textContent('.story-unten a')) && await page.getAttribute('.story-unten a', 'href') === link(2), t + ': Video führt zu Instagram');
    await page.mouse.click(b * 0.1, h / 2); await page.waitForFunction(() => document.querySelectorAll('.story-balken i')[0].className === 'jetzt'); ok(true, t + ': links tippen geht zurück');
    await page.mouse.click(b * 0.8, h / 2); await page.waitForTimeout(100); await page.mouse.click(b * 0.8, h / 2); await page.waitForTimeout(100);
    ok(await jetzt() === 'fertig,fertig,jetzt' && /nur auf Instagram/.test(await page.textContent('.story-status')) && !aufrufe.some((a) => a.aktion === 'instaBild' && a.id === '3'), t + ': Story ohne Bild erklärt sich');
    await page.mouse.click(b * 0.8, h / 2); await page.waitForSelector('.story-dialog', { state: 'detached' });
    ok(await page.$('.story-kreis:not(.neu)') && await page.textContent('.story-name') === 'Story', t + ': nach der letzten zu, Ring grau');
    ok(aufrufe.filter((a) => a.aktion === 'instaBild' && a.id === '1').length === 1, t + ': Bild nur einmal geladen');
    await page.click('.story-kreis'); await page.click('.story-zu'); await page.waitForSelector('.story-dialog', { state: 'detached' }); ok(true, t + ': Schließen-Knopf');
    await page.focus('.story-kreis'); await page.keyboard.press('Enter'); await page.waitForSelector('.story-bild:not([hidden])');
    ok(!(await page.$('.story-seite:focus-visible')), t + ': auch mit der Tastatur geöffnet kein Rahmen im Bild'); await page.screenshot({ path: `${OUT}/zzb-${t}-tastatur.png` });
    await page.keyboard.press('Tab'); ok(await page.$('.story-zurueck:focus-visible'), t + ': Tab erreicht die Tippflächen weiter'); await page.click('.story-zu'); await page.waitForSelector('.story-dialog', { state: 'detached' });
    await page.click('.story-kreis'); await page.keyboard.press('Escape'); await page.waitForSelector('.story-dialog', { state: 'detached' }); ok(true, t + ': Escape schließt');
    for (const s of ['instagram']) { await page.evaluate((x) => { location.hash = '#' + x; }, s); await page.waitForFunction((x) => document.querySelector('#seite').dataset.seite === x && document.querySelector('.story-kreis'), s); ok(await page.$eval('#seite', (e) => e.firstElementChild.classList.contains('story-platz')), `${t}: Kreis oben in ${s}`); }
    // abgelaufen: verschwindet, auch wenn das Gerät noch die alte Liste hat
    storys = []; await page.evaluate((z) => { const k = 'usce.daten.storys', l = JSON.parse(localStorage.getItem(k)); l.forEach((x) => { x.zeit = z; }); localStorage.setItem(k, JSON.stringify(l)); }, vor(25));
    await page.goto(URL0 + '#start'); await page.reload(); await page.waitForSelector('.hallo'); await page.waitForTimeout(500);
    ok(!(await page.$('.story-kreis')) && await page.$eval('.story-platz', (e) => e.offsetHeight === 0), t + ': ohne Story keine Leiste');
    ok(!fehler.length, t + ': keine JS-Fehler ' + fehler.join()); await ctx.close();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
