// Aufruf: node tests/ui-h.test.js . /tmp/shots  (0.9.1/0.9.2: Beitrag je Tarif, Sonderregelung, Familie, Camp 2027)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8772);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Hobby Kraiwiesn'], hatTrainerdatei: true };
const sem = (n, bez) => ({ feld: 'sem' + n, text: n + '. Semester (' + (n === 1 ? 'Sep–Feb' : 'Mär–Aug') + ')', betrag: 140, standard: 140, bezahlt: bez, faellig: n === 1 ? '2026-09-15' : '2027-03-15', gemeldet: '' });
const profil = { ok: true, name: B.name, email: B.email, sichtbar: 'vorstand', mitglied: true, id: 'M0063', vorname: 'Sebastian', nachname: 'Ibertsberger',
  geburtsdatum: '01.01.1989', mobil: '+4366488878763', strasse: 'Martin Helmingerstraße 3', plz: '5201', ort: 'Seekirchen', kader: ['Hobby Kraiwiesn'], rollen: B.rollen, spielt: B.spielt,
  beitrag: { posten: [{ text: 'Saisonkarte Senior Hobby', betrag: 120 }], summe: 120 }, konto: { inhaber: 'USC Eugendorf', iban: 'AT611904300234573201', bic: '' }, trikot: { text: 'Trikot', betrag: 35 },
  karte: { art: 'saison', tarif: 'Saisonkarte Senior Hobby', zeilen: [{ text: 'Ganze Saison', betrag: 0, standard: 120, feld: 'saisonSenior', bezahlt: null }], sonder: true, offen: 0 },
  camp: { berechtigt: false }, campFreigegeben: false, kindQrIds: ['M0070'],
  weitere: [{ id: 'M0070', vorname: 'Hannah', nachname: 'Kelnreiter', geburtsdatum: '02.02.2014', kader: ['Kleinfeld'],
    karte: { art: 'semester', tarif: 'Semester Kleinfeld', zeilen: [sem(1, true), sem(2, false)], sonder: false, offen: 140 },
    camp: { berechtigt: true, angemeldet: false, anzahlung: false, rest: false } }] };
const mitglied = { zeile: 9, id: 'M0070', status: 'Aktiv', vorname: 'Hannah', nachname: 'Kelnreiter', jahrgang: 2014, geburtsdatum: '02.02.2014', kader: ['Kleinfeld'], sem1: true, sem2: false, sonder: false,
  karte: { art: 'semester', tarif: 'Semester Kleinfeld', zeilen: [sem(1, true), sem(2, false)], sonder: false, offen: 140 } };
