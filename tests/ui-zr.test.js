// Aufruf: node tests/ui-zr.test.js . /tmp/shots  (0.9.58: Instagram-Nachrichten, Karussell ohne Überschneiden, Anwesenheit mit vollem Balken und Kaderwechsel ohne Anfrage)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8863;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const ICH = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true, shop: true };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const BILD = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><rect width="1080" height="1350" fill="#234"/><text x="60" y="150" font-size="140" fill="#fff">2. LANDESLIGA</text><circle cx="540" cy="760" r="300" fill="#d5ae49"/></svg>').toString('base64');
const TEXT = '2. Landesliga\n\nErfolgreicher Spieltag für unsere zweite Landesliga! Gegen zwei starke Gegner konnten wir uns mit 3:0 und 3:1 durchsetzen. Danke an alle, die uns in der Halle angefeuert haben, und an das Buffet-Team.\n\nWeiter geht es im Jänner mit @usc_test.\n.\n#usceugendorf #volleyball';
const news = [1, 2].map((n) => ({ id: 'IG|' + n, art: 'insta', titel: 'Neu auf Instagram', datum: iso(-n), text: n === 1 ? TEXT : 'Kurzer Beitrag', url: 'https://www.instagram.com/p/' + n + '/', link: '#instagram', insta: '1790000000000000' + n, sortierung: '' }))
  .concat({ id: 'N1', art: 'info', titel: 'Halle gesperrt', datum: iso(1), text: 'Bitte beachten' });
