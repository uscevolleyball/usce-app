// Aufruf: node tests/ui-h.test.js . /tmp/shots  (0.9.1: Beitrag auf der Mitgliedskarte, Sonderregelung, Familie, Familie verknüpfen)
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
const sem = (n, bez) => ({ text: n + '. Semester (' + (n === 1 ? 'Sep–Feb' : 'Mär–Aug') + ')', betrag: 140, standard: 140, bezahlt: bez });
const profil = { ok: true, name: B.name, email: B.email, sichtbar: 'vorstand', mitglied: true, id: 'M0063', vorname: 'Sebastian', nachname: 'Ibertsberger',
  geburtsdatum: '01.01.1989', mobil: '+4366488878763', strasse: 'Martin Helmingerstraße 3', plz: '5201', ort: 'Seekirchen', kader: ['Hobby Kraiwiesn'], rollen: B.rollen, spielt: B.spielt,
  beitrag: { posten: [{ text: 'Saisonkarte Senior Hobby', betrag: 120 }], summe: 120 }, konto: { inhaber: 'USC Eugendorf', iban: 'AT00 1111' },
  karte: { art: 'saison', tarif: 'Saisonkarte Senior Hobby', zeilen: [{ text: 'Ganze Saison', betrag: 60, standard: 120, bezahlt: false }], sonder: 'Funktionär: 60 € pro Saison', sonderBetrag: true, offen: 60 },
  weitere: [{ id: 'M0070', vorname: 'Hannah', nachname: 'Kelnreiter', geburtsdatum: '02.02.2014', kader: ['Kleinfeld'],
    karte: { art: 'semester', tarif: 'Semester Kleinfeld', zeilen: [sem(1, true), sem(2, false)], sonder: '', sonderBetrag: false, offen: 140 } }] };
const mitglied = { zeile: 9, id: 'M0070', status: 'Aktiv', vorname: 'Hannah', nachname: 'Kelnreiter', jahrgang: 2014, geburtsdatum: '02.02.2014', kader: ['Kleinfeld'], sem1: true, sem2: false };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    const aufrufe = [];
    await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, r => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      const antw = { ich: { ok: true, benutzer: B }, profil, team: { ok: true, gruppen: [] },
        profilSpeichern: { ok: false, fehler: 'SPEICHERN', text: 'Nicht gespeichert: PLZ. Bitte dem Obmann melden.' },
        mitglieder: { ok: true, obmann: true, kaderListe: [{ name: 'Kleinfeld', anzahl: 1 }], ohneKader: 0, kader: a.kader || undefined, mitglieder: a.kader ? [mitglied] : undefined },
        verteiler: { ok: true, verteiler: [] },
        familieVerknuepfen: { ok: true, geaendert: 1, text: 'Verknüpft: Hannah Kelnreiter ↔ Sebastian Ibertsberger. Geändert bei: Ibertsberger Sebastian.' } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: false, text: 'unbekannt' }) });
    });
    await page.goto('http://localhost:8772/');
    await page.evaluate((b) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.ansicht', 'spieler'); }, B);
    await page.goto('http://localhost:8772/'); await page.reload();
    await page.waitForSelector('#navi');
    await page.evaluate(() => { location.hash = '#profil'; });
    await page.waitForSelector('.beitrag-zeile');
    const eigene = await page.$eval('.mitgliedskarte', e => e.textContent);
    ok(!/1\. Semester|2\. Semester/.test(eigene), name + ': eigene Karte ohne Semesterzeilen (Saisonkarte)');
    ok(/Saisonkarte Senior Hobby/.test(eigene) && /60,00/.test(eigene) && /Funktionär: 60 € pro Saison/.test(eigene), name + ': Saisonkarte mit Sonderregelung');
    ok(await page.$eval('.mitgliedskarte .bz-betrag s', e => /120,00/.test(e.textContent)), name + ': Standardbetrag durchgestrichen');
    ok(await page.isVisible('.familie-titel'), name + ': Überschrift Familie');
    const fam = await page.$eval('.mk-familie', e => e.textContent);
    ok(/Hannah Kelnreiter/.test(fam) && /1\. Semester/.test(fam) && /2\. Semester/.test(fam) && /Semester Kleinfeld/.test(fam) && !/Saisonkarte/.test(fam), name + ': Hannah mit Semester Kleinfeld');
    ok(/✓ bezahlt/.test(fam) && /offen/.test(fam) && /140,00/.test(fam), name + ': Status je Semester');
    const breit = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(breit, name + ': kein waagrechtes Scrollen');
    await page.screenshot({ path: `${OUT}/h-${name}-profil.png`, fullPage: true });
    // Speichern-Fehler wird klar angezeigt
    await page.fill('#formProfil [name=plz]', '5202');
    await page.click('#formProfil button[type=submit]');
    await page.waitForFunction(() => /Nicht gespeichert: PLZ/.test(document.querySelector('#formProfil .meldung').textContent));
    ok(true, name + ': Speicherfehler mit Feldname');
    // Obmann: Familie verknüpfen
    await page.evaluate(() => localStorage.setItem('usce.ansicht', 'obmann'));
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
    await page.screenshot({ path: `${OUT}/h-${name}-familie.png`, fullPage: true });
    ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
