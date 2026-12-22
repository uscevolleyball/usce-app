// Aufruf: node tests/ui-zn.test.js . /tmp/shots [variante]  (0.9.53: Haupttrainer mit „Ersatz“, 2. Trainer, Assistenz zum Hineinziehen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8811;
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
const ICH = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: [], hatTrainerdatei: true, mitgliedsId: 'M0001', wer: 'kind' };
const LISTE = ['Aigner Alma', 'Bammer Philipp', 'Huber Sepp', 'Ibertsberger Sebastian', 'Lang Lisa', 'Linh Nguyen', 'Scherholz Leni', 'Zöschg Jakob'];
const KOPF = Object.fromEntries(LISTE.map((n, i) => [n, { k: String(i + 1).repeat(24).slice(0, 24), n: n.split(' ')[1] }]));
const FN = [{ funktion: 'Haupttrainer:in', name: ICH.name }, { funktion: '2. Trainer:in', name: 'Scherholz Leni' }, { funktion: 'Ersatz', name: 'Lang Lisa' }, { funktion: 'Assistent:in', name: 'Linh Nguyen' }];
let zweit, ass, gef, aufrufe;
const T = (id, n, x) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'U13', ort: 'VS Eugendorf', halle: 'VSE', haupt: ICH.name, status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt',
  trainer: FN, trainerKoepfe: KOPF, zweit, gefuehrtVon: gef, assistenz: [], zusagen: { zu: [], ab: [] }, kannErsatz: true, kannZweit: true, kannErsatzEntfernen: !!gef, belegt: { 'Bammer Philipp': 'U18' } }, x || {});