const KADER = ['Anfänger', 'Hobby Kids', 'Hobby Kraiwiesn', 'KF+', 'Kleinfeld', 'U12', 'U13', 'U14', 'U16 T1', 'U18 T2'];
const kaderDaten = (k, nr) => {
  const n = 36, termine = Array.from({ length: n }, (_, i) => ['tr', iso(-(n - i) * 2), '18:00', k + '-Training']), leer = k === 'Hobby Kraiwiesn';
  return { trainings: n, turniere: 0, letztesTraining: iso(-2), letztesTurnier: '', termine, personen: Array.from({ length: 25 }, (_, p) => {
    const v = leer ? [] : [[0, 1, 'Krank: Fieber', 0], [1, 2, 'Schule / Arbeit', 1]].concat(Array.from({ length: 20 - (p % 9) }, (_, i) => [i + 2, 0, '', 0])), tr = [0, 0, 0, 0];
    v.forEach((x) => tr[x[1]]++); tr[3] = n - v.length;
    return { name: p === 0 ? 'Maximiliane Oberhuber-Unterberger' : `Person${p} ${k} ${nr}`, tr, tu: [0, 0, 0, 0], ohneListe: false, kopf: null, ab: 0, v };
  }) };
};
const ALLE = Object.fromEntries(KADER.map((k, i) => [k, kaderDaten(k, i)]));
(async () => {
  const browser = await chromium.launch();
  for (const [name, opt, thema] of [['promax', { ...devices['iPhone 14 Pro Max'], viewport: { width: 440, height: 860 } }, 'dunkel'], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']]) {
    for (const server of name === 'promax' ? ['neu', 'alt'] : ['neu']) {
      const t = `${name}/${server}`, ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), aufrufe = [], fehler = [];
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      const page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message));
      await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); aufrufe.push(a);
        const liste = { ok: true, stand: new Date().toISOString(), seit: '2026-09-01', kaderListe: KADER.map((k) => ({ name: k, anzahl: 25, pflicht: k === 'U14' })) };
        const antw = { ich: { ok: true, benutzer: ICH }, news: { ok: true, news }, instaBild: { ok: true, id: a.id, bild: BILD },
          anwesenheit: a.alle && server === 'neu' ? Object.assign({ alle: ALLE }, liste) : a.kader ? Object.assign({ kader: a.kader }, liste, ALLE[a.kader]) : liste };
        if (a.aktion === 'anwesenheit') await new Promise((w) => setTimeout(w, 500));
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw[a.aktion] || { ok: true, news: [], liste: [], personen: [], bilder: {}, termine: [], rueckblick: [], events: [], live: [], kaderListe: [] }) }).catch(() => {});
      });
      if (server === 'neu') {
        await page.goto(URL0 + '#start'); await page.waitForSelector('.news-insta .insta-bild:not([hidden])');
        const m = await page.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), k = q('.karte-news'), b = q('.news-insta .insta-bild'), x = q('.news-insta .insta-text'); return { rand: Math.abs(b.left - k.left) + Math.abs(b.right - k.right), hoch: b.height / b.width, unter: x.top >= b.bottom - 1, blase: (() => { const r = q('.news-insta .insta-rahmen'); return Math.abs(b.left - r.left) + Math.abs(b.right - r.right) <= 3 && x.bottom <= r.bottom && b.top >= r.top; })(), breit: document.documentElement.scrollWidth <= innerWidth }; });
        ok(m.rand <= 40 && m.blase && m.unter && m.breit && (name === 'pc' || Math.abs(m.hoch - 1.25) < 0.02), `${t}: eine Blase um Bild und Text, Bild unbeschnitten ${JSON.stringify(m)}`);
        ok(await page.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), r = q('.news-insta .insta-rahmen'), z = q('.news-insta .insta-klein'), k = q('.karte-news'); return z.left < r.left && z.top < r.top && z.right > r.left && z.bottom > r.top && z.left >= k.left; }), `${t}: Zeichen oben im Eck der Blase`);
        ok(await page.evaluate(() => { const [a, b] = Array.from(document.querySelectorAll('.news-insta .insta-rahmen'), (e) => e.getBoundingClientRect()); return b.top - a.bottom >= 20 && b.top - a.bottom <= 50; }), `${t}: eine Zeile Abstand zur nächsten Blase`);
        ok(await page.textContent('.news-insta .insta-titel') === '2. Landesliga' && (await page.$$('.news-insta details p')).length === 3 && await page.textContent('.news-insta .insta-tags') === '#usceugendorf #volleyball', `${t}: Überschrift, Absätze und Hashtags gegliedert`);
        ok(!/📸/.test(await page.textContent('.karte-news')) && await page.isVisible('.news-insta .insta-klein svg'), `${t}: Instagram-Zeichen statt Kamera`);
        await page.click('.news-insta summary'); ok(await page.isVisible('.news-insta details p'), `${t}: langer Text klappt auf`);
        await page.$eval('.karte-news', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/zr-${name}-news.png` });
        await page.$eval('.news-insta .insta-text', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 330)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/zr-${name}-text.png` });
        // Karussell: Nachbarkarten überschneiden sich an keiner Stelle
        const navi = await page.$$('#navi a'), a = await navi[0].boundingBox(), z = await navi[navi.length - 1].boundingBox(), y = a.y + 25; let schlecht = 0;
        await page.mouse.move(a.x + a.width / 2, y); await page.mouse.down(); await page.waitForTimeout(700);
        for (let i = 0; i <= 24; i++) {
          await page.mouse.move(a.x + a.width / 2 + (z.x - a.x) * i / 24, y); await page.waitForTimeout(30);
          schlecht = Math.max(schlecht, await page.$$eval('.stapel-karussell .sk-karte', (l) => { const r = l.filter((e) => e.style.visibility !== 'hidden').map((e) => e.getBoundingClientRect()); let u = 0; for (let j = 1; j < r.length; j++) u = Math.max(u, r[j - 1].right - r[j].left); return u; }));
          if (i === 3) await page.screenshot({ path: `${OUT}/zr-${name}-karussell.png` });
        }
        ok(schlecht <= 0, `${t}: Karten überschneiden sich nie (${schlecht.toFixed(1)} px)`);
        await page.mouse.move(a.x + a.width / 2, 200); await page.mouse.up(); await page.waitForTimeout(400);
      }
      await page.goto(URL0 + '#anwesenheit'); await page.reload(); await page.waitForSelector('[data-anw-kader="U14"]');
      ok(/Bitte einen Kader wählen/.test(await page.textContent('#anwErgebnis')), `${t}: erst Kader wählen`);
      const vorher = aufrufe.filter((x) => x.aktion === 'anwesenheit').length;
      const ms = await page.evaluate(() => { const k = document.querySelector('[data-anw-kader="U14"]'), t0 = performance.now(); k.click(); return [performance.now() - t0, k.classList.contains('aktiv'), !!document.querySelector('.anw-balken')]; });
      ok(ms[1] && (server === 'alt' || (ms[2] && ms[0] < 200)), `${t}: Tipp sofort sichtbar${server === 'neu' ? ', Auswertung in ' + Math.round(ms[0]) + ' ms' : ''}`);
      if (server === 'alt') { await page.click('[data-anw-kader="U12"]'); await page.waitForSelector('.anw-balken'); await page.waitForTimeout(700); }   // zwei schnelle Tipps: der letzte gilt
      const soll = server === 'alt' ? 'U12' : 'U14'; ok(new RegExp(soll + ' ').test(await page.textContent('.anw-liste')) && await page.$eval('.chip.aktiv', (e) => e.dataset.anwKader) === soll, `${t}: Kader ${soll} angezeigt`);
      if (server === 'neu') {
        for (const k of KADER) await page.click(`[data-anw-kader="${k}"]`); await page.click('[data-anw-kader="U14"]');
        ok(aufrufe.filter((x) => x.aktion === 'anwesenheit').length === vorher, `${t}: elfmal gewechselt ohne Anfrage`);
        await page.click('[data-anw-kader="Hobby Kraiwiesn"]'); ok(/noch keine Zu- oder Absage/.test(await page.textContent('#anwErgebnis')) && !/0 %/.test(await page.textContent('#anwErgebnis')), `${t}: ohne Antworten keine 0 %`);
        await page.click('[data-anw-kader="U14"]');
      }
      const z = await page.$$eval('.anw-zeile', (l) => l.map((e) => { const b = e.querySelector('.anw-balken').getBoundingClientRect(), n = e.querySelector('.anw-name'), r = e.getBoundingClientRect(); return { rechts: Math.round(r.right - b.right), b: Math.round(b.width), ganz: n.scrollWidth <= n.clientWidth + 1, text: e.innerText }; }));
      ok(z.every((x) => x.rechts === 0 && x.b === z[0].b && x.ganz && !/krank/i.test(x.text)), `${t}: Balken überall gleich lang bis zum Rand, Name ganz, keine Abwesenheiten zugeklappt ${JSON.stringify(z[0])}`);
      await page.click('.anw-zeile .anw-name'); ok(/1× krank · 1× abgesagt/.test(await page.textContent('.anw-verlauf')) && (await page.$$('.anw-verlauf li')).length === (server === 'neu' ? 36 : 36), `${t}: aufgeklappt mit Abwesenheiten`);
      await page.$eval('.anw-liste', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 230)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/zr-${name}-anw.png` });
      if (opt.hasTouch && server === 'neu') {   // leicht verrutschter Tipp zählt als Tipp, nicht als Blättern
        const k = await page.$('[data-anw-kader="KF+"]'); await k.scrollIntoViewIfNeeded(); await page.$eval('#anwKader', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 230)); await page.waitForTimeout(150);
        const b = await k.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 14, y + 1, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100);
        ok(await page.$eval('.chip.aktiv', (e) => e.dataset.anwKader) === 'KF+', `${t}: verrutschter Tipp wählt trotzdem`);
      }
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: nicht zu breit`); ok(!fehler.length, `${t}: keine JS-Fehler ${fehler.join(' | ')}`);
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
