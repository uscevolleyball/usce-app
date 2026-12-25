// Aufruf: node tests/ui-zq.test.js . /tmp/shots  (0.9.57: abgerissene Anfragen wiederholen, „Nochmal versuchen“, Offline-Leiste sichtbar)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8862;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const ICH = { name: 'Kassa Karl', vorname: 'Karl', email: 'k@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind' };
const BANK = { ok: true, stand: new Date().toISOString(), liste: [], personen: [{ name: 'Müßig Jörg', k: 'a'.repeat(24) }, { name: 'Neu Nora', k: 'b'.repeat(24) }, { name: 'Ohne Otto' }], konto: { inhaber: 'USC Eugendorf, Sektion Volleyball', iban: 'AT09 3501 5000 0013 5293' } };
const PERSON = { ok: true, name: 'Müßig Jörg', inhaber: 'Jörg Müßig', bank: 'Testbank', iban: 'AT611904300234573201', bic: '' };
const BILD = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#6b8fb5"/><circle cx="50" cy="40" r="19" fill="#f0d2b4"/><ellipse cx="50" cy="96" rx="36" ry="32" fill="#2f5d3a"/></svg>').toString('base64');
(async () => {
  const browser = await chromium.launch(), ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'kassier', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de' });
  const fehler = [];
  /** art(n) sagt, was mit der n-ten Bank-Anfrage passiert: 'ab' = Verbindung reißt ab, 'html' = Fehlerseite statt Daten, sonst Antwort. */
  const oeffnen = async (art, ichAb) => {
    const page = await ctx.newPage(), z = { bank: 0, schreiben: 0, person: [], artPerson: null }; page.on('pageerror', (e) => fehler.push(e.message));
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => {
      const a = JSON.parse(r.request().postData()), json = (o) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(o) });
      if (a.aktion === 'feedback') { z.schreiben++; return r.abort(); }
      if (a.aktion === 'ich') return ichAb ? r.abort() : json({ ok: true, benutzer: ICH });
      if (a.aktion === 'bilder' && !ichAb) return json({ ok: true, bilder: { ['a'.repeat(24)]: BILD } });
      if (a.aktion !== 'kassaBank') return ichAb ? r.abort() : json({ ok: true, news: [], liste: [], personen: [], bilder: {}, termine: [], rueckblick: [] });
      if (a.name) { z.person.push(a.name); const y = (z.artPerson || (() => ''))(z.person.length); return y === 'ab' ? r.abort('connectionreset') : json(a.name === 'Neu Nora' ? { ok: true, name: a.name, inhaber: 'Nora Neu', bank: '', iban: '', bic: '' } : PERSON); }
      const x = art(++z.bank);
      return x === 'ab' ? r.abort('connectionreset') : x === 'html' ? r.fulfill({ status: 500, contentType: 'text/html', body: '<html>Fehler</html>' }) : json(x === 'alt' ? { ok: true, stand: BANK.stand, liste: [], paket: 'e30=' } : BANK);
    });
    await page.goto(URL0 + '#kassa-bank');
    return { page, z };
  };
  let { page, z } = await oeffnen((n) => (n < 3 ? 'ab' : ''));
  await page.waitForSelector('.kassa-bank', { timeout: 9000 }); ok(z.bank === 3 && !(await page.$('.meldung.fehler')), 'zweimal abgerissen: von selbst wiederholt, Bankdaten da');
  const w = await page.evaluate(async () => { const r = await api('feedback', {}); return r.fehler; }); ok(w === 'NETZ' && z.schreiben === 1, 'Schreibendes wird nicht wiederholt');
  await page.close();
  let heil = false; ({ page, z } = await oeffnen(() => (heil ? '' : 'html')));
  await page.waitForSelector('[data-nochmal]', { timeout: 9000 }); ok(/nicht richtig geantwortet \(500\)/.test(await page.textContent('#kassaInhalt')) && z.bank === 3, 'Fehlerseite: ehrlicher Text und Knopf nach drei Versuchen'); await page.screenshot({ path: `${OUT}/zq-nochmal.png` });
  heil = true; await page.click('[data-nochmal]'); await page.waitForSelector('.kassa-bank'); ok(true, '„Nochmal versuchen“ lädt neu'); await page.close();
  heil = false; ({ page, z } = await oeffnen(() => (heil ? '' : 'ab'), true));
  await page.waitForSelector('[data-nochmal]', { timeout: 9000 }); ok(await page.isVisible('#offlineHinweis'), 'Offline-Leiste da');
  await page.waitForTimeout(300); ok(await page.evaluate(() => { const r = document.getElementById('offlineHinweis').getBoundingClientRect(); return [r.left + 5, r.left + r.width / 2, r.right - 5].every((x) => document.elementFromPoint(x, r.top + r.height / 2).id === 'offlineHinweis'); }), 'Offline-Leiste nicht verdeckt'); await page.screenshot({ path: `${OUT}/zq-offline.png` });
  heil = true; await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForSelector('.kassa-bank'); ok(!(await page.isVisible('#offlineHinweis')), 'App wieder im Vordergrund: lädt von selbst, Leiste weg');
  await page.close(); ({ page, z } = await oeffnen(() => ''));   // 0.9.96: Liste, Bankdaten erst beim Aufklappen
  await page.waitForSelector('.bank-person'); await page.waitForTimeout(300); ok(!z.person.length && (await page.$$('.bank-person')).length === 3, 'Liste der Trainer:innen, noch keine Bankdaten angefragt');
  ok(JSON.stringify(await page.$$eval('.bank-person summary', (l) => l.map((s) => { const a = s.querySelector('.ava'); return a ? (a.querySelector('img') ? 'bild' : a.textContent) : s.querySelector('svg') ? 'symbol' : ''; }))) === '["bild","N","symbol"]', 'Profilbild, sonst Anfangsbuchstabe, ohne Zugang das Symbol');
  ok(await page.$$eval('.bank-person .ava', (l) => l.every((a) => a.offsetWidth === 44 && a.offsetHeight === 44)), 'Profilbild rund, 44 px');
  z.artPerson = (n) => (n <= 3 ? 'ab' : ''); await page.click('.bank-person >> nth=0 >> summary'); await page.waitForSelector('.bank-person .fehler', { timeout: 9000 });
  ok(await page.isVisible('.bank-person summary') && /unterbrochen/.test(await page.textContent('.bank-inhalt')), 'Fehler bei einer Person: nur in ihrer Karte, Liste bleibt');
  await page.click('.bank-inhalt button'); await page.waitForSelector('.bank-inhalt .karte-zeile'); ok(/Jörg Müßig.*Testbank.*AT61 1904 3002 3457 3201/s.test(await page.textContent('.bank-inhalt')) && z.person.every((n) => n === 'Müßig Jörg'), 'nochmal: Bankdaten nur dieser Person');
  await page.click('.bank-person >> nth=1 >> summary'); await page.waitForSelector('.bank-person >> nth=1 >> .karte-zeile'); ok(/fehlt/.test(await page.textContent('.bank-person >> nth=1')) && !(await page.$('.bank-person:nth-of-type(2) .kassa-kopie')), 'ohne Eintrag: „fehlt“');
  ok(!/Bankdaten/.test(await page.textContent('.bank-person summary')), 'unter dem Namen steht nichts mehr'); ok(/AT09 3501 5000 0013 5293/.test(await page.textContent('#kassaInhalt')), 'Vereinskonto in Vierergruppen');   // 0.9.97: Kopier-Knöpfe
  await page.evaluate(() => { window.kopiert = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.kopiert.push(t); } } }); });
  for (const k of await page.$$('#kassaInhalt .kopie-knopf')) await k.click();
  ok(JSON.stringify(await page.evaluate(() => window.kopiert)) === JSON.stringify(['USC Eugendorf, Sektion Volleyball', 'AT093501500000135293', 'Jörg Müßig', 'Testbank', 'AT611904300234573201', 'Nora Neu']), 'jedes Feld einzeln kopiert, IBAN ohne Leerzeichen, „fehlt“ ohne Knopf');
  ok(/kopiert/.test(await page.textContent('.kurz-meldung')) && await page.$$eval('.kopie-knopf', (l) => l.every((k) => !k.textContent.trim() && k.getAttribute('aria-label') && k.offsetWidth === k.offsetHeight)), 'runde Knöpfe nur mit Symbol, Rückmeldung');
  await page.click('.kurz-meldung'); await page.waitForTimeout(1600);
  for (const [b, thema] of [[390, 'hell'], [320, 'dunkel']]) {
    await page.setViewportSize({ width: b, height: 844 });
    await page.evaluate((x) => { document.documentElement.dataset.thema = x; scrollTo(0, 0); }, thema); await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.kopie-knopf')].every((k) => k.getBoundingClientRect().right <= k.closest('.karte').getBoundingClientRect().right - 4)), b + ' px: Knöpfe in der Karte');
    await page.screenshot({ path: `${OUT}/zq-bank-${thema}-oben.png` });
    await page.evaluate(() => scrollBy(0, document.querySelector('.bank-person').getBoundingClientRect().top - 240)); await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/zq-bank-${thema}.png` });
  }
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nichts ragt hinaus'); ok(!(await page.evaluate(() => JSON.stringify(localStorage).includes('AT6119'))), 'IBAN nicht am Gerät');
  await page.close(); ({ page, z } = await oeffnen(() => 'alt')); await page.waitForSelector('#kassaInhalt .fehler'); ok(/alte Version/.test(await page.textContent('#kassaInhalt')), 'alter Server: klarer Hinweis');
  ok(!fehler.length, 'keine JS-Fehler ' + fehler.join(' | '));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
