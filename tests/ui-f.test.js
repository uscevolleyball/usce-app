// Aufruf: node tests/ui-f.test.js . /tmp/shots  (0.8.0: QR-Einladung, Probetrainings, Profil/Anmeldung, JK-Hallen, Unterschrift, PRAE-Freigaben)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const PDFLib = require(path.join(ROOT, 'vendor/pdf-lib/pdf-lib.min.js'));
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8770);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const B = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true, hatUnterschrift: false };
const S = { name: 'Neu Lena', vorname: 'Lena', email: 'lena@example.org', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], sichtbar: 'vorstand' };
const PRAE = { ok: true, saison: '2026/27', stand: new Date().toISOString(), summe: { stunden: '10:00', lohn: '100,00 €' },
  monate: [{ nr: 9, jahr: 2026, name: 'September', stunden: '10:00', einheiten: '5', turniertage: '0', lohn: '100,00 €', status: 'übermittelt', kader: [] }] };
const OBM = { ok: true, stand: new Date().toISOString(), monate: [{ jahr: 2026, monat: 9, key: '2026-9' }], trainer: [{ name: 'Bammer Philipp', zellen: { '2026-9': { status: 'übermittelt', summe: '420' } } }], budget: {} };
const MINI_PDF = 'JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PD4+CmVuZG9iagp0cmFpbGVyCjw8Pj4KJSVFT0YK';

