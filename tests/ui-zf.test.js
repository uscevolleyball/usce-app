// Aufruf: node tests/ui-zf.test.js . /tmp/shots  (0.9.47: PRAE-Vorschau, Zusagen umtragen per Ziehen, Social Media, Reaktivierung bestätigen, Buffet am Spieltag)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(Number(process.env.PORT) || 8802);
const URL0 = 'http://localhost:' + (process.env.PORT || 8802) + '/', API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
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
const K = (c, n, a) => ({ k: c.repeat(24), n, a });
let KOEPFE, WARTET, SOZ, aufrufe = [];
const TM = () => { const r = TERMINE(); r.termine[0].kannUmtragen = true; r.termine[0].zusagen = { zu: KOEPFE.filter((x) => x.a === 'zu').map((x) => x.n), ab: KOEPFE.filter((x) => x.a === 'ab').map((x) => x.n), koepfe: KOEPFE }; return r; };
const heim = [{ id: 'A', quelle: 'app', datum: iso(9), kader: ['U16 LK'], bezeichnung: 'Meisterschaft', ort: 'VS Eugendorf', beginn: '10:00', heim: true, live: {}, buffet: [] },
  { id: 'B', quelle: 'app', datum: iso(16), kader: ['2LLD'], bezeichnung: '', ort: 'MS Eugendorf', beginn: '', heim: true, live: {}, buffet: [{ id: 'B7', team: 'Kleinfeld' }] },
  { id: 'C', quelle: 'jk', datum: iso(20), kader: ['U13'], bezeichnung: '', ort: 'Seekirchen', beginn: '', heim: false, live: {}, buffet: [] }];
const VOR = () => ({ ok: true, jahr: jetzt.getFullYear(), monat: jetzt.getMonth() + 1, summe: 85, bisher: 20, einsatztage: 2, rechnungen: 1, warnungen: [], uebermittelbar: false, belege: [{ datum: '03.12.2026', betrag: 23.5, text: 'Tape' }],
  tage: [{ datum: iso(-3), gruppen: ['Kleinfeld 2:00'], turnier: '', stunden: 2, betrag: 20, fertig: true }, { datum: iso(3), gruppen: ['Kleinfeld 1:30', 'Leistungskader 2:00'], turnier: 'Turnier', stunden: 3.5, betrag: 65, fertig: false }] });
const ANTW = (a) => ({ ich: { ok: true, benutzer: OB }, termine: TM(), prae: Object.assign({}, PRAE, { bisher: { stunden: 61.5, lohn: 812.5, bis: iso(0) } }), praeVorschau: VOR(), news: { ok: true, news: [{ id: 'x', art: 'kaderneu', titel: 'Neu im Kader U13', text: 'Anna, Ben sind jetzt dabei.', datum: iso(0) }] }, bilder: { ok: true, bilder: {} },
  zusageSetzen: { ok: true, text: 'Anni: abgesagt (Krank). Im Protokoll vermerkt.' }, reaktivZuweisen: { ok: true, text: a.ablehnen ? 'Rita Rück bleibt inaktiv.' : 'Rita Rück ist jetzt in Kleinfeld.' },
  mitglieder: { ok: true, obmann: true, kaderListe: [{ name: 'Kleinfeld', anzahl: 3 }], mitglieder: [], kaderAlle: ['Kleinfeld', 'U18'], zahlungenOffen: [], reaktiviert: WARTET ? [{ id: 'M0080', zeile: 20, vorname: 'Rita', nachname: 'Rück', kader: [], kaderAlt: ['Kleinfeld'], am: iso(-1), wartet: true }] : [] },
  profil: { ok: true, name: OB.name, vorname: 'Sebastian', nachname: 'Ibertsberger', email: 'b@x.at', personKey: 'a'.repeat(24), spitzname: '', bild: '', sichtbar: 'vorstand', rollen: OB.rollen, spielt: ['Kleinfeld'], kader: ['Kleinfeld'], mitglied: true, id: 'M0001', weitere: [], social: SOZ },
  social: { ok: true, text: 'Gespeichert.', social: (a.links || []).map((u) => ({ p: /tiktok/.test(u) ? 'TikTok' : 'Instagram', url: u.replace(/\?.*/, '') })) },
  person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', vorname: 'Anna', nachname: 'Berger', kader: ['U13'], social: SOZ },
  events: { ok: true, heute: iso(0), buffetOrga: true, live: [], events: [{ art: 'heimspiel', datum: iso(9), beginn: '10:00', titel: 'Heimspiel U16 LK', ort: 'VS Eugendorf', live: {}, buffet: [], termin: 'T|x|U16 LK' }] },
  spieltage: { ok: true, spieltage: heim, darfEintragen: false, buffetOrga: true, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] }, team: { ok: true, gruppen: [] },
  buffet: { ok: true, orga: true, buffets: [], meinName: 'X', namen: ['X'], stand: new Date().toISOString(), kaderListe: ['Kleinfeld', 'U16 LK'], turniere: {}, vorlage: { dienste: '4x Aufbau', bring: '2x Kuchen' }, heimspiele: [{ datum: iso(9), anlass: 'Heimspiel U16 LK: Meisterschaft', halle: 'VSE' }] },
  obmann: { ok: true, stand: '', monate: [], trainer: [], budget: { stand: '', monate: [], gruppen: [], summe: {} } }, verteiler: { ok: true, verteiler: [{ kader: 'Kleinfeld', mitMail: 1, mitglieder: 1 }] }, terminExtras: { ok: true, chat: [], fahrten: [] },
  trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } } }[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], konten: [], buffet: [], termine: [], fehler: [] });

