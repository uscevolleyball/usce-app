// Aufruf: node tests/ui-zn.test.js . /tmp/shots [variante]  (0.9.57: Haupttrainer mit „Ersatz“; 2. Trainer und Assistenz antippen oder ziehen wie bei den Zu-/Absagen)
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
const LISTE = ['Aigner Alma', 'Bammer Philipp', 'Buchner Lisa', 'Eibl Iris', 'Huber Sepp', 'Ibertsberger Sebastian', 'Kassa Karl', 'Lang Lisa', 'Linh Nguyen', 'Scherholz Leni', 'Zöschg Jakob'], ASSIST = ['Buchner Lisa', 'Eibl Iris', 'Linh Nguyen'];
const KOPF = Object.fromEntries(LISTE.map((n, i) => [n, { k: (i + 1).toString(16).repeat(24).slice(0, 24), n: n.split(' ')[1] }]));
const FN = [{ funktion: 'Haupttrainer:in', name: ICH.name }, { funktion: '2. Trainer:in', name: 'Scherholz Leni' }, { funktion: 'Ersatz', name: 'Lang Lisa' }, { funktion: 'Assistent:in', name: 'Linh Nguyen' }];
let zweit, ass, gef, aufrufe;
const T = (id, n, x) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'U13', ort: 'VS Eugendorf', halle: 'VSE', haupt: ICH.name, status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt',
  trainer: FN, trainerKoepfe: KOPF, zweit, zweitGeplant: 'Scherholz Leni', gefuehrtVon: gef, assistenz: [], zusagen: { zu: [], ab: [] }, kannErsatz: true, kannZweit: true, kannErsatzEntfernen: !!gef, belegt: { 'Bammer Philipp': 'U18' } }, x || {});
const TERMINE = (a) => ({ ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], auswahl: { kader: [], coTrainings: false }, trainerListe: a.spieler ? undefined : LISTE, assistentenListe: ASSIST, ohneTraining: ['Kassa Karl'], trainerKoepfe: a.spieler ? undefined : KOPF,
  rueckblick: [T('alt', -1, { vergangen: true, assistenz: ass, kannAssistenz: true })], termine: [T('neu', 1), T('fremd', 2, { kannErsatz: false, kannZweit: false, haupt: 'Huber Sepp' })] });
