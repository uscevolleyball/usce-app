// Aufruf: node tests/ui-zg.test.js . /tmp/shots  (0.9.48/0.9.86: Finanzen des Obmanns, Gruppen in der Übersicht, neuer Eintrag, Archiv)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(Number(process.env.PORT) || 8803);
const URL0 = 'http://localhost:' + (process.env.PORT || 8803) + '/', API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const PHILIPP = Object.assign({}, OB, { name: 'Bammer Philipp', rollen: ['obmann', 'trainer', 'spieler'] });
const NAMEN = ['Trainergehalt', 'Mitgliedsbeitrag', 'Sponsoren', 'Buffet-Heimspiele', 'Ausflüge / Events', 'Förderungen', 'Hallenmiete', 'Verband & Spielbetrieb', 'Material & Dressen', 'Turniere & Fahrten', 'Aus- & Fortbildung', 'Versicherung & Verwaltung', 'Spenden & Merch', 'Rücklagen'];
const REITER = ['finanzen', 'obmann', 'fin-beitrag'], SEITEN_FIN = REITER.concat('fin-camp');
const monate = ['Sep 26', 'Okt 26', 'Nov 26'].map((name, i) => ({ name, sollEin: i ? 0 : 23860, sollAus: 0, istEin: i ? 0 : 21350, istAus: 0 }));
const leer = { sollEin: 0, sollAus: 0, istEin: 0, istAus: 0 };
const B = (zeile, datum, bez, ein, aus, extras, notiz, beleg, roh) => ({ pruef: ich === OB ? 'p' + zeile : '', roh: roh || {}, zeile, datum, bez, ein, aus, extras: extras || [], notiz: notiz || '', beleg: beleg || '' });
let buchungen, offen, aufrufe, ich;
const FIN = () => ({ ok: true, stand: new Date().toISOString(), hinweis: '', kannDirekt: ich === OB, kannBeantragen: true, sheet: 'https://docs.google.com/spreadsheets/d/X/edit#gid=1',
  budget: { stand: '', gruppen: { kopf: ['Gruppe', 'SOLL Einnahmen', 'IST Einnahmen'], zeilen: NAMEN.map((n) => [n, '0,00 €', '0,00 €']), summe: ['Summe Verein', '41.560,00 €', '21.350,00 €'] }, monate: { kopf: ['Monat', 'Trainergehalt'], zeilen: [['September 2026', '-400,00 €']], summe: null } },
  prae: [{ name: 'Bammer Philipp', jahr: 2026, monat: 11, status: 'freigegeben', summe: 300 }, { name: 'Ibertsberger Sebastian', jahr: 2026, monat: 10, status: 'überwiesen', summe: 557.5 }],
  gruppen: NAMEN.map((n) => ({ gruppe: n, text: n === 'Sponsoren' ? 'Dauerhafte und einmalige Sponsoren. Einnahme mit Zahlungsdatum eintragen.' : '', monate: n === 'Mitgliedsbeitrag' ? monate : monate.map((m) => ({ ...leer, name: m.name })), summe: n === 'Mitgliedsbeitrag' ? { sollEin: 41560, sollAus: 0, istEin: 21350, istAus: 0 } : n === 'Trainergehalt' ? { sollEin: 0, sollAus: 19743.75, istEin: 0, istAus: 1155 } : leer,
    form: { bezeichnung: n === 'Sponsoren' ? 'Sponsor / Firma' : 'Bezeichnung', ein: true, aus: true, ausTeile: /Turniere/.test(n), notiz: true, felder: FELDER[n] || [] },
    buchungen: buchungen[n] || [], eintragen: !/Trainergehalt|Mitglieds/.test(n) })).concat([{ gruppe: 'Trainingscamp 2027', camp: true, text: '', monate: [], summe: null, buchungen: [], eintragen: true, stand: [{ name: 'Teilnehmer:innen', wert: 12 }, { name: 'Einnahmen erhalten', wert: 1200 }] }]) });
