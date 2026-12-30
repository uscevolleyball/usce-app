// Aufruf: node tests/ui-k.test.js . /tmp/shots  (0.9.5: Schnupperer – Kader-QR, Gastzugang, Anmeldung nach 4 Trainings)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8775);
const BASIS = 'http://localhost:8775/';
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const TONI = { name: 'Trainer Toni', vorname: 'Toni', email: 't@x.at', rollen: ['trainer'], kader: ['Kleinfeld'], spielt: [], hatTrainerdatei: true };
const GAST = { name: 'Gast Lena', vorname: 'Lena', email: 'g0001@gast.usce.invalid', rollen: ['gast'], kader: [], spielt: ['Kleinfeld'] };
const CODE = 'a'.repeat(40);
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const termin = (id, n, antwort) => ({ id, datum: iso(n), tag: 'Mo', beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', status: 'geplant',
  trainer: [{ funktion: 'Haupttrainer:in', name: 'Trainer Toni' }], meins: true, kannZusagen: true, meineAntwort: antwort || '' });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'test'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); } catch (e) { /* leer */ } });   // Begrüßung (0.9.17) aus
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    let frage = false, ich = TONI, besucht = 1, anfrage = null, zu = null;
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: ich },
        news: { ok: true, news: [], darfBearbeiten: false }, termine: { ok: true, termine: [], rueckblick: [], sperren: [], ferien: [], trainerListe: [] },
        campHinweis: { ok: true }, prae: { ok: true, monate: [] },
        probeListe: { ok: true, liste: [], kaderListe: ['Kleinfeld', 'U18'], anzahl: 4 },
        einladungErstellen: { ok: true, art: 'schnupper', link: BASIS + '#schnupper=' + CODE, gueltigBis: new Date(Date.now() + 5e9).toISOString(), kader: a.kader, text: 'Schnupper-QR erstellt.' },
        schnupperPruefen: { ok: true, von: 'Toni', kader: ['Kleinfeld'], anzahl: 4 },
        schnupperEinloesen: { ok: true, token: 'G', ablauf: new Date(Date.now() + 1e9).toISOString(), benutzer: GAST, text: 'Willkommen' },
        gast: { ok: true, gastId: 'G0001', kader: ['Kleinfeld'], besucht, anzahl: 4, anmeldung: besucht >= 4, frage, anfrage,
          termine: [termin('v1', 2, 'zu'), termin('v2', 4), termin('v3', 6)], offenAntwort: 2 },
        zusage: { ok: true, antwort: a.antwort, text: 'Zugesagt.' },
        anmeldeVorlage: { ok: true, vorlage: '' },
        anmeldungAnlegen: { ok: true, wartet: true, email: 'eltern@x.at', text: 'Danke! Die Anmeldung von Lena ist beim Obmann.' },
        profil: { ok: true, name: 'Gast Lena', mitglied: true, rollen: ['spieler'], spielt: ['Kleinfeld'] }, team: { ok: true, gruppen: [] }
      }[a.aktion];
      if (a.aktion === 'anmeldungAnlegen') anfrage = { status: 'offen', am: iso(0) };
      if (zu && ['ich', 'gast'].includes(a.aktion)) { r.fulfill({ contentType: 'application/json', body: JSON.stringify(zu) }); return; }
      if (a.aktion === 'gast' && ich !== GAST) { r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: false, fehler: 'ROLLE', text: 'Nur für Schnupperer.' }) }); return; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    // 1. Trainer: Startseite → Anmeldung Schnupperer → Kader → QR
    await page.goto(BASIS);
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); }, TONI);
    await page.reload();
    await page.waitForSelector('#knopfSchnupper');
    await page.click('#knopfSchnupper');
    await page.waitForSelector('#formSchnupper');
    ok(await page.$eval('#formSchnupper select', s => s.value) === 'Kleinfeld', name + ': eigener Kader vorausgewählt');
    await page.click('#formSchnupper button[type=submit]');
    await page.waitForSelector('#schnupperQr svg');
    const e = aufrufe.filter(x => x.aktion === 'einladungErstellen').pop();
    ok(e.art === 'schnupper' && e.kader.join() === 'Kleinfeld', name + ': QR für genau einen Kader angefordert');
    ok(/beliebig viele/.test(await page.textContent('#schnupperQr')), name + ': Hinweis mehrfach nutzbar');
    await page.screenshot({ path: `${OUT}/k-${name}-qr.png`, fullPage: true });

    // 2. Scan auf neuem Gerät: nur Name
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASIS + '#schnupper=' + CODE);
    await page.reload();
    await page.waitForSelector('#formSchnupperEin');
    ok(!(await page.$('#formSchnupperEin input[type=email]')), name + ': keine E-Mail beim Schnuppern');
    await page.fill('#formSchnupperEin input[name=vorname]', 'Lena'); await page.fill('#formSchnupperEin input[name=nachname]', 'Gast');
    ich = GAST;
    await page.click('#formSchnupperEin button[type=submit]');
    await page.waitForSelector('.gast-stand');
    const ein = aufrufe.filter(x => x.aktion === 'schnupperEinloesen').pop();
    ok(ein.vorname === 'Lena' && ein.nachname === 'Gast' && ein.code === CODE, name + ': Einlösen mit Name');
    ok(await page.isHidden('#navi'), name + ': Gast hat keine Navigation');
    ok(/Schnuppertraining 1 von 4/.test(await page.textContent('.gast-stand')), name + ': Fortschritt');
    ok((await page.$$('#gastTermine li.termin')).length === 3, name + ': nächste Trainings des Kaders');
    ok(/fehlt noch deine Antwort/.test(await page.textContent('#gastInhalt')), name + ': fehlende Antworten markiert');
    await page.screenshot({ path: `${OUT}/k-${name}-gast.png`, fullPage: true });
    await page.click('#gastTermine [data-zl=v2] [data-zw=zu]');
    await page.waitForTimeout(400);
    const z = aufrufe.filter(x => x.aktion === 'zusage').pop();
    ok(z && z.id === 'v2' && z.antwort === 'zu', name + ': Gast sagt zu');

    // 3. Nach 4 Trainings: nur Anmeldung, E-Mail Pflicht, danach Mitglied
    besucht = 4;
    await page.reload();
    await page.waitForSelector('#formAnmeldung');
    ok(!(await page.$('#gastTermine li.termin')), name + ': keine Trainings mehr, nur Anmeldung');
    ok(await page.$eval('#formAnmeldung input[name=vorname]', i => i.value) === 'Lena' && await page.$eval('#formAnmeldung input[name=nachname]', i => i.value) === 'Gast', name + ': Name übernommen');
    ok(/Kleinfeld/.test(await page.$eval('#formAnmeldung input[name=gruppe]', i => i.value)), name + ': Kader aus dem QR');
    await page.fill('#formAnmeldung input[name=geburtsdatum]', '05.06.2015');
    await page.fill('#formAnmeldung input[name=strasse]', 'Weg 9'); await page.fill('#formAnmeldung input[name=plz]', '5301'); await page.fill('#formAnmeldung input[name=ort]', 'Eugendorf');
    await page.fill('#formAnmeldung input[name=eltern]', 'Eva Gast');
    for (const n of ['regeln', 'gesundheit', 'verbindlich']) await page.check(`#formAnmeldung input[name=${n}]`);
    await page.check('#formAnmeldung input[name=foto][value=nein]');
    const c = await page.$('#anmSig'); await c.scrollIntoViewIfNeeded(); const bb = await c.boundingBox();
    await page.mouse.move(bb.x + 20, bb.y + 20); await page.mouse.down(); await page.mouse.move(bb.x + 120, bb.y + 50, { steps: 8 }); await page.mouse.up();
    await page.click('#formAnmeldung button[type=submit]');
    await page.waitForTimeout(400);
    ok(/E-Mail-Adresse angeben/.test(await page.textContent('#formAnmeldung .meldung')), name + ': ohne E-Mail keine Anmeldung');
    await page.fill('#formAnmeldung input[name=elternMail]', 'eltern@x.at');
    await page.click('#formAnmeldung button[type=submit]');
    await page.waitForFunction(() => /ist beim Obmann/.test((document.querySelector('#gastAnmeldung') || document.body).textContent), null, { timeout: 15000 });
    const an = aufrufe.filter(x => x.aktion === 'anmeldungAnlegen').pop();
    ok(an.selbst && an.email === 'eltern@x.at' && an.kader.join() === 'Kleinfeld' && an.pdf.length > 100, name + ': Anmeldung mit PDF, E-Mail und Kader gesendet');
    // 0.9.115: wartet auf den Obmann, bleibt solange Schnupperer
    await page.waitForSelector('.anm-wartet', { timeout: 8000 });
    ok(!(await page.$('#formAnmeldung')) && (await page.$$('#gastTermine li.termin')).length === 3, name + ': wartet auf den Obmann, Trainings weiter sichtbar');
    await page.screenshot({ path: `${OUT}/k-${name}-wartet.png`, fullPage: true });
    // abgelehnt: Hinweis und Formular
    anfrage = { status: 'abgelehnt', am: iso(0) }; await page.reload(); await page.waitForSelector('#formAnmeldung');
    ok(/nicht bestätigt/.test(await page.textContent('#gastInhalt')), name + ': Ablehnung sichtbar, neu abschicken möglich');
    // Erwachsene bei Mixed/Hobby: nur die Frage statt des Formulars
    frage = true; await page.reload(); await page.waitForSelector('#formMitglied');
    ok(!(await page.$('#formAnmeldung')), name + ': Erwachsene sehen nur die Frage');
    await page.screenshot({ path: `${OUT}/k-${name}-frage.png`, fullPage: true });
    await page.fill('#formMitglied [name=email]', 'eltern@x.at'); await page.click('#formMitglied [type=submit]');
    ok(/18 oder älter/.test(await page.textContent('#formMitglied .meldung')), name + ': Alter muss bestätigt sein');
    await page.click('#formMitglied [data-kind]'); ok(await page.isVisible('#formAnmeldung'), name + ': unter 18 kommt das Formular');
    await page.reload(); await page.waitForSelector('#formMitglied');
    await page.fill('#formMitglied [name=email]', 'eltern@x.at'); await page.check('#formMitglied [name=erwachsen]'); await page.click('#formMitglied [type=submit]');
    await page.waitForSelector('.anm-wartet', { timeout: 8000 });
    const fr = aufrufe.filter(x => x.aktion === 'anmeldungAnlegen').pop();
    ok(fr.frage && fr.erwachsen && fr.selbst && fr.email === 'eltern@x.at' && !fr.pdf, name + ': Anfrage ohne Formular gesendet');
    // Geschwister: Zugang gibt es schon, die Gast-Sitzung endet
    const merken = await page.evaluate(() => Object.assign({}, localStorage));
    ok(merken['usce.anmeldungMail'] === 'eltern@x.at', name + ': Adresse gemerkt');
    zu = { ok: false, fehler: 'SITZUNG', text: 'Kein Zugang mehr.' }; await page.reload();
    await page.waitForFunction(() => /eltern@x\.at/.test(document.getElementById('loginMeldung').textContent));
    ok(await page.inputValue('#eingabeEmail') === 'eltern@x.at', name + ': Anmeldung mit der Eltern-Adresse vorbereitet');
    await page.screenshot({ path: `${OUT}/k-${name}-login.png` });
    // neue Adresse: gleiche Sitzung, jetzt Mitglied
    zu = null; ich = { name: 'Gast Lena', vorname: 'Lena', email: 'eltern@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0200' };
    await page.evaluate((m) => { Object.entries(m).forEach(([k, v]) => localStorage.setItem(k, v)); }, merken); await page.reload();
    await page.waitForSelector('#navi a', { timeout: 8000 });
    ok(JSON.parse(await page.evaluate(() => localStorage.getItem('usce.benutzer'))).email === 'eltern@x.at', name + ': jetzt Mitglied mit eigener E-Mail');
    await page.screenshot({ path: `${OUT}/k-${name}-mitglied.png`, fullPage: true });
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