async function seite(browser, opt, ansicht, extra) {
  aufrufe = []; KOEPFE = [K('b', 'Anni', 'zu'), K('c', 'Ben', 'zu'), K('d', 'Cleo', 'zu'), K('e', 'Dora', 'ab')];
  const ctx = await browser.newContext({ ...opt, b: undefined, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    Object.assign({ 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': ansicht, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(opt.b || OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de' }, extra));
  const page = await ctx.newPage(); page.fehler = [];
  page.on('pageerror', (e) => page.fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => r.fulfill({ contentType: 'application/json', body: (() => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); if (a.aktion === 'zusageSetzen') KOEPFE.find((x) => x.k === a.k).a = a.antwort; return JSON.stringify(ANTW(a)); })() }));
  await page.goto(URL0 + '#start'); await page.waitForSelector(opt.b ? '#seite' : '#navi a');
  page.gehe = async (h, warte) => { await page.evaluate((x) => { location.hash = '#' + x; }, h); await page.waitForSelector(warte || '#seite'); await page.waitForTimeout(250); };
  page.bild = (n) => page.screenshot({ path: `${OUT}/zf-${n}.png` });
  return page;
}
const IP = devices['iPhone 13'], KLEIN = { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, PC = { viewport: { width: 1280, height: 900 } };
const punkt = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const passt = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
/** Echte Berührung (Finger) über das Protokoll des Browsers – so greifen auch Scrollen und touch-action wie am Handy. */
async function finger(page, von, nach, halten) {
  const c = await page.context().newCDPSession(page), send = (type, p) => c.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  await send('touchStart', von); await page.waitForTimeout(halten);
  for (let i = 1; i <= 8; i++) { await send('touchMove', { x: von.x + (nach.x - von.x) * i / 8, y: von.y + (nach.y - von.y) * i / 8 }); await page.waitForTimeout(16); }
  return () => send('touchEnd');
}

const NUR = process.argv[4];   // optional nur eine Variante, z. B. iphone-hell
(async () => {
  const browser = await chromium.launch();
  SOZ = []; WARTET = false;
  for (const [gn, g] of [['iphone', IP], ['klein', KLEIN], ['pc', PC]]) for (const thema of ['dunkel', 'hell']) {
    const n = gn + '-' + thema; if (NUR && NUR !== n) continue;
    // PRAE
    let page = await seite(browser, g, 'trainer', { 'usce.thema': thema });
    await page.gehe('prae', 'form.uebermitteln');
    const st = await page.$$eval('form.uebermitteln', (l) => l.map((f) => ({ j: +f.dataset.jahr, m: +f.dataset.monat, zu: f.querySelector('[type=submit]').disabled, v: !f.querySelector('[data-prae-tage]').disabled })));
    ok(st.length === 10 && st.every((x) => x.v && x.zu === (new Date(x.j, x.m, 1) > new Date())), `${n}: Vorschau überall, Übermitteln erst ab dem 1. des Folgemonats`);
    ok(/61:30/.test(await page.textContent('#praeStand')) && /812,50/.test(await page.textContent('#praeStand')), `${n}: Bisher geleistet genau vom Server`);
    const f = `form.uebermitteln[data-jahr="${jetzt.getFullYear()}"][data-monat="${jetzt.getMonth() + 1}"]`;
    await page.click(f + ' [data-prae-tage]'); await page.waitForSelector(f + ' .prae-tage:not([hidden])');
    const farben = await page.$$eval(f + ' .pt-liste li', (l) => l.map((x) => getComputedStyle(x).color));
    ok(farben.length === 2 && farben[0] !== farben[1], `${n}: kommende Tage ausgegraut ${farben}`);
    ok(await page.$eval(f + ' [type=submit]', (b) => b.disabled), `${n}: Übermitteln bleibt nach der Vorschau gesperrt`);
    ok(!aufrufe.some((a) => a.aktion === 'praeUebermitteln') && await passt(page), `${n}: nichts übermittelt, nichts läuft über`);
    await (await page.$(f)).scrollIntoViewIfNeeded(); await page.bild('prae-' + n);
    await page.click(f + ' [data-prae-tage]'); ok(await page.isHidden(f + ' .prae-tage'), `${n}: Vorschau schließen`);

    // Umtragen
    await page.gehe('termine/t0', '.um-hinweis'); await page.evaluate(() => document.querySelector('.td-koepfe').scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
    const A = `.pkopf-link[href="#person/${'b'.repeat(24)}"]`; let von = await punkt(page, A), nach = await punkt(page, '[data-zone=ab]'), los;
    if (gn === 'pc') { await page.mouse.move(von.x, von.y); await page.mouse.down(); await page.mouse.move(nach.x, nach.y, { steps: 8 }); los = () => page.mouse.up(); }
    else los = await finger(page, von, nach, 420);
    ok(await page.isVisible('.um-geist') && await page.$eval('[data-zone=ab]', (e) => e.classList.contains('um-ziel')), `${n}: Kopf hängt am Finger, Ziel hervorgehoben`);
    await page.bild('ziehen-' + n); await los(); await page.waitForSelector('.um-dialog[open]');
    ok(/#termine/.test(page.url()) && !(await page.$('.um-geist')), `${n}: Ziehen öffnet kein Profil`);
    await page.selectOption('.um-dialog select', 'krank'); await page.bild('grund-' + n); await page.click('.um-dialog [type=submit]'); await page.waitForSelector('.um-dialog', { state: 'detached' });
    const z = aufrufe.find((a) => a.aktion === 'zusageSetzen');
    ok(z && z.id === 't0' && z.k === 'b'.repeat(24) && z.antwort === 'ab' && z.grund === 'krank', `${n}: Absage mit Grund gesendet`);
    await page.waitForFunction(() => /Protokoll/.test((document.querySelector('.um-meldung') || {}).textContent));   // 0.9.55: Kopf wechselt sofort, die Antwort kommt danach
    ok(await page.$eval('[data-zone=ab]', (e) => /Anni/.test(e.textContent) && /2 Absagen/.test(e.textContent)) && /Protokoll/.test(await page.textContent('.um-meldung')), `${n}: Kopf steht jetzt bei den Absagen`);
    if (gn !== 'pc') {   // kurzer Wisch über die Köpfe scrollt, statt zu ziehen; Tipp öffnet das Profil
      const y0 = await page.evaluate(() => { window.scrollTo(0, 60); return window.scrollY; }); await page.waitForTimeout(100);
      von = await punkt(page, `.pkopf-link[href="#person/${'c'.repeat(24)}"]`); los = await finger(page, von, { x: von.x, y: von.y - 120 }, 20); await los(); await page.waitForTimeout(250);
      ok(!(await page.$('.um-dialog')) && !(await page.$('.um-geist')) && (await page.evaluate(() => window.scrollY)) >= y0, `${n}: Wischen über die Köpfe scrollt`);
    }
    await page.click(`.pkopf-link[href="#person/${'c'.repeat(24)}"]`); await page.waitForFunction(() => /#person/.test(location.hash)); ok(true, `${n}: Tipp öffnet weiter das Profil`);
    ok(!page.fehler.length, `${n}: keine Skriptfehler (Trainer) ` + page.fehler.join('|')); await page.context().close();

    // Social Media
    SOZ = [{ p: 'Instagram', url: 'https://www.instagram.com/basti_ib' }, { p: 'TikTok', url: 'https://www.tiktok.com/@x' }];
    page = await seite(browser, g, 'spieler', { 'usce.thema': thema }); await page.gehe('profil', '#socialKarte form');
    ok(await page.$eval('#socialKarte', (e) => e.querySelector('a').href === 'https://www.instagram.com/basti_ib' && e.querySelector('a').textContent.trim() === '@basti_ib' && !!e.querySelector('.social-insta svg') && !/instagram\.com/.test(e.innerText)), `${n}: Instagram-Logo und Kontoname, keine URL`);
    await page.fill('#socialKarte input', 'instagram.com/neu?igsh=1'); await page.click('#socialKarte [type=submit]'); await page.waitForFunction(() => document.querySelectorAll('.social-liste li').length === 3);
    ok(aufrufe.find((a) => a.aktion === 'social').links[2] === 'https://instagram.com/neu?igsh=1', `${n}: Link ohne https ergänzt und gesendet`);
    await page.evaluate(() => document.querySelector('#socialKarte').scrollIntoView({ block: 'center' })); await page.bild('social-' + n);
    await page.click('[data-social-weg="0"]'); await page.waitForFunction(() => document.querySelectorAll('.social-liste li').length === 2); ok(await passt(page), `${n}: Entfernen geht`);
    await page.gehe('person/' + 'b'.repeat(24), '.social-reihe'); ok(await page.$$eval('.social-reihe a', (l) => l.length === 2 && l.every((x) => x.rel.includes('noopener'))), `${n}: Links auf der Personenseite`);
    ok(!page.fehler.length, `${n}: keine Skriptfehler (Mitglied) ` + page.fehler.join('|')); await page.context().close();

    // Obmann: Reaktivierung, Buffet am Spieltag
    WARTET = true; page = await seite(browser, g, 'obmann', { 'usce.thema': thema }); await page.gehe('mitglieder', '#nichtZugewiesen');
    ok(/möchte wieder mitmachen/.test(await page.textContent('#nichtZugewiesen')), `${n}: Reaktivierung bestätigen`); await page.click('#nichtZugewiesen .mg-person'); await page.bild('reaktiv-' + n);
    await page.click('[data-ablehnen]'); ok(!aufrufe.some((a) => a.aktion === 'reaktivZuweisen') && /Wirklich/.test(await page.textContent('[data-ablehnen]')), `${n}: Ablehnen fragt nach`);
    await page.click('.mg-form [type=submit]'); await page.waitForFunction(() => /ist jetzt in/.test((document.querySelector('.kurz-meldung') || {}).textContent));
    const rz = aufrufe.find((a) => a.aktion === 'reaktivZuweisen'); ok(rz.kader.join() === 'Kleinfeld' && !rz.ablehnen, `${n}: bestätigt mit früherem Kader`);
    await page.gehe('spieltage', '.st-buffet'); ok(await page.$$eval('.st-eintrag', (l) => /einteilen/.test(l[0].textContent) && /Buffet: Kleinfeld/.test(l[1].textContent) && !l[2].querySelector('.st-buffet')), `${n}: Buffet nur bei Heimspielen`);
    ok(await passt(page), `${n}: Spieltage laufen nicht über`); await page.bild('spieltage-' + n);
    await page.click('.st-buffet .pb-knopf'); await page.waitForSelector('#formBuffet');
    ok(await page.$eval('#formBuffet', (e, d) => e.datum.value === d && /U16 LK/.test(e.anlass.value) && e.halle.value === 'VSE' && e.team.value === '', iso(9)), `${n}: Buffetformular vorbefüllt`);
    await page.gehe('events', '.ev-liste .st-buffet'); ok(true, `${n}: Einteilen auch bei Events`);
    ok(!page.fehler.length, `${n}: keine Skriptfehler (Obmann) ` + page.fehler.join('|')); await page.context().close(); WARTET = false;
  }
  // wartet auf Bestätigung: nur Startseite, danach wieder alles
  const B = Object.assign({}, OB, { rollen: ['spieler'], gesperrt: true, reaktivWartet: true }), page = await seite(browser, { ...IP, b: B }, 'spieler');
  await page.waitForSelector('#navi:not([hidden])', { timeout: 4000 }).catch(() => {});   // „ich“ liefert schon den freigeschalteten Zugang
  ok(await page.isVisible('#navi'), 'nach der Bestätigung ist die App wieder offen');
  await page.evaluate((b) => appZeigen(b), B); await page.waitForSelector('#knopfReaktivPruefen');
  ok(/wartet auf die Bestätigung/.test(await page.textContent('#inaktivKarte')) && await page.isHidden('#navi') && !(await page.$('#knopfReaktivieren')), 'wartet: nur Hinweis, keine Reiter'); await page.bild('wartet');
  await page.click('#knopfReaktivPruefen'); await page.waitForSelector('#navi:not([hidden])'); ok(true, 'Neu laden öffnet die App');
  ok(!page.fehler.length, 'keine Skriptfehler (wartet) ' + page.fehler.join('|'));
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
