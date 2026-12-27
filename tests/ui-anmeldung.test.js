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
      const page = await ctx.newPage(), fehler = [], aufrufe = [], MAX = { id: 'M0200', zeile: 9, vorname: 'Max', nachname: 'Huber', jahrgang: 2016, kader: [], kaderVorschlag: ['Kleinfeld'], status: 'Aktiv' };
      let mitglieder = [], offen = [anm('AN1', 'Max', { konto: 'Huber Lena', familie: ['Lena Huber'] }), anm('AN2', '<b>Ida</b>', { doppelt: 'M0007', kader: [] }), anm('AN3', 'Erna', { frage: true, pdf: false, kader: ['1LL Mixed'] })];
      page.on('pageerror', (e) => fehler.push(e.message));
      await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, (r) => {
        const a = JSON.parse(r.request().postData()); aufrufe.push(a);
        if (a.aktion === 'anmeldungEntscheiden') { offen = offen.filter((x) => x.id !== a.id); if (!a.ablehnen && a.id === 'AN1') mitglieder = [MAX]; }
        const antw = { ich: { ok: true, benutzer: wer },
          mitglieder: { ok: true, obmann: true, kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }], kaderAlle: ['Kleinfeld', 'U13', 'U14 LK', 'Minivolleys'], ohneKader: mitglieder.length, mitglieder, anmeldungen: offen },
          anmeldungEntscheiden: a.ablehnen ? { ok: true, text: 'Abgelehnt.' } : a.id === 'AN3' ? { ok: true, id: 'M0201', kader: ['1LL Mixed'], text: 'Erna ist jetzt Mitglied.' } : { ok: true, id: 'M0200', text: 'Max Huber ist jetzt Mitglied (M0200). Bitte noch den Kader zuweisen.' }, kaderSetzen: { ok: true, text: 'Gespeichert.' }, anmeldungPdf: { ok: true, name: 'Anmeldung Max Huber.pdf', pdf: 'JVBERi0x' },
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
        await page.click('[data-id=AN1] [type=submit]');
        await page.waitForSelector('.mg-dialog .mg-form');
        ok(gab('anmeldungEntscheiden', (a) => a.id === 'AN1' && !a.ablehnen), t + ': bestätigt');
        ok(await page.getAttribute('.mg-dialog [data-wahl=Kleinfeld]', 'aria-pressed') === 'true' && await page.isEnabled('.mg-form [type=submit]'), t + ': Kader-Auswahl geht gleich auf, Kader vom Schnuppern vorgeschlagen');
        await page.waitForTimeout(400); await page.screenshot({ path: `${OUT}/anm-${name}-kader.png` });
        await page.click('.mg-form [type=submit]'); await page.waitForFunction(() => !document.querySelector('.mg-dialog'));
        ok(gab('kaderSetzen', (a) => a.id === 'M0200' && a.kader.join() === 'Kleinfeld' && !a.vorher.length), t + ': Kader zugewiesen');
        ok(await page.isVisible('#nichtZugewiesen'), t + ': steht sonst unter „Nicht zugewiesen“');
        await page.waitForSelector('[data-id=AN2]');
        ok(/gleich in 1LL Mixed/.test(await page.textContent('[data-id=AN3]')) && !(await page.$('[data-id=AN3] [data-anm-pdf]')), t + ': Erwachsene ohne Formular');
        await page.click('[data-id=AN3] [type=submit]'); await page.waitForFunction(() => !document.querySelector('[data-id=AN3]')); await page.waitForTimeout(300);
        ok(!(await page.$('.mg-dialog')), t + ': Erwachsene direkt im Kader, keine Auswahl');
        await page.click('[data-id=AN2] [data-ablehnen]'); ok(!gab('anmeldungEntscheiden', (a) => a.ablehnen), t + ': Ablehnen fragt nach');
        await page.click('[data-id=AN2] [data-ablehnen]'); await page.waitForFunction(() => !document.querySelector('[data-id=AN2]'));
        ok(gab('anmeldungEntscheiden', (a) => a.id === 'AN2' && a.ablehnen), t + ': abgelehnt');
      }
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + ': nichts ragt hinaus');
      ok(!fehler.length, t + ': keine JS-Fehler ' + fehler.join(' | '));
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
