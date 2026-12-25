// Aufruf: node tests/ui-zo.test.js . /tmp/shots  (0.9.55: Änderungen stehen sofort da, gespeichert wird im Hintergrund – mit langsamem Server)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8812;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const ICH = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['admin', 'obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const LISTE = ['Aigner Alma', 'Bammer Philipp', 'Ibertsberger Sebastian', 'Lang Lisa'];
const SCHREIBEN = 2500, LESEN = 1500;   // so lange braucht der nachgebaute Server
let zweit = '', gef = '', antwort = 'zu', eintraege, ablehnen = '', aufrufe = [];
const TERMINE = () => ({ ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], auswahl: { kader: [], coTrainings: false }, trainerListe: LISTE, assistentenListe: [], ohneTraining: [], trainerKoepfe: {}, rueckblick: [],
  termine: [{ id: 'neu', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'U13', ort: 'VS', halle: 'VSE', haupt: ICH.name, status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: [{ funktion: 'Haupttrainer:in', name: ICH.name }], trainerKoepfe: {},
    zweit, zweitGeplant: '', gefuehrtVon: gef, assistenz: [], kannErsatz: true, kannZweit: true, kannErsatzEntfernen: !!gef, belegt: {}, kannUmtragen: true,
    zusagen: { zu: ['Berger Anna'], ab: ['Iller Ida'], abText: ['Iller Ida (Krank)'], koepfe: [{ k: 'a'.repeat(24), n: 'Anna', a: antwort }, { k: 'b'.repeat(24), n: 'Ida', a: 'ab' }] } }] });
const FIN = () => ({ ok: true, stand: new Date().toISOString(), hinweis: '', kannDirekt: true, kannBeantragen: true, budget: {}, prae: [], gruppen: [{ gruppe: 'Sponsoren', text: '', monate: [], summe: { sollEin: 0, sollAus: 0, istEin: eintraege.reduce((s, x) => s + x.ein, 0), istAus: 0 },
  form: { bezeichnung: 'Firma', ein: true, aus: true, notiz: true, felder: [{ i: 2, name: 'Art', typ: 'wahl', optionen: ['dauerhaft', 'einmalig'] }] }, buchungen: eintraege, eintragen: true }] });
