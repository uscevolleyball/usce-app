// Aufruf: node tests/ui-ze.test.js . /tmp/shots  (0.9.46: Stapel mit Symbolen, Schieben + Karussell, Updates, Fanshop-Editionen, Kassa-Stapel, Kalender-Zoom, Trikot-Karten, PRAE/Belege, Kopf/Fuß, Zeigehand)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8801);
const URL0 = 'http://localhost:8801/', API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { shop: true, name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'U13, U14', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name, status: 'geplant', grund: '', hinweis: '', meins: true,
  grundAnzeige: 'haupt', trainer: [{ funktion: 'Haupttrainer:in', name: OB.name }], assistenz: [], zusagen: { zu: ['A', 'B', 'C'], ab: ['D'] } }, extra || {});
const TERMINE = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['U13', 'U14'], auswahl: { kader: [], coTrainings: false }, trainerListe: [OB.name], rueckblick: [],
  termine: [0, 1, 2, 3, 4, 5, 6].map((n) => T('t' + n, n)).concat([T('u0', 0, { beginn: '18:30', ende: '19:30', training: 'Minivolleys', kader: 'Minivolleys' })]) });
const NAMEN = ['September', 'Oktober', 'November', 'Dezember', 'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August'];
const jetzt = new Date(), saison = jetzt.getMonth() >= 8 ? jetzt.getFullYear() : jetzt.getFullYear() - 1;
const PRAE = { ok: true, saison: saison + '/' + String(saison + 1).slice(2), stand: new Date().toISOString(), summe: { stunden: '318:30', lohn: '4.047,50 €' },
  monate: NAMEN.map((n, i) => ({ nr: (i + 8) % 12 + 1, jahr: i < 4 ? saison : saison + 1, name: n, stunden: '10:30', einheiten: '5', trainingstage: '5', turniertage: '0', turnierbetrag: '0,00 €', lohn: '105,50 €', gesendet: i < 2, freigegeben: i < 1, ueberwiesen: i < 1, status: ['überwiesen', 'übermittelt'][i] || '', kader: [] })) };
const EING = { ok: true, stand: new Date().toISOString(), gruppen: ['Kleinfeld'], gesperrt: [], sondertage: [], freiTage: [],
  belege: [{ datum: saison + '-09-12', betrag: 23.5, text: 'Tape', url: '' }, { datum: saison + '-10-03', betrag: 40, text: 'Bälle', url: '' }] };
const VAR = [{ id: 'V1', gruppe: 'G2', name: 'Heim schwarz-gold', bild: 'B1', status: 'frei', vonName: 'X', grund: '' }, { id: 'V2', gruppe: 'G2', name: 'Auswärts weiß', bild: 'B2', status: 'frei', vonName: 'X', grund: '' }];
const TRIKOT = { ok: true, darfVerwalten: true, darfNummern: true, preis: 40, kaderAlle: ['U13', 'U14', '2LLD'], kaderAusgeblendet: [], pflicht: [], trainer: [], antraege: 0, sponsoren: [],
  gruppen: [{ id: 'G2', name: 'Kleinfeld', kader: ['U13', 'U14'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [], darfDesign: false, stimmen: { V1: 3, V2: 1 }, varianten: VAR,
    mitglieder: [{ id: 'M0002', name: 'Berger-Maximiliane Anna', kader: ['U13'], nummer: 7, ersatz: false, groesse: '', stimme: 'V1', bezahlt: 'bestand', kopf: { k: 'b'.repeat(24), n: 'Anni' } }, { id: 'M0003', name: 'Neu Nora', kader: ['U14'], nummer: 0, ersatz: false, groesse: '', stimme: '' }] }] };
const BILD = 'data:image/png;base64,' + fs.readFileSync(path.join(ROOT, 'icons/icon-192.png')).toString('base64');
const monate = PRAE.monate.map((m) => ({ jahr: m.jahr, monat: m.nr, key: m.jahr + '-' + m.nr, name: m.name }));
const ANTW = (a) => ({ ich: { ok: true, benutzer: OB }, termine: TERMINE(), prae: PRAE, eingaben: EING, trikot: TRIKOT, trikotBild: { ok: true, id: a.id, bild: BILD }, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
  events: { ok: true, heute: iso(0), events: [], live: [] }, spieltage: { ok: true, spieltage: [], darfEintragen: false, kaderWahl: [], orte: [] }, team: { ok: true, gruppen: [] },
  obmann: { ok: true, stand: '', monate: [], trainer: [], budget: { stand: '', monate: [], gruppen: [], summe: {} } },
  kassa: { ok: true, kannUeberweisen: true, monate, stand: new Date().toISOString(), trainer: [], budget: { stand: '', gruppen: { kopf: ['Gruppe'], zeilen: [], summe: [] }, monate: { kopf: ['Monat'], zeilen: [], summe: [] } } },
  trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } } }[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], konten: [], buffet: [], termine: [], fehler: [] });

