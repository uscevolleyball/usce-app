// Aufruf: node tests/ui-zze.test.js . /tmp/shots  (0.9.86: 14 Obmann-Reiter mit Umschaltern, alte Links, Tour über den Umschalter, Update-Karte je Woche)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8831);
const URL0 = 'http://localhost:8831/', API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const OB = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['U18'], hatTrainerdatei: true, wer: 'kind', shop: true };
const leer = { sollEin: 0, sollAus: 0, istEin: 0, istAus: 0 }, stand = new Date().toISOString();
const GRUPPEN = ['Trainergehalt', 'Mitgliedsbeitrag', 'Sponsoren', 'Förderungen', 'Hallenmiete', 'Rücklagen', 'Vereinsheim', 'Trainingscamp 2027'];
const ANTW = {
  ich: { ok: true, benutzer: OB }, jkHallen: { ok: false, text: 'Test' },
  finanzen: { ok: true, stand, hinweis: '', kannDirekt: false, kannBeantragen: true, budget: {}, prae: [], gruppen: GRUPPEN.map((gruppe) => ({ gruppe, text: '', monate: [], summe: leer, buchungen: [], eintragen: true, form: { bezeichnung: 'Bezeichnung', ein: true, aus: true, notiz: true, felder: [] } })) },
  trainergehalt: { ok: true, kannAendern: true, stand, rollen: [{ zeile: 4, rolle: 'Instruktor', stundensatz: 15, turniertag: 50 }], kader: [], trainer: null },
  kassaCamp: { ok: true, freigegeben: true, plaetze: 40, eckdaten: {}, kannSetzen: true, liste: [], stand }, beitraegeOffen: { ok: true, liste: [], summe: 0, stand },
  obmann: { ok: true, stand, monate: [], trainer: [], budget: { monate: [], gruppen: [] } }, praeFreigaben: { ok: true, liste: [], stand }
};
const SOLL = 'updates start events instagram termine spieltage hallen saison mitglieder anwesenheit trikot finanzen obmann fin-beitrag';

