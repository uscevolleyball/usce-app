// Aufruf: node tests/ui-zw.test.js . /tmp/shots [Variante]  (0.9.65: Bankdaten und Unterschrift im Profil, Bankdaten nur beim Kassier)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8824, API = 'https://script.google.com/macros/s/TEST/exec', IBAN = 'AT611904300234573201';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const P = (rollen) => ({ name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen, kader: ['U18'], spielt: ['U18'], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true, hatUnterschrift: false });
async function seite(browser, opt, rollen, ansicht, hash, thema) {
  const aufrufe = [], fehler = [], b = P(rollen), ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  let bank = { bank: '', iban: '', bic: '' };
  await ctx.addInitScript((x) => { if (sessionStorage.da) return; sessionStorage.da = 1; Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])); },
    { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein', 'usce.startansicht': 'zuletzt', 'usce.ansicht': ansicht, 'usce.thema': thema || 'dunkel' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, (r) => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'bankdatenSpeichern') bank = { bank: a.bank, iban: a.iban, bic: a.bic };
    const jetzt = new Date().toISOString(), antw = { ich: { ok: true, benutzer: b }, bankdaten: { ok: true, inhaber: 'Max Muster', ...bank }, bankdatenSpeichern: { ok: true, text: 'Bankdaten gespeichert.' }, unterschrift: { ok: true, vorhanden: false },
      profil: { ok: true, mitglied: rollen.includes('spieler'), id: 'M1', vorname: 'Max', nachname: 'Muster', kader: ['U18'], sichtbar: 'vorstand', weitere: [], social: [] }, team: { ok: true, gruppen: [{ kader: 'U18', namen: ['Anna A.'] }] },
      kassaBank: a.name ? (a.name === 'Neu Nora' ? { ok: true, name: a.name, inhaber: 'Nora Neu', bank: '', iban: '', bic: '' } : { ok: true, name: a.name, inhaber: 'Max Muster', bank: 'Testbank', iban: IBAN, bic: '' }) : { ok: true, stand: jetzt, liste: [], personen: [{ name: 'Muster Max' }, { name: 'Neu Nora' }] },
      kassa: { ok: true, kannUeberweisen: rollen.includes('kassier'), stand: jetzt, monate: [{ jahr: 2026, monat: 10, key: '2026-10', name: 'Oktober' }], trainer: ['Muster Max', 'Neu Nora'].map((name) => ({ name, zellen: { '2026-10': { status: 'freigegeben', summe: 100 } } })), budget: { stand: '', gruppen: { kopf: ['Gruppe'], zeilen: [], summe: [] }, monate: { kopf: ['Monat'], zeilen: [], summe: [] } } } };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw[a.aktion] || { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffet: [], beitraege: [], gruppen: [], bilder: {} }) });
  });
  await p.goto(`http://localhost:${PORT}/#${hash}`); await p.waitForSelector('#navi:not([hidden])');
  return { p, ctx, fehler, aufrufe };
}
const passt = (p) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
async function variante(browser, t, opt, thema) {
  // Trainer:in mit Mitgliedschaft
  let s = await seite(browser, opt, ['trainer', 'spieler'], 'spieler', 'profil', thema), p = s.p;
  await p.waitForSelector('#formBank'); await p.waitForSelector('#unterschriftFeld');
  const text = await p.textContent('#bankKarte');
  ok(/nur in der Kassier-Ansicht/.test(text) && /ausschließlich zum Auszahlen deiner PRAE/.test(text) && /Max Muster/.test(text) && /BIC \*/.test(text), t + ': Hinweis, Kontoinhaber und BIC mit Stern');
  ok(await p.$$eval('#profilInhalt > section', (l) => l[l.length - 1].id) === 'unterschriftKarte', t + ': Unterschrift ist die letzte Karte');
  ok(await p.$$eval('#formBank input', (l) => l.map((x) => x.name).join()) === 'bank,iban,bic', t + ': genau drei Felder');
  const senden = async (bank, iban, bic) => { await p.fill('#formBank [name=bank]', bank); await p.fill('#formBank [name=iban]', iban); await p.fill('#formBank [name=bic]', bic); await p.click('#formBank button'); };
  const zahl = () => s.aufrufe.filter((a) => a.aktion === 'bankdatenSpeichern').length;
  await senden('Testbank', 'AT61 1904 3002 3457 3202', ''); ok(/IBAN stimmt nicht/.test(await p.textContent('#formBank .meldung')) && !zahl(), t + ': falsche IBAN wird nicht gesendet');
  await senden('', IBAN, ''); ok(/Namen der Bank/.test(await p.textContent('#formBank .meldung')) && !zahl(), t + ': Bank fehlt');
  await senden('Testbank', 'at61 1904 3002 3457 3201', ''); await p.waitForSelector('#formBank .meldung:has-text("gespeichert")');
  const g = s.aufrufe.find((a) => a.aktion === 'bankdatenSpeichern'); ok(g.iban === IBAN && g.bank === 'Testbank' && g.bic === '', t + ': gesendet');
  ok(await p.inputValue('#formBank [name=iban]') === 'AT61 1904 3002 3457 3201', t + ': IBAN in Vierergruppen');
  ok(!(await p.evaluate((x) => JSON.stringify(localStorage).replace(/\s/g, '').includes(x), IBAN)), t + ': IBAN nicht am Gerät gespeichert');
  await p.$eval('#bankKarte', (e) => e.scrollIntoView({ block: 'center' })); await (await p.$('#bankKarte')).screenshot({ path: `${OUT}/zw-${t}-bank.png`, style: '.kopf, #navi, footer, #ansichtLeiste, #reiterLeiste { visibility: hidden !important; }' });
  await p.$eval('#unterschriftKarte', (e) => e.scrollIntoView({ block: 'center' })); await p.screenshot({ path: `${OUT}/zw-${t}-unterschrift.png` });
  ok(await passt(p) && !s.fehler.length, t + ': kein Überlaufen, keine Skriptfehler ' + s.fehler); await s.ctx.close();
  // nur Mitglied
  s = await seite(browser, opt, ['spieler'], 'spieler', 'profil', thema); await s.p.waitForSelector('#formProfil');
  ok(/Wer ist noch in meiner Gruppe\?/.test(await s.p.textContent('#profilInhalt')), t + ': Mitglied sieht „Wer ist noch in meiner Gruppe?“');
  ok(!(await s.p.$('#bankKarte')) && !(await s.p.$('#unterschriftKarte')) && !s.aufrufe.some((a) => /bankdaten|unterschrift/.test(a.aktion)), t + ': Mitglied ohne Trainerrolle sieht beides nicht'); await s.ctx.close();
  // Trainer:in ohne Mitgliedschaft: Profil in der Trainer-Ansicht
  s = await seite(browser, opt, ['trainer'], 'trainer', 'profil', thema); await s.p.waitForSelector('#formBank');
  ok(!(await s.p.$$eval('#profilInhalt h2', (l) => l.some((h) => /Gruppe/.test(h.textContent)))), t + ': Gruppenkarte fehlt in der Trainer-Ansicht');
  ok(await s.p.isVisible('#profilKnopf') && await passt(s.p), t + ': Trainer ohne Mitgliedschaft öffnet das Profil mit dem Bild oben'); await s.ctx.close();
  s = await seite(browser, opt, ['trainer', 'spieler'], 'trainer', 'prae', thema); await s.p.waitForSelector('#praeInhalt');
  ok(!(await s.p.$('#unterschriftKarte')) && !(await s.p.$$eval('#navi a', (l) => l.some((a) => a.dataset.seite === 'profil'))), t + ': PRAE ohne Unterschrift, Trainer-Leiste wie bisher'); await s.ctx.close();
  // Kassier sieht die Daten, Obmann in der Kassier-Ansicht nicht
  s = await seite(browser, opt, ['kassier', 'spieler'], 'kassier', 'kassa-bank', thema); await s.p.waitForSelector('.kassa-bank');
  for (const i of [0, 1]) { await s.p.click(`.bank-person >> nth=${i} >> summary`); await s.p.waitForSelector(`.bank-person >> nth=${i} >> .karte-zeile`); }
  ok(/Testbank/.test(await s.p.textContent('.kassa-bank')) && /fehlt/.test(await s.p.textContent('.kassa-bank')), t + ': Kassier sieht Bank und fehlende IBAN'); await s.p.screenshot({ path: `${OUT}/zw-${t}-kassa.png` });
  await s.p.evaluate(() => { location.hash = '#kassa'; }); await s.p.waitForSelector('.kassa-qr'); await s.p.click('.kassa-qr[data-name="Neu Nora"]'); await s.p.waitForSelector('.kassa-qr-ziel .fehler');
  ok(/Neu Nora trägt sie im Profil/.test(await s.p.textContent('.kassa-qr-ziel .fehler:visible')), t + ': QR ohne IBAN erklärt, was fehlt'); await s.ctx.close();
  s = await seite(browser, opt, ['obmann', 'trainer', 'spieler'], 'kassier', 'kassa', thema); await s.p.waitForSelector('.kassa-offen'); await s.p.waitForTimeout(3500);
  ok(!(await s.p.$('.kassa-qr')) && !(await s.p.$('[data-unter="kassa-bank"]')) && !!(await s.p.$('[data-unter="kassa-antraege"]')) && !s.aufrufe.some((a) => a.aktion === 'kassaBank') && !s.fehler.length, t + ': Obmann ohne Bankdaten und Zahlungs-QR'); await s.ctx.close();
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), V = { iphone: [{ ...devices['iPhone 13'] }], hell: [{ ...devices['iPhone 13'] }, 'hell'], klein: [{ ...devices['iPhone SE'] }], pc: [{ viewport: { width: 1280, height: 900 } }] };
  for (const t of process.argv[4] ? [process.argv[4]] : Object.keys(V)) await variante(browser, t, V[t][0], V[t][1]);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