const mixed = { zeile: 10, id: 'M0002', status: 'Aktiv', vorname: 'Lisa', nachname: 'Rainer', jahrgang: 2007, kader: ['Kleinfeld'], sem1: true, sem2: false, sonder: false,
  karte: { art: 'saison', tarif: 'Saisonkarte Mixed', zeilen: [{ text: 'Ganze Saison', betrag: 180, standard: 180, feld: 'saisonMixed', bezahlt: true }, { text: 'Ligagebühr Mixed (LL)', betrag: 20, standard: 20, feld: 'liga', bezahlt: false, faellig: '2026-09-15', gemeldet: '2026-12-10' }], sonder: false, offen: 20 } };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'inaktivSetzen') B.gesperrt = true;
      if (a.aktion === 'reaktivieren') B.gesperrt = false;
      const antw = { ich: { ok: true, benutzer: B }, profil, team: { ok: true, gruppen: [] },
        profilSpeichern: { ok: false, fehler: 'SPEICHERN', text: 'Nicht gespeichert: PLZ. Bitte dem Obmann melden.' },
        mitglieder: { ok: true, obmann: true, kaderListe: [{ name: 'Kleinfeld', anzahl: 1 }], ohneKader: 0, kader: a.kader || undefined, mitglieder: a.kader ? [mitglied, mixed] : undefined, campFreigegeben: false,
          reaktiviert: [{ id: 'M0080', zeile: 20, vorname: 'Rita', nachname: 'Rück', kader: [], kaderAlt: ['Kleinfeld'], am: '2026-12-17' }], kaderAlle: ['Kleinfeld', 'U18'],
          zahlungenOffen: [{ zeile: 10, id: 'M0002', vorname: 'Lisa', nachname: 'Rainer', kader: ['Kleinfeld'], feld: 'liga', text: 'Ligagebühr Mixed (LL)', betrag: 20, am: '2026-12-10' }] },
        reaktivZuweisen: { ok: true, text: 'Rita Rück ist jetzt in Kleinfeld.' },
        inaktivSetzen: { ok: true, text: 'Du bist jetzt inaktiv.' },
        reaktivieren: { ok: true, text: 'Willkommen zurück!' },
        zahlungMelden: { ok: true, gemeldet: a.wert, text: 'Danke! Der Obmann prüft die Zahlung und bestätigt sie.' },
        mitgliedBezahlt: { ok: true, text: 'gespeichert' },
        zahlungAbgleich: { ok: true, mitglieder: [{ zeile: 9, id: 'M0070', vorname: 'Hannah', nachname: 'Kelnreiter', kader: ['Kleinfeld'], zeilen: [{ feld: 'sem1', text: '1. Semester', betrag: 140, bezahlt: true }, { feld: 'sem2', text: '2. Semester (Mär–Aug)', betrag: 140, bezahlt: false }] },
          { zeile: 10, id: 'M0002', vorname: 'Lisa', nachname: 'Rainer', kader: ['Kleinfeld'], zeilen: [{ feld: 'liga', text: 'Ligagebühr', betrag: 20, bezahlt: false }] }] },
        campHinweis: { ok: true, camp: profil.campFreigegeben ? { plaetze: 40, frei: 37, bis: '2027-03-31', info: '6.–10.7.2027', vorbei: false, karten: [{ id: 'M0070', vorname: 'Hannah', angemeldet: false }] } : null },
        campAnmelden: { ok: true, text: 'Hannah ist fürs Camp angemeldet.' },
        campFreigabe: { ok: true, freigegeben: a.wert, text: 'Camp-Anmeldung ist für Mitglieder freigegeben.' },
        verteiler: { ok: true, verteiler: [] },
        kindQr: { ok: true, art: 'kind', link: 'https://x/#kind=abc', gueltigBis: '15.01.2027', text: 'QR für Hannah' },
        familieVerknuepfen: { ok: true, geaendert: 1, text: 'Verknüpft: Hannah Kelnreiter ↔ Sebastian Ibertsberger. Geändert bei: Ibertsberger Sebastian.' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8772/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); }, B);
    await page.goto('http://localhost:8772/'); await page.reload();
    await page.waitForSelector('#navi');
    await page.evaluate(() => { location.hash = '#profil'; });
    await page.waitForSelector('.beitrag-zeile');
    const eigene = await page.$eval('.mitgliedskarte', e => e.textContent);
    ok(!/1\. Semester|2\. Semester/.test(eigene), name + ': eigene Karte ohne Semesterzeilen (Saisonkarte)');
    ok(/Saisonkarte Senior Hobby/.test(eigene) && /Sonderregelung/.test(eigene) && /kein Mitgliedsbeitrag/.test(eigene) && !/Noch offen/.test(eigene), name + ': Sonderregelung = beitragsfrei');
    ok(!(await page.$('.mitgliedskarte:not(.mk-familie) .camp')), name + ': Camp nicht für Hobby Kraiwiesn');
    ok(await page.$eval('.mk-familie .camp', e => e.classList.contains('camp-gesperrt') && /🔒/.test(e.textContent)), name + ': Camp bei Hannah gesperrt');
    ok(await page.$eval('.mk-familie .camp-haken', e => e.disabled) && await page.$eval('.mk-familie .camp-qr', e => e.disabled), name + ': Anmelden/Anzahlung gesperrt');
    ok(await page.isVisible('.familie-titel'), name + ': Überschrift Familie');
    const fam = await page.$eval('.mk-familie', e => e.textContent);
    ok(/Hannah Kelnreiter/.test(fam) && /1\. Semester/.test(fam) && /2\. Semester/.test(fam) && /Semester Kleinfeld/.test(fam) && !/Saisonkarte/.test(fam), name + ': Hannah mit Semester Kleinfeld');
    ok(/✓/.test(fam) && /✗/.test(fam) && /fällig am 15\.03\.2027/.test(fam) && /140,00/.test(fam), name + ': Status je Semester (Haken / X mit Fälligkeit)');
    ok(await page.$$eval('.mk-familie .zahl-haken', l => l.length === 2) && await page.$eval('.mk-familie .zahl-haken .zahl-melden', e => e.checked && e.disabled), name + ': bezahltes Semester: beide Haken, gesperrt');
    await page.click('.mk-familie .zahl-haken:nth-of-type(2) .zahl-melden, .mk-familie .zahl-haken >> nth=1 >> .zahl-melden').catch(async () => { await page.locator('.mk-familie .zahl-haken').nth(1).locator('.zahl-melden').check(); });
    await page.waitForFunction(() => /Obmann prüft/.test(document.querySelectorAll('.mk-familie .zahl-haken')[1].textContent));
    ok(aufrufe.some(a => a.aktion === 'zahlungMelden' && a.id === 'M0070' && a.feld === 'sem2' && a.wert === true), name + ': „Ich habe bezahlt“ gesendet');
    await page.locator('.mk-familie .zahl-knopf').first().click();
    await page.waitForSelector('dialog.zahl-dialog .zahl-qr svg');
    const dlg = await page.$eval('dialog.zahl-dialog', e => e.textContent);
    ok(/AT61 1904/.test(dlg) && /140,00/.test(dlg) && /Hannah Kelnreiter Mitgliedsbeitrag 2\.Semester/.test(dlg), name + ': Zahlen-Dialog mit QR, IBAN, Betrag, Zweck');
    await page.screenshot({ path: `${OUT}/h-${name}-zahlen.png` });
    await page.click('dialog.zahl-dialog .zu');
    ok(await page.$$eval('.trikot .zahl-knopf', l => l.length === 2), name + ': Trikot-Knopf je Karte');
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(breit, name + ': kein waagrechtes Scrollen');
    await page.screenshot({ path: `${OUT}/h-${name}-profil.png`, fullPage: true });
    // Speichern-Fehler wird klar angezeigt
    await page.fill('#formProfil [name=plz]', '5202');
    await page.click('#formProfil button[type=submit]');
    await page.waitForFunction(() => /Nicht gespeichert: PLZ/.test(document.querySelector('#formProfil .meldung').textContent));
    ok(true, name + ': Speicherfehler mit Feldname');
    // Obmann: Familie verknüpfen
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); });
    await page.goto('http://localhost:8772/'); await page.reload();
    await page.waitForSelector('#navi');
    await page.evaluate(() => { location.hash = '#mitglieder'; });
    await page.waitForSelector('.kader-knopf');
    await page.click('.kader-knopf[data-kader="Kleinfeld"]');
    await page.waitForSelector('details.mitglied');
    await page.click('details.mitglied summary');
    await page.fill('.familie-form [name=id2]', 'm0063');
    await page.click('.familie-form button[type=submit]');
    await page.waitForFunction(() => /Verknüpft/.test(document.querySelector('.familie-form .meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'familieVerknuepfen' && a.id1 === 'M0070' && a.id2 === 'M0063' && a.trennen === false), name + ': Verknüpfen gesendet');
    const karten = await page.$$eval('details.mitglied', l => l.map(e => e.textContent));
    ok(/Saisonkarte Mixed bezahlt/.test(karten[1]) && /Ligagebühr Mixed \(LL\) bezahlt/.test(karten[1]) && !/2\. Semester/.test(karten[1]), name + ': Obmann-Haken je Tarif');
    await page.$eval('ul.mitglieder', e => e.scrollIntoView()); await page.locator('ul.mitglieder').screenshot({ path: OUT + '/' + name + '-zahlspalten.png' });
    const sums = await page.$$eval('details.mitglied summary', l => l.map(e => ({ t: e.textContent, sp: e.querySelectorAll('.bz-spalte').length })));
    ok(/✗/.test(sums[1].t) && /Saison/.test(sums[1].t) && !/fällig/.test(sums[1].t) && /gemeldet/.test(sums[1].t), name + ': Liste ohne Fälligkeit, Spalte Saison + gemeldet');
    ok(sums.some(x => x.sp === 2 && /1\. S/.test(x.t) && /15\.9\./.test(x.t) && /2\. S/.test(x.t) && /15\.3\./.test(x.t)), name + ': Semesterkarte = 2 Spalten');
    ok(/fällig 15\.09\.2026/.test(karten[1]), name + ': Fälligkeit in der aufgeklappten Karte');
    ok(/Mitglied meldet bezahlt · 10\.12\.2026/.test(karten[1]), name + ': Meldung beim Obmann-Haken');
    ok(await page.$eval('#reaktiviert', e => /Rück Rita/.test(e.textContent) && /vorher: Kleinfeld/.test(e.textContent)) && await page.$eval('#reaktiviert input[value=Kleinfeld]', e => e.checked), name + ': Reaktiviert-Karte mit altem Kader vorgeschlagen');
    await page.check('#reaktiviert input[value=U18]');
    await page.click('#reaktiviert button[type=submit]');
    await page.waitForFunction(() => /ist jetzt in/.test(document.querySelector('#reaktiviert .meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'reaktivZuweisen' && a.id === 'M0080' && a.kader.join() === 'Kleinfeld,U18'), name + ': Kader nach Reaktivierung zugewiesen');
    ok(await page.$eval('#zahlungenOffen', e => /Gemeldete Zahlungen · 1/.test(e.textContent) && /Rainer Lisa/.test(e.textContent)), name + ': Karte gemeldete Zahlungen');
    await page.check('#zahlungenOffen .bezahlt-haken');
    await page.waitForFunction(() => /gespeichert/.test(document.querySelector('#zahlungenOffen .meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'mitgliedBezahlt' && a.id === 'M0002' && a.feld === 'liga' && a.wert === true), name + ': Obmann bestätigt gemeldete Zahlung');
    const csv = 'Buchungsdatum;Partnername;Verwendungszweck;Betrag\n10.12.2026;Kelnreiter Sebastian;Hannah Kelnreiter Mitgliedsbeitrag 2.Semester;140,00\n11.12.2026;Rainer;Lisa Rainer Mixedligazusatz;20,00\n12.12.2026;Strom AG;Rechnung;-55,00\n13.12.2026;Unbekannt;Spende;50,00\n';
    await page.setInputFiles('#abgleichDatei', { name: 'auszug.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.waitForSelector('.abgleich-liste li');
    const abg = await page.$eval('#abgleichErgebnis', e => e.textContent);
    ok(/3 Eingänge gelesen · 2 zugeordnet · 1 ohne/.test(abg) && /Kelnreiter Hannah/.test(abg) && /Rainer Lisa/.test(abg), name + ': Abgleich findet Treffer: ' + abg.slice(0, 80));
    await page.click('#abgleichBestaetigen');
    await page.waitForFunction(() => /2 bestätigt/.test(document.querySelector('#abgleichErgebnis .meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'mitgliedBezahlt' && a.id === 'M0070' && a.feld === 'sem2' && a.zeile === 9), name + ': Abgleich bestätigt Hannah 2. Semester');
    await page.screenshot({ path: `${OUT}/h-${name}-abgleich.png`, fullPage: true });
    await page.fill('#formCamp [name=plaetze]', '40');
    await page.fill('#formCamp [name=bis]', '2027-03-31');
    await page.fill('#formCamp [name=info]', '6.–10.7.2027');
    await page.check('#formCamp [name=frei]');
    await page.click('#formCamp button[type=submit]');
    await page.waitForFunction(() => /freigegeben/.test(document.querySelector('#formCamp .meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'campFreigabe' && a.wert === true && a.plaetze === 40 && a.bis === '2027-03-31' && a.info === '6.–10.7.2027'), name + ': Camp freigeben mit Plätzen und Anmeldeschluss');
    const ueber = await page.evaluate(() => [...document.querySelectorAll('#seite *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.tagName + '.' + e.className).slice(0, 5));
    ok(!ueber.length && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), name + ': Mitglieder-Seite ohne Überlauf ' + ueber.join(' '));
    await page.screenshot({ path: `${OUT}/h-${name}-familie.png`, fullPage: true });
    // Camp freigegeben: Hinweis auf der Startseite, anmelden, Anzahlung-QR (noch nicht hinterlegt)
    profil.campFreigegeben = true; profil.campDaten = { plaetze: 40, bis: '2027-03-31', info: '6.–10.7.2027' };
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); });
    await page.goto('http://localhost:8772/'); await page.reload();
    await page.waitForSelector('#navi');
    await page.evaluate(() => { location.hash = '#start'; });
    await page.waitForSelector('.camp-start');
    const hinweis = await page.$eval('.camp-start', e => e.textContent);
    ok(/37 von 40 Plätzen frei/.test(hinweis) && /Anmeldung bis/.test(hinweis) && /Hannah anmelden/.test(hinweis), name + ': Camp-Hinweis auf der Startseite');
    await page.screenshot({ path: `${OUT}/h-${name}-start-camp.png` });
    await page.evaluate(() => { location.hash = '#profil'; });
    await page.waitForSelector('.mk-familie .camp-haken:not([disabled])');
    await page.check('.mk-familie .camp-haken');
    await page.waitForFunction(() => /angemeldet/.test(document.querySelector('.mk-familie .camp .meldung').textContent));
    ok(aufrufe.some(a => a.aktion === 'campAnmelden' && a.id === 'M0070' && a.wert === true), name + ': Camp-Anmeldung gesendet');
    const qrKnopf = await page.$$eval('[data-kind-qr]', l => l.map(k => k.dataset.kindQr + ':' + k.textContent));
    ok(qrKnopf.length === 1 && /M0070:Eigener QR-Zugang für Hannah/.test(qrKnopf[0]), name + ': Profil zeigt Kind-QR nur für Hannah');
    await page.click('[data-kind-qr=M0070]');
    await page.waitForTimeout(400);
    ok(aufrufe.some(a => a.aktion === 'kindQr' && a.id === 'M0070'), name + ': Kind-QR-Anfrage gesendet');
    await page.click('.mk-familie .camp-qr[data-art=anzahlung]');
    await page.waitForSelector('dialog.qr-dialog .qr-fehlt:not([hidden])');
    ok(true, name + ': QR-Dialog Anzahlung (Platzhalter ohne Bild)');
    await page.screenshot({ path: `${OUT}/h-${name}-camp.png` });
    await page.click('dialog.qr-dialog button');
    profil.campFreigegeben = false; delete profil.campDaten;
    // 0.9.13: Inaktiv setzen → nur Startseite mit Reaktivieren
    await page.evaluate(() => { location.hash = '#profil'; });
    await page.waitForSelector('#knopfInaktiv');
    await page.click('#knopfInaktiv');
    ok(/Wirklich/.test(await page.textContent('#inaktivFrage')) && await page.isVisible('#inaktivAbbrechen'), name + ': Inaktiv setzen fragt nach, mit Abbrechen');
    await page.click('#inaktivAbbrechen');
    ok(await page.isVisible('#knopfInaktiv') && await page.isHidden('#inaktivFrage') && !aufrufe.some(a => a.aktion === 'inaktivSetzen'), name + ': Abbrechen schließt die Frage, nichts gesendet');
    await page.click('#knopfInaktiv');
    await page.click('#inaktivJa');
    await page.waitForSelector('#inaktivKarte', { timeout: 8000 });
    ok(aufrufe.some(a => a.aktion === 'inaktivSetzen') && await page.isHidden('#navi'), name + ': inaktiv → nur Startseite, keine Reiter');
    await page.screenshot({ path: `${OUT}/h-${name}-inaktiv.png` });
    await page.evaluate(() => { location.hash = '#termine'; });
    await page.waitForTimeout(300);
    ok(await page.isVisible('#inaktivKarte'), name + ': andere Seiten gesperrt');
    await page.click('#knopfReaktivieren');
    await page.waitForSelector('#navi:not([hidden])', { timeout: 8000 });
    ok(aufrufe.some(a => a.aktion === 'reaktivieren'), name + ': Reaktivieren gesendet, App wieder offen');
    ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
