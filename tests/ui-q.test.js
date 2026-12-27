// Aufruf: node tests/ui-q.test.js . /tmp/shots  (0.9.16: Spieltage, Events, Live, Fahrgemeinschaft, Chat, Einfügen/Scan)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8777);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['trainer', 'spieler'], kader: [], spielt: ['U18'], hatTrainerdatei: true };
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U18'] };
let chat = [], fahrten = [], spieltage = [];
const termine = () => Object.assign({}, basis, { spieler: true, auswahl: { spielt: ['U18'] }, rueckblick: [], termine: [{ id: 'a1', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Bammer Philipp',
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [], kannZusagen: true, meineAntwort: '' }] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' ' + (e.stack||'').split('\n').slice(0,3).join(' | ')));
    const aufrufe = [];
    chat = []; fahrten = [];
    spieltage = [{ id: 'JK|' + iso(3), quelle: 'jk', datum: iso(3), kader: ['U18'], bezeichnung: 'Turnier', ort: 'MS Eugendorf', beginn: '', heim: true, live: { U18: 'https://youtu.be/x1' }, darfAendern: false, darfLive: true },
      { id: 'S0001', quelle: 'app', datum: iso(10), kader: ['U18'], bezeichnung: 'Landesliga', ort: 'Oberndorf Stadthalle', beginn: '10:00', heim: false, live: {}, darfAendern: true, darfLive: true, von: 'Bammer Philipp' }];
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'chatSenden') chat.push({ zeile: 3 + chat.length, zeit: new Date().toISOString(), name: 'Philipp', k: 'a'.repeat(24), text: a.text, meins: true, darfLoeschen: true });
      if (a.aktion === 'fahrtSpeichern') fahrten.push({ id: 'F0001', fahrer: 'Philipp', abfahrt: a.abfahrt.replace('T', ' '), hin: a.hin, rueck: a.rueck, plaetze: Number(a.plaetze), frei: Number(a.plaetze), treffpunkt: a.treffpunkt, text: a.text, mitfahrer: [], meine: true, binDabei: false });
      const antw = { ich: { ok: true, benutzer: B }, termine: termine(), news: { ok: true, news: [] }, trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } },
        spieltage: { ok: true, spieltage, darfEintragen: true, kaderWahl: ['U18'], auswahl: { kader: ['U18'], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: ['VS Eugendorf', 'MS Eugendorf', 'Oberndorf Stadthalle'] },
        spieltagSpeichern: { ok: true, text: 'Spieltag gespeichert.' }, livestream: { ok: true, text: 'Livestream gespeichert.' },
        events: { ok: true, heute: iso(0), events: [{ art: 'heimspiel', datum: iso(3), titel: 'Heimspiel U18', ort: 'MS Eugendorf', live: { U18: 'https://youtu.be/x1' }, termin: 'T|' + iso(3) + '|U18' },
          { art: 'veranstaltung', datum: iso(8), titel: 'Weihnachtsfeier', ort: 'VS Eugendorf', text: 'Mit Punsch', termin: 'V|N0001' }],
          live: [{ datum: iso(3), kader: 'U18', bezeichnung: 'Turnier', ort: 'MS Eugendorf', url: 'https://youtu.be/x1' }, { datum: iso(-7), kader: 'U14 LK', bezeichnung: 'Cup', ort: 'VS Eugendorf', url: 'https://youtu.be/alt' }] },
        terminExtras: { ok: true, chat, fahrten }, chatSenden: { ok: true, text: 'Gesendet.' }, fahrtSpeichern: { ok: true, text: 'Angelegt.' }, bilder: { ok: true, bilder: {} } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8777/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); localStorage.setItem('usce.mitgliedFrage', '1'); }, B);
    await page.goto('http://localhost:8777/#spieltage'); await page.reload();
    await page.waitForSelector('.st-liste');
    ok(await page.$$eval('.st-eintrag', l => l.length) === 2 && await page.isVisible('.st-heim'), name + ': Spieltage mit Heimspiel');
    await page.click('#stNeu');
    await page.waitForSelector('#formSpieltag'); await page.fill('#formSpieltag input[name=datum]', iso(15)); await page.check('#formSpieltag input[name=kader][value=U18]');
    await page.selectOption('#formSpieltag [name=halle]', 'VSE'); await page.fill('#formSpieltag [name=beginn]', '10:00'); await page.fill('#formSpieltag [name=treffZeit]', '09:00');
    await page.click('#formSpieltag button[type=submit]'); await page.waitForTimeout(400);
    const sp = aufrufe.find(a => a.aktion === 'spieltagSpeichern');
    ok(sp && sp.kader.join() === 'U18' && sp.ort === 'VS Eugendorf' && sp.treffpunkt === '09:00' && !(await page.$('#formSpieltag')), name + ': Spieltag gespeichert');
    await page.waitForSelector('.live-form'); 
    await page.fill('.live-form >> nth=1 >> input[name=url]', 'https://youtu.be/neu');
    await page.click('.live-form >> nth=1 >> button');
    await page.waitForTimeout(400);
    ok(aufrufe.some(a => a.aktion === 'livestream' && a.url === 'https://youtu.be/neu'), name + ': Livestream-Link gesendet');
    await page.screenshot({ path: path.join(OUT, name + '-spieltage.png'), fullPage: true });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': Spieltage ohne Überlauf');
    await page.goto('http://localhost:8777/#events'); await page.waitForSelector('.ev-liste');
    ok(await page.$$eval('.ev-eintrag', l => l.length) === 2 && await page.isVisible('.ev-liste .live-knopf'), name + ': Events mit Live-Knopf');
    await page.goto('http://localhost:8777/#live'); await page.waitForSelector('.live-liste');
    ok(/Bibliothek/.test(await page.textContent('#evInhalt')) && await page.$$eval('.live-liste li', l => l.length) === 2, name + ': Live + Bibliothek');
    await page.screenshot({ path: path.join(OUT, name + '-live.png'), fullPage: true });
    // Termin: Fahrgemeinschaft + Chat (Ansicht Mitglied)
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); });
    await page.goto('http://localhost:8777/#termine/a1'); await page.reload(); await page.waitForSelector('#formChat');
    await page.fill('#formChat input[name=text]', 'Wer fährt?'); await page.click('#formChat button');
    await page.waitForSelector('.chat-blase', { timeout: 5000 });
    ok(/Wer fährt\?/.test(await page.textContent('.chat-liste')), name + ': Chat-Nachricht');
    await page.click('details.extras >> nth=0 >> summary');
    await page.click('text=+ Ich fahre (neue Fahrgemeinschaft)');
    await page.fill('#formFahrt input[name=abfahrt]', iso(1) + 'T17:15'); await page.fill('#formFahrt input[name=treffpunkt]', 'Parkplatz');
    await page.click('#formFahrt button[type=submit]');
    await page.waitForSelector('.fahrt', { timeout: 5000 });
    ok(/Parkplatz/.test(await page.textContent('.fahrt-liste')), name + ': Fahrgemeinschaft angezeigt');
    await page.screenshot({ path: path.join(OUT, name + '-extras.png'), fullPage: true });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': Termin ohne Überlauf');
    // Einfügen → Scan → PDF (zwei Seiten)
    const pdf = await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 300; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 400); g.fillStyle = '#000'; g.fillText('Rechnung', 20, 40);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg'));
      const f = document.createElement('form'); f.innerHTML = einfuegenHtml(); document.body.appendChild(f);
      const inp = f.querySelector('.einf-scan');
      for (let i = 0; i < 2; i++) {
        const dt = new DataTransfer(); dt.items.add(new File([blob], 'p.jpg', { type: 'image/jpeg' })); inp.files = dt.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((ok) => setTimeout(ok, 400));
      }
      const d = einfuegenDatei(f), t = new TextDecoder('latin1').decode(new Uint8Array(await d.arrayBuffer()));
      return { name: d.name, typ: d.type, start: t.slice(0, 8), seiten: (t.match(/\/Type \/Page /g) || []).length, ende: t.trim().endsWith('%%EOF'), text: f.querySelector('.einf-name').textContent };
    });
    ok(pdf.typ === 'application/pdf' && pdf.start === '%PDF-1.4' && pdf.seiten === 2 && pdf.ende && /2 Seiten/.test(pdf.text), name + ': Scan → PDF mit 2 Seiten ' + JSON.stringify(pdf));
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
