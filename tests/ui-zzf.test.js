// Aufruf: node tests/ui-zzf.test.js . /tmp/shots  (0.9.88: Camp anlegen, Verteiler, ausschreiben, nachsenden, schließen; Hinweis für Mitglieder und Trainer:innen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8897;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const OB = { name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['U18'], hatTrainerdatei: true, wer: 'kind', shop: true };
const stand = new Date().toISOString(), leerCamp = () => ({ freigegeben: false, plaetze: 0, bis: '', info: '', von: '', tagBis: '', ort: '', kader: [], trainer: [], anKader: [], anTrainer: [], am: '', text: '' });
const reihe = (ab, n) => Array.from({ length: n }, (_, i) => ab + i);
const KADER = [{ name: 'Hobby Kraiwiesn', vorschlag: false, mail: reihe(0, 14), ohne: [] }, { name: 'Kleinfeld', vorschlag: true, mail: reihe(20, 10), ohne: [90] }, { name: 'U14 LK', vorschlag: true, mail: reihe(28, 5), ohne: [] }, { name: 'U18', vorschlag: true, mail: reihe(40, 12), ohne: [91, 92] }];
const TRAINER = ['Auer Michael', 'Bammer Philipp', 'Ibertsberger Sebastian', 'Kößlbacher Tobias', 'Niedermüller Tobias'];

