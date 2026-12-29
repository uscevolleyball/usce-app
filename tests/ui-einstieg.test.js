// Aufruf: node tests/ui-einstieg.test.js . /tmp/shots  (0.9.139: Neue in der App unter News, Ansicht Obmann)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8893;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const tag = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const P = (name, kader, trainer) => ({ name, kader, trainer: !!trainer });
const HEUTE = [P('Anna Muster', ['1LL Mixed']), P('Ben Beispiel', ['2LL Mixed']), P('Clara Probe', ['Minivolleys']), P('David Test', ['Minivolleys']), P('Eva <b>Exempel', ['1LL Mixed', 'Hobby Mixed']), P('Finn Vorlage', []), P('Greta Muster', ['Kleinfeld'], true), P('Hanna Probe', ['Minivolleys'])];
const NEWS = [{ id: 'EN|1', art: 'einstieg', titel: '8 Personen neu in der App', datum: tag(0), text: 'x', leute: HEUTE, link: '#mitglieder' },
  { id: 'EN|2', art: 'einstieg', titel: 'Neu in der App: Ida Beispiel', datum: tag(-1), text: 'U14', leute: [P('Ida Beispiel', ['U14'])], link: '#mitglieder' }, { id: '3', art: 'info', titel: 'Info alle', fuer: 'Alle' }];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt, thema] of [['klein', { ...devices['iPhone SE'], viewport: { width: 360, height: 640 } }, 'hell'], ['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel']]) {
    const U = { name: 'Muster Max', vorname: 'Max', email: 'max@example.org', rollen: ['obmann', 'trainer'], kader: [], spielt: [], wer: 'kind' };
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', reducedMotion: 'reduce' }), page = await ctx.newPage(), fehler = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); }, { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann',
      'usce.obmannBereich': 'damen', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify(a.aktion === 'ich' ? { ok: true, benutzer: U } : a.aktion === 'news' ? { ok: true, news: NEWS, darfBearbeiten: true, aufgaben: [], aufgabenJe: { damen: [], mixed: [] }, kaderListe: [] }
      : a.aktion === 'termine' ? { ok: true, von: tag(0), bis: tag(42), termine: [], rueckblick: [], kaderListe: [], anfragen: [], sperren: [], ferien: [] } : { ok: true }) }); });
    await page.goto(`http://localhost:${PORT}/#start`); await page.waitForSelector('.news-einstieg');
    const e = page.locator('.news-einstieg'), t = async (i) => (await e.nth(i).innerText()).replace(/\s+/g, ' ');
    ok(await e.count() === 2 && /^📲 8 Personen neu in der App/.test(await t(0)) && /3 weitere anzeigen/.test(await t(0)), name + ': ein Eintrag je Tag, ' + await t(0));
    ok(/Neu in der App .*Ida Beispiel U14/.test(await t(1)), name + ': einzelne Person, ' + await t(1));
    ok(/Eva <b>Exempel/.test(await t(0)), name + ': Namen werden entschärft');
    await page.locator('.karte-news').scrollIntoViewIfNeeded(); await page.evaluate(() => { const r = document.querySelector('.karte-news').getBoundingClientRect(); scrollBy(0, r.top - 220); }); await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/einstieg-${name}-zu.png` });
    const s = page.locator('.news-mehr summary'); ok((await s.boundingBox()).height >= 40, name + ': Zeile zum Aufklappen groß genug');
    await s.click(); ok(/Finn Vorlage noch ohne Kader.*Greta Muster Trainer:in · Kleinfeld.*Hanna Probe/.test(await t(0)), name + ': aufgeklappt alle Namen');
    await page.screenshot({ path: `${OUT}/einstieg-${name}-auf.png` });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ': nichts ragt hinaus');
    await page.evaluate(() => { bereichOeffnen('mixed'); }); await page.waitForFunction(() => /^\D*4 Personen/.test((document.querySelector('.news-einstieg') || {}).innerText || ''));
    ok(await e.count() === 1 && !/Clara|Greta/.test(await t(0)) && /Finn/.test(await t(0)), name + ': Bereich Mixed nur eigene Leute und ohne Kader, ' + await t(0));
    ok(!fehler.length, name + ': keine Fehler ' + fehler.join());
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
