// Aufruf: node tests/ui-p.test.js . /tmp/shots  (0.9.15: Profilbild, Spitzname, Köpfe)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8776);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Huber Sepp', vorname: 'Sepp', email: 's@x.at', rollen: ['spieler'], kader: [], spielt: ['U13'] };
let bild = '', spitz = '';
const PIX = 'data:image/png;base64,' + require('fs').readFileSync(path.join(ROOT, 'icons/icon-192.png')).toString('base64');
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'] };
const koepfe = () => [{ k: 'a'.repeat(24), n: spitz || 'Sepp', a: 'zu' }, { k: 'b'.repeat(24), n: 'Lena', a: 'zu' }, { k: 'c'.repeat(24), n: 'Maximilian-Alexander', a: 'zu' }, { k: 'd'.repeat(24), n: 'Mia', a: 'ab' }];
const termine = () => Object.assign({}, basis, { spieler: true, auswahl: { spielt: ['U13'] }, rueckblick: [], termine: [{ id: 'a1', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'U13 Training', kader: 'U13', ort: 'VS Eugendorf', halle: 'VSE', haupt: 'Bammer Philipp',
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [{ funktion: 'Haupttrainer:in', name: 'Bammer Philipp' }], kannZusagen: true, meineAntwort: 'zu',
  zusagen: { zu: ['Huber Sepp', 'Lang Lena', 'X'], ab: ['Moser Mia'], koepfe: koepfe() } }] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    bild = ''; spitz = '';
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'profilBild') bild = a.entfernen ? '' : a.bild;
      if (a.aktion === 'spitzname') spitz = a.spitzname;
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(), news: { ok: true, news: [] }, team: { ok: true, gruppen: [] },
        profil: { ok: true, name: B.name, email: B.email, mitglied: false, rollen: B.rollen, spielt: B.spielt, vorname: 'Sepp', nachname: 'Huber', kader: ['U13'], personKey: 'a'.repeat(24), bild, spitzname: spitz, weitere: [] },
        profilBild: a.zustimmung || a.entfernen ? { ok: true, bild: a.bild || '', text: a.entfernen ? 'Profilbild entfernt.' : 'Profilbild gespeichert.' } : { ok: false, text: 'Zustimmung fehlt' },
        bildZustimmung: { ok: true, text: 'Zustimmung gespeichert.' }, spitzname: { ok: true, text: 'Spitzname gespeichert.' },
        bilder: { ok: true, bilder: bild ? { ['a'.repeat(24)]: bild } : {} } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8776/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); }, B);
    await page.goto('http://localhost:8776/#profil'); await page.reload();
    await page.waitForSelector('#profilBildKarte');
    await page.setInputFiles('#pbDatei', path.join(ROOT, 'icons/icon-192.png'));
    await page.waitForTimeout(400);
    ok(/Zustimmung/.test(await page.textContent('#pbMeldung')) && !aufrufe.some(a => a.aktion === 'profilBild'), name + ': ohne Zustimmung kein Upload');
    await page.check('#pbZustimmung');
    await page.setInputFiles('#pbDatei', path.join(ROOT, 'icons/icon-192.png')); await page.click('.zu-dialog [data-zu=ja]');
    await page.waitForFunction(() => /gespeichert/.test(document.getElementById('pbMeldung')?.textContent || ''), null, { timeout: 6000 });
    const up = aufrufe.find(a => a.aktion === 'profilBild');
    ok(up && /^data:image\/jpeg;base64,/.test(up.bild) && up.bild.length < 120000, name + ': verkleinertes JPEG hochgeladen (' + (up && up.bild.length) + ' Zeichen)');
    await page.waitForSelector('#profilBildKarte .ava-gross img', { timeout: 6000 });
    ok(true, name + ': Bild im Profil');
    await page.fill('#pbSpitzForm input[name=spitzname]', 'Seppi');
    await page.click('#pbSpitzForm button[type=submit]');
    await page.waitForTimeout(500);
    ok(aufrufe.some(a => a.aktion === 'spitzname' && a.spitzname === 'Seppi'), name + ': Spitzname gespeichert');
    await page.screenshot({ path: path.join(OUT, name + '-profilbild.png'), fullPage: true });
    await page.goto('http://localhost:8776/#termine/a1'); await page.waitForSelector('.td .koepfe');
    await page.waitForSelector('.td .ava[data-pk="' + 'a'.repeat(24) + '"] img', { timeout: 6000 });
    ok(await page.$$eval('.td [data-zone] .pkopf', l => l.length) === 4 && await page.$$eval('.td .pkopf-ab', l => l.length) === 1, name + ': 3 Zusagen + 1 Absage als Köpfe');
    ok(/Seppi/.test(await page.textContent('.td [data-zone=zu] .koepfe')), name + ': Spitzname unter dem Bild');
    ok(await page.$eval('.td .koepfe', d => d.scrollWidth <= d.clientWidth + 1), name + ': lange Namen laufen nicht über');
    await page.screenshot({ path: path.join(OUT, name + '-koepfe.png'), fullPage: true });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': kein seitliches Scrollen');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