async function variante(browser, name, opt, thema) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), page = await ctx.newPage(), fehler = [], aufrufe = [];
  let camp = leerCamp(), hinweis = null, schreiben = true, ablehnen = '';
  const antwort = (a) => {
    if (['campSpeichern', 'campAusschreiben'].includes(a.aktion)) {
      if (ablehnen) return { ok: false, fehler: 'EINGABE', text: ablehnen };
      if (a.offen !== undefined) { camp.freigegeben = a.offen; return { ok: true, text: a.offen ? 'Die Anmeldung ist wieder offen.' : 'Die Anmeldung ist geschlossen.' }; }
      ['von', 'tagBis', 'ort', 'bis', 'text', 'kader', 'trainer'].forEach((k) => { camp[k] = a[k]; }); camp.plaetze = Number(a.plaetze) || 0;
      if (a.aktion === 'campAusschreiben') { camp.freigegeben = true; camp.am = stand; camp.anKader = a.kader.slice(); camp.anTrainer = a.trainer.slice(); return { ok: true, text: 'Das Camp ist ausgeschrieben.' }; }
      return { ok: true, text: 'Entwurf gespeichert. Noch sieht ihn niemand.' };
    }
    return ({ ich: { ok: true, benutzer: OB }, campPlan: { ok: true, camp: JSON.parse(JSON.stringify(camp)), titel: 'Camp 2027', kannSchreiben: schreiben, angemeldet: camp.am ? 7 : 0, wartet: 0, kaderListe: KADER, trainerListe: TRAINER, stand },
      campHinweis: { ok: true, camp: hinweis }, kassaCamp: { ok: true, freigegeben: camp.freigegeben, plaetze: 40, eckdaten: {}, kannSetzen: true, liste: [], stand },
      finanzen: { ok: true, stand, hinweis: '', budget: {}, prae: [], gruppen: [{ gruppe: 'Trainingscamp 2027', camp: true, text: '', monate: [], summe: null, buchungen: [], eintragen: true, stand: [{ name: 'Teilnehmer:innen', wert: 0 }] }] }
    })[a.aktion] || { ok: true, stand, personen: [], liste: [], mitglieder: [], kaderListe: [], buffet: [], buffets: [], termine: [], news: [], spieltage: [], events: [], live: [], sperren: [], ferien: [], trainer: [], hallen: [] };
  };
  page.on('pageerror', (e) => fehler.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(OB), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.design': thema, 'usce.thema': thema });
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); r.fulfill({ contentType: 'application/json', body: JSON.stringify(antwort(a)) }); });
  const zahl = (x) => aufrufe.filter((a) => a.aktion === x).length, letzte = (x) => aufrufe.filter((a) => a.aktion === x).pop();
  const text = (s) => page.$eval(s, (e) => e.textContent.replace(/\s+/g, ' ').trim()), F = '#formCampAnlegen', los = F + ' button[type=submit]';
  const passt = async (was) => { const u = await page.evaluate(() => [...document.querySelectorAll('#seite *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className).slice(0, 4)); ok(!u.length, `${name}: ${was} ragt nicht hinaus ${u}`); };
  await page.goto(URL0 + '#fin-camp'); await page.waitForSelector('#campAnlegen .tr-team-knopf');
  ok(/Camp anlegen/.test(await text('#campAnlegen .tr-team-knopf')) && !(await page.isVisible(F)), name + ': Karte zugeklappt');
  await page.click('#campAnlegen .tr-team-knopf'); await page.waitForSelector(F, { state: 'visible' });
  ok(await page.$$eval(F + ' [name=kader]:checked', (l) => l.map((x) => x.value).join()) === 'Kleinfeld,U14 LK,U18' && !(await page.$(F + ' [name=trainer]:checked')), name + ': Turnierkader vorgeschlagen, Trainer:innen leer');
  ok(/25 E-Mail-Adressen aus 3 Kadern, 3 Mitglieder ohne Adresse/.test(await text('.camp-verteiler')), name + ': Verteiler zählt doppelte Adressen einmal: ' + await text('.camp-verteiler'));
  await passt('Formular');
  // Pflichtangaben: nichts geht raus
  await page.click(los); ok(/wann das Camp ist/.test(await text(F + ' .meldung')) && !zahl('campAusschreiben'), name + ': ohne Datum kein Versand');
  await page.fill(F + ' [name=von]', '2027-07-06'); await page.fill(F + ' [name=tagBis]', '2027-07-10'); await page.fill(F + ' [name=ort]', 'Sportzentrum Lignano');
  await page.uncheck(F + ' [name=kader][value="U14 LK"]');
  // Blättern verliert nichts
  await page.evaluate(() => { location.hash = '#start'; }); await page.waitForSelector('#startNews'); await page.evaluate(() => { location.hash = '#fin-camp'; }); await page.waitForSelector(F, { state: 'visible' });
  ok(await page.inputValue(F + ' [name=ort]') === 'Sportzentrum Lignano' && !(await page.isChecked(F + ' [name=kader][value="U14 LK"]')), name + ': Eingaben bleiben beim Blättern');
  await page.click('[data-camp-speichern]'); await page.waitForFunction(() => /Entwurf gespeichert/.test(document.querySelector('#formCampAnlegen .meldung').textContent));
  ok(zahl('campAusschreiben') === 0 && /Entwurf/.test(await text('#campAnlegen .tr-team-knopf')), name + ': Entwurf');
  await page.fill(F + ' [name=plaetze]', '40'); await page.fill(F + ' [name=bis]', '2027-08-01'); await page.check(F + ' [name=trainer][value="Auer Michael"]'); await page.fill(F + ' [name=text]', 'Hallo zusammen,\n\nim Juli fahren wir ans Meer!');
  await page.click(los); ok(/vor dem Camp/.test(await text(F + ' .meldung')), name + ': Anmeldeschluss nach dem Camp abgelehnt'); await page.fill(F + ' [name=bis]', '2027-04-30');
  await page.screenshot({ path: `${OUT}/zzf-${name}-formular.png`, fullPage: true });
  // Zweiter Tipp nötig, Änderung dazwischen setzt zurück
  await page.click(los); ok(/Wirklich an 22 Adressen und 1 Trainer:in senden\?/.test(await text(los)) && !zahl('campAusschreiben'), name + ': Rückfrage ' + await text(los));
  await page.fill(F + ' [name=ort]', 'Lignano'); ok(await text(los) === 'Camp ausschreiben', name + ': Änderung setzt die Rückfrage zurück');
  ablehnen = 'Server sagt nein.'; await page.click(los); await page.click(los); await page.waitForFunction(() => /sagt nein/.test(document.querySelector('#formCampAnlegen .meldung').textContent)); ok(await page.inputValue(F + ' [name=ort]') === 'Lignano', name + ': Ablehnung lässt die Eingaben stehen'); ablehnen = '';
  await page.click(los); await page.click(los); await page.waitForFunction(() => /ausgeschrieben/.test(document.querySelector('#formCampAnlegen .meldung').textContent));
  const e = letzte('campAusschreiben'); ok(e.von === '2027-07-06' && e.tagBis === '2027-07-10' && e.ort === 'Lignano' && e.plaetze === '40' && e.bis === '2027-04-30' && e.kader.join() === 'Kleinfeld,U18' && e.trainer.join() === 'Auer Michael' && /ans Meer/.test(e.text), name + ': alles übergeben');
  ok(/Ausgeschrieben · 7 von 40 angemeldet/.test(await text('#campAnlegen .tr-team-knopf')) && await text(los) === 'Änderungen speichern' && !(await page.isVisible('[data-camp-speichern]')), name + ': Stand danach');
  // Ändern ohne Nachricht, neuer Kader nur an Neue
  await page.fill(F + ' [name=ort]', 'Bibione'); let n = zahl('campAusschreiben'); await page.click(los); await page.waitForFunction(() => /gespeichert/i.test(document.querySelector('#formCampAnlegen .meldung').textContent)); ok(zahl('campAusschreiben') === n && letzte('campSpeichern').ort === 'Bibione', name + ': Änderung ohne Nachricht');
  await page.check(F + ' [name=kader][value="U14 LK"]'); ok(await text(los) === 'An 3 Adressen nachsenden' && /Neu davon: 3/.test(await text('.camp-verteiler')) && await page.isVisible('[data-camp-speichern]'), name + ': nur die 3 neuen Adressen ' + await text(los));
  await page.click(los); await page.click(los); await page.waitForFunction(() => /ausgeschrieben/.test(document.querySelector('#formCampAnlegen .meldung').textContent)); ok(zahl('campAusschreiben') === n + 1, name + ': nachgesendet');
  await page.click('[data-camp-offen]'); await page.waitForFunction(() => /Anmeldung geschlossen/.test(document.querySelector('#campAnlegen .tr-team-knopf').textContent)); ok(letzte('campSpeichern').offen === false, name + ': geschlossen');
  await page.click('[data-camp-offen]'); await page.waitForFunction(() => /Ausgeschrieben/.test(document.querySelector('#campAnlegen .tr-team-knopf').textContent)); ok(letzte('campSpeichern').offen === true, name + ': wieder offen');
  await page.screenshot({ path: `${OUT}/zzf-${name}-ausgeschrieben.png` });
  // Vorstand liest nur
  schreiben = false; await page.reload(); await page.waitForSelector('#campAnlegen .tr-team-knopf'); await page.click('#campAnlegen .tr-team-knopf'); ok(!(await page.$(F)) && /Bibione/.test(await text('#campAnlegen')), name + ': Vorstand sieht nur');
  // Startseite: Mitglied und Trainer:in
  hinweis = { titel: 'Camp 2027', plaetze: 40, frei: 33, bis: '2027-04-30', info: 'Di 06.07.2027 – Sa 10.07.2027 · Bibione', text: 'Hallo zusammen,\n<b>Meer</b>', trainer: ['Auer Michael'], betreut: false, vorbei: false, karten: [{ id: 'M1', vorname: 'Hannah', angemeldet: false }] };
  await page.evaluate(() => { localStorage.setItem('usce.ansicht', 'spieler'); location.hash = '#start'; }); await page.reload(); await page.waitForSelector('.camp-start');
  ok(/Anmeldung offen/.test(await text('.camp-start')) && /<b>Meer<\/b>/.test(await text('.camp-start')) && /Trainer:innen: Auer Michael/.test(await text('.camp-start')) && /Hannah anmelden/.test(await text('.camp-start')), name + ': Hinweis für Mitglieder'); await passt('Startseite');
  await (await page.$('.camp-start')).screenshot({ path: `${OUT}/zzf-${name}-mitglied.png` });
  hinweis = { ...hinweis, betreut: true, karten: [] }; await page.evaluate(() => localStorage.setItem('usce.ansicht', 'trainer')); await page.reload(); await page.waitForSelector('.camp-start');
  ok(/du bist als Trainer:in dabei/.test(await text('.camp-start')) && !(await page.$('.camp-start a')), name + ': Hinweis für Trainer:innen');
  ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch();
  await Promise.all([variante(browser, 'iphone', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'), variante(browser, 'klein', { ...devices['iPhone SE'] }, 'hell'), variante(browser, 'pc', { viewport: { width: 1280, height: 900 } }, 'dunkel')])
    .catch((e) => { console.error('FEHLER: ' + e.stack); process.exitCode = 1; });
  await browser.close(); srv.close();
})();
