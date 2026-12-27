// Aufruf: node tests/ui-zk.test.js . /tmp/shots [iphone|hell|klein|pc]  (0.9.74: Trikot übermitteln und bestätigen, Visitenkarte, Anruf-Knopf)
//
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(Number(process.env.PORT) || 8806);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true };
const SP = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };
const tr = [{ funktion: 'Haupttrainer:in', name: OB.name }];
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, assistenz: [] }, extra || {});
const NUR = process.argv[4];
const GR = [{ id: 'G2', name: 'Kleinfeld', von: 1, bis: 59 }, { id: 'G3', name: 'Leistungskader', von: 1, bis: 59 }];
let info, bestaetigen, bild = '', zugestimmt = false;
const zurueck = () => { info = { neu: false, nummer: 0, bezahlt: '', gruppe: '', gruppen: [GR[0]] };
  bestaetigen = [{ id: 'M0001', vorname: 'Anna', nachname: 'Berger', kader: ['Kleinfeld'], gruppe: 'G2', gruppeName: 'Kleinfeld', nummer: 12 }, { id: 'M0002', vorname: 'Maximiliane-Theresia', nachname: 'Oberhuber-Steindl', kader: ['Hobby'], gruppe: '–', gruppeName: '', nummer: 7 }]; };

async function seite(browser, opt, b, ansicht, hash) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.addInitScript(([bb, an]) => {
    localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9');
    localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein');
    localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', an);
    window.__geteilt = []; navigator.canShare = () => true;
    navigator.share = async (d) => { window.__geteilt.push({ name: d.files[0].name, typ: d.files[0].type, text: await d.files[0].text() }); };
  }, [b, ansicht]);
  const page = await ctx.newPage(), fehler = [], aufrufe = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'trikotMelden' && Number(a.nummer) === 9) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: false, text: 'Nummer 9 ist in „Kleinfeld“ schon vergeben.' }) });
    if (a.aktion === 'trikotMelden') info = Object.assign({}, info, { antrag: true, nummer: Number(a.nummer) });
    if (a.aktion === 'profilBild') bild = a.bild || '';
    if (a.aktion === 'bildZustimmung') { zugestimmt = a.wert; if (!a.wert) bild = ''; }
    if (a.aktion === 'trikotBestand') bestaetigen = bestaetigen.filter((x) => x.id !== a.id);
    const antw = { ich: { ok: true, benutzer: b }, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} }, team: { ok: true, gruppen: [] },
      termine: { ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [], coTrainings: false }, trainerListe: [], rueckblick: [], termine: [] },
      profil: { ok: true, name: b.name, email: b.email, rollen: b.rollen, spielt: b.spielt, vorname: 'Anna', nachname: 'Berger; Dr.', id: 'M0001', mitglied: true, bild, bildZustimmung: zugestimmt, mobil: '0660 000 00 00', kader: ['Kleinfeld'], personKey: 'a'.repeat(24), weitere: [], trikot: { betrag: 40 }, trikotInfo: info },
      trikotMelden: { ok: true, text: 'Übermittelt! Der Obmann bestätigt dein Trikot.' }, trikotBestand: { ok: true, text: 'Trikot bestätigt.' },
      probeListe: { ok: true, kaderListe: ['Kleinfeld'], liste: [] }, einladungen: { ok: true, kaderListe: [], personen: [] }, person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', stufe: 'trainer', vorname: 'Anna', nachname: 'Berger', kader: ['Kleinfeld'], mobil: '+43 (0)660 0000001' },
      mitglieder: { ok: true, obmann: false, kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }], kader: a.kader || undefined, mitglieder: a.kader ? [{ vorname: 'Ohne', nachname: 'Nummer', kader: [] }, { vorname: 'Ben', nachname: 'Huber', kader: ['Kleinfeld'], mobil: '0660 0000002' }] : undefined },
      trikot: a.ansicht === 'spieler' ? { ok: true, karten: [] } : { ok: true, darfVerwalten: a.ansicht === 'obmann', darfNummern: true, sponsoren: [], kaderAlle: [], bestaetigen: a.ansicht === 'obmann' ? bestaetigen : undefined,
        gruppen: [{ id: 'G2', name: 'Kleinfeld', kader: ['Kleinfeld'], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [], stimmen: {}, varianten: [], mitglieder: [{ id: 'M0003', name: 'Huber Ben', vorname: 'Ben', kader: ['Kleinfeld'], nummer: 5, bezahlt: 'bestand' }, { id: 'M0001', name: 'Berger Anna', vorname: 'Anna', kader: ['Kleinfeld'], nummer: 12, bezahlt: '', trikots: [{ id: 'G2', name: 'Kleinfeld', nummer: 12 }, { id: 'G8', name: '1LL Mixed', nummer: 0 }], antrag: bestaetigen.some((x) => x.id === 'M0001') }] }] } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:' + (process.env.PORT || 8806) + '/' + hash);
  return { ctx, page, fehler, aufrufe };
}
const quer = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), ip = devices['iPhone 13'];
  const alle = { iphone: { ...ip, colorScheme: 'dark' }, hell: { ...ip, colorScheme: 'light' }, klein: { ...ip, viewport: { width: 320, height: 640 } }, pc: { viewport: { width: 1280, height: 900 } } };
  if (!NUR || NUR === 'iphone') {   // 0.9.75: Kontaktkarte über den Service Worker und Ausweichseite für Safari
    const ctx = await browser.newContext({ ...ip, acceptDownloads: true }), page = await ctx.newPage(), basis = 'http://localhost:' + (process.env.PORT || 8806) + '/';
    await ctx.addInitScript(() => localStorage.setItem('usce.sprache', 'de'));
    await page.goto(basis); await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    ok((await page.evaluate(async () => (await fetch('./kontakt.vcf', { redirect: 'manual' })).type)) === 'opaqueredirect', 'ohne Karte: zurück zur App statt Fehlerseite');
    // 0.9.76: ein Tipp genügt, kein Zwischenfenster
    await page.evaluate(() => { Object.defineProperty(navigator, 'standalone', { value: true }); document.body.insertAdjacentHTML('beforeend', '<div id="probeK" style="position:fixed;top:0;z-index:9999">' + kontaktKnopf() + '</div>'); kontaktBinden(document.getElementById('probeK'), () => ({ vorname: 'Jörg', nachname: 'Muster', mobil: '0660 1' })); });
    const [antwort, dl] = await Promise.all([page.waitForResponse((x) => x.url().endsWith('/kontakt.vcf')), page.waitForEvent('download'), page.click('#probeK .kontakt-knopf')]);
    const kopf = antwort.headers();
    ok(antwort.fromServiceWorker() && /^text\/vcard/.test(kopf['content-type']) && kopf['content-disposition'] === 'inline' && /FN:Jörg Muster/.test(fs.readFileSync(await dl.path(), 'utf8')), 'Service Worker liefert text/vcard ohne Dateinamen ' + JSON.stringify(kopf));
    ok(page.url().startsWith(basis) && !/vcf/.test(page.url()) && !(await page.$('#probeK dialog, .kontakt-dialog')) && await page.isVisible('#probeK .kontakt-safari'), 'App bleibt offen, Ausweichweg Safari steht darunter');
    const karte = await page.evaluate(() => visitenkarte({ vorname: 'Jörg', nachname: 'Muster', mobil: '0660 1' })), p2 = await ctx.newPage();
    await p2.goto(basis + 'kontakt.html#' + encodeURIComponent(karte)); ok(p2.url() === basis + 'kontakt.html', 'Ausweichseite: Daten aus der Adresse gelöscht');
    const [d2] = await Promise.all([p2.waitForEvent('download'), p2.click('#auf')]); ok(fs.readFileSync(await d2.path(), 'utf8') === karte, 'Ausweichseite: Karte unverändert');
    await p2.screenshot({ path: `${OUT}/zk-ausweich.png` });
    await p2.goto('about:blank'); await p2.goto(basis + 'kontakt.html#%3Cimg%3E'); ok(!(await p2.$('#auf')), 'Ausweichseite: Fremdes wird abgelehnt');
    await ctx.close();
  }
  for (const [name, opt] of Object.entries(alle).filter(([n]) => !NUR || n === NUR)) {
    zurueck(); bild = ''; zugestimmt = false;
    let { ctx, page, fehler, aufrufe } = await seite(browser, opt, OB, 'trainer', '#profil');
    await page.waitForSelector('form.tr-melden');
    ok(/Du hast schon ein Trikot\? Gib deine Nummer ein und lass es dir bestätigen!/.test(await page.textContent('.beitrag.trikot')) && !/gilt es als bezahlt/.test(await page.textContent('#profilInhalt')), name + ': neuer Text');
    ok(await page.isVisible('.beitrag.trikot .zahl-knopf'), name + ': Trikot zahlen bleibt für alle ohne Trikot');
    const lage = await page.evaluate(() => { const r = (s) => document.querySelector('.mitgliedskarte ' + s).getBoundingClientRect(); const w = r('.tel-wert'), t = r('.tel-knopf'), b = r('.kontakt-knopf'), g = r('.beitrag');
      return { rechts: w.right - t.right, rund: Math.abs(t.width - t.height), unterTel: b.top - w.bottom, vorBeitrag: g.top - b.bottom }; });
    ok(Math.abs(lage.rechts) < 1 && lage.rund < 1 && lage.unterTel > 0 && lage.vorBeitrag > 0, name + ': beide Knöpfe auf der Mitgliedskarte ' + JSON.stringify(lage));
    ok(!(await page.$('#meineDaten .kontakt-knopf, #meineDaten .tel-knopf')), name + ': nichts davon bei „Meine Daten ändern“');
    ok(await page.getAttribute('.mitgliedskarte .tel-knopf', 'href') === 'tel:06600000000', name + ': Anruf-Knopf ruft die Nummer');
    ok(await quer(page), name + ': Profil läuft nicht seitlich über');
    await page.locator('.beitrag.trikot').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/zk-${name}-trikot.png` });
    await page.locator('.mitgliedskarte').first().screenshot({ path: `${OUT}/zk-${name}-karte.png` }); await page.locator('#meineDaten').scrollIntoViewIfNeeded(); await page.locator('#meineDaten').screenshot({ path: `${OUT}/zk-${name}-daten.png` });
    let vcf;
    if (name === 'pc') {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.mitgliedskarte .kontakt-knopf')]);
      ok(/\.vcf$/.test(dl.suggestedFilename()), name + ': Datei ' + dl.suggestedFilename()); vcf = fs.readFileSync(await dl.path(), 'utf8');
    } else {
      // iPhone: gleich der ausgefüllte Kontakt; hier ohne Service Worker → Datei
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.mitgliedskarte .kontakt-knopf')]); vcf = fs.readFileSync(await dl.path(), 'utf8');
      ok(!(await page.$('dialog[open]')) && /Neuen Kontakt erstellen/.test(await page.textContent('.mitgliedskarte .kontakt-hilfe')) && await quer(page), name + ': kein Zwischenfenster, Hilfe unter dem Knopf');
      ok(!(await page.evaluate(() => window.__geteilt.length)), name + ': kein Teilen-Fenster');
      await page.screenshot({ path: `${OUT}/zk-${name}-kontakt.png` });
    }
    ok(vcf === ['BEGIN:VCARD', 'VERSION:3.0', 'N:Berger\\; Dr.;Anna;;;', 'FN:Anna Berger\\; Dr.', 'ORG:USC Eugendorf Volleyball', 'TEL;TYPE=CELL:06600000000', 'EMAIL;TYPE=INTERNET:' + OB.email, 'END:VCARD', ''].join('\r\n'), name + ': Visitenkarte vollständig');
    ok(!(await page.$('.pb-knoepfe label')) && await page.isVisible('.pb-kamera'), name + ': Foto nur noch über die Kamera am Bild');
    // Übermitteln: Fehler, dann Erfolg
    await page.fill('form.tr-melden [name=nummer]', '9'); await page.click('form.tr-melden button'); await page.waitForSelector('form.tr-melden .meldung.fehler');
    ok(/schon vergeben/.test(await page.textContent('form.tr-melden .meldung')), name + ': Fehler wird gezeigt');
    await page.fill('form.tr-melden [name=nummer]', '12'); await page.click('form.tr-melden button'); await page.waitForSelector('.tr-wartet');
    const m = aufrufe.filter((a) => a.aktion === 'trikotMelden').pop();
    ok(m.id === 'M0001' && m.gruppe === 'G2' && String(m.nummer) === '12' && /Nummer 12 übermittelt\. Der Obmann bestätigt/.test(await page.textContent('.tr-wartet')) && !(await page.$('.beitrag.trikot .zahl-knopf')), name + ': übermittelt, wartet auf Obmann');
    await page.screenshot({ path: `${OUT}/zk-${name}-wartet.png` });
    info = { nummer: 12, abgelehnt: true, gruppe: 'G3', gruppen: GR }; await page.reload(); await page.waitForSelector('.tr-nein');
    ok(await page.$eval('form.tr-melden select', (s) => s.value === 'G3' && s.options.length === 2) && await page.inputValue('form.tr-melden [name=nummer]') === '12', name + ': abgelehnt, erneut möglich, Trikot-Auswahl bei zwei Gruppen');
    info = { neu: true, nummer: 0, gruppen: GR }; await page.reload(); await page.waitForSelector('.beitrag.trikot');
    ok(!(await page.$('form.tr-melden')) && await page.isVisible('.beitrag.trikot .zahl-knopf'), name + ': neues Mitglied nur zahlen');
    // Zustimmung zum Bild bleibt, Hinweis einklappbar
    ok(await page.$eval('#pbInfo', (d) => d.open) && !(await page.isChecked('#pbZustimmung')), name + ': ohne Zustimmung offen');
    await page.check('#pbZustimmung'); await page.waitForFunction(() => /zugestimmt/.test(document.querySelector('#pbInfoStand').textContent));
    await page.reload(); await page.waitForSelector('#pbInfo');
    ok(await page.isChecked('#pbZustimmung') && !(await page.$eval('#pbInfo', (d) => d.open)), name + ': Haken bleibt nach Neuladen, Hinweis eingeklappt');
    await page.screenshot({ path: `${OUT}/zk-${name}-info-zu.png` });
    await page.click('#pbInfo summary'); await page.reload(); await page.waitForSelector('#pbInfo[open]'); ok(true, name + ': aufgeklappt gemerkt');
    await page.screenshot({ path: `${OUT}/zk-${name}-info-auf.png` });
    zugestimmt = false; bild = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; await page.reload(); await page.waitForSelector('#pbInfo[open]');
    ok(await page.isChecked('#pbZustimmung'), name + ': vorhandenes Bild = zugestimmt');
    await page.click('#pbZustimmung'); ok(await page.isVisible('#pbFrage') && await page.isChecked('#pbZustimmung') && bild, name + ': Zurückziehen fragt nach');
    await page.click('#pbFrageNein'); ok(!(await page.isVisible('#pbFrage')), name + ': Abbrechen');
    await page.click('#pbZustimmung'); await page.click('#pbFrageJa'); await page.waitForFunction(() => !document.querySelector('#profilBildKarte .ava-gross img') && document.querySelector('#pbZustimmung')?.checked === false); ok(!bild, name + ': zurückgezogen, Bild weg');
    // Foto anpassen: Streifenbild 900×300 (links rot, Mitte grün, rechts blau)
    const foto = { name: 'f.png', mimeType: 'image/png', buffer: Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 300; const x = c.getContext('2d');
      ['#f00', '#0f0', '#00f'].forEach((f, i) => { x.fillStyle = f; x.fillRect(i * 300, 0, 300, 300); }); x.fillStyle = '#fff'; x.fillRect(440, 140, 20, 20); return c.toDataURL(); })).split(',')[1], 'base64') };
    const farbe = (u, px, py) => page.evaluate(async ([src, a, b]) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(a, b, 1, 1).data; return [i.naturalWidth, d[0] > 128 ? 1 : 0, d[1] > 128 ? 1 : 0, d[2] > 128 ? 1 : 0].join(); }, [u, px, py]);
    const waehlen = async () => { await page.setInputFiles('#pbDatei', foto); await page.waitForSelector('.zu-dialog[open]'); return page.locator('.zu-feld').boundingBox(); };
    const letztes = async () => { const n = aufrufe.filter((a) => a.aktion === 'profilBild').length; await page.click('[data-zu=ja]'); for (let i = 0; i < 60 && aufrufe.filter((a) => a.aktion === 'profilBild').length === n; i++) await page.waitForTimeout(100); await page.waitForTimeout(1500); return aufrufe.filter((a) => a.aktion === 'profilBild').pop().bild; };
    await page.check('#pbZustimmung'); await page.waitForTimeout(200);
    await waehlen(); ok(await page.evaluate(() => { const d = document.querySelector('.zu-dialog').getBoundingClientRect(), k = document.querySelector('[data-zu=ja]').getBoundingClientRect(); return d.left >= 0 && d.right <= innerWidth && k.bottom <= innerHeight; }), name + ': Zuschneide-Fenster passt ganz ins Bild');
    await page.screenshot({ path: `${OUT}/zk-${name}-zuschnitt.png` });
    await page.click('[data-zu=nein]'); await page.waitForTimeout(200); ok(!(await page.$('.zu-dialog')) && !aufrufe.some((a) => a.aktion === 'profilBild'), name + ': Abbrechen lädt nichts hoch');
    let f = await waehlen(), u = await letztes(); ok(await farbe(u, 20, 20) === '256,0,1,0' && await farbe(u, 236, 236) === '256,0,1,0', name + ': unverändert = Mitte des Bildes');
    f = await waehlen(); await page.mouse.move(f.x + 20, f.y + 50); await page.mouse.down(); await page.mouse.move(f.x + 20 + f.width * 3, f.y + 90, { steps: 6 }); await page.mouse.up();
    u = await letztes(); ok(await farbe(u, 3, 128) === '256,1,0,0' && await farbe(u, 252, 128) === '256,1,0,0', name + ': nach rechts geschoben = linker Rand, Rahmen bleibt gefüllt');
    f = await waehlen(); await page.$eval('.zu-zoom input', (r) => { r.value = 4; r.dispatchEvent(new Event('input', { bubbles: true })); });
    u = await letztes(); ok(await farbe(u, 128, 128) === '256,1,1,1' && await farbe(u, 100, 128) === '256,1,1,1' && await farbe(u, 60, 128) === '256,0,1,0', name + ': Regler zoomt in die Mitte');
    f = await waehlen(); await page.$eval('.zu-feld', (el) => { const r = el.getBoundingClientRect(), y = r.top + r.height / 2, m = r.left + r.width / 2; const s = (t, id, x) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
      s('pointerdown', 11, m - 30); s('pointerdown', 12, m + 30); s('pointermove', 11, m - 60); s('pointermove', 12, m + 60); s('pointerup', 11, m - 60); s('pointerup', 12, m + 60); });
    ok(Math.abs(await page.$eval('.zu-zoom input', (r) => Number(r.value)) - 2) < 0.05, name + ': zwei Finger zoomen (doppelter Abstand = 2×)');
    await page.click('[data-zu=nein]');
    await page.setInputFiles('#pbDatei', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('kein Bild') }); await page.waitForFunction(() => /nicht gelesen/.test(document.querySelector('#pbMeldung').textContent)); ok(!(await page.$('.zu-dialog')), name + ': kaputte Datei wird gemeldet');
    // Person und Mitgliederliste (Trainer:in)
    await page.goto('http://localhost:' + (process.env.PORT || 8806) + '/#person/' + 'b'.repeat(24)); await page.waitForSelector('.person-karte .tel-knopf');
    ok(await page.getAttribute('.person-karte .tel-knopf', 'href') === 'tel:+436600000001' && await page.isVisible('.person-karte .kontakt-knopf') && await quer(page), name + ': Person mit Anruf und Kontakt');
    await page.screenshot({ path: `${OUT}/zk-${name}-person.png` });
    await page.goto('http://localhost:' + (process.env.PORT || 8806) + '/#kader'); await page.waitForSelector('.kader-knopf'); await page.click('.kader-knopf'); await page.waitForSelector('details.mitglied');
    await page.$$eval('details.mitglied', (l) => l.forEach((d) => { d.open = true; }));
    ok(await page.$$eval('details.mitglied', (l) => l.map((d) => d.querySelectorAll('.kontakt-knopf, .tel-knopf').length).join()) === '0,2', name + ': Mitgliederliste nur dort, wo eine Nummer steht');
    { const [dl] = await Promise.all([page.waitForEvent('download'), page.click('details.mitglied .kontakt-knopf')]); ok(/FN:Ben Huber/.test(fs.readFileSync(await dl.path(), 'utf8')), name + ': richtige Person im Kontakt'); }
    ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
    // Obmann bestätigt
    ({ ctx, page, fehler, aufrufe } = await seite(browser, opt, OB, 'obmann', '#trikot'));
    await page.waitForSelector('#trBestHinweis');
    // 0.9.122: bestätigt wird beim Team in der Nummernvergabe, ohne Team in einer eigenen Karte
    ok(/2 Trikots zu bestätigen: Kleinfeld \(1\), Ohne Team \(1\)/.test(await page.textContent('#trBestHinweis')) && /1 zu bestätigen/.test(await page.textContent('.tr-team-knopf')) && await quer(page), name + ': Hinweis oben und Anzahl am Team');
    ok(await page.$$eval('.tr-best', (l) => l.length) === 2 && !(await page.isVisible('.tr-team .tr-best')) && await page.isVisible('#trBestaetigen .tr-best'), name + ': Meldung beim Team, die andere ohne Team');
    await page.click('[data-tr-best-gehe="G2|Kleinfeld"]'); await page.waitForSelector('.tr-team .tr-best', { state: 'visible' }); await page.waitForTimeout(700);
    const st = await page.$$eval('.tr-best', (l) => l.map((d) => { const [a, b] = [...d.querySelectorAll('button')].map((x) => x.getBoundingClientRect()), li = d.closest('li').getBoundingClientRect(), n = d.closest('li').querySelector('.tr-person').getBoundingClientRect();
      return b.top >= a.bottom && Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1 && a.right <= li.right + 1 && n.width >= 80 && n.right <= a.left && d.querySelector('button').scrollWidth <= a.width; }));
    ok(st.length === 2 && st.every(Boolean) && await quer(page), name + ': Knöpfe übereinander, Name hat Platz');
    ok(await page.evaluate(() => { const b = document.querySelector('.tr-team .tr-best').getBoundingClientRect(), k = document.elementFromPoint(b.left + b.width / 2, b.top + 45); return !!k && !!k.closest('.tr-best'); }), name + ': nach dem Tipp auf den Hinweis nicht von der Kopfzeile verdeckt');
    ok(await page.$$eval('.tr-team .tr-nummern li', (l) => l.map((x) => (x.querySelector('.tr-best') ? 'best' : 'form')).join()) === 'best,form', name + ': Wartende zuerst, danach Nummernfeld');
    await page.screenshot({ path: `${OUT}/zk-${name}-obmann.png` });
    await page.click('.tr-best[data-id=M0001] [data-tr-best="1"]'); await page.waitForFunction(() => document.querySelectorAll('.tr-best').length === 1);
    let b = aufrufe.filter((a) => a.aktion === 'trikotBestand').pop(); ok(b.wert === true && b.nummer === 12 && b.gruppe === 'G2' && b.ansicht === 'obmann', name + ': Bestätigen gesendet');
    ok(await page.$$eval('.tr-team form.tr-nr-form', (l) => l.length) === 2 && await page.isVisible('.tr-team form.tr-nr-form'), name + ': bestätigt = normales Nummernfeld, Team bleibt offen');
    await page.click('[data-tr-best=""]'); await page.waitForFunction(() => !document.querySelector('.tr-best, #trBestaetigen, #trBestHinweis'));
    b = aufrufe.filter((a) => a.aktion === 'trikotBestand').pop(); ok(b.wert === false && b.gruppe === '–', name + ': Ablehnen gesendet, Hinweis und Karte verschwinden');
    ok(!fehler.length, name + ': keine JS-Fehler (Obmann) ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + (e.stack || e)); process.exit(1); });
