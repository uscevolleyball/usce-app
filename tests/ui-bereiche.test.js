// Aufruf: node tests/ui-bereiche.test.js . /tmp/shots  (0.9.123: Ansicht Obmann in zwei Bereichen – Karten, Filter, Links, Reminder)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8871;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = 'basti@example.org', P = 'philipp@example.org';
const tag = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const M = (nr, vorname, nachname, kader) => ({ zeile: 4 + nr, id: 'M' + String(nr).padStart(4, '0'), status: 'Aktiv', vorname, nachname, kader, jahrgang: '2000', geburtsdatum: '01.01.2000', mobil: '', email: '', kopf: null, karte: null, beitritt: { wert: '', auto: false } });
const LEUTE = [M(1, 'Uta', 'Jung', ['U14']), M(2, 'Lisa', 'Liga', ['1LLD']), M(3, 'Mia', 'Mixed', ['1LL Mixed']), M(4, 'Hugo', 'Hobby', ['Hobby Mixed', '2LL Mixed']), M(5, 'Bea', 'Beides', ['2LLD', '2LL Mixed']), M(6, 'Nora', 'Neu', [])];
const KADER = ['Anfänger', 'Hobby Kids', 'KF+', 'Kleinfeld', 'Minivolleys', 'U13', 'U14', 'U14 LK', 'U16 LK', 'U16 T1', 'U16 T2', 'U18 T1', 'U18 T2', 'U20', '1LLD', '2LLD', '3LLD', '1LL Mixed', '2LL Mixed', 'Hobby Mixed'];
const T = (id, n, training, kader) => ({ id, datum: tag(n), beginn: '18:00', ende: '19:30', training, kader, ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Tom', status: 'geplant', trainer: [], typ: 'training' });
const AUFG = { damen: [{ art: 'prae', anzahl: 1, titel: 'PRAE freigeben', text: 'Tom', link: '#obmann' }], mixed: [{ art: 'anfrage', anzahl: 1, titel: 'Termin bestätigen', text: 'Hobby Mixed', link: '#termine' }] };
const beitrag = (m, offen) => ({ id: m.id, zeile: m.zeile, name: m.vorname + ' ' + m.nachname, vorname: m.vorname, nachname: m.nachname, kader: m.kader.join(', '), mobil: '', hatEmail: true, offen, posten: [{ text: '1. Semester', betrag: offen, feld: 'sem1' }] });
const FIN = { ok: true, gruppen: [{ gruppe: 'Mitgliedsbeitrag', summe: { istEin: 100, istAus: 0, sollEin: 200, sollAus: 0 }, posten: [], monate: [], eintraege: [], zeilen: [] }], budget: { gruppen: [], monate: [] }, stand: new Date().toISOString() };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const auf = async (opt, thema, o = {}) => {
    const U = { name: o.name || 'Bammer Philipp', vorname: 'Philipp', email: P, rollen: o.rollen || ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['U14'], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true };
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', reducedMotion: o.ruhig ? 'reduce' : 'no-preference' }), s = { aufrufe: [], fehler: [], reminder: null };
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
      Object.assign({ 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema }, o.speicher));
    s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message + ' @' + ((e.stack || '').match(/at (\S+) /) || [])[1]));
    await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await s.page.route(API, async (r) => {
      const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
      let x = { ok: true };
      if (a.aktion === 'ich') x = { ok: true, benutzer: U };
      if (a.aktion === 'zustaendig') x = o.alt ? { ok: false, fehler: 'AKTION' } : { ok: true, obleute: [{ email: P, name: 'Bammer Philipp' }, { email: B, name: 'Ibertsberger Sebastian' }], bereiche: [{ id: 'nachwuchs', name: 'Nachwuchs', mails: [P] }, { id: 'erwachsen', name: 'Damen', mails: [P] }, { id: 'mixed', name: 'Mixed, Hobby', mails: [B] }] };
      if (a.aktion === 'news') x = Object.assign({ ok: true, news: [{ id: '1', art: 'info', titel: 'Info U14', fuer: 'U14' }, { id: '2', art: 'info', titel: 'Info Mixed', fuer: '1LL Mixed' }, { id: '3', art: 'info', titel: 'Info alle', fuer: 'Alle' }], kaderListe: KADER, aufgaben: AUFG.damen.concat(AUFG.mixed) }, o.alt ? {} : { aufgabenJe: AUFG });
      if (a.aktion === 'termine') x = { ok: true, von: tag(0), bis: tag(42), termine: [T('t1', 1, 'U14', 'U14'), T('t2', 2, 'Hobby Mixed', '1LL Mixed, 2LL Mixed')], rueckblick: [], kaderListe: KADER, anfragen: [], sperren: [], ferien: [], stand: new Date().toISOString() };
      if (a.aktion === 'mitglieder') x = { ok: true, obmann: true, alle: a.alle, kaderListe: KADER.map((n) => ({ name: n, anzahl: LEUTE.filter((m) => m.kader.includes(n)).length })), kaderAlle: KADER, ohneKader: 1, reaktiviert: [], mitglieder: LEUTE,
        zahlungenOffen: [Object.assign({ feld: 'sem1', text: '1. Semester', betrag: 90, am: tag(-1) }, LEUTE[0]), Object.assign({ feld: 'sem1', text: '1. Semester', betrag: 80, am: tag(-1) }, LEUTE[2])] };
      if (a.aktion === 'probeListe') x = { ok: true, kaderListe: KADER, anzahl: 3, liste: [] };
      if (a.aktion === 'verteiler') x = { ok: true, verteiler: [] };
      if (a.aktion === 'bilder') x = { ok: true, bilder: {} };
      if (a.aktion === 'finanzen') x = FIN;
      if (a.aktion === 'praeFreigaben') x = { ok: true, offen: [], liste: [] };
      if (a.aktion === 'obmann') x = { ok: true, monate: [], trainer: [] };
      if (a.aktion === 'trainergehalt') x = { ok: false, fehler: 'DATEI', text: 'fehlt' };
      if (a.aktion === 'antraege') x = { ok: true, antraege: [] };
      if (a.aktion === 'jkHallen') x = { ok: false, fehler: 'DATEI', text: 'fehlt' };
      if (a.aktion === 'sperren') x = { ok: true, sperren: [], jahreskalender: [], hallen: ['VSE', 'MSE', 'VSK'], stand: new Date().toISOString() };
      if (a.aktion === 'spieltage') x = { ok: true, spieltage: [{ datum: tag(3), kader: ['1LLD'], ort: 'Salzburg' }, { datum: tag(4), kader: ['1LL Mixed'], ort: 'Hallein' }] };
      if (a.aktion === 'trikot') x = { ok: true, darfVerwalten: true, darfNummern: true, sponsoren: [], kaderAlle: KADER, bestaetigen: [{ id: 'z1', vorname: 'Zwei', nachname: 'Damentrikot', kader: ['1LLD', '1LL Mixed'], gruppe: 'g1', gruppeName: '1LLD', nummer: 7 }, { id: 'z2', vorname: 'Zwei', nachname: 'Mixedtrikot', kader: ['1LLD', '1LL Mixed'], gruppe: 'g2', gruppeName: '1LL Mixed', nummer: 8 }], gruppen: [['g1', '1LLD'], ['g2', '1LL Mixed']].map(([id, k]) => ({ id, name: k, kader: [k], von: 1, bis: 39, groessen: [], design: [], varianten: [], stimmen: {}, mitglieder: [] })) };
      if (a.aktion === 'anwesenheit') x = { ok: true, seit: tag(-60), kader: 'U14', kaderListe: KADER.map((name) => ({ name })), alle: Object.fromEntries(KADER.map((k) => [k, { personen: [], termine: [], trainings: 0, turniere: 0 }])) };
      if (a.aktion === 'beitraegeOffen') x = Object.assign({ ok: true, kannAbhaken: true, liste: [beitrag(LEUTE[0], 90), beitrag(LEUTE[2], 80), beitrag(LEUTE[3], 70)], stand: new Date().toISOString() }, o.alt ? {} : { reminder: s.reminder });
      if (a.aktion === 'beitragReminder') { s.reminder = { am: tag(0) + 'T10:15', von: 'Bammer Philipp', heute: true }; x = { ok: true, text: 'Erinnerung an Sebastian geschickt.', reminder: s.reminder }; }
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
    });
    await s.page.goto(URL0 + (o.hash || '')); await s.page.waitForSelector('#navi:not([hidden])');
    s.zaehle = (aktion) => s.aufrufe.filter((x) => x.aktion === aktion).length; s.zu = () => ctx.close();
    s.nachObmann = async () => { if (await s.page.$('#ansichtStapel')) await s.page.click('#ansichtStapel'); await s.page.click('#ansichtLeiste [data-ansicht="obmann"]'); await s.page.waitForSelector('.bw-dialog'); };
    s.seiten = () => s.page.evaluate(() => Object.keys(SEITEN).filter((k) => !SEITEN[k].versteckt && SEITEN[k].sichtbar(benutzer)).sort().join(','));
    s.gehe = async (h) => { await s.page.evaluate((x) => { location.hash = x; }, h); await s.page.waitForFunction((x) => document.getElementById('seite').dataset.seite === x.slice(1), h); await s.page.waitForTimeout(250); };
    return s;
  };

  await Promise.all([['klein', { ...devices['iPhone SE'], viewport: { width: 360, height: 640 } }, 'hell'], ['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['pc', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }, 'dunkel']].map(async ([name, opt, thema]) => {
    const s = await auf(opt, thema), p = s.page, sag = (c, m) => ok(c, name + ': ' + m), text = (q) => p.locator(q).innerText();
    await s.nachObmann();
    if (name !== 'klein') { await p.waitForTimeout(140); await p.screenshot({ path: `${OUT}/${name}-0-flug.png` }); }
    await p.waitForTimeout(1100); await p.screenshot({ path: `${OUT}/${name}-1-karten.png` });
    const lage = await p.evaluate(() => ({ h: innerHeight, b: innerWidth, k: [...document.querySelectorAll('.bw-karte')].map((k) => { const r = k.getBoundingClientRect(); return { id: k.dataset.bereich, oben: r.top, unten: r.bottom, hoch: r.height, links: r.left, rechts: r.right, passt: k.scrollHeight <= k.clientHeight + 1 && k.scrollWidth <= k.clientWidth + 1, text: k.innerText }; }) }));
    sag(lage.k[0].id === 'damen' && lage.k[1].id === 'mixed' && lage.k[0].unten < lage.k[1].oben, 'Nachwuchs und Damen oben, Mixed und Hobby unten');
    sag(lage.k.every((k) => k.hoch > lage.h * .44 && k.hoch < lage.h * .5 && k.oben >= 0 && k.unten <= lage.h && k.links >= 0 && k.rechts <= lage.b), 'jede Karte fast der halbe Bildschirm ' + lage.k.map((k) => (k.hoch / lage.h).toFixed(2)));
    sag(lage.k.every((k) => k.passt), 'Text passt in die Karten');
    const oben = await p.textContent('.bw-karte[data-bereich="damen"] .bw-text');
    sag(oben === 'Minivolleys, Anfänger, Hobby Kids, Kleinfeld, Leistungskader, U16, U18, U20, 3LLD, 2LLD, 1LLD', 'zusammengefasste Kader auf der oberen Karte: ' + oben);
    const sym = await p.$$eval('.bw-symbol', (l) => l.map((x) => x.innerHTML)); sag(sym.length === 2 && sym[0] === sym[1] && !(await p.$('.bw-mehr')), 'gleiches Symbol, keine Reiter auf den Karten');
    sag(/Philipp/.test(lage.k[0].text) && /Nachwuchs und Damen/.test(lage.k[0].text) && /Sebastian/.test(lage.k[1].text) && /Mixed und Hobby/.test(lage.k[1].text), 'Bereich und Name stehen auf den Karten');
    await p.click('.bw-karte[data-bereich="mixed"]'); await p.waitForTimeout(240); await p.screenshot({ path: `${OUT}/${name}-2-zoom.png` });
    await p.waitForSelector('.bw-dialog', { state: 'detached' }); await p.waitForTimeout(300);
    sag(await s.seiten() === 'anwesenheit,buffet,ferien,fin-beitrag,hallen,live,mitglieder,saison,spieltage,start,termine,trikot,updates', 'Bereich Mixed: wenige Seiten ' + await s.seiten());
    sag((await p.$$eval('#navi a', (l) => l.map((x) => x.querySelector('.st-sub').textContent.replace(/\u00ad/g, '').trim()).join())) === 'Updates,Start,Termine,Mitglieder,Beiträge', 'Tasten unten: ' + await p.$$eval('#navi a .st-sub', (l) => l.map((x) => x.textContent).join()));
    sag(/Mixed und Hobby/.test(await text('#bereichKnopf')), 'Leiste zeigt den Bereich');
    sag((await p.$$eval('.aufgabe strong', (l) => l.map((x) => x.textContent).join())) === 'Termin bestätigen', 'Zu erledigen: nur Mixed, keine PRAE');
    sag(!/Info U14/.test(await text('#startNews')) && /Info Mixed/.test(await text('#startNews')) && /Info alle/.test(await text('#startNews')), 'News passend');
    sag(/Hobby Mixed/.test(await text('#startNaechste')) && !/U14/.test(await text('#startNaechste')), 'Nächste Trainings: nur Mixed');
    await p.screenshot({ path: `${OUT}/${name}-3-mixed-start.png` });
    await s.gehe('#termine'); await s.page.click('[data-sicht=liste]'); let t = await text('#termineInhalt'); sag(/Hobby Mixed/.test(t) && /U14/.test(t) && /Alle Trainings/.test(t), 'Kalender auch im Bereich Mixed mit allen Kadern');
    await s.gehe('#spieltage'); t = await text('#stInhalt'); sag(/Hallein/.test(t) && /Salzburg/.test(t), 'Spieltage: alle Kader'); await s.gehe('#hallen'); sag(/Mixed und Hobby/.test(await text('#bereichKnopf')), 'Hallen ohne Bereichswechsel');
    await s.gehe('#mitglieder'); t = await p.textContent('#mitgliederInhalt');
    sag((await p.$$eval('#mgBereiche button', (l) => l.map((x) => x.textContent).join())) === 'Übersicht,Mixed' && /Mia/.test(t) && !/Uta/.test(t) && !(await p.$('#zugaengeKarte')), 'Mitglieder nur Mixed, ohne Vereinswerkzeuge');
    sag((await p.$$eval('.mg-liste strong', (l) => l.length)) === 4 && await p.$$eval('.mg-kacheln button', (l) => l.length) === 1, 'Mixed, beides und ohne Kader = 4 Personen');
    sag(/Nachwuchs und Damen.*wartet noch 1 Bestätigung/.test(await text('.bereich-rest')), 'Hinweis auf den anderen Bereich');
    await p.screenshot({ path: `${OUT}/${name}-4-mixed-mitglieder.png` });
    await s.gehe('#anwesenheit'); sag((await p.$$eval('#anwKader button', (l) => l.map((x) => x.textContent + (x.classList.contains('aktiv') ? '*' : '')).join())) === '1LL Mixed*,2LL Mixed,Hobby Mixed', 'Anwesenheit nur Mixed');
    await s.gehe('#trikot'); t = await text('#trInhalt'); sag(/1LL Mixed/.test(t) && !/1LLD|Sponsoren|Ohne Trikot/.test(t), 'Trikot nur Mixed'); sag(/Mixedtrikot/.test(t) && !/Damentrikot/.test(t) && /1 Trikot zu bestätigen/.test(t), 'Trikot bestätigen: bei Damen und Mixed zählt das Team des Trikots');
    await s.gehe('#fin-beitrag'); await p.click('#beitraegeOffen summary'); t = await text('#beitraegeOffen');
    sag(/Mia/.test(t) && /Hugo/.test(t) && !/Uta/.test(t) && /2 Mitglieder · 150/.test(t.replace(/\u00a0/g, ' ').replace(/€ ?/, '')) && !(await p.$('#finKopf')) && !(await p.$('#beitragMixed')), 'Beiträge nur Mixed, keine Finanzübersicht');
    await p.screenshot({ path: `${OUT}/${name}-5-mixed-beitraege.png` });
    // Link in den anderen Bereich
    await s.gehe('#obmann'); sag(/Nachwuchs und Damen/.test(await text('#bereichKnopf')) && /gehört zum Bereich/.test(await text('.kurz-meldung')), 'Link auf PRAE wechselt den Bereich und sagt es');
    sag((await s.seiten()).split(',').length === 18, 'Bereich Damen: alle Seiten ' + (await s.seiten()).split(',').length);
    await s.gehe('#mitglieder'); t = await p.textContent('#mitgliederInhalt');
    sag((await p.$$eval('#mgBereiche button', (l) => l.map((x) => x.textContent).join())) === 'Übersicht,Damen,Herren' && /Lisa/.test(t) && !/Mia|Hugo/.test(t) && /Bea/.test(t) && !!(await p.$('#zugaengeKarte')), 'Mitglieder ohne Mixed');
    await s.gehe('#termine'); await s.page.click('[data-sicht=liste]'); t = await text('#termineInhalt'); sag(/Hobby Mixed/.test(t) && /U14/.test(t), 'Termine: alle');
    await s.gehe('#fin-beitrag'); sag(!!(await p.$('#finKopf')) && !!(await p.$('#beitragMixed')), 'Finanzübersicht bleibt, Karte für Mixed dazu');
    await p.click('#beitragMixed summary'); await p.waitForTimeout(200); await p.locator('#beitragMixed').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/${name}-6-reminder.png` });
    sag(/Sebastian erinnern/.test(await text('#formReminder')), 'Knopf nennt den Zuständigen');
    await p.click('#formReminder button'); await p.waitForSelector('#formReminder button:disabled'); await p.waitForTimeout(200);
    sag(s.zaehle('beitragReminder') === 1 && /Zuletzt erinnert heute um 10:15/.test(await text('#beitragMixed')), 'Reminder einmal geschickt, danach gesperrt');
    sag(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nichts ragt hinaus');
    // Karten schließen, ohne zu wählen; nochmals „Obmann“ antippen holt sie wieder
    await s.nachObmann(); await p.waitForTimeout(900); await p.keyboard.press('Escape'); await p.waitForSelector('.bw-dialog', { state: 'detached' });
    sag(/Nachwuchs und Damen/.test(await text('#bereichKnopf')), 'Schließen lässt alles, wie es war');
    await p.click('#bereichKnopf'); await p.waitForTimeout(900); await p.click('.bw-zu'); await p.waitForSelector('.bw-dialog', { state: 'detached' }); sag(true, 'Leiste öffnet die Karten, ✕ schließt sie');
    await p.reload(); await p.waitForSelector('#bereichKnopf'); sag(/Nachwuchs und Damen/.test(await text('#bereichKnopf')) && !(await p.$('.bw-dialog')), 'nach dem Neuladen derselbe Bereich, ohne Karten');
    sag(!s.fehler.length, 'keine Skriptfehler ' + s.fehler); await s.zu();
  }));

  const klein = { viewport: { width: 390, height: 800 } };
  let s = await auf(klein, 'dunkel', { speicher: { 'usce.ansicht': 'obmann' } });
  ok(/Bereich wählen/.test(await s.page.innerText('#bereichKnopf')) && (await s.seiten()).split(',').length === 18, 'ohne Wahl wie bisher alles'); await s.zu();
  s = await auf(klein, 'dunkel', { speicher: { 'usce.ansicht': 'spieler' }, hash: '#fin-beitrag/mixed' }); await s.page.waitForSelector('#beitraegeOffen summary');
  ok(/Mixed und Hobby/.test(await s.page.innerText('#bereichKnopf')) && s.page.url().endsWith('#fin-beitrag') && /Mia/.test(await s.page.innerText('#beitraegeOffen')), 'Reminder-Link öffnet die Beiträge im Bereich Mixed'); await s.zu();
  s = await auf(klein, 'dunkel', { ruhig: true, alt: true, rollen: ['obmann', 'trainer'] }); await s.nachObmann(); await s.page.click('.bw-karte[data-bereich="damen"]'); await s.page.waitForSelector('.bw-dialog', { state: 'detached' }); await s.gehe('#fin-beitrag'); await s.page.click('#beitragMixed summary');
  ok(!(await s.page.$('#formReminder')) && !s.fehler.length, 'zwei Ansichten, wenig Bewegung, älterer Server: geht ohne Namen und ohne Reminder ' + s.fehler); await s.zu();
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exitCode = 1; srv.close(); process.exit(1); });