async function variante(browser, name, opt) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), page = await ctx.newPage(), fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '0.9.45', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de' });
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify(ANTW[a.aktion] || { ok: true, stand, personen: [], liste: [], mitglieder: [], kaderListe: [], buffet: [], buffets: [], termine: [], news: [], spieltage: [], events: [], live: [], sperren: [], ferien: [], trainer: [], hallen: [] }) }); });
  const gehe = async (h) => { await page.evaluate((x) => { location.hash = '#' + x; }, h); await page.waitForTimeout(250); };
  const da = () => page.evaluate(() => ({ seite: document.querySelector('#seite').dataset.seite, hash: location.hash, taste: (document.querySelector('#navi a.aktiv') || { dataset: {} }).dataset.seite, oben: (document.querySelector('#reiterLeiste a.aktiv') || { dataset: {} }).dataset.reiterSprung, unter: (document.querySelector('#unterLeiste .aktiv') || { dataset: {} }).dataset.unter, breit: document.documentElement.scrollWidth <= document.documentElement.clientWidth }));
  await page.goto(URL0 + '#start'); await page.waitForSelector('#navi a');
  const reiter = await page.$$eval('#navi a', (l) => l.map((a) => a.dataset.reiter).join(' '));
  ok(reiter === SOLL, `${name}: 14 Reiter ${reiter}`);
  // Umschalter: Adresse bleibt, Taste unten und Reiter oben zeigen den Hauptreiter
  for (const [haupt, seiten] of [['spieltage', ['buffet', 'live', 'spieltage']], ['hallen', ['ferien', 'hallen']], ['fin-beitrag', ['fin-camp', 'fin-beitrag']]]) {
    await gehe(haupt);
    for (const s of seiten) {
      await page.click(`#unterLeiste [data-unter="${s}"]`); await page.waitForTimeout(250); const x = await da();
      ok(x.seite === s && x.hash === '#' + s && x.taste === haupt && x.oben === haupt && x.unter === s && x.breit, `${name}: ${haupt} → ${s} ${JSON.stringify(x)}`);
      await page.screenshot({ path: `${OUT}/zze-${name}-${s}.png` });
    }
  }
  // Letzte Seite des Stapels bleibt auch nach dem Neuladen der Hauptreiter
  await gehe('ferien'); await gehe('start'); await page.reload(); await page.waitForSelector('#navi a');
  ok(await page.$eval('#navi a[data-stapel=kalender]', (a) => a.dataset.mitglieder.split(',').includes(a.dataset.seite)), name + ': Kalender-Taste merkt sich einen Reiter');
  // Alte Adressen
  await gehe('gehalt'); await page.waitForSelector('.gehalt-tabelle'); let x = await da(); ok(x.seite === 'obmann' && await page.isVisible('.gehalt-tabelle'), name + ': #gehalt → PRAE & Gehalt, Sätze offen');
  await gehe('fin-foerderung'); await page.waitForSelector('.fin-gruppe[open]'); x = await da();
  ok(x.seite === 'finanzen' && x.hash === '#finanzen' && await page.$$eval('.fin-gruppe[open] .fin-name', (l) => l.map((e) => e.firstChild.textContent).join()) === 'Förderungen', name + ': #fin-foerderung → Gruppe in der Übersicht');
  ok(await page.$$eval('.fin-block', (l) => l.map((e) => e.textContent).join()) === 'Einnahmen,Sportbetrieb,Veranstaltungen,Verwaltung,Weitere Gruppen' && /Vereinsheim/.test(await page.textContent('.fin-gruppen:last-of-type')), name + ': neue Gruppe aus dem Sheet unter „Weitere Gruppen“');
  await page.screenshot({ path: `${OUT}/zze-${name}-finanzen.png` });
  ok(await page.evaluate(() => { localStorage.setItem('usce.startseite', 'gehalt'); return true; })); await page.goto(URL0); await page.reload(); await page.waitForSelector('#navi a'); await page.waitForTimeout(400);
  ok(['start', 'obmann'].includes((await da()).seite), name + ': gespeicherte Startseite „Gehalt“ führt nicht ins Leere'); await page.evaluate(() => localStorage.removeItem('usce.startseite'));
  // Mitglied und Trainer:in: Live bleibt eigener Reiter, kein Umschalter
  await page.evaluate(() => { localStorage.setItem('usce.ansicht', 'spieler'); location.hash = '#live'; }); await page.reload(); await page.waitForSelector('#navi a'); x = await da();
  ok(x.seite === 'live' && x.oben === 'live' && !x.unter, name + ': Mitglied behält den Reiter Live'); await page.evaluate(() => localStorage.setItem('usce.ansicht', 'obmann'));
  // Update-Karte: eine je Woche (Montag 5:00 bis Montag 5:00), nach Kapitel geordnet, jedes Thema und jeder Text nur einmal
  await page.goto(URL0 + '#updates'); await page.reload(); await page.waitForSelector('#karteUpdate');
  const neu = await page.evaluate(() => { const w = NEU_IN.filter((v) => v.woche), kap = Object.keys(NEU_KAPITEL).filter((k) => k !== 'fan').concat('fan');
    return { montag: w.every((v) => new Date(v.woche + 'T12:00:00Z').getUTCDay() === 1), einmal: new Set(w.map((v) => v.woche)).size === w.length, erste: !!NEU_IN[0].woche,
      ordnung: w.every((v) => v.punkte.every((p, i) => !i || kap.indexOf(v.punkte[i - 1].kapitel) <= kap.indexOf(p.kapitel))), doppelt: w.some((v) => new Set(v.punkte.map((p) => p.kapitel + p.text.slice(0, 40))).size < v.punkte.length), themen: NEU_IN[0].punkte.filter((p) => p.thema && !THEMEN.some((t) => t.id === p.thema)).map((p) => p.thema) }; });
  ok(neu.montag && neu.einmal && neu.erste && neu.ordnung && !neu.doppelt && !neu.themen.length, name + ': Regeln der Wochenkarte ' + JSON.stringify(neu));
  const titel = await page.textContent('#karteUpdate h2'), kapitel = await page.$$eval('#karteUpdate .neu-kapitel', (l) => l.map((e) => e.textContent));
  ok(/Updates der Woche vom \d+\. \S+/.test(titel) && await page.$$eval('.karte-update h2', (l) => new Set(l.map((e) => e.textContent)).size === l.length) && new Set(kapitel).size === kapitel.length, `${name}: je Woche eine Karte, oben „${titel}“, ${kapitel.join()}`);
  await page.screenshot({ path: `${OUT}/zze-${name}-updates.png` });
  // Tour zum Ferienplan: Stapel → Reiter → Umschalter
  await gehe('start'); await page.evaluate(() => tourStarten('o-ferien')); const weg = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(500); if ((await da()).seite === 'ferien') break;
    weg.push(await page.evaluate(() => { const w = tourWeg(tour.schritte ? tour.schritte[tour.nr || 0] : { seite: 'ferien', ansicht: 'obmann', ziel: '#feFerien' }); if (w && w.el) w.el.click(); return w && w.text; }));
  }
  ok((await da()).seite === 'ferien' && /Ferienplan/.test(weg[weg.length - 1]), `${name}: Tour führt über den Umschalter ${weg.join(' ')}`);
  ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
  await ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [n, o] of [['iphone', devices['iPhone 13']], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }], ['pc', { viewport: { width: 1280, height: 900 } }]]) await variante(browser, n, o);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
