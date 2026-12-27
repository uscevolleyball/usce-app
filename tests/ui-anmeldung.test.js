// Aufruf: node tests/ui-anmeldung.test.js . /tmp/shots  (0.9.115: Obmann bestätigt Anmeldungen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = 8797;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const BASIS = `http://localhost:${PORT}/`, API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const OBMANN = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann'], kader: [], spielt: [] };
const anm = (id, vor, mehr) => Object.assign({ id, am: '2026-12-27', vorname: vor, nachname: 'Huber', geburtsdatum: '05.06.2016', kader: ['Kleinfeld'], mobil: '+436601234567', email: 'eva@x.at',
  adresse: 'Weg 9, 5301 Eugendorf', notiz: 'Erziehungsberechtigt: Eva Huber\nFoto-Veröffentlichung: JA', pdf: true, eingeladenVon: 'Trainer Toni', konto: '', familie: [], doppelt: '' }, mehr);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    for (const lesend of [false, true]) {
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
      const wer = lesend ? { ...OBMANN, rollen: ['vorstand', 'spieler'] } : OBMANN, t = name + (lesend ? ' Vorstand' : '');
      await ctx.addInitScript((b) => { for (const [k, v] of Object.entries({ 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann' })) localStorage.setItem(k, v); }, wer);
      const page = await ctx.newPage(), fehler = [], aufrufe = [];
      page.on('pageerror', (e) => fehler.push(e.message));
      await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, (r) => {
        const a = JSON.parse(r.request().postData()); aufrufe.push(a);
        const antw = { ich: { ok: true, benutzer: wer },
          mitglieder: { ok: true, obmann: true, kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }], kaderAlle: ['Kleinfeld', 'U13', 'U14 LK', 'Minivolleys'], ohneKader: 0,
            anmeldungen: [anm('AN1', 'Max', { konto: 'Huber Lena', familie: ['Lena Huber'] }), anm('AN2', '<b>Ida</b>', { doppelt: 'M0007', kader: [] })] },
          anmeldungEntscheiden: { ok: true, text: a.ablehnen ? 'Abgelehnt.' : 'Max Huber ist jetzt Mitglied (M0200, U13).' }, anmeldungPdf: { ok: true, name: 'Anmeldung Max Huber.pdf', pdf: 'JVBERi0x' },
          verteiler: { ok: true, verteiler: [] }, probeListe: { ok: true, liste: [], kaderListe: [], anzahl: 4 } }[a.aktion];
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
      });
      const gab = (k, f) => aufrufe.some((a) => a.aktion === k && (!f || f(a)));
      await page.goto(BASIS + '#mitglieder'); await page.waitForSelector('#anmeldungenOffen');
      const text = await page.textContent('[data-id=AN1]');
      ok(/Huber Max/.test(text) && /Gleiche E-Mail-Adresse wie Lena Huber/.test(text) && /Zugang von Huber Lena/.test(text), t + ': Name, Familie und Zugang sichtbar');
      ok(/Steht schon in der Mitgliederliste \(M0007\)/.test(await page.textContent('[data-id=AN2]')) && !(await page.$('#anmeldungenOffen b')), t + ': Doppelte markiert, Name sicher ausgegeben');
      await page.$eval('#anmeldungenOffen', (e) => e.scrollIntoView()); await page.click('[data-id=AN1] summary');
      if (lesend) {
        ok(!(await page.$('#anmeldungenOffen [type=submit], #anmeldungenOffen [data-ablehnen], #anmeldungenOffen [data-anm-pdf]')), t + ': nur lesen, keine Knöpfe');
      } else {
        await (await page.$('#anmeldungenOffen')).screenshot({ path: `${OUT}/anm-${name}.png` });
        await page.click('[data-anm-pdf]'); await page.waitForSelector('[data-id=AN1] .pdf-ziel a');
        ok(gab('anmeldungPdf', (a) => a.id === 'AN1'), t + ': Formular geöffnet');
        await page.click('[data-id=AN2] [type=submit]');
        ok(!gab('anmeldungEntscheiden') && /mindestens einen Kader/.test(await page.textContent('[data-id=AN2] [role=status]')), t + ': ohne Kader keine Bestätigung');
        await page.uncheck('[data-id=AN1] [value=Kleinfeld]'); await page.check('[data-id=AN1] [value=U13]'); await page.click('[data-id=AN1] [type=submit]');
        await page.waitForSelector('[data-id=AN1] .meldung:has-text("M0200")');
        ok(gab('anmeldungEntscheiden', (a) => a.id === 'AN1' && a.kader.join() === 'U13' && !a.ablehnen), t + ': mit geändertem Kader bestätigt');
        await page.click('[data-id=AN2] [data-ablehnen]'); ok(!gab('anmeldungEntscheiden', (a) => a.ablehnen), t + ': Ablehnen fragt nach');
        await page.click('[data-id=AN2] [data-ablehnen]'); await page.waitForSelector('[data-id=AN2] .meldung:has-text("Abgelehnt")');
        ok(gab('anmeldungEntscheiden', (a) => a.id === 'AN2' && a.ablehnen), t + ': abgelehnt');
      }
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + ': nichts ragt hinaus');
      ok(!fehler.length, t + ': keine JS-Fehler ' + fehler.join(' | '));
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
