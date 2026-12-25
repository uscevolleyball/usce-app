// Aufruf: node tests/ui-j.test.js . /tmp/shots  (0.9.4: Kassier-Ansicht, offene Mitgliedsbeiträge)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8774);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const KARL = { shop: true, name: 'Kassa Karl', vorname: 'Karl', email: 'k@x.at', rollen: ['kassier'], kader: [], spielt: [] };
const PHIL = { shop: true, name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const BASTI = { shop: true, name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler', 'kassier'], kader: [], spielt: [], hatTrainerdatei: true };
const MARI = { shop: true, name: 'Brunthaler Marianne', vorname: 'Marianne', email: 'm@x.at', rollen: ['vorstand', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true };
const MN = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monate = []; for (let i = 0; i < 12; i++) { const d = new Date(2026, 8 + i, 1); monate.push({ jahr: d.getFullYear(), monat: d.getMonth() + 1, key: d.getFullYear() + '-' + (d.getMonth() + 1), name: MN[d.getMonth()] }); }
const kassa = (kann) => ({ ok: true, kannUeberweisen: kann, monate, stand: new Date().toISOString(),
  trainer: [
    { name: 'Bammer Philipp', zellen: { '2026-10': { status: 'freigegeben', summe: 300 } } },
    { name: 'Ibertsberger Sebastian', zellen: { '2026-9': { status: 'übermittelt', summe: 92.5 }, '2026-10': { status: 'überwiesen', summe: 557.5 }, '2026-11': { status: 'freigegeben', summe: 597.5 } } },
    { name: 'Brunthaler Marianne', zellen: { '2026-11': { status: 'freigegeben', summe: 120 } } }],
  budget: { stand: 'Stand: 05.12.2026', gruppen: { kopf: ['Gruppe', 'SOLL Einnahmen', 'Saldo IST'], zeilen: [['Trainergehalt', '0,00 €', '-557,50 €']], summe: ['Summe Verein', '41.560,00 €', '20.792,50 €'] },
    monate: { kopf: ['Monat', 'Gesamtstunden', 'Trainerkosten'], zeilen: [['September 2026', '162:30', '1.661,25 €']], summe: ['Summe Saison', '1943:00', '19.743,75 €'] } } });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', acceptDownloads: true });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    page.on('dialog', d => d.accept());
    const aufrufe = [];
    let ich = KARL;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: ich },
        news: { ok: true, news: [], darfBearbeiten: false },
        kassa: kassa(ich.rollen.includes('kassier') && a.aktion === 'kassa'),
        kassaUeberweisen: { ok: true, erledigt: a.liste || [], fehler: [], text: (a.liste || []).length + ' als überwiesen markiert.' },
        kassaPdfs: { ok: true, name: 'PRAE_2026-10_Oktober.zip', zip: 'UEsDBA==', anzahl: 2, fehler: [] },
        kassaBank: a.name ? (a.name === 'Bammer Philipp' ? { ok: true, name: a.name, inhaber: 'Philipp Bammer', bank: '', iban: '', bic: '' } : { ok: true, name: a.name, inhaber: 'Marianne Brunthaler', bank: 'Testbank', iban: 'AT611904300234573201', bic: 'BKAUATWW' })
          : { ok: true, liste: [], personen: [{ name: 'Bammer Philipp' }, { name: 'Brunthaler Marianne' }], konto: { inhaber: 'USC Eugendorf', iban: 'AT0935015000001352 93' } },
        kassaBelege: { ok: true, personen: [{ name: 'Ibertsberger Sebastian', belege: [{ datum: '2026-11-20', betrag: 35.9, text: 'Bälle', url: 'https://drive.google.com/file/d/ABC/view', id: 'ABC' }] }, { name: 'Bammer Philipp', belege: [] }], fehler: [] },
        kassaBeleg: { ok: true, name: 'b.pdf', mime: 'application/pdf', daten: 'JVBERg==' },
        kassaGruppen: { ok: true, gruppen: [{ gruppe: 'Sponsoren', bezeichnung: 'Sponsor / Firma', einnahmen: true, ausgaben: true }, { gruppe: 'Hallenmiete', bezeichnung: 'Halle (extern)', einnahmen: true, ausgaben: true }] },
        antraege: { ok: true, kannEntscheiden: ich.rollen.includes('kassier'), kannStellen: ich.rollen.includes('obmann'), stand: new Date().toISOString(), liste: [
          { id: 'A0002', status: 'Offen', gruppe: 'Turniere', art: 'ausgabe', datum: '2026-12-20', bezeichnung: 'Bus Turnier Linz', betrag: 480, notiz: 'U16 + U18', beleg: 'https://drive.google.com/file/d/X/view', von: 'Bammer Philipp', am: '2026-12-15T13:00:00Z', entschiedenVon: '', entschiedenAm: '', kommentar: '', finanzZeile: '', eigener: ich === PHIL || ich === BASTI },
          { id: 'A0001', status: 'Abgelehnt', gruppe: 'Events', art: 'ausgabe', datum: '2026-12-10', bezeichnung: 'Ausflug Therme', betrag: 900, notiz: '', beleg: '', von: 'Bammer Philipp', am: '2026-12-01T10:00:00Z', entschiedenVon: 'Kassa Karl', entschiedenAm: '2026-12-02T10:00:00Z', kommentar: 'zu teuer, reden wir', finanzZeile: '', eigener: false }] },
        antragEntscheiden: { ok: true, text: a.entscheidung === 'ja' ? 'Antrag A0002 bestätigt und in Finanzen gebucht (Turniere, Zeile 88).' : a.entscheidung === 'nein' ? 'Antrag A0002 abgelehnt.' : 'Antrag A0002 zurückgezogen.' },
        antragStellen: { ok: true, id: 'A0003', text: 'Antrag A0003 gestellt (20,00 €, Hallenmiete). Gebucht wird, sobald der Kassier bestätigt.' },
        kassaExport: a.belege ? { ok: true, name: 'Belege_Saison.zip', zip: 'UEsDBA==', anzahl: 3, fehler: [] } : { ok: true, name: 'USCE_Kassa_Saison.csv', csv: '﻿Art;Datum\r\nPRAE;Oktober 2026', zeilen: 1, text: '' },
        kassaCamp: { ok: true, freigegeben: false, plaetze: 40, eckdaten: { anzahlung: '100 €', rest: '250 €' }, liste: [{ id: 'M0001', name: 'Anna Berger', kader: 'Kleinfeld', anzahlung: false, rest: false }], kannSetzen: ich.rollen.includes('obmann') },
        kassaCampSetzen: { ok: true, text: 'Anna: Anzahlung bezahlt.' },
        beitraegeOffen: { ok: true, summe: 280, liste: [{ id: 'M0002', name: 'Ida Iller', kader: 'Kleinfeld', posten: [{ text: '1. Semester (Sep–Feb)', betrag: 140 }], offen: 140, hatEmail: true },
          { id: 'M0003', name: 'Otto Ohne', kader: 'U18', posten: [{ text: '1. Semester (Sep–Feb)', betrag: 140 }], offen: 140, hatEmail: false }] },
        beitraegeVorschau: { ok: true, ohneEmail: [], mails: [{ an: 'ida@x.at', ids: ['M0002'], namen: ['Ida Iller'], summe: 140, betreff: 'Erinnerung Mitgliedsbeitrag', text: 'Hallo,\noffen: 140 €', zuletzt: '' }] },
        beitraegeSenden: { ok: true, text: 'Erinnerung an ida@x.at gesendet (Ida Iller).' },
        obmann: { ok: true, monate: [], trainer: [], budget: {} }, praeFreigaben: { ok: true, liste: [], fehler: [], kassier: true }, unterschrift: { ok: true } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8774/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); }, KARL);
    await page.reload();
    await page.waitForSelector('#navi');
    // Kassier allein: nur Start + Kassa, keine Termine
    const navi = await page.$$eval('#navi a', as => as.map(a => a.dataset.reiter));
    ok(navi.join('|') === 'updates|start events live instagram|kassa kassa-antraege kassa-budget kassa-belege kassa-bank kassa-export kassa-camp', name + ': Navigation Kassier ' + navi.join('|'));
    await page.waitForFunction(() => /3 PRAE zur Überweisung/.test((document.querySelector('#startKassa') || {}).textContent || ''));
    ok(/1\.017,50 €/.test(await page.$eval('#startKassa', e => e.textContent)), name + ': Startseite zeigt offene Überweisungen');
    ok(!aufrufe.some(a => a.aktion === 'termine'), name + ': keine Termine-Anfrage');
    // PRAE-Raster
    await page.evaluate(() => { location.hash = '#kassa'; });
    await page.waitForSelector('.kassa-matrix .kassa-zelle');
    ok((await page.$$('.kassa-matrix .kassa-zelle')).length === 3, name + ': freigegebene Felder sind Knöpfe');
    ok(await page.$eval('.kassa-matrix tbody tr:nth-child(2) td:nth-child(3)', td => td.className === 'kz-ueberw' && /überwiesen/.test(td.textContent)), name + ': überwiesen dunkelgrün');
    ok(await page.$eval('.kassa-matrix tbody tr:nth-child(2) td:nth-child(2)', td => td.className === 'kz-ueb'), name + ': übermittelt gelb');
    await page.screenshot({ path: `${OUT}/j-${name}-raster.png`, fullPage: true });
    // Antippen → eingerastet, nochmals → rückgängig
    const z = '.kassa-zelle[data-name="Ibertsberger Sebastian"]';
    await page.click(z);
    ok(await page.$eval(z, k => k.getAttribute('aria-pressed') === 'true' && k.parentElement.className === 'kz-ueberw' && /überwiesen/.test(k.textContent)), name + ': Antippen rastet ein');
    await page.click(z);
    ok(await page.$eval(z, k => k.getAttribute('aria-pressed') === 'false' && k.parentElement.className === 'kz-frei'), name + ': nochmals tippen = rückgängig');
    await page.click(z);
    await page.waitForTimeout(5600);
    const u1 = aufrufe.filter(a => a.aktion === 'kassaUeberweisen');
    ok(u1.length === 1 && u1[0].liste.length === 1 && u1[0].liste[0].monat === 11 && u1[0].liste[0].name === 'Ibertsberger Sebastian', name + ': nach 5 s gespeichert');
    ok(await page.$eval(z, k => k.disabled && k.parentElement.className === 'kz-ueberw'), name + ': bleibt eingerastet');
    ok(await page.$eval('#kassaOffenSumme', e => e.textContent) === '2 PRAE · 420,00 €', name + ': offene Liste nachgezogen');
    // Alle überweisen (Oktober)
    await page.click('.kassa-alle[data-monat="10"]');
    await page.waitForFunction(() => document.querySelectorAll('.kassa-alle[data-monat="10"]').length === 0);
    const u2 = aufrufe.filter(a => a.aktion === 'kassaUeberweisen').pop();
    ok(u2.liste.length === 1 && u2.liste[0].name === 'Bammer Philipp' && u2.liste[0].monat === 10, name + ': Alle überweisen schickt den Monat');
    ok(/erledigt/.test(await page.$eval('.kassa-matrix tfoot tr:first-child td:nth-child(3)', td => td.textContent)), name + ': Monat zeigt erledigt');
    // PDFs
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.kassa-pdfs[data-monat="10"]')]);
    ok(dl.suggestedFilename() === 'PRAE_2026-10_Oktober.zip', name + ': PDFs als ZIP');
    // Zahlungs-QR
    ok(!(await page.$('.kassa-qr[data-name="Bammer Philipp"]')), name + ': Überwiesene verschwinden aus der offenen Liste');
    await page.click('.kassa-qr[data-name="Brunthaler Marianne"]');
    await page.waitForSelector('.kassa-qr-box svg');
    ok(/AT61 1904 3002 3457 3201/.test(await page.$eval('.kassa-qr-box', e => e.textContent)), name + ': QR mit IBAN');
    ok(aufrufe.filter(a => a.aktion === 'kassaBank' && !a.name).length <= 2, name + ': Bankdaten höchstens zweimal geladen (Vorladen, frisch nach dem Überweisen)');
    await page.screenshot({ path: `${OUT}/j-${name}-qr.png`, fullPage: true });
    // Budget
    await page.evaluate(() => { location.hash = '#kassa-budget'; });
    await page.waitForFunction(() => /SOLL \/ IST je Gruppe/.test(document.querySelector('#kassaInhalt').textContent));
    ok(await page.$('#kassaInhalt td.minus'), name + ': Budget mit Minus rot');
    // Belege
    await page.evaluate(() => { location.hash = '#kassa-belege'; });
    await page.waitForSelector('.kassa-person');
    await page.click('.kassa-person summary');
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('.kassa-beleg-dl')]);
    ok(dl2.suggestedFilename() === 'b.pdf', name + ': Beleg herunterladen');
    ok((await page.$$('.kassa-person')).length === 1, name + ': nur Personen mit Belegen');
    // Bankdaten
    await page.evaluate(() => { location.hash = '#kassa-bank'; });
    await page.waitForSelector('.kassa-bank');
    await page.click('.bank-person >> nth=0 >> summary'); await page.waitForSelector('.bank-person .karte-zeile');
    ok(/fehlt/.test(await page.$eval('.kassa-bank', e => e.textContent)), name + ': fehlende IBAN markiert');
    ok(!(await page.evaluate(() => Object.keys(localStorage).some(k => /bank/i.test(k)))), name + ': Bankdaten nicht am Gerät gespeichert');
    // Anträge prüfen
    ok(!(await page.$('#navi a[data-reiter~="kassa-buchung"]')), name + ': kein Buchung-Reiter mehr');
    await page.evaluate(() => { location.hash = '#kassa-antraege'; });
    await page.waitForSelector('.antrag-ja');
    ok(/Bus Turnier Linz/.test(await page.$eval('#kassaInhalt', e => e.textContent)) && /480,00 €/.test(await page.$eval('#kassaInhalt', e => e.textContent)), name + ': offener Antrag sichtbar');
    await page.click('.antrag-nein');
    ok(/begründen/.test(await page.$eval('#antragMeldung', e => e.textContent)) && !aufrufe.some(a => a.aktion === 'antragEntscheiden'), name + ': Ablehnen ohne Kommentar geht nicht');
    await page.screenshot({ path: `${OUT}/j-${name}-antraege.png`, fullPage: true });
    await page.fill('.antrag-kommentar', 'ok, Budget passt');
    await page.click('.antrag-ja');
    await page.waitForFunction(() => /bestätigt/.test(document.querySelector('#antragMeldung').textContent));
    const en = aufrufe.filter(a => a.aktion === 'antragEntscheiden').pop();
    ok(en.id === 'A0002' && en.entscheidung === 'ja' && en.kommentar === 'ok, Budget passt', name + ': Bestätigen schickt ID und Kommentar');
    await page.waitForSelector('.antrag-ja');
    // Export
    await page.evaluate(() => { location.hash = '#kassa-export'; });
    await page.waitForSelector('#formExport');
    await page.selectOption('#formExport [name=zeitraum]', 'saison');
    const [dl3] = await Promise.all([page.waitForEvent('download'), page.click('[data-export="csv"]')]);
    ok(dl3.suggestedFilename() === 'USCE_Kassa_Saison.csv', name + ': CSV-Export');
    // Camp
    await page.evaluate(() => { location.hash = '#kassa-camp'; });
    await page.waitForSelector('.kassa-camp');
    ok(/noch nicht freigeschaltet/.test(await page.$eval('#kassaInhalt', e => e.textContent)), name + ': Hinweis Camp gesperrt');
    ok(await page.$eval('.kassa-camp input[data-feld="anzahlung"]', c => c.disabled) && /hakt der Obmann ab/.test(await page.$eval('#kassaInhalt', e => e.textContent)), name + ': Kassier sieht Camp nur');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': kein waagrechtes Scrollen');
    // Obmann ohne Kassier-Rolle (Philipp): Ansicht Kassier zum Ansehen, Abhaken gesperrt
    ich = PHIL;
    await page.evaluate((b) => { localStorage.clear(); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'kassier'); location.hash = '#kassa'; }, PHIL);
    await page.reload();
    await page.waitForSelector('#ansichtLeiste:not([hidden])');
    const anP = await page.$$eval('#ansichtLeiste [data-ansicht]', bs => bs.map(b => b.textContent.trim()));
    ok(anP.join('|') === 'Trainer:in|Obmann|Kassier', name + ': Obmann hat Ansicht Kassier ' + anP.join('|'));
    ok(!!(await page.$('#navi a[data-reiter~=kassa]')), name + ': Obmann in Ansicht Kassier sieht die Kassa');
    await page.evaluate(() => { location.hash = '#kassa'; });
    await page.waitForSelector('.kassa-matrix');
    ok(/nur der Kassier/.test(await page.textContent('#seite')), name + ': Obmann kann nicht abhaken');
    await page.evaluate(() => { location.hash = '#kassa-antraege'; });
    await page.waitForSelector('.antrag');
    ok(!(await page.$('.antrag-ja')) && /Nur ansehen/.test(await page.$eval('#kassaInhalt', e => e.textContent)), name + ': Obmann bestätigt keine Anträge');
    await page.evaluate(() => { location.hash = '#kassa-camp'; });
    await page.waitForSelector('.kassa-camp');
    await page.check('.kassa-camp input[data-feld="anzahlung"]');
    await page.waitForFunction(() => /Anzahlung bezahlt/.test(document.querySelector('#kassaMeldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'kassaCampSetzen' && a.id === 'M0001' && a.feld === 'anzahlung' && a.wert === true), name + ': Obmann hakt Camp-Zahlung ab');
    // Basti: vier Ansichten, Obmann sieht offene Beiträge
    ich = BASTI;
    await page.evaluate((b) => { localStorage.clear(); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#finanzen'; }, BASTI);
    await page.reload();
    await page.waitForSelector('#ansichtLeiste:not([hidden])');
    const an = await page.$$eval('#ansichtLeiste [data-ansicht]', bs => bs.map(b => b.textContent.trim()));
    ok(an.join('|') === 'Mitglied|Trainer:in|Obmann|Kassier', name + ': Ansichten ' + an.join('|'));
    ok(!(await page.$('#navi a[data-reiter~=kassa]')), name + ': Kassa nicht mehr als Reiter in der Obmann-Ansicht');
    // Antrag stellen (Obmann-Seite)
    await page.waitForSelector('#knopfAntragNeu', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
    ok(!!(await page.$('.antrag-zurueck')), name + ': eigener offener Antrag kann zurückgezogen werden');
    ok(!(await page.$('#antraegeObmann .antrag-ja')), name + ': in der Obmann-Ansicht kein Bestätigen');
    await page.click('#knopfAntragNeu');
    await page.waitForSelector('#formAntrag');
    await page.selectOption('#formAntrag [name=gruppe]', 'Hallenmiete');
    ok(await page.$eval('#antragBez', e => e.textContent) === 'Halle (extern)', name + ': Bezeichnung passt zur Gruppe');
    await page.fill('#formAntrag [name=betrag]', '20');
    await page.fill('#formAntrag [name=bezeichnung]', 'Turnhalle Seekirchen');
    await page.click('#formAntrag button[type=submit]');
    await page.waitForFunction(() => /Antrag A0003 gestellt/.test((document.querySelector('#formAntrag .meldung') || {}).textContent || ''));
    const st = aufrufe.filter(a => a.aktion === 'antragStellen').pop();
    ok(st.gruppe === 'Hallenmiete' && st.art === 'ausgabe' && st.betrag === '20' && st.bezeichnung === 'Turnhalle Seekirchen', name + ': Antrag schickt die Felder');
    await page.screenshot({ path: `${OUT}/j-${name}-antrag.png`, fullPage: true });
    await page.evaluate(() => { location.hash = '#fin-beitrag'; });   // 0.9.48: eigener Reiter
    await page.waitForSelector('#formBeitraege', { state: 'attached' }); await page.evaluate(() => document.querySelectorAll('details.fin-klapp, details.fin-unter').forEach((d) => { d.open = true; }));
    await page.screenshot({ path: `${OUT}/j-${name}-obmann-navi.png` });
    ok(await page.$eval('li[data-id=M0003] .bo-knopf', c => c.disabled), name + ': ohne E-Mail ist der Knopf gesperrt');
    await page.click('#formBeitraege button[type=submit]');
    await page.waitForSelector('form.beitrag-entwurf');
    ok(aufrufe.filter(a => a.aktion === 'beitraegeVorschau').pop().ids.join() === 'M0002', name + ': Vorschau für Ausgewählte');
    ok(/Letzter Hinweis/.test(await page.$eval('form.beitrag-entwurf', e => e.textContent)), name + ': letzter Hinweis vor dem Senden');
    await page.fill('form.beitrag-entwurf textarea', 'Hallo Ida');
    await page.click('form.beitrag-entwurf button[type=submit]');
    ok(!aufrufe.some(a => a.aktion === 'beitraegeSenden'), name + ': erster Klick fragt nur nach');
    await page.click('form.beitrag-entwurf button[type=submit]');
    await page.waitForFunction(() => /Gesendet/.test(document.querySelector('form.beitrag-entwurf button[type=submit]').textContent));
    const se = aufrufe.filter(a => a.aktion === 'beitraegeSenden').pop();
    ok(se && se.ids.join() === 'M0002' && se.text === 'Hallo Ida', name + ': Senden schickt Text und Auswahl');
    await page.screenshot({ path: `${OUT}/j-${name}-beitraege.png`, fullPage: true });
    // 0.9.6: Vorstand sieht Obmann-Ansicht nur lesend, keine Kassier-Ansicht
    ich = MARI;
    await page.evaluate((b) => { localStorage.clear(); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#obmann'; }, MARI);
    await page.reload();
    await page.waitForSelector('#ansichtLeiste:not([hidden])');
    const anM = await page.$$eval('#ansichtLeiste [data-ansicht]', bs => bs.map(b => b.textContent.trim()));
    ok(anM.join('|') === 'Mitglied|Trainer:in|Obmann', name + ': Vorstand-Ansichten ' + anM.join('|'));
    await page.waitForSelector('#praeFreigaben', { state: 'attached' });
    ok(/Nur ansehen – Änderungen in der Obmann-Ansicht/.test(await page.textContent('#seite')), name + ': Hinweis nur ansehen');
    ok(aufrufe.filter(a => a.aktion === 'obmann').pop().ansicht === 'obmann', name + ': Anfrage nennt die Ansicht');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