async function testPdf() {
  const doc = await PDFLib.PDFDocument.create(), seite = doc.addPage([595, 842]), form = doc.getForm();
  const t = (n, w, y) => { const f = form.createTextField(n); f.setText(w); f.addToPage(seite, { x: 50, y, width: 300, height: 20 }); };
  t('kind_name', 'Max Mustermann', 800); t('kind_birth', '03.04.2015', 770); t('kind_address', 'Dorfstraße 5, 5301 Eugendorf', 740);
  t('parent_name', 'Eva Mustermann', 710); t('parent_phone', '0660 1234567', 680); t('parent_email', 'eva@example.org', 650);
  const c = (n, an, y) => { const f = form.createCheckBox(n); f.addToPage(seite, { x: 50, y, width: 12, height: 12 }); if (an) f.check(); };
  c('group_small', true, 600); c('photo_yes', true, 580); c('rules_child', true, 560);
  return Buffer.from(await doc.save());
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const importPdf = path.join(OUT, 'anmeldung-test.pdf');
  fs.writeFileSync(importPdf, await testPdf());
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    ctx.on('page', p => p.close().catch(() => {}));   // PDF-Popups gleich schließen
    const aufrufe = [];
    let kader = [], hallen = {}, frei = false, ich = B, unterschrift = null, praeStatus = 'übermittelt';
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'probeKader') kader = a.kader;
      if (a.aktion === 'jkHalleSetzen') hallen[a.von] = a.wert ? a.hallen : [];
      if (a.aktion === 'terminFreigeben') frei = a.wert;
      if (a.aktion === 'unterschriftSpeichern') unterschrift = a.loeschen ? null : a.png.split(',')[1];
      if (a.aktion === 'praeEntscheiden') praeStatus = a.neu;
      const tage = []; for (let i = 0; i < 31; i++) { const d = iso(i); tage.push({ datum: d, hallen: hallen[d] || [], imKalender: true }); }
      const antw = {
        ich: { ok: true, benutzer: ich },
        termine: { ok: true, stand: '', von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [], coTrainings: false }, trainerListe: [], rueckblick: [], termine: [] },
        einladungPruefen: { ok: true, von: 'Sebastian', kader: ['Kleinfeld'] },
        einladungEinloesen: { ok: true, token: 'NEU', benutzer: S },
        einladungErstellen: { ok: true, link: 'https://uscevolleyball.github.io/usce-app/#einladung=' + 'a'.repeat(48), gueltigBis: new Date(Date.now() + 7 * 864e5).toISOString(), kader: a.kader || [] },
        probeListe: { ok: true, anzahl: 4, kaderListe: ['Kleinfeld', 'U18'], liste: [
          { name: 'Neu Lena', email: 'lena@example.org', mobil: "'+436601234567", kader, status: 'Probetraining', von: 'Sebastian', eigene: true, probetrainings: 2, erstellt: '' },
          { name: '', email: '', mobil: '', kader: [], status: 'offen', von: 'Sebastian', eigene: true, erstellt: '2026-12-14T10:00:00.000Z', gueltigBis: new Date(Date.now() + 5 * 864e5).toISOString(), probetrainings: 0 }] },
        probeKader: { ok: true, text: 'Kader zugeordnet: ' + (a.kader || []).join(', ') + '.' },
        probeBeenden: { ok: true, text: 'Einladung gelöscht.' },
        mitglieder: { ok: true, obmann: a.ansicht !== 'trainer', kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }, { name: 'U18', anzahl: 1 }], ohneKader: 0, stand: '' },
        verteiler: { ok: true, verteiler: [] },
        profil: { ok: true, name: S.name, email: S.email, vorname: 'Lena', nachname: 'Neu', mobil: '+43 660 1234567', geburtsdatum: '', kader: ['Kleinfeld'], sichtbar: 'vorstand', mitglied: false,
          probe: { status: 'Probetraining', anzahl: 2, von: 4, eingeladenVon: 'Sebastian' }, beitrag: { posten: [{ text: 'Kleinfeld (Semester)', betrag: 140 }], summe: 140 },
          konto: { inhaber: 'USC Eugendorf', iban: 'AT00 0000 0000 0000 0000' }, anmeldungOffen: true },
        team: { ok: true, gruppen: [{ kader: 'Kleinfeld', namen: ['Berger Anna', 'Neu Lena'] }] },
        profilSpeichern: { ok: true, text: 'Gespeichert.' },
        anmeldeVorlage: { ok: true, vorlage: '' },
        anmeldungAnlegen: a.selbst ? { ok: true, wartet: true, email: 'lena@example.org', text: 'Danke! Die Anmeldung von Lena ist beim Obmann.' } : { ok: true, id: 'M0042', text: 'Max Mustermann ist jetzt in der Mitgliederliste (M0042, Kleinfeld).' },
        sperren: { ok: true, sperren: [], jahreskalender: [], hallen: ['VSE', 'MSE', 'VSK'], stand: '' },
        jkHallen: { ok: true, monat: a.monat || iso(0).slice(0, 7), tage: tage.filter(t => t.datum.slice(0, 7) === (a.monat || iso(0).slice(0, 7))), hallen: ['VSE', 'MSE', 'VSK'], stand: '',
          freigaben: [{ datum: iso(3), halle: 'VSE', rolle: 'erster', termine: [{ id: 'T9', training: 'Kleinfeld', beginn: '17:00', ende: '19:00', freigegeben: frei }] }] },
        jkHalleSetzen: { ok: true, text: '1 Tag geändert.' },
        terminFreigeben: { ok: true, text: 'Training freigegeben – es findet statt.' },
        unterschrift: unterschrift ? { ok: true, vorhanden: true, png: unterschrift } : { ok: true, vorhanden: false },
        unterschriftSpeichern: { ok: true, text: 'Unterschrift gespeichert.' },
        prae: PRAE, obmann: OBM,
        praeFreigaben: { ok: true, kassier: true, fehler: [], stand: '', liste: [{ name: 'Bammer Philipp', jahr: 2026, monat: 11, status: praeStatus, summe: 420, einsatztage: 8, zweck: '', rechnungen: 1, begruendung: '' }] },
        praePdf: { ok: true, name: 'PRAE.pdf', pdf: MINI_PDF },
        kartenAnlegen: { ok: true, vorschau: !a.ausfuehren, neu: 5, idsNeu: 3, verknuepft: 0, familien: 1, ohneMail: 1, ohneMailNamen: ['Ohne Otto'],
          text: (a.ausfuehren ? 'Erledigt: ' : 'Vorschau: ') + '40 aktive Mitglieder · 3 neue Mitglieds-IDs · 5 neue App-Zugänge.' },
        praeEntscheiden: { ok: true, text: 'Bammer Philipp · November 2026 ' + a.neu + '.' }
      }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt ' + a.aktion }) });
    });

    // 1) Einladung einlösen (neues Gerät, nicht angemeldet)
    await page.goto('http://localhost:8770/#einladung=' + 'a'.repeat(48));
    await page.waitForSelector('#formEinladen');
    ok(await page.isVisible('text=Sebastian lädt dich'), name + ': Einladungsseite zeigt Einladende:n');
    await page.fill('#formEinladen [name=vorname]', 'Lena'); await page.fill('#formEinladen [name=nachname]', 'Neu');
    await page.fill('#formEinladen [name=email]', 'Lena@Example.org'); await page.fill('#formEinladen [name=mobil]', '0660 1234567');
    await page.screenshot({ path: `${OUT}/f-${name}-einladung.png` });
    await page.click('#formEinladen button[type=submit]');
    await page.waitForSelector('#profilKnopf');
    const e1 = aufrufe.find(a => a.aktion === 'einladungEinloesen');
    ok(e1 && e1.email === 'lena@example.org' && e1.code.length === 48, name + ': Einladung eingelöst (E-Mail klein)');
    ok(await page.evaluate(() => localStorage.getItem('usce.token') === 'NEU' && !location.hash.includes('einladung')), name + ': Token gespeichert, Einladungslink aus der Adresse');

    // 2) Profil / Mitgliedskarte / Anmeldung (Spieler:in)
    ich = S;
    await page.evaluate(() => { location.hash = '#profil'; });
    await page.waitForSelector('.mitgliedskarte');
    ok((await page.$$('.probe-balken span.voll')).length === 2, name + ': 2 von 4 Probetrainings');
    ok(await page.isVisible('text=Berger Anna'), name + ': Team sichtbar');
    await page.check('#formProfil input[value=alle]');
    await page.click('#formProfil button[type=submit]');
    await page.waitForSelector('#formProfil .meldung:has-text("Gespeichert")');
    ok(aufrufe.some(a => a.aktion === 'profilSpeichern' && a.sichtbar === 'alle'), name + ': Sichtbarkeit gespeichert');
    await page.screenshot({ path: `${OUT}/f-${name}-profil.png`, fullPage: true });
    await page.click('#knopfAnmeldung');
    await page.fill('#formAnmeldung [name=geburtsdatum]', '03.04.2016');
    ok(await page.isVisible('#anmEltern'), name + ': unter 18 → Erziehungsberechtigte');
    await page.fill('#formAnmeldung [name=eltern]', 'Eva Neu');
    await page.fill('#formAnmeldung [name=strasse]', 'Dorfstraße 5'); await page.fill('#formAnmeldung [name=plz]', '5301'); await page.fill('#formAnmeldung [name=ort]', 'Eugendorf');
    for (const n of ['regeln', 'gesundheit', 'verbindlich']) await page.check(`#formAnmeldung [name=${n}]`);
    await page.$eval('#anmSig', e => e.scrollIntoView({ block: 'center' }));
    const box = await (await page.$('#anmSig')).boundingBox();
    await page.mouse.move(box.x + 20, box.y + 40); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 90, { steps: 8 }); await page.mouse.move(box.x + 200, box.y + 30, { steps: 8 }); await page.mouse.up();
    ok(!(await page.$('#formAnmeldung input[name=foto]:checked')), name + ': Foto-Einwilligung nicht vorausgewählt');
    await page.click('#formAnmeldung button[type=submit]');
    await page.waitForTimeout(300);
    ok(/Fotos/.test(await page.textContent('#formAnmeldung .meldung')) && !aufrufe.some(a => a.aktion === 'anmeldungAnlegen'), name + ': ohne Foto-Auswahl keine Anmeldung');
    await page.check('#formAnmeldung input[name=foto][value=ja]');
    await page.screenshot({ path: `${OUT}/f-${name}-anmeldung.png`, fullPage: true });
    await page.click('#formAnmeldung button[type=submit]');
    await page.waitForSelector('text=ist beim Obmann', { timeout: 20000 });
    const an = aufrufe.find(a => a.aktion === 'anmeldungAnlegen');
    ok(an && an.selbst && /^JVBER/.test(an.pdf) && /Erziehungsberechtigt: Eva Neu/.test(an.notiz) && /Foto-Veröffentlichung: JA/.test(an.notiz) && an.kader.join() === 'Kleinfeld', name + ': Anmeldung mit PDF + Notiz gesendet');

    // 3) Trainer:in: QR-Einladung + Probe-Liste (Kader-Seite)
    ich = B;
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); }, B);
    await page.goto('http://localhost:8770/#kader'); await page.reload();
    await page.waitForSelector('#probeKarte #knopfSchnupper');
    ok(!(await page.$('#formEinladung')), name + ': Trainer:in lädt nur zum Schnuppern ein');
    ok(await page.isVisible('text=2/4 Probetrainings') && await page.isVisible('text=Kader fehlt'), name + ': Probe-Liste mit Zähler');
    await page.click('#knopfSchnupper'); await page.waitForSelector('#formSchnupper');
    await page.selectOption('#formSchnupper select', { index: 1 }); await page.click('#formSchnupper button[type=submit]');
    await page.waitForSelector('.qr-box svg');
    ok(true, name + ': QR-Code erzeugt');
    await page.screenshot({ path: `${OUT}/f-${name}-qr.png`, fullPage: true });
    await page.check('form.probe-kader input[value=U18]');
    await page.click('form.probe-kader button[type=submit]');
    await page.waitForSelector('text=Kader zugeordnet: U18');
    ok(aufrufe.some(a => a.aktion === 'probeKader' && a.email === 'lena@example.org' && a.kader.join() === 'U18'), name + ': Kader zugeordnet');

    // 4) Obmann: Hallen-Kalender
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); });
    await page.goto('http://localhost:8770/#hallen'); await page.reload();
    await page.waitForSelector('.jk-halle');
    const tag = iso(2);
    if (tag.slice(0, 7) !== iso(0).slice(0, 7)) await page.click('[data-jk="1"]');
    await page.click(`.jk-halle[data-tag="${tag}"][data-halle=MSE]`);
    await page.waitForSelector(`.jk-halle.zu[data-tag="${tag}"][data-halle=MSE]`);
    ok(aufrufe.some(a => a.aktion === 'jkHalleSetzen' && a.von === tag && a.hallen.join() === 'MSE' && a.wert === true), name + ': Halle per Kästchen gesperrt');
    await page.click('form.jk-frei button');
    await page.waitForSelector('text=findet statt · zurücknehmen', { timeout: 6000 });
    ok(aufrufe.some(a => a.aktion === 'terminFreigeben' && a.id === 'T9' && a.wert === true), name + ': Training am ersten Sperrtag freigegeben');
    await page.screenshot({ path: `${OUT}/f-${name}-hallen.png`, fullPage: true });

    // 5) Obmann: Unterschrift + PRAE-Freigabe
    await page.goto('http://localhost:8770/#obmann'); await page.reload();
    await page.waitForSelector('text=noch keine Unterschrift hinterlegt');
    ok(/Trainer-Ansicht → Profil/.test(await page.textContent('#seite')) && !(await page.$('#unterschriftFeld')), name + ': Warnung ohne Unterschrift verweist aufs Profil (0.9.65)');
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); location.hash = '#profil'; }); await page.reload();   // 0.9.65: im Profil, hier ohne Ansicht Mitglied
    await page.waitForSelector('#unterschriftFeld');
    await page.$eval('#unterschriftFeld', e => e.scrollIntoView({ block: 'center' }));
    const ub = await (await page.$('#unterschriftFeld')).boundingBox();
    await page.mouse.move(ub.x + 30, ub.y + 60); await page.mouse.down(); await page.mouse.move(ub.x + 150, ub.y + 100, { steps: 10 }); await page.mouse.up();
    await page.click('#formUnterschrift button[type=submit]');
    await page.waitForSelector('.unterschrift-bild', { timeout: 6000 });
    ok(/^iVBOR/.test(unterschrift || ''), name + ': Unterschrift als PNG gespeichert');
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#obmann'; }); await page.reload();
    await page.click('form.prae-ansehen button');
    await page.waitForSelector('.pdf-ziel a');
    ok(aufrufe.some(a => a.aktion === 'praePdf' && a.name === 'Bammer Philipp' && a.monat === 11), name + ': Formular angesehen');
    await page.click('form.prae-frei button'); await page.click('form.prae-frei button');
    await page.waitForSelector('text=Letzte 3 Monate', { timeout: 6000 });
    ok(aufrufe.some(a => a.aktion === 'praeEntscheiden' && a.neu === 'freigegeben'), name + ': PRAE freigegeben');
    await page.screenshot({ path: `${OUT}/f-${name}-obmann.png`, fullPage: true });

    // 6) Obmann: Anmeldung aus PDF übernehmen
    await page.goto('http://localhost:8770/#mitglieder'); await page.reload();
    await page.waitForSelector('#anmImportDatei', { state: 'attached' });
    await page.setInputFiles('#anmImportDatei', importPdf);
    await page.waitForSelector('#formAnmImport');
    ok(await page.inputValue('#formAnmImport [name=vorname]') === 'Max' && await page.inputValue('#formAnmImport [name=nachname]') === 'Mustermann'
      && await page.inputValue('#formAnmImport [name=plz]') === '5301', name + ': PDF-Felder ausgelesen');
    ok(await page.isChecked('#formAnmImport input[value=Kleinfeld]'), name + ': Kleinfeld vorangekreuzt');
    await page.click('#formAnmImport button[type=submit]');
    await page.waitForSelector('#formAnmImport .meldung:has-text("Mitgliederliste")');
    const imp = aufrufe.filter(a => a.aktion === 'anmeldungAnlegen').pop();
    ok(!imp.selbst && imp.vorname === 'Max' && /^JVBER/.test(imp.pdf) && /Foto-Veröffentlichung: JA/.test(imp.notiz), name + ': Anmeldung übernommen');
    await page.screenshot({ path: `${OUT}/f-${name}-import.png`, fullPage: true });

    // 6b) Mitgliederkarten anlegen (Vorschau → anlegen)
    await page.click('#formKarten button');
    await page.waitForSelector('#formKarten .meldung:has-text("Vorschau")');
    ok(await page.textContent('#formKarten button') === 'Jetzt anlegen', name + ': Vorschau, dann anlegen');
    await page.click('#formKarten button');
    await page.waitForSelector('#formKarten .meldung:has-text("Erledigt")');
    const ka = aufrufe.filter(a => a.aktion === 'kartenAnlegen');
    ok(ka.length === 2 && !ka[0].ausfuehren && ka[1].ausfuehren, name + ': Mitgliederkarten angelegt');

    // 6c) Termine ab 1. September
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); });
    await page.goto('http://localhost:8770/#termine'); await page.reload(); await page.click('[data-sicht=liste]');
    await page.waitForSelector('#zeitstrahl');
    await page.click('[data-anfang]');
    await page.waitForFunction(() => terminVoll && !vollLaden.laeuft && document.getElementById('zeitstrahl'));
    ok(aufrufe.some(a => a.aktion === 'termine' && a.saison === true), name + ': Termine ab 1. September angefragt');

    // 7) PRAE-Seite: eigenes Formular ansehen
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); });
    await page.goto('http://localhost:8770/#prae'); await page.reload();
    await page.waitForSelector('form.prae-eigen');
    await page.click('form.prae-eigen button');
    await page.waitForSelector('form.prae-eigen .pdf-ziel a');
    ok(true, name + ': eigenes PRAE-Formular abrufbar');

    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
