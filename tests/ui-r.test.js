// Aufruf: node tests/ui-r.test.js . /tmp/shots  (0.9.17: Anleitung, Tutorial, Begrüßung)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8778);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['U18'], hatTrainerdatei: true };
const M = { name: 'Huber Sepp', vorname: 'Sepp', email: 's@x.at', rollen: ['spieler'], kader: [], spielt: ['U13'] };
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U18'] };
const termine = () => Object.assign({}, basis, { spieler: true, auswahl: { spielt: ['U18'] }, rueckblick: [], termine: [{ id: 'a1', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Bammer Philipp',
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [], kannZusagen: true, meineAntwort: '' }] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    for (const wer of [B, M]) {
      const tag = name + '/' + wer.vorname;
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' ' + (e.stack || '').split('\n').slice(0, 2).join(' | ')));
      await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, r => {
        const a = JSON.parse(r.request().postData());
        const antw = { ich: { ok: true, benutzer: wer }, termine: termine(), news: { ok: true, news: [] }, trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } },
          spieltage: { ok: true, spieltage: [], darfEintragen: true, kaderWahl: ['U18'], orte: ['VS Eugendorf'] }, events: { ok: true, heute: iso(0), events: [], live: [] },
          terminExtras: { ok: true, chat: [], fahrten: [] }, bilder: { ok: true, bilder: {} } }[a.aktion];
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
      });
      await page.goto('http://localhost:8778/');
      await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', b.rollen[0]); localStorage.setItem('usce.mitgliedFrage', '1'); }, wer);
      await page.reload();
      // Begrüßung beim ersten Start
      await page.waitForSelector('dialog.tut-willkommen[open]', { timeout: 6000 });
      await page.click('#einstieg [data-ein=nein]'); await page.click('#einstieg [data-geraet=ios]');   // 0.9.91: Einführung (ausführlich in ui-zzg)
      const wt = await page.textContent('dialog.tut-willkommen');
      await page.click('#einstieg [data-ein=weiter]'); await page.waitForSelector('.ein-ende');
      ok(wt.includes('Startbildschirm') && wt.includes('Teilen-Symbol'), tag + ': Begrüßung mit Startbildschirm-Hinweis');
      await page.screenshot({ path: `${OUT}/${name}-${wer.vorname}-willkommen.png` });
      await page.click('#einstieg [data-ein=fertig]'); await page.evaluate(() => { location.hash = '#hilfe'; });
      await page.waitForSelector('.tut-kapitel');
      const kap = await page.$$eval('.tut-kapitel h2', l => l.map(x => x.textContent));
      if (wer === B) ok(kap.length === 5 && kap.includes('Als Obmann / Vorstand') && kap.includes('Als Kassier'), tag + ': Kapitel nach Rollen ' + kap.join(', '));
      else ok(kap.length === 2 && !kap.join().includes('Obmann') && !(await page.textContent('#seite')).includes('Ansicht wechseln'), tag + ': Mitglied sieht nur Grundlagen + Mitglied, ohne Ansicht wechseln');
      if (wer === B) ok((await page.textContent('#seite')).includes('Ansicht wechseln'), tag + ': mehrere Ansichten → Thema Ansicht wechseln');
      ok(!(await page.$$eval('#navi a', l => l.map(a => a.dataset.seite))).includes('hilfe'), tag + ': Anleitung ist kein eigener Reiter');
      await page.screenshot({ path: `${OUT}/${name}-${wer.vorname}-anleitung.png`, fullPage: true });
      // Regel: jeder Reiter ist in einem Thema erklärt
      const fehlt = await page.evaluate(() => Object.keys(SEITEN).filter(k => k !== 'hilfe' && !THEMEN.some(t => (t.seiten || []).includes(k))));
      ok(fehlt.length === 0, tag + ': jeder Reiter hat ein Thema ' + fehlt.join(','));
      const kaputt = await page.evaluate(() => THEMEN.filter(t => !TUT_KAPITEL.some(k => k.id === t.kapitel) || !t.text.length).map(t => t.id));
      ok(kaputt.length === 0, tag + ': Themen vollständig ' + kaputt.join(','));
      // Tour Menü: Learning by doing
      await page.click('details.tut-thema:has([data-tut=menue]) summary');
      await page.click('[data-tut=menue]');
      await page.waitForSelector('#tourRing:not([hidden])');
      ok((await page.textContent('#tourBlase')).includes('Öffne das Menü') && !(await page.isVisible('#menue')) && !(await page.$('#tourBlase [data-tour=weiter]')), tag + ': Finger führt zum Menü, statt es selbst zu öffnen');
      await page.screenshot({ path: `${OUT}/${name}-${wer.vorname}-tour1.png` });
      await page.click('#menueKnopf');
      await page.waitForFunction(() => /1 \/ 3/.test(document.querySelector('#tourBlase').textContent) && !document.querySelector('#tourRing').hidden);
      ok(await page.isVisible('#menue'), tag + ': erst im offenen Menü erscheint die Erklärung');
      await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/${name}-${wer.vorname}-tour2.png` });
      await page.click('#tourBlase [data-tour=weiter]');
      await page.waitForFunction(() => /2 \/ 3/.test(document.querySelector('#tourBlase').textContent));
      await page.click('#tourBlase [data-tour=weiter]');
      await page.waitForFunction(() => /3 \/ 3/.test(document.querySelector('#tourBlase').textContent));
      await page.click('#tourBlase [data-tour=weiter]');
      await page.waitForTimeout(300);
      ok(!(await page.$('#tourBlase')) && page.url().endsWith('#hilfe'), tag + ': Tour fertig, zurück zur Anleitung');
      ok((await page.evaluate(() => localStorage.getItem('usce.tutorial.erledigt'))).includes('menue'), tag + ': Thema als erledigt gemerkt');
      if (wer === B) {
        // Tour mit Reiterwechsel und Ansichtswechsel
        await page.evaluate(() => tourStarten('t-spieltage'));
        const weg = (t) => page.waitForFunction((x) => document.querySelector('#tourBlase').textContent.includes(x) && !document.querySelector('#tourRing').hidden, t);
        await weg('Tipp oben auf „Obmann“'); await page.click('#ansichtStapel'); await weg('Ansicht „Trainer:in“');
        ok(page.url().endsWith('#hilfe') && await page.evaluate(() => localStorage.getItem('usce.ansicht')) === 'obmann', tag + ': Tour springt nicht von selbst');
        await page.click('#ansichtLeiste [data-ansicht=trainer]'); await weg('Tipp unten auf „Termine“'); await page.click('#navi a[data-seite=termine]');
        await weg('Tipp oben auf „Spieltage“'); await page.click('#reiterLeiste [data-reiter-sprung=spieltage]'); await weg('1 / 2');
        ok(page.url().endsWith('#spieltage'), tag + ': Finger führt zum Reiter Spieltage, dort erscheint die Erklärung');
        await page.click('#stNeu');
        await page.waitForFunction(() => /2 \/ 2/.test(document.querySelector('#tourBlase').textContent) && !document.querySelector('#tourRing').hidden);
        ok(await page.isVisible('#formSpieltag'), tag + ': Formular per eigenem Klick geöffnet');
        await page.screenshot({ path: `${OUT}/${name}-${wer.vorname}-tour3.png` });
        await page.keyboard.press('Escape');
        ok(!(await page.$('#tourBlase')), tag + ': Esc beendet die Tour');
        await page.evaluate(() => { location.hash = '#hilfe'; tourStarten('k-kassa'); }); await weg('Tipp oben auf „Trainer:in“'); await page.click('#ansichtStapel'); await weg('Ansicht „Kassier“');
        await page.click('#ansichtLeiste [data-ansicht=kassier]'); await weg('Tipp unten auf „PRAE“'); ok(true, tag + ': Finger führt in die Ansicht Kassier und zum Stapel Kassa');
        await page.evaluate(() => tourEnde());
      }
      // Begrüßung kommt nur einmal
      await page.reload(); await page.waitForTimeout(2500);
      ok(!(await page.$('dialog.tut-willkommen[open]')), tag + ': Begrüßung nur beim ersten Start');
      // Menü-Eintrag
      await page.click('#menueKnopf'); await page.click('#knopfAnleitung'); await page.waitForSelector('.tut-kapitel');
      ok(page.url().endsWith('#hilfe'), tag + ': Menü → Anleitung');
      const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      ok(breit, tag + ': kein Überlauf');
      ok(fehler.length === 0, tag + ': keine JS-Fehler ' + fehler.join(' / '));
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exitCode = 1; srv.close(); });