const TERMINE = (a) => ({ ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], auswahl: { kader: [], coTrainings: false }, trainerListe: a.spieler ? undefined : LISTE, trainerKoepfe: a.spieler ? undefined : KOPF,
  rueckblick: [T('alt', -1, { vergangen: true, assistenz: ass, kannAssistenz: true })], termine: [T('neu', 1), T('fremd', 2, { kannErsatz: false, kannZweit: false, haupt: 'Huber Sepp' })] });
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [name, opt, thema] of [['iphone-dunkel', devices['iPhone 13'], 'dunkel'], ['iphone-hell', devices['iPhone 13'], 'hell'], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, 'dunkel'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']]) {
    if (nur && nur !== name) continue;
    zweit = 'Scherholz Leni'; ass = []; gef = ''; aufrufe = [];
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
      { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
    const page = await ctx.newPage(), fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a);
      if (a.aktion === 'zweitTrainer') zweit = a.name; if (a.aktion === 'assistenz') ass = a.namen; if (a.aktion === 'terminErsatz') gef = a.ersatz; if (a.aktion === 'ersatzEntfernen') gef = '';
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(a.aktion === 'ich' ? { ok: true, benutzer: ICH } : a.aktion === 'termine' ? TERMINE(a) : { ok: true, text: 'Gespeichert: ' + a.aktion, news: [], personen: [], liste: [], bilder: {}, chat: [], fahrten: [] }) });
    });
    const letzte = (x) => aufrufe.filter((a) => a.aktion === x).pop();
    const offen = async (id) => { await page.evaluate((h) => { location.hash = '#termine/' + h; }, id); await page.waitForSelector('.tt'); await page.waitForTimeout(250); };
    const bild = async (n) => { await page.$eval('.tt', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 190)); await page.waitForTimeout(120); await page.screenshot({ path: `${OUT}/zn-${name}-${n}.png` }); };
    await page.goto(URL0 + '#termine/neu'); await page.waitForSelector('[data-tw=ersatz]');
    const text = await page.textContent('.tt');
    ok(/Haupttrainer/.test(text) && !/Trainer:innen/.test(text) && /2\. Trainer/.test(text) && /Assistenz/.test(text), name + ': Haupttrainer, 2. Trainer, Assistenz');
    ok(await page.$eval('[data-zweit]', (c) => c.checked) && await page.$eval('.tt-zweit [title]', (e) => e.title) === 'Scherholz Leni', name + ': 2. Trainer laut Plan angehakt');
    ok(!(await page.$('.tt-frei')) && !!(await page.$('.tt-assistenz [title="Linh Nguyen"]')) && /Ab Trainingsbeginn/.test(text), name + ': vor Beginn nur die geplante Assistenz');
    ok(await page.evaluate(() => { const k = document.querySelector('.tt-haupt .koepfe').getBoundingClientRect(), b = document.querySelector('[data-tw=ersatz]').getBoundingClientRect(); return b.left >= k.right - 1 && b.top < k.bottom && b.bottom > k.top; }), name + ': „Ersatz“ neben dem Profilbild'); await bild('1-termin');
    // Ersatz
    await page.click('[data-tw=ersatz]'); const el = await page.$$eval('.tw-liste[data-rolle=ersatz] .tw-person', (l) => l.map((x) => x.querySelector('strong').textContent + '|' + ((x.querySelector('small:not(.tk-funktion)') || {}).textContent || '')));
    ok(el[0] === 'Lang Lisa|als Ersatz eingeplant' && el.length === 7 && el.includes('Bammer Philipp|leitet gleichzeitig U18') && !el.some((x) => /Ibertsberger/.test(x)), name + ': Ersatz-Liste, geplanter Ersatz zuerst ' + el.join(', ')); await page.click('.tw-person:has-text("Lang Lisa")'); await bild('2-ersatz');
    ok(!letzte('terminErsatz'), name + ': antippen allein speichert nicht'); await page.click('.tw-liste[data-rolle=ersatz] button[type=submit]'); await page.waitForSelector('.tkopf-vertreten');
    ok(letzte('terminErsatz').ersatz === 'Lang Lisa' && await page.$eval('.tkopf-ist', (e) => e.title) === 'Lang Lisa', name + ': Ersatz eingetragen'); await page.click('[data-ersatz-weg]'); await page.waitForSelector('.tkopf-vertreten', { state: 'detached' }); ok(!!letzte('ersatzEntfernen'), name + ': Ersatz entfernt');
    // 2. Trainer
    await page.click('[data-zweit]'); ok(await page.isVisible('.tt-frage') && !letzte('zweitTrainer'), name + ': Haken weg fragt nach'); await page.click('[data-zweit-bleibt]'); ok(await page.isChecked('[data-zweit]') && !(await page.isVisible('.tt-frage')), name + ': Behalten');
    await page.click('[data-zweit]'); await page.click('[data-zweit-weg]'); await page.waitForFunction(() => { const z = document.querySelector('.tt-zweit'); return z && z.hidden; }); ok(letzte('zweitTrainer').name === '', name + ': 2. Trainer entfernt, Zeile weg');
    await page.click('[data-zweit]'); ok(/Hinzufügen/.test(await page.textContent('.tt-zweit')) && await page.isVisible('.tt-zweit'), name + ': Haken zeigt Zeile mit „Hinzufügen“');
    await page.evaluate(() => termineNeuZeichnen()); await page.waitForTimeout(150); ok(await page.isVisible('.tt-zweit') && await page.isChecked('[data-zweit]'), name + ': Zeile bleibt beim Auffrischen');
    await page.click('[data-tw=zweit]'); const zl = await page.$$eval('.tw-liste[data-rolle=zweit] strong', (l) => l.map((x) => x.textContent));
    ok(zl.length === 6 && !zl.includes(ICH.name) && !zl.includes('Bammer Philipp') && zl.includes('Scherholz Leni'), name + ': 2. Trainer ohne mich und ohne Belegte ' + zl.join(', ')); await page.click('.tw-liste[data-rolle=zweit] .tw-person:has-text("Zöschg Jakob")'); await bild('3-zweit');
    await page.click('.tw-liste[data-rolle=zweit] button[type=submit]'); await page.waitForSelector('.tt-zweit [title="Zöschg Jakob"]'); ok(letzte('zweitTrainer').name === 'Zöschg Jakob', name + ': 2. Trainer eingetragen');
    // Assistenz ziehen
    await offen('alt'); const fr = await page.$$eval('.tt-frei', (l) => l.map((x) => x.dataset.name)); ok(fr[0] === 'Linh Nguyen' && !fr.includes('Bammer Philipp') && !fr.includes('Zöschg Jakob') && !fr.includes(ICH.name), name + ': verfügbare Köpfe, geplante zuerst ' + fr.join(', ')); await bild('4-assistenz');
    const mitte = () => page.$eval('.tt-auswahl', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.55)); await mitte(); await page.waitForTimeout(150);
    const q = await (await page.$('.tt-frei[data-name="Linh Nguyen"]')).boundingBox(), z = await (await page.$('.tt-zone')).boundingBox();
    await page.mouse.move(q.x + 20, q.y + 20); await page.mouse.down(); await page.waitForTimeout(360); await page.mouse.move(z.x + 60, z.y + 30, { steps: 6 }); await page.waitForTimeout(80);
    ok(!!(await page.$('.um-geist')) && !!(await page.$('.tt-zone.um-ziel')), name + ': Bild hängt am Finger, Ablage leuchtet'); await page.screenshot({ path: `${OUT}/zn-${name}-5-ziehen.png` }); await page.mouse.up();
    await page.waitForSelector('.tt-mit[data-name="Linh Nguyen"]'); ok(letzte('assistenz').namen.join() === 'Linh Nguyen' && aufrufe.filter((a) => a.aktion === 'assistenz').length === 1, name + ': Assistenz per Ziehen eingetragen');
    await page.waitForTimeout(300); await mitte(); await page.waitForTimeout(150);
    { const b = await (await page.$('.tt-frei')).boundingBox(); await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down(); await page.waitForTimeout(360); await page.mouse.move(b.x + 20, 700, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150); ok(aufrufe.filter((a) => a.aktion === 'assistenz').length === 1, name + ': daneben losgelassen ändert nichts'); }
    await page.waitForTimeout(650); await page.click('.tt-frei'); await page.waitForFunction(() => document.querySelectorAll('.tt-mit').length === 2); ok(letzte('assistenz').namen.length === 2 && !(await page.$('.tt-frei')), name + ': antippen geht auch, bei 2 ist Schluss'); await bild('6-zwei');
    await page.click('.tt-weg'); await page.waitForFunction(() => document.querySelectorAll('.tt-mit').length === 1); ok(letzte('assistenz').namen.length === 1, name + ': ✕ entfernt');
    // Fremdes Training: nur ansehen
    await offen('fremd'); ok(!(await page.$('.tt button, .tt input')), name + ': fremdes Training nur ansehen');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), name + ': nicht zu breit'); ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
