// Aufruf: node tests/ui-z.test.js . /tmp/shots  (0.9.36: Knöpfe Beleg-Einfügen + Trainer-Einrichtung im Profil-Stil, Profil-Reihenfolge Vorladen)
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
}).listen(8795);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true };
const SP = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };
const tr = [{ funktion: 'Haupttrainer:in', name: OB.name }];
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, assistenz: [] }, extra || {});
let durchgefuehrt = false, regelnOffen = true;
const regelnAntwort = () => ({ ok: true, trainings: [{ training: 'Kleinfeld', kader: ['Kleinfeld'], haupt: [OB.name], regel: regelnOffen ? { min: 4, max: 0, frist: 24, spaet: 3 } : { min: 4, grund: true }, vorschlagGrund: true }],
  offen: regelnOffen ? ['Kleinfeld'] : [], standard: { frist: 24, spaet: 3 } });
const termine = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], auswahl: { kader: [], coTrainings: false },
  trainerListe: [OB.name],
  rueckblick: [T('x', -1, durchgefuehrt ? { vergangen: true, grund: 'Durchgeführt (nachgetragen)' } : { vergangen: true, status: 'entfällt', grund: 'App (Mindestteilnehmer)', kannDurchfuehren: true })],
  termine: [0, 1, 2, 3, 4, 5, 6].map((n) => T('t' + n, n, { beginn: n % 2 ? '17:00' : '18:30' })) });

async function seite(browser, opt, b, init) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript(init || (() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); }));
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  const aufrufe = [];
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, async r => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'terminDurchgefuehrt') durchgefuehrt = true;
    if (a.aktion === 'profilBild') await new Promise((res) => setTimeout(res, 1500));
    const antw = { ich: { ok: true, benutzer: b }, termine: termine(), news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
      mitglieder: { ok: true, obmann: false, kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }], stand: '', kader: a.kader || undefined,
        mitglieder: a.kader ? [{ vorname: 'Anna', nachname: 'Berger', jahrgang: '2014', kader: ['Kleinfeld'], kopf: { k: 'b'.repeat(24), n: 'Anni' } }, { vorname: 'Ben', nachname: 'Huber', jahrgang: '2013', kader: ['Kleinfeld'], kopf: null }] : undefined },
      trainingsRegelSpeichern: { ok: true, text: 'Gespeichert.' }, einladungen: { ok: true, kaderListe: ['Kleinfeld'], personen: [] }, probeListe: { ok: true, kaderListe: ['Kleinfeld'], liste: [] },
      person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', stufe: 'trainer', vorname: 'Anna', nachname: 'Berger', kader: ['Kleinfeld'] },
      spieltage: { ok: true, spieltage: [{ id: 'S0000', quelle: 'app', datum: iso(-20), kader: ['Kleinfeld'], bezeichnung: 'Turnier Hallein', ort: 'Hallein', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }, { id: 'S0001', quelle: 'app', datum: iso(5), kader: ['Kleinfeld'], bezeichnung: 'Turnier Seekirchen', ort: 'BG Seekirchen', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }], darfEintragen: false, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] },
      trainingsRegeln: regelnAntwort(), events: { ok: true, heute: iso(0), events: [], live: [] },
      profil: { ok: true, name: b.name, email: b.email, rollen: b.rollen, spielt: b.spielt, vorname: 'Anna', nachname: 'Berger', id: 'M0001', mitglied: true, kader: ['Kleinfeld'], personKey: 'a'.repeat(24), weitere: [], trikot: { betrag: 40 }, trikotInfo: { bezahlt: 'bestand', nummer: 7 } },
      team: { ok: true, gruppen: [] }, extras: { ok: true, fahrten: [], chat: [] }, terminExtras: { ok: true, fahrten: [], chat: [] },
      terminDurchgefuehrt: { ok: true, text: 'Termin als durchgeführt eingetragen.' },
      eingaben: { ok: true, gruppen: ['Kleinfeld'], gesperrt: [], sondertage: [], freiTage: [], belege: [], stand: '' },
      profilBild: { ok: true, text: 'Profilbild gespeichert.' } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8795/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  return { ctx, page, fehler, aufrufe };
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt, hell] of [['iphone', devices['iPhone 13'], false], ['iphone-hell', devices['iPhone 13'], true]]) {
    regelnOffen = true;
    let { ctx, page, fehler, aufrufe } = await seite(browser, opt, OB);
    await page.evaluate((h) => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); if (h) localStorage.setItem('usce.thema', 'hell'); }, hell);
    await page.goto('http://localhost:8795/#termine'); await page.reload();
    await page.waitForSelector('dialog.regel-dialog[open]', { timeout: 10000 });
    const te = await page.$$eval('.te-punkt .pb-knopf', (l) => l.map((k) => ({ t: k.textContent.trim(), svg: !!k.querySelector('svg'), h: k.getBoundingClientRect().height, deko: getComputedStyle(k).textDecorationLine })));
    ok(te.length >= 2 && te.every((k) => k.svg && k.h >= 38 && k.deko === 'none'), name + ': Einrichtung – Knöpfe mit Symbol, ohne Unterstreichung ' + JSON.stringify(te));
    ok(te.some((k) => k.t === 'Zum Profil') && te.some((k) => k.t === 'Abo einrichten'), name + ': Zum Profil + Abo einrichten');
    await page.screenshot({ path: `${OUT}/${name}-einrichtung.png` });
    await page.evaluate(() => document.querySelectorAll('dialog').forEach((d) => { d.close(); d.remove(); }));
    await page.evaluate(() => { location.hash = '#beleg'; });
    await page.waitForSelector('.einfuegen .pb-knopf', { timeout: 10000 });
    const kn = await page.$$eval('.einfuegen label.pb-knopf', (l) => l.map((k) => { const r = k.getBoundingClientRect(), s = k.querySelector('span').getBoundingClientRect();
      return { t: k.textContent.trim(), h: r.height, mitte: Math.abs((s.top + s.height / 2) - (r.top + r.height / 2)) < 3, svg: !!k.querySelector('svg') }; }));
    ok(kn.length === 3 && kn.every((k) => k.svg && k.h >= 40 && k.h < 60 && k.mitte), name + ': Beleg – 3 Knöpfe, Text mittig, mit Symbol ' + JSON.stringify(kn));
    ok(!/[📎🖼📷]/u.test(await page.textContent('.einfuegen')), name + ': keine Emojis mehr');
    await page.locator('.einfuegen .einf-datei').first().setInputFiles({ name: 'Rechnung.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    await page.waitForTimeout(300);
    ok(/Rechnung\.pdf/.test(await page.textContent('.einf-name')) && await page.$('.einf-name svg') && await page.isVisible('.einf-weg'), name + ': Datei gewählt → Name mit Symbol, Entfernen sichtbar');
    await page.locator('.einfuegen').first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${OUT}/${name}-beleg.png` });
    await page.click('.einf-weg'); await page.waitForTimeout(100);
    ok(!(await page.isVisible('.einf-weg')) && /Noch nichts/.test(await page.textContent('.einf-name')), name + ': Entfernen leert wieder');
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
