// Aufruf: node tests/ui-zwei-trikots.test.js . /tmp/shots  (0.9.117: Damen + Mixed = zwei Trikots im Profil und beim Obmann)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.'), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8797);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = { name: 'Muster Mia', vorname: 'Mia', email: 'mia@example.org', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['3LLD', '2LL Mixed'], hatTrainerdatei: true, mitgliedsId: 'M0036', wer: 'kind' };
const liste = [{ id: 'G6', name: '3LLD', nummer: 9, bezahlt: 'bestand' }, { id: 'G7', name: '2LL Mixed', nummer: 0, bezahlt: '' }];
const PROFIL = { ok: true, vorname: 'Mia', nachname: 'Muster', id: 'M0036', mitglied: true, kader: B.spielt, spielt: B.spielt, rollen: B.rollen, name: B.name, email: B.email, weitere: [], personKey: 'a'.repeat(24),
  trikot: { text: 'Trikot', betrag: 40 }, konto: { inhaber: 'USC Eugendorf', iban: 'AT611904300234573201', bic: '' }, trikotInfo: { neu: false, nummer: 9, bezahlt: 'bestand', gruppen: [], liste },
  karte: { art: 'semester', tarif: 'Semesterbeitrag Großfeld', sonder: false, offen: 160, zeilen: [{ text: '1. Semester (Sep–Feb)', betrag: 160, feld: 'sem1', bezahlt: true }, { text: '2. Semester (Mär–Aug)', betrag: 160, feld: 'sem2', bezahlt: false, faellig: '2027-03-15' }] } };
const tr = [{ id: 'G6', name: '3LLD', nummer: 9 }, { id: 'G7', name: '2LL Mixed', nummer: 0 }];
const g = (id, name, kader, mitglieder) => ({ id, name, kader, von: 1, bis: 99, ersatzVon: 0, ersatzBis: 0, groessen: [], design: [], varianten: [], stimmen: {}, mitglieder });
const m = (id, name, vorname, kader, nummer, trikots) => ({ id, name, vorname, kader, nummer, ersatz: false, groesse: '', stimme: '', bezahlt: nummer ? 'bestand' : '', trikots });
const TRIKOT_O = { ok: true, darfVerwalten: true, darfNummern: true, preis: 40, kaderAlle: ['3LLD', '1LL Mixed', '2LL Mixed'], kaderAusgeblendet: [], pflicht: [], trainer: [], antraege: 0, sponsoren: [],
  gruppen: [g('G6', '3LLD', ['3LLD'], [m('M0036', 'Muster Mia', 'Mia', B.spielt, 9, tr), m('M0033', 'Beispiel Lea', 'Lea', ['3LLD'], 4, [])]),
    g('G8', '1LL Mixed', ['1LL Mixed'], []), g('G7', '2LL Mixed', ['2LL Mixed'], [m('M0036', 'Muster Mia', 'Mia', B.spielt, 0, tr), m('M0011', 'Test Max', 'Max', ['2LL Mixed'], 21, [])])] };