(async () => {
  const nur = process.argv[4], browser = await chromium.launch();
  for (const [name, opt, thema] of [['iphone-dunkel', devices['iPhone 13'], 'dunkel'], ['iphone-hell', devices['iPhone 13'], 'hell'], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, 'dunkel'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']]) {
    if (nur && nur !== name) continue;
    zweit = ''; ass = []; gef = ''; aufrufe = [];
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
      { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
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
    ok(!(await page.isChecked('[data-zweit]')) && !(await page.isVisible('.tt-zweit')), name + ': 2. Trainer nicht voreingestellt');
    ok(!(await page.$('.tt-assistenz .tt-person')) && !!(await page.$('.tt-assistenz [title="Linh Nguyen"]')) && /Ab Trainingsbeginn/.test(text), name + ': vor Beginn nur die geplante Assistenz');
    ok(await page.evaluate(() => { const k = document.querySelector('.tt-haupt .koepfe').getBoundingClientRect(), b = document.querySelector('[data-tw=ersatz]').getBoundingClientRect(); return b.left >= k.right - 1 && b.top < k.bottom && b.bottom > k.top; }), name + ': „Ersatz“ neben dem Profilbild'); await bild('1-termin');
    // Ersatz
    await page.click('[data-tw=ersatz]'); const el = await page.$$eval('.tw-liste[data-rolle=ersatz] .tw-person', (l) => l.map((x) => x.querySelector('strong').textContent + '|' + ((x.querySelector('small:not(.tk-funktion)') || {}).textContent || '')));
    ok(el[0] === 'Lang Lisa|als Ersatz eingeplant' && el.length === 10 && el.includes('Bammer Philipp|leitet gleichzeitig U18') && !el.some((x) => /Ibertsberger/.test(x)), name + ': Ersatz-Liste, geplanter Ersatz zuerst ' + el.join(', ')); await page.click('.tw-person:has-text("Lang Lisa")'); await bild('2-ersatz');
    ok(!letzte('terminErsatz'), name + ': antippen allein speichert nicht'); await page.click('.tw-liste[data-rolle=ersatz] button[type=submit]'); await page.waitForSelector('.tkopf-vertreten');
    ok(letzte('terminErsatz').ersatz === 'Lang Lisa' && await page.$eval('.tkopf-ist', (e) => e.title) === 'Lang Lisa', name + ': Ersatz eingetragen'); await page.click('[data-ersatz-weg]'); await page.waitForSelector('.tkopf-vertreten', { state: 'detached' }); ok(!!letzte('ersatzEntfernen'), name + ': Ersatz entfernt');
    // 2. Trainer: Leiste mit allen Trainer:innen
    const Z = '.kw[data-rolle=zweit] ', A = '.kw[data-rolle=assistenz] ', zahl = (x) => aufrufe.filter((a) => a.aktion === x).length;
    const mitte = (w) => page.$eval(w + '.kw-frei', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.55)).then(() => page.waitForTimeout(150));
    const box = async (w, n) => (await page.$(`${w}.tt-person[data-name="${n}"]`)).boundingBox(), gewaehlt = (w) => page.$$eval(w + '.kw-drin .tt-person', (l) => l.map((x) => x.dataset.name).join());
    // echte Berührung (Chromium): Druck, Weg, Loslassen
    const cdp = await ctx.newCDPSession(page), finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), beruehrt = !!opt.hasTouch;
    const druck = (x, y) => (beruehrt ? finger('touchStart', x, y) : page.mouse.move(x, y).then(() => page.mouse.down())), hoch = () => (beruehrt ? finger('touchEnd') : page.mouse.up());
    const zieh = async (x1, y1, x2, y2, n = 8) => { for (let i = 1; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; await (beruehrt ? finger('touchMove', x, y) : page.mouse.move(x, y)); await page.waitForTimeout(16); } };
    const steht = () => page.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.getElementById('seite')).transform); const h = document.getElementById('wischHinweis'); return !m.e && !(h && h.classList.contains('an')); });
    await page.click('[data-zweit]'); ok(await page.isVisible(Z + '.kw-frei') && !(await page.$('.tt-zweit .kw-drin .tt-person')) && !(await page.isVisible(Z + '.kw-speichern')) && !zahl('zweitTrainer'), name + ': Haken zeigt die Leiste, niemand vorausgewählt');
    const zl = await page.$$eval(Z + '.kw-frei .tt-person', (l) => l.map((x) => x.dataset.name + '|' + ((x.querySelector('.tk-funktion') || {}).textContent || '')));
    ok(zl.join() === 'Scherholz Leni|geplant,Aigner Alma|,Bammer Philipp|zeitgleich,Huber Sepp|,Lang Lisa|,Zöschg Jakob|,Buchner Lisa|,Eibl Iris|,Linh Nguyen|', name + ': alle Trainer:innen wählbar, ohne mich und Kassier ' + zl.join(', '));
    await page.click(Z + '.kw-frei .tt-person[data-name="Bammer Philipp"]'); ok(await gewaehlt(Z) === 'Bammer Philipp' && /Achtung: Philipp leitet zur selben Zeit U18/.test(await page.textContent(Z + '.kw-achtung')) && /^Philipp eintragen$/.test((await page.textContent(Z + '.kw-speichern')).trim()) && !zahl('zweitTrainer'), name + ': zeitgleich mit Hinweis, noch nicht gespeichert');
    await page.evaluate(() => termineNeuZeichnen()); await page.waitForTimeout(150); ok(await page.isChecked('[data-zweit]') && await gewaehlt(Z) === 'Bammer Philipp', name + ': Auswahl bleibt beim Auffrischen');
    // antippen: anderes Bild ersetzt beim 2. Trainer das erste, nochmals antippen legt zurück
    ok(!(await page.$(Z + '.kw-frei [data-name="Bammer Philipp"]')), name + ': Gewählter steht nicht mehr in der Auswahl');
    await page.click(Z + '.kw-drin .tt-person'); ok(await gewaehlt(Z) === '' && await page.$$eval(Z + '.kw-frei .tt-person', (l) => l[2].dataset.name) === 'Bammer Philipp' && !(await page.isVisible(Z + '.kw-speichern')), name + ': nochmals antippen legt ihn an seinen Platz zurück');
    await page.click(Z + '.tt-person[data-name="Bammer Philipp"]'); await page.click(Z + '.tt-person[data-name="Aigner Alma"]'); ok(await gewaehlt(Z) === 'Aigner Alma', name + ': nur eine Person beim 2. Trainer');
    await page.waitForTimeout(450); await page.click(Z + '.kw-speichern'); await page.waitForFunction(() => { const k = document.querySelector('.kw[data-rolle=zweit] .kw-drin .tt-person'); return k && !k.classList.contains('tt-neu'); }); ok(letzte('zweitTrainer').name === 'Aigner Alma' && zahl('zweitTrainer') === 1, name + ': 2. Trainer eingetragen');
    await page.click('[data-zweit]'); ok(await page.isVisible('.tt-frage') && zahl('zweitTrainer') === 1, name + ': Haken weg fragt nach'); await page.click('[data-zweit-bleibt]'); ok(await page.isChecked('[data-zweit]') && !(await page.isVisible('.tt-frage')), name + ': Behalten');
    await page.click('[data-zweit]'); await page.click('[data-zweit-weg]'); await page.waitForFunction(() => { const z = document.querySelector('.tt-zweit'); return z && z.hidden; }); ok(letzte('zweitTrainer').name === '', name + ': 2. Trainer entfernt, Zeile weg');
    // Assistenz: nur die drei, mehrere auf einmal
    await offen('alt'); const fr = await page.$$eval(A + '.kw-frei .tt-person', (l) => l.map((x) => x.dataset.name)); ok(fr.join() === 'Linh Nguyen,Buchner Lisa,Eibl Iris' && !(await page.$(A + '.kw-drin .tt-person')), name + ': nur die drei Assistentinnen, geplante zuerst'); ok(!/hierher/.test(await page.textContent(A)) && (await page.$eval(A + '.kw-drin', (e) => e.textContent.trim() === '' && e.offsetHeight >= 80)), name + ': oben ein leeres Feld'); await bild('4-assistenz');
    await mitte(A); { const q = await box(A, 'Linh Nguyen'), z = await (await page.$(A + '.tt-zone')).boundingBox();
      await druck(q.x + 28, q.y + 28); await page.waitForTimeout(400); await zieh(q.x + 28, q.y + 28, z.x + 90, z.y + 36); await page.waitForTimeout(80);
      ok(await page.$eval('.um-geist .ava', (e, p) => { const q = e.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - p[0]) < 12 && Math.abs(q.top + q.height / 2 - p[1]) < 16; }, [z.x + 90, z.y + 36]) && !!(await page.$('.kw-drin.um-ziel')), name + ': Bild hängt am Finger, Feld leuchtet'); ok(await steht(), name + ': Seite bleibt beim Ziehen stehen'); await page.screenshot({ path: `${OUT}/zn-${name}-5-ziehen.png` }); await hoch(); await page.waitForTimeout(80);
      ok(await gewaehlt(A) === 'Linh Nguyen' && !(await page.$('.um-geist')) && !zahl('assistenz'), name + ': ins Feld gezogen'); }
    // seitlich ziehen (Bastis Bild 17:58): kein Blättern zum nächsten Reiter; danach vom Feld zurück in die Auswahl
    await page.waitForTimeout(300); { const b = await box(A, 'Buchner Lisa'), bx = b.x + 28, by = b.y + 28; await druck(bx, by); await page.waitForTimeout(400); await zieh(bx, by, 12, by); ok(await steht(), name + ': seitlich ziehen blättert nicht'); await hoch(); await page.waitForTimeout(80); ok(await gewaehlt(A) === 'Linh Nguyen' && await page.evaluate(() => location.hash) === '#termine/alt', name + ': in der Auswahl losgelassen ändert nichts'); }
    await page.waitForTimeout(300); { const b = await box(A, 'Linh Nguyen'), f = await (await page.$(A + '.kw-frei')).boundingBox(); await druck(b.x + 28, b.y + 28); await page.waitForTimeout(400); await zieh(b.x + 28, b.y + 28, f.x + 150, f.y + 40); await hoch(); await page.waitForTimeout(80); ok(await gewaehlt(A) === '', name + ': zurück in die Auswahl gezogen'); await page.waitForTimeout(300); await page.click(A + '.tt-person[data-name="Linh Nguyen"]'); ok(await gewaehlt(A) === 'Linh Nguyen', name + ': antippen wandert hoch'); }
    if (beruehrt) {   // zweiter Finger mitten im Blättern: Seite darf nicht verschoben stehen bleiben
      const z = await page.$eval(A + '.kw-speichern + .hinweis', (e) => { window.scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.55); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }), pkt = (l) => l.map(([x, y], id) => ({ x, y, id })), t = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pkt(l) });
      await t('touchStart', [z]); for (let i = 1; i < 7; i++) { await t('touchMove', [[z[0] - i * 12, z[1]]]); await page.waitForTimeout(16); } const verschoben = !(await steht());
      const ende = [z[0] - 72, z[1]]; await t('touchStart', [ende, [z[0], z[1] - 40]]); await t('touchEnd', []); await page.waitForTimeout(400); ok(verschoben && await steht() && await page.evaluate(() => location.hash) === '#termine/alt', name + ': zweiter Finger beim Blättern – Seite springt zurück'); await mitte(A); }
    await page.waitForTimeout(450); { const b = await box(A, 'Eibl Iris'); await druck(b.x + 28, b.y + 28); await page.waitForTimeout(400); await zieh(b.x + 28, b.y + 28, b.x + 28, b.y + 190); await hoch(); await page.waitForTimeout(80); ok(await gewaehlt(A) === 'Linh Nguyen', name + ': daneben losgelassen ändert nichts'); }
    if (beruehrt) { const b = await box(A, 'Eibl Iris'), v = await page.evaluate(() => scrollY); await finger('touchStart', b.x + 28, b.y + 28); await zieh(b.x + 28, b.y + 28, b.x + 30, b.y - 90); await hoch(); await page.waitForTimeout(250); ok(await page.evaluate(() => scrollY) > v && await gewaehlt(A) === 'Linh Nguyen', name + ': schnelles Wischen nach oben scrollt die Seite'); await mitte(A); }
    await page.waitForTimeout(450); await page.click(A + '.kw-frei .tt-person[data-name="Buchner Lisa"]'); await page.click(A + '.kw-frei .tt-person[data-name="Eibl Iris"]'); ok(await page.$$eval(A + '.kw-drin .tt-person[aria-pressed=true]', (l) => l.length) === 3 && /^Linh|Nguyen/.test((await page.textContent(A + '.kw-speichern')).trim()), name + ': alle drei gewählt: ' + (await page.textContent(A + '.kw-speichern')).trim()); await bild('6-drei');
    await page.click(A + '.kw-speichern'); await page.waitForFunction(() => document.querySelectorAll('.kw-drin .tt-person:not(.tt-neu)').length === 3); ok(letzte('assistenz').namen.join() === 'Linh Nguyen,Buchner Lisa,Eibl Iris' && zahl('assistenz') === 1, name + ': in einem Schritt gespeichert');
    await page.click(A + '.kw-drin .tt-person[data-name="Buchner Lisa"]'); ok(/^Lisa entfernen$/.test((await page.textContent(A + '.kw-speichern')).trim()) && zahl('assistenz') === 1, name + ': oben antippen nimmt wieder heraus'); await page.click(A + '.kw-speichern'); await page.waitForFunction(() => document.querySelectorAll('.kw-drin .tt-person:not(.tt-neu)').length === 2); ok(letzte('assistenz').namen.length === 2, name + ': Entfernen gespeichert');
    // Fremdes Training: nur ansehen
    await offen('fremd'); ok(!(await page.$('.tt button, .tt input')), name + ': fremdes Training nur ansehen');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), name + ': nicht zu breit'); ok(!fehler.length, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