const FELDER = { 'Sponsoren': [{ i: 2, name: 'Art', typ: 'wahl', optionen: ['dauerhaft', 'einmalig'], teil: false }, { i: 5, name: 'Kontakt', typ: 'text', optionen: [], teil: false }], 'Hallenmiete': [{ i: 6, name: 'bezahlt', typ: 'haken', optionen: [], teil: false }],
  'Turniere & Fahrten': [{ i: 2, name: 'Mannschaft', typ: 'text', optionen: [], teil: false }].concat(['Startgeld €', 'Fahrt €', 'Übernachtung €'].map((name, j) => ({ i: 3 + j, name, typ: 'zahl', optionen: [], teil: true }))) };
let bezahltNein = false;
const ANTW = (a) => ({ ich: { ok: true, benutzer: ich }, finanzen: FIN(), antraege: { ok: true, liste: offen, kannStellen: true, kannEntscheiden: false, stand: new Date().toISOString() },
  kassaGruppen: { ok: true, gruppen: NAMEN.slice(2).concat('Trainingscamp 2027').map((n) => ({ gruppe: n, bezeichnung: n === 'Sponsoren' ? 'Sponsor / Firma' : 'Bezeichnung', einnahmen: !/camp/.test(n), ausgaben: true, ausTeile: /Turniere/.test(n), felder: FELDER[n] || [] })) },
  kassaBuchung: { ok: true, text: 'Eingetragen.' }, kassaBuchungAendern: { ok: true, text: 'Eintrag geändert.' }, kassaBuchungLoeschen: { ok: true, text: 'Eintrag gelöscht.' }, antragStellen: { ok: true, id: 'A0009', text: 'Antrag A0009 gestellt.' }, mitgliedBezahlt: bezahltNein ? { ok: false, text: 'Mitgliederliste hat sich geändert.' } : { ok: true, text: '1. Semester als bezahlt markiert.' },
  beitraegeVorschau: { ok: true, ohneEmail: [], mails: [{ an: 'ida@x.at', ids: ['M0002'], namen: ['Ida Iller'], summe: 140, betreff: 'Erinnerung', text: 'Hallo,', zuletzt: '' }] },
  beitraegeOffen: { ok: true, kannAbhaken: true, summe: 540, stand: new Date().toISOString(), liste: [{ id: 'M0002', zeile: 12, name: 'Ida Iller', vorname: 'Ida', nachname: 'Iller', kader: 'Kleinfeld', posten: [{ text: '1. Semester (Sep–Feb)', betrag: 140, feld: 'sem1' }], offen: 140, hatEmail: true, mobil: '+43 (0) 664 1234567' },
    { id: 'M0003', zeile: 13, name: 'Maximiliane Oberndorfer-Huber', vorname: 'M', nachname: 'O', kader: 'U16 T1, U18 T2', posten: [{ text: '1. Semester (Sep–Feb)', betrag: 160, feld: 'sem1' }], offen: 160, hatEmail: false, mobil: '' },
    { id: 'M0004', zeile: 14, name: 'Anna Berger', vorname: 'Anna', nachname: 'Berger', kader: 'U13', posten: [{ text: '1. Semester (Sep–Feb)', betrag: 120, feld: 'sem1' }, { text: '2. Semester (Mär–Aug)', betrag: 120, feld: 'sem2' }], offen: 240, hatEmail: true, mobil: '0664 7654321' }] },
  kassaCamp: { ok: true, freigegeben: true, plaetze: 40, eckdaten: { anzahlung: '100 €', rest: '250 €' }, kannSetzen: true, liste: [{ id: 'M1', name: 'Anna Berger', kader: 'U13', anzahlung: true, rest: false }], stand: new Date().toISOString() },
  trainergehalt: { ok: true, kannAendern: true, stand: new Date().toISOString(), rollen: [{ zeile: 4, rolle: 'Instruktor', stundensatz: 15, turniertag: 50 }], kader: [], trainer: null },
  praeFreigaben: { ok: true, liste: [], stand: new Date().toISOString() },
  obmann: { ok: true, stand: new Date().toISOString(), monate: [{ jahr: 2026, monat: 10, key: '2026-10' }, { jahr: 2026, monat: 11, key: '2026-11' }], trainer: [{ name: 'Ibertsberger Sebastian', zellen: { '2026-10': { status: 'überwiesen', summe: '557,50', am: '' }, '2026-11': { status: 'freigegeben', summe: '300,00', am: '' } } }], budget: { monate: [], gruppen: [] } }
}[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], konten: [], buffet: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffets: [] });