const eig = (id, name, nummer) => ({ id, name, von: 1, bis: 99, groessen: [], belegt: [], nummer, ersatz: false, groesse: '', stimme: '', stimmen: {}, varianten: [] });
const TRIKOT_P = { ok: true, sponsoren: [], preis: 40, karten: [{ id: 'M0036', vorname: 'Mia', gruppen: [eig('G6', '3LLD', 9), eig('G7', '2LL Mixed', 0)] }] };
const START = { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(B), 'usce.mitgliedFrage': 'nein', 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'spieler' };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['schmal', { viewport: { width: 320, height: 640 } }], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), page = await ctx.newPage(), fehler = [], aufrufe = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const x = { ich: { ok: true, benutzer: B }, termine: { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: [], termine: [], rueckblick: [] }, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
        profil: PROFIL, team: { ok: true, gruppen: [] }, trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } }, trikot: a.ansicht === 'spieler' ? TRIKOT_P : TRIKOT_O }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(x || { ok: true, text: 'Übermittelt!' }) });
    });
    await page.addInitScript((werte) => { if (!localStorage.getItem('usce.token')) Object.entries(werte).forEach(([k, v]) => localStorage.setItem(k, v)); }, START);
    const ueberlauf = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.goto('http://localhost:8797/#profil'); await page.waitForSelector('.tr-stueck');
    const st = await page.$$eval('.tr-stueck', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ')));
    ok(st.length === 2 && /3LLD ?Nr\. 9/.test(st[0]) && /gilt als bezahlt/.test(st[0]) && /Mixed/.test(st[1]) && /noch keine Nummer/.test(st[1]), `${name}: beide Trikots aufgelistet ${JSON.stringify(st)}`);
    ok(/2 Trikots · je/.test(await page.textContent('.beitrag.trikot .beitrag-titel')), `${name}: Überschrift mit Anzahl und Preis`);
    ok((await page.$$('.tr-stueck[data-gruppe=G6] form, .tr-stueck[data-gruppe=G6] .zahl-knopf')).length === 0 && await page.$eval('.tr-stueck[data-gruppe=G7] .zahl-knopf', (k) => k.dataset.zweck) === 'Mia Muster Trikot 2LL Mixed', `${name}: nur das offene Trikot ist zu zahlen, Zweck nennt das Team`);
    await page.waitForSelector('#trp-M0036-G7'); ok((await page.$$('.tr-profil')).length === 2, `${name}: je Trikot eine Karte für die Nummernwahl`);
    ok(await ueberlauf() <= 0, `${name}: Profil ohne seitlichen Überlauf`);
    await page.addStyleTag({ content: 'header, nav, footer { display: none !important }' });
    await page.locator('.mitgliedskarte').first().screenshot({ path: `${OUT}/zwei-${name}-profil.png` });
    await page.fill('.tr-stueck[data-gruppe=G7] input[name=nummer]', '21'); await page.click('.tr-stueck[data-gruppe=G7] .pb-knopf'); await page.waitForTimeout(300);
    const a = aufrufe.find((x) => x.aktion === 'trikotMelden'); ok(a && a.gruppe === 'G7' && a.id === 'M0036' && String(a.nummer) === '21', `${name}: Meldung geht an das Mixed-Trikot`);
    await page.evaluate(() => { localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#trikot'; }); await page.reload(); await page.waitForSelector('#tr-G6', { state: 'attached' });
    ok(await page.$$eval('.tr-team', (l) => l.map((x) => x.dataset.kader).join()) === '3LLD,1LL Mixed,2LL Mixed', `${name}: Karten 3LLD und Mixed, kein 3DLL`);
    await page.$$eval('.tr-team', (l) => l.filter((x) => x.dataset.kader !== '1LL Mixed').forEach((x) => x.querySelectorAll('[data-tr-klapp]').forEach((k) => { if (!k.dataset.trKlapp.endsWith('varianten')) k.click(); })));
    const zwei = await page.$$eval('.tr-mitglied', (l) => l.filter((x) => x.querySelector('.tr-zwei')).map((x) => x.closest('.tr-team').dataset.kader + ':' + x.querySelector('.tr-info').textContent));
    ok(zwei.join('|') === '3LLD:2 Trikots2LL Mixed: offen|2LL Mixed:2 Trikots3LLD: Nr. 9', `${name}: Obmann sieht das zweite Trikot ${zwei.join('|')}`);
    ok(await ueberlauf() <= 0, `${name}: Trikot-Reiter ohne seitlichen Überlauf`);
    await page.addStyleTag({ content: 'header, nav, footer { display: none !important }' });
    await page.locator('#tr-G6').screenshot({ path: `${OUT}/zwei-${name}-obmann.png` });
    ok(!fehler.length, `${name}: keine JS-Fehler ${fehler.join(' | ')}`);
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
