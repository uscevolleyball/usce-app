// Aufruf: node tests/ui.test.js . /tmp/shots  (braucht Playwright)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8765);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const TOK = 'T'.repeat(64);
const tom = JSON.stringify({ vorname: 'Tom', name: 'Trainer Tom', email: 't@x.at', rollen: ['trainer'] });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 800 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const anfragen = [];
    let sitzungGueltig = true, textPlain = true;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, async r => {
      const a = JSON.parse(r.request().postData()); anfragen.push(a);
      if (!r.request().headers()['content-type'].startsWith('text/plain')) textPlain = false;
      const b = { shop: true, name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'basti@example.org', rollen: ['obmann', 'trainer'], kader: [], hatTrainerdatei: true };
      const antw = { codeAnfordern: { ok: true, minuten: 10 },
        codePruefen: a.code === '123456' ? { ok: true, token: TOK, benutzer: b } : { ok: false, fehler: 'CODE', text: 'Code falsch. Noch 4 Versuche.' },
        ich: sitzungGueltig ? { ok: true, benutzer: b } : { ok: false, fehler: 'SITZUNG', text: 'Bitte neu anmelden.' },
        abmelden: { ok: true }, kalenderAbo: { ok: true, abo: (a.neu ? 'B' : 'A').repeat(64), neu: !!a.neu, kaderListe: ['Kleinfeld', 'U18'], spielt: ['U18'], trainer: true } }[a.aktion] || { ok: false, fehler: 'TEST', text: 'nicht nachgebaut' };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto('http://localhost:8765/');
    ok(await page.isVisible('#ansichtLogin') && !(await page.isVisible('#navi')), name + ': Login sichtbar, keine Navigation');
    await page.screenshot({ path: `${OUT}/${name}-0-login.png` });
    await page.fill('#eingabeEmail', 'kein-mail'); await page.click('#formEmail button');
    ok((await page.textContent('#loginMeldung')).includes('gültige'), name + ': ungültige Adresse abgefangen');
    await page.fill('#eingabeEmail', 'Basti@Example.org'); await page.click('#formEmail button');
    await page.waitForSelector('#formCode:not([hidden])');
    await page.screenshot({ path: `${OUT}/${name}-1-code.png` });
    await page.fill('#eingabeCode', '000000'); await page.click('#formCode button[type=submit]');
    await page.waitForFunction(() => document.getElementById('loginMeldung').textContent.includes('falsch'));
    ok(true, name + ': falscher Code zeigt Meldung');
    await page.fill('#eingabeCode', '');
    await page.type('#eingabeCode', '12a3456');
    ok(await page.inputValue('#eingabeCode') === '123456', name + ': nur Ziffern im Codefeld');
    await page.click('#formCode button[type=submit]');
    await page.waitForSelector('#navi:not([hidden])');
    ok((await page.textContent('#seite')).includes('Hallo Sebastian'), name + ': Startseite mit Name');
    ok((await page.$$eval('#navi a', l => l.map(a => a.dataset.reiter).join(' ').split(' '))).length === 14 && await page.isVisible('#profilKnopf') && await page.isVisible('#ansichtLeiste'), name + ': 14 Reiter in Stapeln (Profil oben, Fanshop als eine Taste, Updates, Beleg, Spieltage, Events, Live) und Ansicht-Umschalter für Obmann+Trainer ' + await page.$$eval('#navi a', l => l.map(a => a.dataset.reiter).join(' | ')));
    await page.screenshot({ path: `${OUT}/${name}-2-start.png`, fullPage: true });
    await page.$eval('#ansichtLeiste button[data-ansicht=obmann]', (k) => k.click()); await page.waitForSelector('.bw-dialog'); await page.waitForTimeout(900); await page.keyboard.press('Escape'); await page.waitForSelector('.bw-dialog', { state: 'detached' }); await page.waitForSelector('#navi a[data-reiter~=obmann]'); await page.evaluate(() => { location.hash = '#obmann'; }); await page.waitForSelector('#navi a.aktiv[data-seite=obmann]');
    ok(!!(await page.$('#obmannInhalt')), name + ': Reiter Obmann');
    ok(!(await page.isVisible('#menue')) && !(await page.isVisible('#installieren')), name + ': Menü zu, Installationshilfe nicht mehr als Karte');
    await page.click('#menueKnopf');
    ok(await page.isVisible('#menue') && await page.isVisible('#installieren') && await page.isVisible('#knopfAbmelden'), name + ': Menü mit Startbildschirm und Abmelden');
    await page.click('#menue button[data-thema=hell]');
    ok(await page.evaluate(() => document.documentElement.dataset.thema) === 'hell', name + ': Hell-Modus');
    await page.screenshot({ path: `${OUT}/${name}-3a-menue-hell.png` });
    await page.reload(); await page.waitForSelector('#navi:not([hidden])');
    ok(await page.evaluate(() => document.documentElement.dataset.thema) === 'hell', name + ': Hell-Modus bleibt nach Neuladen');
    await page.screenshot({ path: `${OUT}/${name}-3b-hell.png`, fullPage: true });
    await page.click('#menueKnopf'); await page.click('#menue button[data-thema=dunkel]');
    await page.click('#menueHintergrund', { position: { x: 5, y: 400 } });
    ok(!(await page.isVisible('#menue')) && await page.evaluate(() => document.documentElement.dataset.thema) === 'dunkel', name + ': zurück auf Dunkel, Menü schließt');
    // Startseite, Ansicht beim Öffnen, Kalender-Abo, App-Info, Daten neu laden
    await page.click('#menueKnopf');
    const optS = await page.$$eval('#wahlStartseite option', o => o.map(x => x.value));
    ok(optS.includes('termine') && optS.includes('obmann') && optS.includes('prae'), name + ': Startseiten aus beiden Ansichten ' + optS.join(','));
    ok(await page.isVisible('#wahlStartansicht'), name + ': Ansicht beim Öffnen wählbar (2 Rollen)');
    await page.selectOption('#wahlStartseite', 'termine');
    await page.selectOption('#wahlStartansicht', 'obmann');
    await page.click('#menueKalender summary');
    await page.waitForSelector('#kalenderKopieren');
    const webcal = await page.getAttribute('#kalenderInhalt a.knopf', 'href');
    ok(webcal.startsWith('webcal://script.google.com/') && webcal.endsWith('?ics=' + 'A'.repeat(64)), name + ': Abo-Link webcal');
    ok(/free/.test(await page.textContent('#menueKalender summary')), name + ': Kalender-Abo (free) im Menü');
    await page.check('#kalenderInhalt input[value=heimspiele]');
    ok((await page.getAttribute('#kalenderInhalt a.knopf', 'href')).endsWith('&art=heimspiele&k=U18'), name + ': Heimspiele U18 abonnierbar');
    await page.check('#kalenderInhalt input[value=meine]');
    await page.click('#kalenderNeu'); ok((await page.textContent('#kalenderNeu')).includes('Wirklich'), name + ': Neuer Link fragt nach');
    await page.click('#kalenderNeu'); await page.waitForSelector('#kalenderMeldung:has-text("Neuer Link")');
    ok((await page.getAttribute('#kalenderInhalt a.knopf', 'href')).endsWith('B'.repeat(64)), name + ': neuer Link erzeugt');
    await page.screenshot({ path: `${OUT}/${name}-3c-kalender.png` });
    await page.click('#menueInfo summary');
    ok((await page.textContent('#infoVersion')).length > 0, name + ': App-Info mit Version');
    await page.click('#knopfUpdate'); await page.waitForTimeout(200);
    ok((await page.textContent('#updateMeldung')).length > 0, name + ': Update-Suche meldet sich');
    await page.evaluate(() => localStorage.setItem('usce.daten.test', '1'));
    await page.click('#knopfNeuLaden');
    await page.waitForFunction(() => !localStorage.getItem('usce.daten.test'), null, { timeout: 5000 }).catch(() => {});   // 0.9.62: Obmann liest zuerst am Server neu
    ok(!(await page.isVisible('#menue')) && await page.evaluate(() => !localStorage.getItem('usce.daten.test')), name + ': Daten neu laden leert Gerätespeicher');
    await page.evaluate(() => localStorage.setItem('usce.ansicht', 'trainer'));
    await page.goto('http://localhost:8765/'); await page.waitForSelector('#navi:not([hidden])'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.getElementById('seite').dataset.seite) === 'termine', name + ': gewählte Startseite');
    ok(await page.evaluate(() => localStorage.getItem('usce.ansicht')) === 'obmann', name + ': Ansicht beim Öffnen angewendet');
    await page.evaluate(() => { localStorage.removeItem('usce.startseite'); localStorage.removeItem('usce.startansicht'); localStorage.setItem('usce.ansicht', 'trainer'); });
    await page.goto('http://localhost:8765/#start'); await page.waitForSelector('#navi:not([hidden])');
    await page.screenshot({ path: `${OUT}/${name}-3-obmann.png` });
    await page.reload(); await page.waitForSelector('#navi:not([hidden])');
    await page.waitForTimeout(300);
    ok(anfragen.some(a => a.aktion === 'ich' && a.token === TOK), name + ': Sitzung beim Start geprüft');
    sitzungGueltig = false; await page.reload();
    await page.waitForSelector('#ansichtLogin:not([hidden])');
    ok((await page.textContent('#loginMeldung')).includes('neu anmelden'), name + ': ungültige Sitzung → Login');
    ok(await page.inputValue('#eingabeEmail') === 'basti@example.org', name + ': E-Mail vorausgefüllt');
    sitzungGueltig = true;
    await page.evaluate(([t, b]) => { localStorage.setItem('usce.token', t); localStorage.setItem('usce.benutzer', b); }, [TOK, tom]);
    await page.goto('http://localhost:8765/#start'); await page.reload(); await page.waitForSelector('#navi:not([hidden])');
    await page.waitForTimeout(300);
    await page.click('#menueKnopf'); await page.click('#knopfAbmelden');
    await page.waitForTimeout(300);
    ok(await page.isVisible('#ansichtLogin') && await page.evaluate(() => !localStorage.getItem('usce.token')), name + ': Abmelden');
    ok(anfragen.some(a => a.aktion === 'abmelden'), name + ': Abmelden an Server gemeldet');
    await page.evaluate(([t, b]) => { localStorage.setItem('usce.token', t); localStorage.setItem('usce.benutzer', b); }, [TOK, tom]);
    await page.unroute(API); await page.route(API, r => r.abort());
    await page.reload(); await page.waitForSelector('#offlineHinweis:not([hidden])');
    ok((await page.$$eval('#navi a', l => l.map(a => a.dataset.reiter).join(' ').split(' '))).length === 13, name + ': Trainer (Profil steht seit 0.9.66 oben) ohne Obmann-Reiter und ohne Fanshop-Freigabe, offline nutzbar');
    await page.screenshot({ path: `${OUT}/${name}-4-offline.png` });
    ok(textPlain, name + ': alle Anfragen text/plain (keine CORS-Vorabanfrage)');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  await p.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.USCE_CONFIG={apiUrl:''};" }));
  await p.goto('http://localhost:8765/');
  ok(await p.isVisible('#loginNichtBereit') && !(await p.isVisible('#formEmail')), 'ohne Konfiguration: Hinweis "wird eingerichtet"');
  await browser.close(); srv.close();
})();
