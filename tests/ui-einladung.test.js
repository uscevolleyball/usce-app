// Aufruf: node tests/ui-einladung.test.js . /tmp/shots  (0.9.130: persönliche Einladung mit Code, vergebene Adresse, Bestätigung durch die Familie)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8893);
const URL0 = 'http://localhost:8893/', API = 'https://script.google.com/macros/s/TEST/exec', CODE = 'a'.repeat(64), LINK = 'b'.repeat(88);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const KIM = { name: 'Neu Kim', vorname: 'Kim', email: 'kim@example.org', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'] };
const GAST = { name: 'Neu Kim', vorname: 'Kim', email: 'g0001@gast.usce.invalid', rollen: ['gast'], kader: [], spielt: ['Kleinfeld'] };

async function seite(browser, opt, antwort, sprache) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((s) => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); localStorage.setItem('usce.sprache', s); }, sprache || 'de');
  const page = await ctx.newPage(), rufe = [], fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); rufe.push(a);
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antwort(a) || { ok: true, news: [], termine: [], events: [], live: [], ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [] }, trainerListe: [], rueckblick: [], kader: ['Kleinfeld'], besucht: 0, anzahl: 4 }) }); });
  return { ctx, page, rufe, fehler };
}
const pruefen = (st) => ({ ok: true, von: 'Sebastian', kader: ['Kleinfeld'], familie: st ? { st, email: 'mama@example.org' } : null });
async function ausfuellen(page, mail) {
  await page.waitForSelector('#formEinladen');
  await page.fill('[name=vorname]', 'Kim'); await page.fill('[name=nachname]', 'Neu'); await page.fill('[name=email]', mail);
  await page.click('#formEinladen button[type=submit]');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const bild = (p, n) => p.screenshot({ path: `${OUT}/einl-${name}-${n}.png` });
    const schmal = async (p, n) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: ${n} ohne Überlauf`);
    // 1) Neue Adresse: Code, erst falsch, dann richtig
    { const { ctx, page, rufe, fehler } = await seite(browser, opt, (a) => a.aktion === 'einladungPruefen' ? pruefen() : a.aktion === 'ich' ? { ok: true, benutzer: KIM }
      : a.aktion !== 'einladungEinloesen' ? null : !a.mailCode ? { ok: false, fehler: 'CODE_NOETIG', text: 'Wir haben einen Code an kim@example.org geschickt.' }
        : a.mailCode === '123456' ? { ok: true, token: 'NEU', benutzer: KIM } : { ok: false, fehler: 'CODE', text: 'Code falsch. Noch 4 Versuche.' });
    await page.goto(URL0 + '#einladung=' + CODE); await ausfuellen(page, 'Kim@example.org');
    await page.waitForSelector('#formEinlCode'); await schmal(page, 'Code'); await bild(page, 'code');
    ok(await page.isHidden('#formEinladen') && !(await page.evaluate(() => localStorage.getItem('usce.token'))), name + ': Code-Schritt, noch nicht angemeldet');
    await page.fill('[name=mailCode]', '12'); await page.click('#formEinlCode button[type=submit]');
    ok(/6 Ziffern/.test(await page.textContent('#formEinlCode .meldung')), name + ': zu kurzer Code');
    await page.click('[data-einl-zurueck]'); ok(await page.inputValue('[name=vorname]') === 'Kim' && await page.isVisible('#formEinladen'), name + ': zurück, Angaben bleiben');
    await page.click('#formEinladen button[type=submit]'); await page.waitForSelector('#formEinlCode');
    await page.fill('[name=mailCode]', '999999'); await page.click('#formEinlCode button[type=submit]'); await page.waitForSelector('#formEinlCode .meldung.fehler');
    ok(/Noch 4/.test(await page.textContent('#formEinlCode .meldung')), name + ': falscher Code');
    await page.fill('[name=mailCode]', '123 456'); await page.click('#formEinlCode button[type=submit]'); await page.waitForSelector('#profilKnopf');
    ok(await page.evaluate(() => localStorage.getItem('usce.token') === 'NEU' && localStorage.getItem('usce.email') === 'kim@example.org' && !location.hash.includes('einladung')) && rufe.some((a) => a.mailCode === '123456' && a.code === CODE), name + ': angemeldet');
    ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join('|')); await ctx.close(); }
    // 2) Vergeben: Nein, dann eigene Adresse mit Zugang
    { let gesperrt = false; const { ctx, page, rufe, fehler } = await seite(browser, opt, (a) => a.aktion === 'einladungPruefen' ? pruefen() : a.aktion !== 'einladungEinloesen' ? null
      : a.familie === 'nein' || gesperrt ? (gesperrt = true, { ok: false, fehler: 'GESPERRT', text: 'Diese E-Mail-Adresse ist für deine Einladung 24 Stunden gesperrt.' })
        : a.familie === 'eigene' ? { ok: false, fehler: 'VORHANDEN', text: 'Es gibt schon einen Zugang.' } : { ok: false, fehler: 'VERGEBEN', text: 'Diese E-Mail-Adresse ist bereits vergeben.' });
    await page.goto(URL0 + '#einladung=' + CODE); await ausfuellen(page, 'mama@example.org'); await page.waitForSelector('#einlVergeben');
    ok(/bereits vergeben/.test(await page.textContent('#einlVergeben h3')) && (await page.$$('[data-einl]')).length === 4, name + ': Hinweis und Rückfrage');
    ok(await page.evaluate(() => document.querySelector('#einlVergeben h3').getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom - 2), name + ': Hinweis nicht unter der Kopfzeile'); await schmal(page, 'Rückfrage'); await bild(page, 'vergeben');
    await page.click('[data-einl=nein]'); await page.waitForSelector('#formEinladen .meldung.fehler');
    ok(/24 Stunden gesperrt/.test(await page.textContent('#formEinladen .meldung')) && await page.isVisible('#formEinladen'), name + ': Nein sperrt');
    gesperrt = false; await page.click('#formEinladen button[type=submit]'); await page.waitForSelector('#einlVergeben'); await page.click('[data-einl=eigene]'); await page.waitForSelector('#formEmail:not([hidden])');
    ok(await page.inputValue('#eingabeEmail') === 'mama@example.org' && await page.isHidden('#ansichtEinladung') && /schon einen Zugang/.test(await page.textContent('#loginMeldung')), name + ': eigene Adresse führt zur normalen Anmeldung');
    ok(rufe.some((a) => a.familie === 'eigene') && !fehler.length, name + ': keine JS-Fehler ' + fehler.join('|')); await ctx.close(); }
    // 3) Kind: warten, nachsehen, bestätigt
    { let st = ''; const { ctx, page, fehler } = await seite(browser, opt, (a) => a.aktion === 'einladungPruefen' ? pruefen(st) : a.aktion === 'ich' ? { ok: true, benutzer: GAST } : a.aktion !== 'einladungEinloesen' ? null
      : a.fertig ? { ok: true, token: 'GAST', benutzer: GAST } : a.familie === 'kind' ? (st = 'wartet', { ok: true, familie: { st, email: 'mama@example.org' } }) : { ok: false, fehler: 'VERGEBEN', text: '' });
    await page.goto(URL0 + '#einladung=' + CODE); await ausfuellen(page, 'mama@example.org'); await page.click('[data-einl=kind]'); await page.waitForSelector('#einlWartet'); await schmal(page, 'Warten'); await bild(page, 'warten');
    await page.click('#einlNachsehen'); await page.waitForFunction(() => /Noch nicht/.test(document.querySelector('#einlWartet .meldung').textContent)); ok(true, name + ': noch nicht bestätigt');
    await page.reload(); await page.waitForSelector('#einlWartet'); ok(/mama@example\.org/.test(await page.textContent('#einlWartet')), name + ': nach dem Neuladen weiter im Warten');
    st = 'ja'; await page.click('#einlNachsehen'); await page.waitForSelector('#gastInhalt');
    ok(await page.evaluate(() => localStorage.getItem('usce.token') === 'GAST' && !/invalid|mama/.test(localStorage.getItem('usce.email') || '')), name + ': bestätigt und angemeldet');
    ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join('|')); await ctx.close(); }
    // 4) Seite für die Person mit der Adresse
    for (const ja of [true, false]) { const { ctx, page, rufe, fehler } = await seite(browser, opt, (a) => a.aktion === 'familiePruefen' ? { ok: true, name: 'Kim <b>Neu</b>', wer: 'kind', st: 'wartet' } : a.aktion === 'familieAntwort' ? { ok: true, text: a.ja ? 'Danke, bestätigt.' : 'Abgelehnt.' } : null);
      await page.goto(URL0 + '#familie=' + LINK); await page.waitForSelector('#famFrage'); if (ja) { await schmal(page, 'Bestätigen'); await bild(page, 'bestaetigen'); }
      ok(/Kim <b>Neu<\/b>/.test(await page.textContent('#famFrage')) && !rufe.some((a) => a.aktion === 'familieAntwort'), name + ': Frage, nichts von selbst bestätigt');
      await page.click(ja ? '[data-fam="1"]' : '[data-fam=""]'); await page.waitForSelector('#famZurApp');
      ok(rufe.find((a) => a.aktion === 'familieAntwort').ja === ja && !fehler.length, `${name}: ${ja ? 'bestätigt' : 'abgelehnt'}`); await ctx.close(); }
  }
  { const { ctx, page } = await seite(browser, devices['iPhone 13'], (a) => a.aktion === 'einladungPruefen' ? pruefen() : a.aktion === 'einladungEinloesen' ? { ok: false, fehler: 'VERGEBEN', text: '' } : null, 'en');
    await page.goto(URL0 + '#einladung=' + CODE); await ausfuellen(page, 'mama@example.org'); await page.waitForSelector('#einlVergeben'); await page.waitForTimeout(300);
    ok(/Yes, I am the child/.test(await page.textContent('#einlVergeben')), 'englisch'); await ctx.close(); }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