const IP = devices['iPhone 13'], KLEIN = { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, PC = { viewport: { width: 1280, height: 900 } };
const location0 = (page) => new URL(page.url()).hash;
const passt = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
async function variante(browser, name, opt, dunkel) {
  const t = name; aufrufe = []; ich = OB;
  buchungen = { 'Sponsoren': [B(100, '2026-10-05', 'Raiffeisenbank Eugendorf-Plainfeld', 1250.5, 0, [{ name: 'Art', wert: 'dauerhaft' }, { name: 'Status', wert: 'bezahlt' }], 'Dressen <b>x</b>', 'https://drive.google.com/x', { Art: 'dauerhaft' }), B(101, '', 'Bäcker', 0, 20)] };
  offen = [{ id: 'A0007', status: 'Offen', gruppe: 'Turniere & Fahrten', art: 'ausgabe', datum: '2026-12-05', bezeichnung: 'Salzburg', betrag: 100, notiz: '', beleg: '', von: 'Bammer Philipp', am: '2026-12-01T10:00:00Z', eigener: false, extras: { 'Startgeld €': 30, 'Übernachtung €': 70 } }];
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', colorScheme: dunkel ? 'dark' : 'light' });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': dunkel ? 'dunkel' : 'hell' });
  const page = await ctx.newPage(), fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); r.fulfill({ contentType: 'application/json', body: JSON.stringify(ANTW(a)) }); });
  const gehe = async (h, w) => { await page.evaluate((x) => { location.hash = '#' + x; }, h); await page.waitForSelector(w || '#seite'); await page.waitForTimeout(150); };
  const auf = async (k, n) => { await gehe('finanzen/' + k); const g = page.locator('details.fin-gruppe[open]', { has: page.locator('> summary', { hasText: n }) }); await g.waitFor(); return g; };
  const alleAuf = () => page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
  const bild = (n) => page.screenshot({ path: `${OUT}/zg-${name}-${n}.png` });
  await page.goto(URL0 + '#finanzen'); await page.waitForSelector('.fin-gruppen .fin-gruppe');
  ok(await page.$eval('#navi a[data-stapel=finanzen]', (a) => a.dataset.mitglieder) === REITER.join(','), t + ': 3 Finanz-Reiter');
  ok(await page.$$eval('.fin-block', (l) => l.map((x) => x.textContent + ':' + x.nextElementSibling.children.length).join()) === 'Einnahmen:4,Sportbetrieb:6,Veranstaltungen:3,Verwaltung:2', t + ': vier Blöcke');
  ok(/Wartet auf den Kassier \(1\)/.test(await page.locator('details.fin-gruppe', { hasText: 'Turniere & Fahrten' }).textContent()) && (await page.$$('[data-fin-wartet] .antrag')).length === 1, t + ': offener Antrag in seiner Gruppe');
  ok(/Dauerhafte und einmalige Sponsoren/.test(await page.locator('details.fin-gruppe', { hasText: 'Sponsoren' }).first().textContent()), t + ': Beschreibung aus dem Sheet');
  ok((await page.$$('details.fin-gruppe')).length === 15 && !(await page.$('details.fin-gruppe[open]')), t + ': jede Gruppe ist eine eigene zugeklappte Karte');
  ok(!/docs\.google|Im Sheet öffnen/.test(await page.innerHTML('#seite')), t + ': kein Verweis auf das Sheet in der Übersicht'); await bild('1-uebersicht');
  { const gr = page.locator('details.fin-gruppe', { hasText: 'Material & Dressen' }); await gr.locator('> summary').click(); ok(await gr.locator('[data-fin-neu="Material & Dressen"]').isVisible() && !(await gr.locator('a.fin-zum').count()) && location0(page) === '#finanzen', t + ': Material & Dressen klappt nach unten auf');
    const sp = page.locator('details.fin-gruppe', { hasText: 'Sponsoren' }).first(); await sp.locator('> summary').click(); await sp.locator('.fin-eintrag > summary').first().click(); ok(await sp.locator('[data-fin-weg]').first().isVisible(), t + ': Eintrag in der Übersicht öffnen'); await sp.scrollIntoViewIfNeeded(); await bild('1b-aufgeklappt');
    await gr.locator('[data-fin-neu]').click(); await page.waitForSelector('.fin-dialog #formAntrag'); ok(await page.inputValue('.fin-dialog [name=gruppe]') === 'Material & Dressen', t + ': + in der Übersicht'); await page.click('.fin-dialog [data-zu]');
    await page.evaluate(() => finanzenLaden('finanzen')); await page.waitForTimeout(200); ok((await page.$$('details.fin-gruppe[open]')).length === 2, t + ': Auffrischen lässt Karten offen'); }
  ok(/20\.195,00 €/.test(await page.textContent('.fin-kacheln')), t + ': Saldo gerechnet ' + (await page.textContent('.fin-kacheln')));
  ok(!!(await page.$('#antraegeObmann .antrag')), t + ': Anträge in der Übersicht');
  let breit = [], namen = [];
  for (const k of SEITEN_FIN) { await gehe(k, k === 'obmann' ? '#praeKlapp' : '#finKopf .fin-klapp'); await bild('zu-' + k); await alleAuf(); await page.waitForTimeout(100); if (!(await passt(page))) breit.push(k); if (/docs\.google|im Sheet/i.test(await page.innerHTML('#seite'))) breit.push(k + ' (Sheet)'); namen.push(await page.$eval('#navi a[data-stapel=finanzen]', (a) => (a.querySelector('.st-sub').scrollWidth > a.clientWidth + 1 ? a.textContent : ''))); }
  ok(!breit.length, t + ': nirgends waagrecht zu breit ' + breit); ok(!namen.filter(Boolean).length, t + ': Reiternamen passen in die Taste ' + namen.filter(Boolean));
  await gehe('obmann', '#praeKlapp'); ok(await page.$$eval('#seite details.fin-klapp', (l) => l.map((d) => d.querySelector('.fin-name').firstChild.textContent).join()) === 'PRAE,Trainergehalt', t + ': zwei übergeordnete Karten'); ok(/Archiv: ausbezahlte PRAE \(1\)/.test(await page.textContent('#obmannInhalt')) && !(await page.$('#beitraegeOffen')), t + ': PRAE-Freigabe mit Archiv, ohne Beiträge'); await bild('2-prae');
  await page.evaluate(() => document.querySelectorAll('details[data-auf]').forEach((d) => { d.open = false; })); await page.waitForTimeout(50); ok(!(await page.isVisible('.gehalt-tabelle')), t + ': Sätze zugeklappt'); await gehe('gehalt', '#gehaltInhalt .fin-unter'); ok(await page.isVisible('.gehalt-tabelle') && location0(page) === '#obmann/saetze', t + ': alter Link #gehalt klappt die Sätze auf'); await bild('2b-saetze');
  { const g = await auf('gehalt', 'Trainergehalt'); ok(/Offene PRAE \(1\)/.test(await g.textContent()) && await g.locator('a[href="#obmann/saetze"]').isVisible(), t + ': Trainergehalt mit offenen PRAE und Link zu den Sätzen'); }
  await gehe('fin-beitrag', '#beitraegeOffen .fin-klapp'); if (!(await page.isVisible('.bo-liste'))) await page.click('#beitraegeOffen > details > summary');
  ok(/3 Mitglieder · 540,00 €/.test(await page.textContent('#beitraegeOffen summary')), t + ': Anzahl und Summe stehen auf der Karte');
  ok(await page.$$eval('#beitraegeOffen .bo-kader', (l) => l.map((h) => h.textContent + '|' + [...h.nextElementSibling.children].map((x) => x.dataset.id)).join(';')) === 'Kleinfeld1 · 140,00 €|M0002;U131 · 240,00 €|M0004;U16 T11 · 160,00 €|M0003' && /auch U18 T2/.test(await page.textContent('li[data-id=M0003]')), t + ': nach Kadern gegliedert, jede Person nur beim ersten Kader');
  ok(await page.evaluate(() => beitragGruppen(['3DLL', 'Hobby Mixed', '', 'U16 T1, U18 T2', 'KF+', 'U14', 'Minivolleys', 'Kleinfeld, U16 T2, U14, KF+', 'Anfänger', 'U14, U13', '2 LL'].map((kader) => ({ kader, offen: 1 }))).map((g) => g.name + g.leute.length).join()) === 'Anfänger1,Minivolleys1,Kleinfeld1,KF+1,U142,U16 T11,2 LL1,3DLL1,Hobby Mixed1,Ohne Kader1', t + ': Reihenfolge der Kader');
  { const li = (id) => page.locator(`.bo-liste li[data-id=${id}]`), kn = li('M0002').locator('[data-bezahlt=sem1]');
    const lage = await li('M0002').evaluate((l) => { const schmal = innerWidth < 360, k = [...l.querySelectorAll('.bo-knopf')].map((x) => x.getBoundingClientRect()), x = l.querySelector('.bo-text').getBoundingClientRect(); const c = l.querySelector('.bo-schalter').getBoundingClientRect(); return { sch: { breit: c.width, hoch: c.height, links: (schmal || c.right <= x.left) && c.left >= k[1].right }, n: k.length, links: k.every((y) => (schmal || y.right <= x.left) && y.width >= 40 && y.height >= 40), hoch: l.offsetHeight }; });
    ok(lage.n === 2 && lage.sch.breit >= 70 && lage.sch.hoch >= 40 && lage.sch.links && lage.links && lage.hoch <= (opt.viewport.width < 360 ? 100 : 64), t + ': zwei Knöpfe und der Schalter links, schmale Zeile ' + JSON.stringify(lage));
    const sms = decodeURIComponent(await li('M0002').locator('[data-sms]').getAttribute('href')); ok(/^sms:\+436641234567\?&body=Hallo!.*Ida Iller.*140,00 €/.test(sms), t + ': Nachricht mit Nummer und Text');
    ok(await li('M0003').locator('.bo-knopf').nth(0).isDisabled() && await li('M0003').locator('.bo-knopf').nth(1).isDisabled(), t + ': ohne E-Mail und Nummer gesperrt');
    ok(await li('M0004').locator('[data-bezahlt]').count() === 2, t + ': zwei offene Posten, zwei Haken'); await page.locator('#beitraegeOffen').screenshot({ path: `${OUT}/zg-${name}-3-beitrag.png`, style: '.kopf, #navi, footer { visibility: hidden !important; }' });
    ok(!(await page.innerHTML('#beitraegeOffen')).includes('M11 7.2a5') && await page.evaluate(() => !IKON.bezahlt), t + ': Euro-Symbol ohne Haken');
    const wisch = async (k, weit) => { await k.evaluate((x) => x.scrollIntoView({ block: 'center', behavior: 'instant' })); const b = await k.boundingBox(); if (opt.hasTouch) { const c = await ctx.newCDPSession(page), t2 = (type, dx) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: b.x + 16 + dx, y: b.y + 20 }] }); await t2('touchStart', 0); for (let i = 1; i <= 8; i++) await t2('touchMove', weit * i / 8); await t2('touchEnd'); return; } await page.mouse.move(b.x + 16, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + 16 + weit / 2, b.y + 20); await page.mouse.move(b.x + 16 + weit, b.y + 21); await page.mouse.up(); };
    const zahl = () => aufrufe.filter((a) => a.aktion === 'mitgliedBezahlt').length, z0 = zahl();
    await kn.click(); await wisch(kn, 10); await page.waitForTimeout(100); ok(zahl() === z0 && await kn.getAttribute('aria-checked') === 'false', t + ': Antippen und kurzes Wischen melden nichts');
    bezahltNein = true; await wisch(kn, 40); await page.waitForSelector('.kurz-meldung.fehler'); await page.waitForTimeout(1200); ok(location0(page) === '#fin-beitrag' && await li('M0002').isVisible() && await kn.getAttribute('aria-checked') === 'false' && await kn.isEnabled(), t + ': Speichern fehlgeschlagen, Zeile bleibt und Schalter springt zurück'); bezahltNein = false;
    await wisch(kn, 40); await page.waitForSelector('li[data-id=M0002] [aria-checked=true]'); await page.waitForTimeout(450); await page.locator('#beitraegeOffen').screenshot({ path: `${OUT}/zg-${name}-3c-zoom.png` }); await li('M0002').waitFor({ state: 'detached' });
    const bz = aufrufe.filter((a) => a.aktion === 'mitgliedBezahlt').pop(); ok(bz.zeile === 12 && bz.id === 'M0002' && bz.feld === 'sem1' && bz.wert === true, t + ': Beitrag abgehakt');
    ok(/2 Mitglieder · 400,00 €/.test(await page.textContent('#beitraegeOffen summary')) && await page.$$eval('.bo-kader span', (x) => x.map((y) => y.textContent).join()) === 'U13,U16 T1' && /\(1\)/.test(await page.textContent('#formBeitraege button')), t + ': Zeile und leerer Kader weg, Summe stimmt');
    { const v = li('M0004'); await wisch(v.locator('[data-bezahlt=sem1]'), 40); await v.locator('[data-bezahlt=sem1]').waitFor({ state: 'detached' }); ok(await v.locator('[data-bezahlt]').count() === 1 && /Anna Berger/.test(await v.textContent()) && /120,00 €.*2\.\sSem/.test(await v.textContent()), t + ': zweiter Posten bleibt stehen'); await page.click('.kurz-mit-knopf button'); await v.locator('[data-bezahlt=sem1]').waitFor(); ok(await v.locator('[data-bezahlt]').count() === 2, t + ': Rückgängig bei einem von zwei Posten'); }
    await wisch(li('M0003').locator('[data-bezahlt]'), 40); await li('M0003').waitFor({ state: 'detached' }); await page.evaluate(() => beitraegeOffenLaden()); await page.waitForTimeout(150); ok(await li('M0003').count() === 0, t + ': kommt mit einer älteren Antwort nicht wieder'); await page.click('.kurz-mit-knopf button'); await li('M0003').waitFor(); ok(aufrufe.filter((a) => a.aktion === 'mitgliedBezahlt').pop().wert === false, t + ': Rückgängig holt die Zeile zurück');
    await page.evaluate(() => { beitragWeg.clear(); beitraegeOffenLaden(); }); await li('M0002').waitFor();
    await kn.focus(); await page.keyboard.press('Enter'); await li('M0002').waitFor({ state: 'detached' }); ok(true, t + ': geht auch mit der Tastatur'); await page.click('.kurz-mit-knopf button'); await li('M0002').waitFor();
    await li('M0002').locator('[data-mail]').click(); await page.waitForSelector('li[data-id=M0002] form.beitrag-entwurf'); ok(aufrufe.filter((a) => a.aktion === 'beitraegeVorschau').pop().ids.join() === 'M0002' && !aufrufe.some((a) => a.aktion === 'beitraegeSenden'), t + ': E-Mail-Knopf zeigt nur den Entwurf'); await bild('3b-entwurf');
    await li('M0002').locator('[data-mail]').click(); ok(!(await page.$('form.beitrag-entwurf')), t + ': zweiter Tipp schließt den Entwurf'); }
  await gehe('fin-sponsoren', 'details.fin-gruppe[open] [data-fin-neu=Sponsoren]'); ok(location0(page) === '#finanzen', t + ': alter Link #fin-sponsoren klappt die Gruppe in der Übersicht auf');
  const sp = page.locator('details.fin-gruppe', { has: page.locator('[data-fin-neu=Sponsoren]') });
  ok(await sp.locator('.fin-eintrag').count() === 2 && !(await page.$('.fin-buchungen b')) && !!(await page.$('.fin-buchungen a[href^="https://drive"]')), t + ': Einträge aus dem Sheet, sicher dargestellt'); await bild('4-sponsoren');
  { const e1 = page.locator('.fin-eintrag', { hasText: 'Raiffeisenbank' }); if (!(await e1.evaluate((d) => d.open))) await e1.locator('summary').click(); const tx = await e1.textContent();
    ok(/Sponsor \/ Firma/.test(tx) && /Datum/.test(tx) && /Art/.test(tx) && /Kontakt–/.test(tx) && /Einnahmen/.test(tx) && /Notiz/.test(tx), t + ': Karte zeigt alle Kriterien, auch leere'); await e1.scrollIntoViewIfNeeded(); await bild('4b-karte');
    ok(await e1.evaluate((d) => { const k = [...d.querySelectorAll('button')]; return /Löschen/.test(k[k.length - 1].textContent) && k[k.length - 1].getBoundingClientRect().bottom > d.getBoundingClientRect().bottom - 30; }), t + ': Löschen ganz unten');
    await e1.locator('[data-fin-aendern]').click(); await page.waitForSelector('#formFinAendern'); ok(await page.inputValue('#formFinAendern [name=ein]') === '1250,5' && await page.inputValue('#formFinAendern [data-extra=Art]') === 'dauerhaft' && await page.inputValue('#formFinAendern [name=datum]') === '2026-10-05', t + ': Bearbeiten vorausgefüllt'); await bild('4c-bearbeiten');
    await page.fill('#formFinAendern [name=ein]', '1300'); await page.click('#formFinAendern button[type=submit]'); await page.waitForSelector('#formFinAendern', { state: 'detached' });
    const ae = aufrufe.filter((a) => a.aktion === 'kassaBuchungAendern').pop(); ok(ae.zeile === 100 && ae.pruef === 'p100' && ae.ein === '1300' && ae.extras.Art === 'dauerhaft' && ae.notiz === 'Dressen <b>x</b>', t + ': Ändern geschickt');
    const e2 = page.locator('.fin-eintrag', { hasText: 'Bäcker' }); await page.waitForTimeout(200); if (!(await e2.evaluate((d) => d.open))) await e2.locator('summary').click(); await e2.locator('[data-fin-weg]').click();
    ok(!aufrufe.some((a) => a.aktion === 'kassaBuchungLoeschen') && /Wirklich löschen/.test(await e2.textContent()), t + ': Löschen fragt nach'); await bild('4d-loeschen'); buchungen.Sponsoren.splice(1, 1);
    await e2.locator('[data-fin-weg]').click(); await page.waitForFunction(() => !/Bäcker/.test(document.querySelector('#finKopf').textContent)); ok(aufrufe.filter((a) => a.aktion === 'kassaBuchungLoeschen').pop().zeile === 101, t + ': Eintrag gelöscht'); }
  await sp.locator('[data-fin-neu]').click(); await page.waitForSelector('#formAntrag');
  await page.click('#formAntrag [data-art=einnahme]'); await page.fill('#formAntrag [name=betrag]', '300'); await page.fill('#formAntrag [name=bezeichnung]', 'Tischlerei');
  await page.click('#antragMehr summary'); await page.selectOption('[data-extra=Art]', 'einmalig');
  await page.evaluate(() => finanzenLaden('finanzen')); await page.waitForTimeout(200);
  ok(await page.inputValue('#formAntrag [name=bezeichnung]') === 'Tischlerei', t + ': Auffrischen löscht das Formular nicht');  await bild('5-formular');
  buchungen.Sponsoren.push(B(102, '2026-12-22', 'Tischlerei', 300, 0));
  await page.click('#formAntrag button[type=submit]'); await page.waitForFunction(() => /Tischlerei/.test(document.querySelector('.fin-buchungen').textContent));
  let e = aufrufe.filter((a) => a.aktion === 'kassaBuchung').pop(); ok(e && e.gruppe === 'Sponsoren' && e.art === 'einnahme' && e.betrag === '300' && e.extras.Art === 'einmalig' && !('Kontakt' in e.extras), t + ': Admin trägt direkt ein, danach in der Liste');
  const tu = await auf('fin-turniere', 'Turniere & Fahrten'); ok(/Startgeld: 30,00 €/.test(await tu.locator('[data-fin-wartet]').textContent()), t + ': offener Antrag mit Aufteilung');
  await tu.locator('[data-fin-neu]').click(); await page.waitForSelector('#formAntrag'); ok(!(await page.isVisible('[name=betrag]')) && await page.isVisible('[data-extra="Fahrt €"]'), t + ': Teilbeträge statt Betrag');
  await page.fill('[data-extra="Fahrt €"]', '55'); await page.fill('#formAntrag [name=bezeichnung]', 'Linz'); await bild('6-turnier'); await page.click('#formAntrag button[type=submit]');
  await page.waitForFunction(() => /Eingetragen/.test((document.querySelector('.kurz-meldung') || {}).textContent)); e = aufrufe.filter((a) => a.aktion === 'kassaBuchung').pop(); ok(e.extras['Fahrt €'] === '55' && e.betrag === '', t + ': Teilbeträge geschickt'); await page.waitForSelector('#formAntrag', { state: 'detached' }); await tu.locator('[data-fin-neu]').click(); await page.waitForSelector('#formAntrag');
  await page.click('#formAntrag [data-art=einnahme]'); ok(await page.isVisible('[name=betrag]') && !(await page.isDisabled('[name=betrag]')), t + ': Einnahme mit Betrag');
  await gehe('fin-camp', '#finCamp .fin-klapp'); ok(!!(await page.$('#campAnlegen')), t + ': Platz fürs Anlegen des Camps'); await alleAuf(); ok(!(await page.$('.fin-dialog')), t + ': Reiterwechsel schließt das Fenster'); await bild('7-camp'); await page.click('#finKopf a[href="#finanzen/fin-camp"]'); await page.click('details.fin-gruppe[open] [data-fin-neu="Trainingscamp 2027"]'); await page.waitForSelector('#formAntrag'); ok(!(await page.isVisible('#formAntrag [data-art=einnahme]')), t + ': Camp nur Ausgaben'); await page.click('.fin-dialog [data-zu]');
  ich = PHILIPP; buchungen.Hallenmiete = [B(200, '2026-11-02', 'VS Eugendorf', 0, 80)]; await page.evaluate((b) => { localStorage.setItem('usce.benutzer', JSON.stringify(b)); history.replaceState(null, '', '#fin-halle'); }, PHILIPP); await page.reload(); await page.waitForSelector('details.fin-gruppe[open] [data-fin-neu]'); await page.click('details.fin-gruppe[open] .fin-eintrag summary'); ok(!(await page.$('[data-fin-weg], [data-fin-aendern]')), t + ': Obmann ohne Admin sieht kein Löschen/Bearbeiten');
  await page.click('details.fin-gruppe[open] [data-fin-neu]'); await page.waitForSelector('#formAntrag'); await page.click('#antragMehr summary'); await page.check('[data-extra=bezahlt]'); await page.fill('[name=betrag]', '80'); await page.fill('#formAntrag [name=bezeichnung]', 'Halle'); await page.click('#formAntrag button[type=submit]');
  await page.waitForFunction(() => /A0009/.test(document.querySelector('#formAntrag .meldung').textContent)); e = aufrufe.filter((a) => a.aktion === 'antragStellen').pop(); ok(e.extras.bezahlt === true && !aufrufe.slice(-3).some((a) => a.aktion === 'kassaBuchung'), t + ': Obmann stellt Antrag');
  ok(!fehler.length, t + ': keine JS-Fehler ' + fehler.join(' | '));
  await ctx.close();
}
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [n, o] of [['iphone', IP], ['klein', KLEIN], ['pc', PC]]) for (const d of [true, false]) { const name = n + (d ? '-dunkel' : '-hell'); if (!nur || nur === name) await variante(browser, name, o, d); }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
