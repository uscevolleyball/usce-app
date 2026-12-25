// Aufruf: node tests/ui-zzh.test.js . /tmp/shots  (0.9.99: Fanshop-Wunschliste – Kind wünscht, Mama sieht es in ihrem Shop)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = 8897;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const LENA = { shop: true, shopArt: 'wunsch', name: 'Muster Lena', vorname: 'Lena', email: 'm0201@kind.usce.invalid', rollen: ['spieler'], kader: [], spielt: ['U13'], kinder: [], mitgliedsId: 'M0201', wer: 'kind' };
const MAMA = { shop: true, shopArt: 'kauf', fanFrei: true, name: 'Muster Maria', vorname: 'Maria', email: 'mama@x.at', rollen: ['spieler'], kader: [], spielt: ['U13'], mitgliedsId: 'M0201, M0202', wer: 'eltern',
  kinder: [{ id: 'M0201', name: 'Muster Lena', vorname: 'Lena', kader: ['U13'] }, { id: 'M0202', name: 'Muster Paul', vorname: 'Paul', kader: ['U15'] }],
  eltern: { wer: 'mama', name: 'Mama', kinder: [{ id: 'M0201', vorname: 'Lena' }, { id: 'M0202', vorname: 'Paul' }] } };
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], termine: [], rueckblick: [] };
const wuensche = { M0201: [], M0202: [] };   // gemeinsamer „Server“ für Kind und Mama
let kaputt = false, stand = '';
const OBMANN = { name: 'Muster Olga', vorname: 'Olga', email: 'o@x.at', rollen: ['obmann'], kader: [], spielt: [], kinder: [], mitgliedsId: '', wer: 'kind' };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const oeffnen = async (wer, ans, extra = {}, seite = 'fanshop') => {
    const c = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(([a, b, x]) => {
      if (location.protocol === 'about:' || localStorage.getItem('usce.token')) return;
      const start = { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': a, 'usce.sprache': 'de' };
      Object.entries(Object.assign(start, x)).forEach(([k, v]) => localStorage.setItem(k, v));
    }, [ans, wer, extra]);
    const page = await c.newPage();
    page.fehler = []; page.rufe = [];
    page.on('pageerror', (e) => page.fehler.push(e.message + (e.stack || '').split('\n')[1]));
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => {
      const a = JSON.parse(r.request().postData()); page.rufe.push(a);
      const liste = () => (wer.shopArt !== 'wunsch' ? { ok: true, art: wer.shopArt, freigabe: stand, kinder: wer.kinder.map((k) => ({ id: k.id, vorname: k.vorname, artikel: wuensche[k.id] })) } : { ok: true, art: 'wunsch', artikel: wuensche.M0201 });
      const fest = { ich: { ok: true, benutzer: wer }, termine: basis, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} }, fan: { ok: true, heute: '2026-12-25', spieltage: [], lieblinge: [], folge: [], kaderListe: ['U13'] } };
      let antw = fest[a.aktion] || { ok: true };
      if (a.aktion === 'shopFreigabe') stand = 'offen';
      if (a.aktion === 'wunschliste' || a.aktion === 'shopFreigabe') antw = liste();
      if (a.aktion === 'mitglieder') antw = { ok: true, obmann: true, kaderListe: [], mitglieder: [], shopAnfragen: [{ id: 'S1', mail: 'mama@x.at', wer: 'Mama', am: '2026-12-25', kinder: [{ name: 'Lena Muster', alter: 10 }] }] };
      if (a.aktion === 'probeListe') antw = { ok: true, probe: [], liste: [], kaderListe: [], kader: [] };
      if (a.aktion === 'verteiler') antw = { ok: true, verteiler: [], gruppen: [], liste: [], kader: [] };
      if (a.aktion === 'shopEntscheiden') antw = { ok: true, text: 'Mama darf jetzt einkaufen.' };
      if (a.aktion === 'wunschSetzen' && kaputt) antw = { ok: false, fehler: 'EINGABE', text: 'Deine Wunschliste ist voll.' };
      else if (a.aktion === 'wunschSetzen') {
        const id = a.kind || 'M0201';
        wuensche[id] = wuensche[id].filter((x) => x !== a.artikel).concat(a.an ? [a.artikel] : []);
        antw = liste();
      }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw) });
    });
    await page.goto(`http://localhost:${PORT}/#${seite}`);
    if (seite !== 'fanshop') return page;
    await page.waitForSelector('dialog.fs-arbeit[open]'); await page.click('dialog.fs-arbeit [data-zu]');
    return page;
  };
  const schmal = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

  // Kind
  let p = await oeffnen(LENA, 'spieler');
  await p.waitForSelector('#fsWunsch:not([hidden])');
  ok(/Noch leer/.test(await p.textContent('#fsWunsch')), 'Kind: leere Wunschliste mit Hinweis');
  await p.click('.fs-oeffnen[data-artikel="STD-02"]'); await p.waitForSelector('dialog.fs-dialog [data-wunsch]');
  ok(!/Warenkorb/.test(await p.textContent('dialog.fs-dialog')) && /Auf die Wunschliste/.test(await p.textContent('[data-wunsch]')), 'Kind: „Auf die Wunschliste“ statt Warenkorb');
  await p.screenshot({ path: OUT + '/w-kind-artikel.png' });
  await p.click('[data-wunsch]'); await p.waitForSelector('[data-wunsch][aria-pressed=true]');
  ok(/Von der Wunschliste/.test(await p.textContent('[data-wunsch]')) && wuensche.M0201.join() === 'STD-02', 'Kind: gespeichert, Knopf wechselt');
  kaputt = true; await p.click('[data-wunsch]'); await p.waitForSelector('.fs-kaufen .meldung.fehler'); kaputt = false;
  ok(/voll/.test(await p.textContent('.fs-kaufen .meldung')) && await p.$eval('[data-wunsch]', (x) => !x.disabled && x.getAttribute('aria-pressed') === 'true'), 'Fehler steht beim Knopf, Stand bleibt');
  await p.click('dialog.fs-dialog [data-zu]');
  await p.click('.fs-oeffnen[data-artikel="STD-06"]'); await p.click('[data-wunsch]'); await p.waitForSelector('[data-wunsch][aria-pressed=true]');
  await p.click('dialog.fs-dialog [data-zu]');
  ok((await p.$$('#fsWunsch .fs-wz')).length === 2 && !/Warenkorb/.test(await p.textContent('#seite')) && await schmal(p), 'Kind: zwei Wünsche in der Liste, nirgends Warenkorb');
  await p.screenshot({ path: OUT + '/w-kind-liste.png' });
  ok(!p.fehler.length, 'Kind: keine JS-Fehler ' + p.fehler.join('|')); await p.context().close();

  // Mama, in beiden Ansichten
  for (const ans of ['fan', 'spieler']) {
    p = await oeffnen(MAMA, ans); await p.waitForSelector('#fsWunsch:not([hidden]) .fs-wz');
    const t = await p.textContent('#fsWunsch');
    ok(/Wunschliste von\s+Lena/.test(t) && !/Paul/.test(t) && (await p.$$('#fsWunsch .fs-wz')).length === 2, `Mama/${ans}: Lenas Wünsche in ihrem Shop, Paul ohne Wünsche fehlt`);
    ok(await p.$$eval('#fsWunsch .fs-korb', (l) => l.length === 2 && l.every((x) => x.disabled)) && await schmal(p), `Mama/${ans}: „In den Warenkorb“ je Wunsch, noch grau`);
    await p.screenshot({ path: `${OUT}/w-mama-${ans}.png` });
    await p.click('#fsWunsch [data-wz="STD-02"]'); await p.waitForSelector('dialog.fs-dialog .fs-korb-gross');
    ok(!(await p.$('[data-wunsch]')) && /In den Warenkorb/.test(await p.textContent('.fs-kaufen')), `Mama/${ans}: im Artikel der Warenkorb`);
    await p.click('dialog.fs-dialog [data-zu]');
    if (ans === 'spieler') {
      await p.click('#fsWunsch [data-weg="STD-02"]');
      await p.waitForFunction(() => document.querySelectorAll('#fsWunsch .fs-wz').length === 1);
      ok(wuensche.M0201.join() === 'STD-06' && p.rufe.some((a) => a.aktion === 'wunschSetzen' && a.kind === 'M0201' && a.an === false), 'Mama nimmt einen Wunsch herunter');
      await p.click('#fsWunsch [data-weg="STD-06"]'); await p.waitForSelector('#fsWunsch', { state: 'hidden' });
      ok(true, 'ohne Wünsche verschwindet die Karte');
    }
    ok(!p.fehler.length, `Mama/${ans}: keine JS-Fehler ` + p.fehler.join('|')); await p.context().close();
  }

  // 0.9.100: Freigabe durch den Obmann
  wuensche.M0201 = ['STD-02']; stand = '';
  p = await oeffnen(Object.assign({}, MAMA, { shopArt: 'eltern' }), 'fan'); await p.waitForSelector('#fsWunsch [data-freigabe]');
  await p.click('#fsWunsch [data-wz="STD-02"]'); await p.click('dialog.fs-dialog [data-freigabe]'); await p.waitForSelector('dialog.fs-dialog .fs-freigabe');
  ok(/bestätigt dich noch/.test(await p.textContent('dialog.fs-dialog .fs-freigabe')) && await p.$eval('dialog.fs-dialog .fs-korb', (x) => x.disabled) && p.rufe.filter((a) => a.aktion === 'shopFreigabe').length === 1, 'Mama ohne Freigabe: erster Tipp fragt den Obmann, danach gesperrt mit Hinweis');
  await p.screenshot({ path: OUT + '/w-freigabe-mama.png' });
  await p.click('dialog.fs-dialog [data-zu]');
  ok(!!(await p.$('#fsWunsch .fs-freigabe')) && !(await p.$('[data-freigabe]')) && await schmal(p) && !p.fehler.length, 'Hinweis steht auch bei der Wunschliste ' + p.fehler.join('|')); await p.context().close();
  p = await oeffnen(Object.assign({}, OBMANN), 'obmann', {}, 'mitglieder'); await p.waitForSelector('.shop-form');
  ok(/Mama von Lena Muster \(10\)/.test(await p.textContent('.shop-form')) && /mama@x\.at/.test(await p.textContent('.shop-form')) && await schmal(p), 'Obmann: Karte „Einkauf freigeben“');
  await p.$eval('#shopAnfragen', (x) => x.scrollIntoView({ block: 'center' })); await p.screenshot({ path: OUT + '/w-freigabe-obmann.png' });
  await p.click('.shop-form [data-ablehnen]'); ok(!p.rufe.some((a) => a.aktion === 'shopEntscheiden'), 'Nein braucht zwei Tipps');
  await p.click('.shop-form [type=submit]'); await p.waitForFunction(() => /darf jetzt/.test(document.querySelector('.shop-form .meldung').textContent));
  ok(p.rufe.some((a) => a.aktion === 'shopEntscheiden' && a.ja === true && a.id === 'S1') && !p.fehler.length, 'Ja wird gespeichert ' + p.fehler.join('|')); await p.context().close();

  // Backend noch ohne shopArt: wie bisher grauer Warenkorb, keine Anfrage
  const alt = Object.assign({}, LENA, { shopArt: undefined });
  p = await oeffnen(alt, 'spieler'); await p.click('.fs-oeffnen[data-artikel="STD-02"]');
  ok(await p.$eval('.fs-kaufen .fs-korb', (x) => x.disabled) && !p.rufe.some((a) => /wunsch/.test(a.aktion)), 'älteres Backend: unverändert');
  await p.context().close();
  // Englisch
  wuensche.M0201 = ['STD-02'];
  p = await oeffnen(MAMA, 'fan', { 'usce.sprache': 'en' }); await p.waitForSelector('#fsWunsch .fs-wz'); await p.waitForTimeout(200);
  ok(/Wish list of\s+Lena/.test(await p.textContent('#fsWunsch')), 'Englisch: Wish list of Lena'); await p.context().close();
  await browser.close(); srv.close();
})();