async function seite(browser, opt, ansicht, extra) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    Object.assign({ 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': ansicht, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de' }, extra));
  const page = await ctx.newPage(); page.fehler = [];
  page.on('pageerror', (e) => page.fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ANTW(JSON.parse(r.request().postData()))) }));
  await page.goto(URL0 + '#start'); await page.waitForSelector('#navi a');
  page.gehe = async (h, warte) => { await page.evaluate((x) => { location.hash = '#' + x; }, h); await page.waitForSelector(warte || '#seite'); await page.waitForTimeout(250); };
  page.bild = (n) => page.screenshot({ path: `${OUT}/ze-${n}.png` });
  return page;
}
const mitte = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const IP = { ...devices['iPhone 13'], viewport: { width: 440, height: 830 } }, KLEIN = { ...devices['iPhone 13'], viewport: { width: 375, height: 667 } };

  // ── Stapel, Symbole, Schieben ──
  const zahl = { spieler: 6, trainer: 6, obmann: 6, kassier: 4 };
  for (const [gn, g] of [['gross', IP], ['klein', KLEIN], ['pc', { viewport: { width: 1280, height: 900 } }]]) for (const ans of ['spieler', 'trainer', 'obmann', 'kassier']) for (const thema of gn === 'gross' ? ['dunkel', 'hell'] : ['dunkel']) {
    const tag = [gn, ans, thema].join('/'), page = await seite(browser, g, ans, { 'usce.thema': thema });
    const t = await page.$$eval('#navi a', (l) => l.map((a) => { const r = a.getBoundingClientRect(), s = a.querySelector('.st-sub'); return { l: r.left, r: r.right, ikon: !!a.querySelector('.st-ikon'), breit: s.scrollWidth - s.clientWidth, titel: s.textContent, punkte: a.querySelectorAll('.st-punkte i').length, n: (a.dataset.mitglieder || '').split(',').filter(Boolean).length }; }));
    ok(t.length === zahl[ans], `${tag}: ${zahl[ans]} Stapel in der Fußleiste (${t.length})`);
    ok(t.every((x) => x.ikon && x.titel), `${tag}: jeder Stapel mit Symbol und Kartenname`);
    ok(t.every((x) => x.n < 2 || x.punkte === x.n), `${tag}: ein Punkt je Karte ` + t.map((x) => x.punkte + '/' + x.n));
    ok(t.every((x) => x.l >= 0 && x.r <= g.viewport.width + 0.5), `${tag}: alle Stapel ohne Wischen sichtbar`);
    ok(t.every((x) => x.breit <= 1), `${tag}: Kartennamen nicht abgeschnitten ` + t.filter((x) => x.breit > 1).map((x) => x.titel));
    ok(await page.$eval('#navi', (n) => /updates/.test(n.firstElementChild.dataset.reiter || n.firstElementChild.dataset.seite)), `${tag}: Updates ganz links`);
    ok(await page.$$eval('#navi .st-punkte', (l) => l.every((p) => { const i = p.querySelectorAll('i'), r = p.closest('a').getBoundingClientRect(); return !i.length || (i[0].getBoundingClientRect().left > r.left + 2 && i[i.length - 1].getBoundingClientRect().right < r.right - 2); })), `${tag}: Punkte innerhalb der Taste`);
    if (gn !== 'pc') await page.bild(`navi-${gn}-${ans}-${thema}`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${tag}: kein seitliches Überlaufen`);
    ok(!page.fehler.length, `${tag}: keine Skriptfehler ` + page.fehler.join(' | '));
    const soll = { spieler: 'updates verein kalender buffet profil fanshop', trainer: 'updates verein kalender team abrechnung fanshop', obmann: 'updates verein kalender mitglieder finanzen fanshop', kassier: 'updates verein kassa fanshop' }[ans];
    const ist = await page.$$eval('#navi a', (l) => l.map((a) => a.dataset.stapel || a.dataset.seite).join(' '));
    ok(ist === soll, `${tag}: Reihenfolge der Stapel ${ist}`);
    if (gn === 'gross') {
      const tasten = await page.$$('#navi a'), a = await tasten[0].boundingBox(), z = await tasten[2].boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + 25); await page.mouse.down(); await page.waitForTimeout(330);
      ok(await page.$('.glas-linse') && await page.$('.stapel-karussell'), `${tag}: Halten zeigt Glaslinse und Karussell`);
      await page.mouse.move(z.x + z.width / 2, z.y + 25, { steps: 8 }); await page.waitForTimeout(280);
      ok(await page.$$eval('.sk-karte', (l) => l.findIndex((k) => k.classList.contains('vorne'))) === 2, `${tag}: Karussell dreht zum Stapel unter dem Finger`);
      await page.bild(`schieben-${ans}-${thema}`);
      const zielHash = await tasten[2].getAttribute('href');
      ok(!(await page.evaluate((h) => location.hash === h, zielHash)), `${tag}: gewechselt wird erst beim Loslassen`);
      await page.mouse.up(); await page.waitForTimeout(550);
      ok(await page.evaluate((h) => location.hash === h, zielHash), `${tag}: Loslassen öffnet ${zielHash}`);
      ok(!(await page.$('.glas-linse')) && !(await page.$('.stapel-karussell')), `${tag}: Linse und Karussell wieder weg`);
    }
    await page.context().close();
  }

  // ── Pillenleiste schieben ──
  { const page = await seite(browser, IP, 'spieler'); const p = await page.$$('.reiter-leiste a'), a = await p[0].boundingBox(), z = await p[1].boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + 12); await page.mouse.down(); await page.waitForTimeout(330); await page.mouse.move(z.x + z.width / 2, z.y + 12, { steps: 6 }); await page.waitForTimeout(200);
    ok(await page.$('.reiter-leiste .glas-linse') && await page.$('.stapel-karussell.sk-innen'), 'Pillen: Glaslinse mit Karussell der Reiter'); await page.waitForTimeout(250); await page.bild('pillen');
    ok(await page.$$eval('.sk-karte', (l) => l.length === document.querySelectorAll('.reiter-leiste a').length && l.findIndex((x) => x.classList.contains('vorne')) === 1), 'Pillen: eine Karte je Reiter, die unter dem Finger vorne');
    ok(await page.evaluate(() => document.querySelector('.sk-innen .vorne').getBoundingClientRect().top >= document.querySelector('.reiter-leiste').getBoundingClientRect().bottom), 'Pillen: Karussell liegt unter der Leiste');
    ok(await page.evaluate(() => Object.values(STAPEL).flat().flatMap((s) => s[2]).every((k) => SHOP_EDITIONEN.some((e) => e[3] === k) || REITER_BILD[REITER_BILD_VON[k]])), 'Pillen: jeder Stapel-Reiter hat ein Symbol');
    const h = await p[1].getAttribute('href'); await page.mouse.up(); await page.waitForTimeout(550);
    ok(await page.evaluate((x) => location.hash === x, h) && !(await page.$('.stapel-karussell')), 'Pillen: Loslassen öffnet ' + h);
    await page.gehe('kollektionen', '.fs-arbeit'); await page.click('.fs-arbeit [data-zu]'); await page.gehe('fanshop', '#fsRaster'); await page.waitForTimeout(200);
    { const q = await page.$$('.reiter-leiste a'), s = await q[0].boundingBox(), e = await q[2].boundingBox();   // Embleme, lange rollende Leiste
      await page.mouse.move(s.x + 20, s.y + 12); await page.mouse.down(); await page.waitForTimeout(330); await page.mouse.move(e.x + e.width / 2, e.y + 12, { steps: 6 }); await page.waitForTimeout(450);
      ok(await page.$('.sk-innen .vorne img'), 'Karussell im Fanshop zeigt die Embleme'); await page.bild('karussell-fanshop'); await page.mouse.up(); await page.waitForTimeout(500); }

    // ── Kopf, Fuß, Menü ──
    ok(!(await page.$eval('.kopf', (k) => /Vereinsapp/.test(k.innerText))), 'Kopfzeile ohne sichtbaren Text');
    ok(await page.getAttribute('#instaKnopf', 'href') === 'https://www.instagram.com/usc_eugendorf_volleyball', 'Fußzeile: Instagram-Knopf');
    const f = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return { i: r('#instaKnopf'), n: r('.fuss-name'), nv: r('#navi'), fb: r('.fuss-mitte').top, b: innerWidth }; });
    ok(f.i.left < 30 && Math.abs(f.i.width - f.i.height) < 1, 'Instagram rund links im Eck');
    ok(Math.abs(f.n.left + f.n.width / 2 - f.b / 2) < 4 && f.n.top > f.fb, '„VereinsApp Volleyball“ mittig unter Feedback');
    ok(f.i.top >= f.nv.bottom - 1, 'Fußzeile überdeckt die Stapel nicht');
    const m = await page.$$eval('.menue-eintrag', (l) => l.map((x) => x.textContent.trim())); const k = m.indexOf('Kontakt per E-Mail');
    ok(k > 0 && /Datenschutz/.test(m[k - 1]) && /Abmelden/.test(m[k + 1]), 'Menü: Kontakt zwischen Datenschutz und Abmelden');
    ok(/^mailto:usce\.volleyball@gmail\.com/.test(await page.getAttribute('#menueKontakt', 'href')), 'Kontakt öffnet eine Mail ans Vereinspostfach');
    await page.gehe('updates', '#keineNeuheiten'); ok(/Keine Neuheiten/.test(await page.textContent('#seite')), 'Updates leer: „Keine Neuheiten“'); await page.bild('updates-leer');
    await page.context().close(); }

  // ── Updates mit Karten ──
  { const page = await seite(browser, IP, 'trainer', { 'usce.neu.gesehen': '0.9.45', 'usce.neu.erst': '{}' });
    ok(!(await page.$('#seite .karte-update')), 'Start: keine Update-Karte mehr im Verein-Stapel');
    await page.gehe('updates', '#updatesInhalt .karte-update'); ok(/0\.9\.51/.test(await page.textContent('#updatesInhalt')) && (await page.$$('.karte-update')).length === 2, 'Updates zeigt eine Karte für alles vom 22.12. und eine für den Ferienplan'); await page.bild('updates'); await page.context().close(); }

  // ── Fanshop ──
  { const page = await seite(browser, IP, 'spieler'); let gesamt = 0; const alle = new Set();
    const reiter = await page.evaluate(() => SHOP_REITER.map((x) => x[0]));
    ok(reiter.join() === 'fanshop,shop-fruehling,shop-ostern,shop-sommer,shop-herbst,shop-winter,shop-weihnachten,shop-sonder,shop-maskottchen,kollektionen', 'Fanshop: Reihenfolge der Editionen');
    for (const r of reiter) {
      await page.gehe(r, r === 'kollektionen' ? '.fs-kollektion' : '#fsRaster');
      const src = await page.$$eval('#seite img', (l) => l.map((i) => i.getAttribute('src')).filter((s) => /^bilder\//.test(s || ''))); src.forEach((s) => alle.add(s));
      const n = await page.$$eval(r === 'kollektionen' ? '.fs-kollektion' : '#fsRaster .fs-artikel', (l) => l.length); gesamt += n; console.log('    ' + r + ': ' + n);
      ok(n > 0, 'Fanshop ' + r + ' hat Inhalt'); ok(!(await page.$$eval('#seite .fs-korb', (l) => l.some((b) => !b.disabled))), 'Fanshop ' + r + ': nichts bestellbar');
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'Fanshop ' + r + ': kein Überlaufen');
      if (['fanshop', 'shop-fruehling', 'shop-sonder', 'kollektionen'].includes(r)) { await page.waitForTimeout(300); await page.bild('shop-' + r); }
    }
    const z = await page.evaluate(() => { const o = {}; SHOP_ARTIKEL.forEach((a) => { o[a.edition] = (o[a.edition] || 0) + 1; }); return { o, k: SHOP_KOLLEKTIONEN.length, b: SHOP_ARTIKEL.map((a) => a.bild), d: SHOP_ARTIKEL.length }; });
    console.log('    ' + JSON.stringify(z.o)); ok(z.k === 10, '10 Kollektionen');
    const fehlt = await page.evaluate(async () => { const t = [...new Set(JSON.stringify([SHOP_ARTIKEL, SHOP_KOLLEKTIONEN, SHOP_EDITIONEN]).match(/bilder\/[^"]+/g) || [])]; const w = []; for (const s of t) if (!(await fetch(s, { method: 'HEAD' })).ok) w.push(s); return { n: t.length, w }; });
    ok(fehlt.w.length === 0, 'alle Bildverweise vorhanden (' + fehlt.n + ') ' + fehlt.w.slice(0, 5)); for (const s of alle) if (!fs.existsSync(path.join(ROOT, s))) ok(false, 'Bild fehlt ' + s);
    ok(!page.fehler.length, 'Fanshop: keine Skriptfehler ' + page.fehler.join('|')); await page.context().close(); }

  // ── Kassa ──
  { const page = await seite(browser, IP, 'kassier'); await page.gehe('kassa/budget'); ok(await page.evaluate(() => location.hash) === '#kassa-budget', 'Kassa: alte Links #kassa/budget führen in den Stapel');
    for (const k of ['kassa', 'kassa-antraege', 'kassa-budget', 'kassa-belege', 'kassa-bank', 'kassa-export', 'kassa-camp']) { await page.gehe(k); ok(await page.$eval('#navi a.aktiv', (a) => a.dataset.stapel) === 'kassa' && !page.fehler.length, 'Kassa-Karte ' + k + ' ' + page.fehler.join('|')); }
    await page.bild('kassa'); await page.context().close(); }

  // ── Trainer: PRAE, Belege, Zoom ──
  { const page = await seite(browser, IP, 'trainer'); await page.gehe('prae', '#praeStand');
    const h = await page.$$eval('#seite section.karte h2', (l) => l.slice(0, 3).map((x) => x.textContent)); ok(/Saison-Vorausschau/.test(h[0]) && /Bisher geleistet/.test(h[1]), 'PRAE: Vorausschau, dann Ist-Stand ' + h); ok(/^\d{1,3}:(00|30)$/.test(await page.textContent('#praeStand strong')), 'PRAE: Stunden aus „10:30“ richtig summiert ' + await page.textContent('#praeStand strong')); await page.bild('prae');
    ok(await page.evaluate(() => /Meine Unterschrift/.test(document.querySelector('#seite').textContent)), 'PRAE: Unterschrift beim Trainer');
    await page.gehe('beleg', '#belegeArchiv details'); await page.waitForTimeout(200);
    const b = await page.$$eval('#seite section.karte h2', (l) => l.map((x) => x.textContent)); ok(b.join('|') === 'Beleg hochladen|Aktuell eingereichte Belege|Archiv', 'Belege: Reihenfolge ' + b.join('|'));
    ok(/Bälle/.test(await page.textContent('#belegeAktuell')) && /Tape/.test(await page.textContent('#belegeArchiv')) && !/Tape/.test(await page.textContent('#belegeAktuell')), 'Belege: überwiesener Monat im Archiv'); await page.bild('beleg');
    await page.gehe('termine'); await page.evaluate(() => { const b = [...document.querySelectorAll('#seite .umschalter button')].find((x) => /Woche/.test(x.textContent)); b.click(); }); await page.waitForSelector('.wr-block');
    const druck = async (sel) => { const e = await page.$(sel); await e.evaluate((x) => x.scrollIntoView({ block: 'center' })); await page.waitForTimeout(150); const r = await e.boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + Math.min(r.height / 2, 30)); await page.mouse.down(); await page.waitForTimeout(750); await page.mouse.up(); await page.waitForTimeout(250); };
    await druck('.wr-block'); ok(await page.$('.kz-dialog[open] .kz-karte'), 'Woche: langer Druck vergrößert das Training'); await page.bild('zoom-woche');
    ok(await page.$$eval('.kz-karte', (l) => l.length) >= 1, 'Zoom zeigt überlappende Trainings'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    await page.evaluate(() => { const b = [...document.querySelectorAll('#seite .umschalter button')].find((x) => /Monat/.test(x.textContent)); b.click(); }); await page.waitForSelector('.mb-zelle');
    await druck(`.mb-zelle[data-tag-oeffnen="${iso(0)}"]`); await page.bild('zoom-monat'); ok(await page.$$eval('.kz-dialog[open] .kz-karte', (l) => l.length) === 2, 'Monat: langer Druck zoomt den Tag');
    ok(!page.fehler.length, 'Trainer: keine Skriptfehler ' + page.fehler.join('|')); await page.context().close(); }

  // ── Trikot + Tour ──
  for (const thema of ['dunkel', 'hell']) { const page = await seite(browser, IP, 'obmann', { 'usce.thema': thema }); await page.gehe('trikot', '.tr-team-knopf');
    ok(await page.$$eval('.tr-team', (l) => l.length) >= 2, 'Trikot: eigene Karte je Kader'); ok(await page.$$eval('.tr-unterkarte', (l) => l.every((x) => !x.offsetHeight)), 'Trikot startet zugeklappt');
    await page.click('.tr-team-knopf'); const kl = await page.$$('.tr-team .tr-klapp'); ok(/Trikot-Varianten/.test(await kl[0].textContent()) && /Nummernvergabe/.test(await kl[1].textContent()), 'Trikot: zwei Knöpfe in der Unterkarte');
    await kl[0].click(); await kl[1].click(); await page.waitForTimeout(300); ok(!(await page.$('dialog[open]')), 'Trikot: Knöpfe klappen auf, keine weitere Karte');
    ok(await page.$eval('.tr-mitglied', (l) => /Berger/.test(l.querySelector('.tr-person').textContent) && !!l.querySelector('.tr-bestand') && !/Bestand/.test(l.innerText)), 'Trikot: Nachname unter dem Bild, grüner Haken statt Pille');
    await page.screenshot({ path: `${OUT}/ze-trikot-${thema}.png`, fullPage: true }); 
    if (thema === 'hell') { await page.gehe('obmann'); ok(!(await page.$('#unterschriftKarte')), 'Obmann: keine Unterschrift-Karte'); }
    else { await page.gehe('hilfe'); await page.evaluate(() => { const b = [...document.querySelectorAll('#seite button')].find((x) => /Zeig|Tour/.test(x.textContent)); b.click(); }); await page.waitForTimeout(900); ok(await page.$eval('#tourHand', (h) => !h.hidden), 'Tour: Zeigehand sichtbar'); await page.bild('hand'); }
    ok(!page.fehler.length, 'Trikot ' + thema + ': keine Skriptfehler ' + page.fehler.join('|')); await page.context().close(); }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