const E = (zeile, bez, ein) => ({ zeile, pruef: 'p' + zeile, roh: {}, datum: '2026-10-05', bez, ein, aus: 0, notiz: '', beleg: '', extras: [] });
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
    { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': 'dunkel' });
  const page = await ctx.newPage(), fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, async (r) => {
    const a = JSON.parse(r.request().postData()), schreibt = /^(zweitTrainer|terminErsatz|ersatzEntfernen|zusageSetzen|kassaBuchung.*)$/.test(a.aktion); aufrufe.push(a);
    const senden = (d) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(d) }).catch(() => {});
    if (schreibt) {
      await warte(SCHREIBEN);
      if (ablehnen === a.aktion) return senden({ ok: false, fehler: 'STATUS', text: 'Abgelehnt vom Server.' });
      if (a.aktion === 'zweitTrainer') zweit = a.name; if (a.aktion === 'terminErsatz') gef = a.ersatz; if (a.aktion === 'ersatzEntfernen') gef = ''; if (a.aktion === 'zusageSetzen') antwort = a.antwort;
      if (a.aktion === 'kassaBuchung') eintraege = eintraege.concat(E(102, a.bezeichnung, Number(a.betrag)));
      if (a.aktion === 'kassaBuchungLoeschen') eintraege = eintraege.filter((x) => x.zeile !== a.zeile);
      if (a.aktion === 'kassaBuchungAendern') eintraege = eintraege.map((x) => (x.zeile === a.zeile ? E(a.zeile, a.bezeichnung, Number(a.ein)) : x));
      return senden({ ok: true, text: 'Gespeichert: ' + a.aktion });
    }
    if (a.aktion === 'termine' || a.aktion === 'finanzen') { const d = a.aktion === 'termine' ? TERMINE() : FIN(); await warte(LESEN); return senden(d); }
    senden(a.aktion === 'ich' ? { ok: true, benutzer: ICH } : { ok: true, text: '', news: [], personen: [], liste: [], bilder: {}, chat: [], fahrten: [], termine: [], spieltage: [], events: [], live: [] });
  });
  const zahl = (x) => aufrufe.filter((a) => a.aktion === x).length;
  const dauer = async (tun, da) => { const t0 = Date.now(); await tun(); await page.waitForFunction(da, null, { timeout: 15000 }); return Date.now() - t0; };
  const nieLeer = () => page.evaluate(() => { window.leer = 0; window.waechter = setInterval(() => { if (/Wird geladen/.test((document.querySelector('#termineInhalt') || document.querySelector('#finKopf') || { textContent: '' }).textContent)) window.leer++; }, 40); });
  const wurdeLeer = () => page.evaluate(() => { clearInterval(window.waechter); return window.leer; });
  eintraege = [E(100, 'Raiffeisenbank', 1000), E(101, 'Bäcker', 50)];

  // ── Trainer:in ──
  await page.goto(URL0 + '#termine/neu'); await page.waitForSelector('[data-zweit]'); await page.waitForSelector('#formChat'); await nieLeer();
  await page.fill('#formChat [name=text]', 'angefangen');
  await page.click('[data-zweit]'); await page.click('.kw[data-rolle=zweit] .kw-frei .tt-person[data-name="Lang Lisa"]');
  let ms = await dauer(() => page.click('.kw[data-rolle=zweit] .kw-speichern'), () => { const k = document.querySelector('.tt-zweit .kw-drin .tt-person'); return k && !k.classList.contains('tt-neu'); });
  ok(ms < 700, `2. Trainer steht nach ${ms} ms da (Server braucht ${SCHREIBEN + LESEN} ms)`);
  ok(/Wird gespeichert/.test(await page.textContent('.tt-meldung')), 'Hinweis „Wird gespeichert“');
  await page.waitForFunction(() => /Gespeichert: zweitTrainer/.test(document.querySelector('.tt-meldung').textContent)); await warte(LESEN + 500);
  ok(await page.$eval('.tt-zweit .kw-drin .tt-person', (e) => e.dataset.name) === 'Lang Lisa' && /Gespeichert/.test(await page.textContent('.tt-meldung')), 'nach dem Auffrischen unverändert, Meldung bleibt');
  ok(await page.inputValue('#formChat [name=text]') === 'angefangen', 'angefangene Chat-Nachricht bleibt stehen');
  // zwei Änderungen direkt hintereinander: beide werden gespeichert, der Reihe nach
  await page.click('[data-tw=ersatz]'); await page.click('.tw-person:has-text("Aigner Alma")');
  ms = await dauer(() => page.click('.tw-liste[data-rolle=ersatz] button[type=submit]'), () => !!document.querySelector('.tkopf-vertreten')); ok(ms < 700, `Ersatz steht nach ${ms} ms da`);
  ms = await dauer(() => page.click('[data-ersatz-weg]'), () => !document.querySelector('.tkopf-vertreten')); ok(ms < 700, `Ersatz ist nach ${ms} ms weg`);
  await page.waitForFunction(() => /ersatzEntfernen/.test(document.querySelector('.tt-meldung').textContent)); ok(zahl('terminErsatz') === 1 && zahl('ersatzEntfernen') === 1 && gef === '', 'beide Änderungen nacheinander gespeichert');
  // Ablehnung: alter Stand kommt zurück
  await warte(LESEN + 400); ablehnen = 'zweitTrainer'; await page.click('[data-zweit]'); await page.click('[data-zweit-weg]'); ok(!(await page.$('.tt-zweit .kw-drin .tt-person')), 'Entfernen sofort sichtbar');
  await page.waitForFunction(() => /Abgelehnt/.test(document.querySelector('.tt-meldung').textContent)); ok(await page.$eval('.tt-zweit .kw-drin .tt-person', (e) => e.dataset.name) === 'Lang Lisa' && await page.$eval('.tt-meldung', (e) => e.classList.contains('fehler')), 'abgelehnt: vorheriger Stand und Fehlertext'); ablehnen = '';
  await warte(LESEN + 400);
  // ── Zusage → Absage ──
  const umtragen = async (a) => { await page.evaluate((x) => { const t = alleTermine(letzteTermine.r)[0]; umtragenFragen(t, 'a'.repeat(24), x, (p, w, g) => terminSpeichern(t, 'um', () => { p.a = w; delete t.zusagen.abText; }, 'zusageSetzen', { k: p.k, antwort: w, grund: g })); }, a); await page.waitForSelector('.um-dialog[open]'); };
  await umtragen('ab'); ms = await dauer(() => page.click('.um-dialog [type=submit]'), () => /2 Absagen/.test(document.querySelector('[data-zone=ab]').textContent) && !document.querySelector('.um-dialog')); ok(ms < 700, `Absage steht nach ${ms} ms da`);
  // weiterblättern, während gespeichert wird
  await page.evaluate(() => { location.hash = '#start'; }); await page.waitForSelector('.kurz-meldung', { timeout: 6000 }); ok(/zusageSetzen/.test(await page.textContent('.kurz-meldung')) && antwort === 'ab', 'beim Weiterblättern trotzdem gespeichert, Meldung unten');
  await page.screenshot({ path: `${OUT}/zo-meldung.png` });
  await page.evaluate(() => { location.hash = '#termine/neu'; }); await page.waitForFunction(() => /2 Absagen/.test((document.querySelector('[data-zone=ab]') || {}).textContent)); ok(true, 'neuer Stand beim Zurückkommen');

  // ── Finanzen ──
  await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann'); location.hash = '#fin-sponsoren'; }); await page.reload(); await page.waitForSelector('.fin-eintrag'); await nieLeer();
  const gruppenVorher = zahl('kassaGruppen');
  ms = await dauer(() => page.click('[data-fin-neu]'), () => !!document.querySelector('#formAntrag')); ok(ms < 500 && zahl('kassaGruppen') === gruppenVorher, `Formular nach ${ms} ms offen, ohne Anfrage`);
  await page.click('[data-art=einnahme]'); await page.fill('[name=betrag]', '200'); await page.fill('#formAntrag [name=bezeichnung]', 'Neue Firma');
  ms = await dauer(() => page.click('#formAntrag [type=submit]'), () => /Neue Firma/.test(document.querySelector('.fin-gruppe').textContent) && !document.querySelector('.fin-dialog[open]')); ok(ms < 700, `neuer Eintrag steht nach ${ms} ms da`);
  ok(/1\.250/.test(await page.textContent('#finKopf')) && /wird gespeichert/.test(await page.textContent('.fin-gruppe')), 'Summe rechnet gleich mit'); await page.screenshot({ path: `${OUT}/zo-fin.png` });
  await page.waitForFunction(() => { const x = [...document.querySelectorAll('.fin-eintrag')].find((e) => /Neue Firma/.test(e.textContent)); return x && x.querySelector('[data-fin-weg]'); }, null, { timeout: 9000 }); ok(!(await page.$('.fin-dialog')) && (await page.$$('.fin-eintrag')).length === 3, 'danach mit Bearbeiten/Löschen, nur einmal in der Liste');
  const loeschen = async (n) => { const e = page.locator('.fin-eintrag', { hasText: n }); if (!(await e.evaluate((d) => d.open))) await e.locator('summary').click(); await e.locator('[data-fin-weg]').click(); return e; };
  let e = await loeschen('Bäcker'); ms = await dauer(() => e.locator('[data-fin-weg]').click(), () => !/Bäcker/.test(document.querySelector('.fin-gruppe').textContent)); ok(ms < 700, `Eintrag ist nach ${ms} ms gelöscht`);
  await warte(SCHREIBEN + LESEN + 600); ok(eintraege.length === 2 && (await page.$$('.fin-eintrag')).length === 2, 'im Sheet gelöscht');
  ablehnen = 'kassaBuchungLoeschen'; e = await loeschen('Neue Firma'); await e.locator('[data-fin-weg]').click(); await page.waitForSelector('.kurz-meldung.fehler', { timeout: 6000 }); ok(/Neue Firma/.test(await page.textContent('.fin-gruppe')), 'Löschen abgelehnt: Eintrag ist wieder da'); await warte(LESEN + 400);
  ablehnen = 'kassaBuchung'; await page.click('[data-fin-neu]'); await page.fill('[name=betrag]', '7'); await page.fill('#formAntrag [name=bezeichnung]', 'Klappt nicht'); await page.click('#formAntrag [type=submit]'); ok(!(await page.isVisible('.fin-dialog')), 'Fenster sofort zu');
  await page.waitForSelector('.fin-dialog[open]', { timeout: 6000 }); ok(await page.inputValue('#formAntrag [name=bezeichnung]') === 'Klappt nicht' && /Abgelehnt/.test(await page.textContent('#formAntrag .meldung')) && !/Klappt nicht/.test(await page.textContent('.fin-gruppe')), 'abgelehnt: Fenster samt Eingaben wieder da'); ablehnen = ''; await page.click('.fin-dialog [data-zu]'); ok(!(await page.$('.fin-dialog')), 'Fenster schließbar');
  await warte(LESEN + 400); e = page.locator('.fin-eintrag', { hasText: 'Raiffeisenbank' }); if (!(await e.evaluate((d) => d.open))) await e.locator('summary').click(); await e.locator('[data-fin-aendern]').click(); await page.fill('#formFinAendern [name=bezeichnung]', 'Raika');
  ms = await dauer(() => page.click('#formFinAendern [type=submit]'), () => /Raika/.test(document.querySelector('.fin-gruppe').textContent)); ok(ms < 700, `Änderung steht nach ${ms} ms da`);
  await warte(SCHREIBEN + LESEN + 600); ok(eintraege.some((x) => x.bez === 'Raika'), 'Änderung gespeichert'); ok(await wurdeLeer() === 0, 'Seite wurde nie durch „Wird geladen“ ersetzt');
  // ── Vorrat: ein Finanz-Eintrag löst kein Neuladen aller Reiter aus ──
  await page.evaluate(() => { VORRAT.clear(); ['termine', 'spieltage', 'finanzen', 'kassa', 'buffet'].forEach((a) => VORRAT.set(a, { zeit: Date.now(), aktion: a, antwort: Promise.resolve({ ok: true }) })); vorratLeeren('kassaBuchung'); });
  ok(await page.evaluate(() => [...VORRAT.keys()].join()) === 'termine,spieltage,buffet', 'nach einem Finanz-Eintrag bleiben die anderen Reiter geladen');
  await page.evaluate(() => vorratLeeren('mitgliedSpeichern')); ok(await page.evaluate(() => VORRAT.size) === 0, 'andere Änderungen leeren weiterhin alles');
  ok(!fehler.length, 'keine JS-Fehler ' + fehler.join(' | '));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
