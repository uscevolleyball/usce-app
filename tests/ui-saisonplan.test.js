// Aufruf: node tests/ui-saisonplan.test.js . /tmp/shots  (0.9.131: Wochenplaner im Querformat, Zwischenlager, neue Saison, Hallen-Knöpfe im Kalender). Alle Namen sind erfunden.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.'), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8880;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const TR = ['Auer Paula', 'Bauer Emil', 'Fuchs Lena', 'Gruber Tom', 'Huber Nina', 'Koller Max', 'Leitner Eva', 'Maier Jan'];
const W = [['Minivolleys', 'Montag', '15:00', '16:00', 'VSE', 0, '#c0392b'], ['U14 LK', 'Montag', '17:00', '19:00', 'MSE', 1, '#2471a3'], ['1LLD', 'Montag', '19:00', '21:30', 'MSE', 2, '#7d3c98'], ['Anfänger', 'Dienstag', '16:00', '17:30', 'VSE', 3, '#d35400'], ['U16', 'Dienstag', '17:30', '19:30', 'VSE', 4, '#1e8449'], ['Kleinfeld', 'Dienstag', '17:00', '18:30', 'VSK', 5, '#b7950b'],
  ['Mixedliga', 'Mittwoch', '20:00', '22:00', 'VSK', 6, '#546e7a'], ['U18', 'Mittwoch', '17:30', '19:30', 'VSE', 7, '#117a65'], ['Hobby Mixed', 'Donnerstag', '19:30', '21:30', 'VSE', 6, '#5d6d7e'], ['Hobby Kids', 'Donnerstag', '15:00', '16:30', 'VSE', 0, '#a04000'], ['2LLD', 'Donnerstag', '18:00', '20:00', 'MSE', 2, '#884ea0'], ['U20', 'Freitag', '17:00', '19:00', 'VSE', 4, '#148f77'],
  ['3LLD', 'Freitag', '19:00', '21:00', 'VSE', 3, '#76448a'], ['Hobby Kraiwiesen', 'Freitag', '19:00', '21:00', 'VSK', 6, '#607d8b'], ['1LL Mixed', 'Samstag', '14:00', '16:00', 'MSE', 6, '#455a64']];
const plan = () => ({ ok: true, darf: true, saison: { jahr: 2027, kurz: '27/28', lang: '2027/28', vor: '26/27', woche: '2027-09-13' }, stand: new Date().toISOString(),
  bloecke: W.map((w, i) => ({ id: 'b000' + i.toString(36), art: 'Training', training: w[0], kader: w[0], tag: w[1], beginn: w[2], ende: w[3], halle: w[4], haupt: TR[w[5]], zweit: '', ersatz: '', assi1: '', assi2: '', farbe: w[6], minuten: 90, satz: /Mixed|Hobby Kr/.test(w[0]) ? '0' : '30' })),
  gespeichert: false, trainer: TR.map((name, i) => ({ name, aktiv: i !== 7, rolle: 'Übungsleiter', an: i !== 7, neu: i % 2 ? 'Übungsleiter' : 'Instruktor', datei: true })), rollen: ['Assistent', 'Gruppenleiter', 'Übungsleiter', 'Urgestein', 'Instruktor', 'Trainer'],
  trainerAm: '', hallen: [{ halle: 'VSE', name: 'VS Eugendorf' }, { halle: 'MSE', name: 'MS Eugendorf' }, { halle: 'VSK', name: 'VS Kraiwiesen' }], fertig: null, wechsel: null, mitglieder: [{ v: 'Mia', n: 'Neuhofer', e: 'mia@example.org' }] });
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const T = (id, n, halle, x) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '19:30', training: 'U16', kader: 'U16', ort: { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf', VSK: 'VS Kraiwiesen' }[halle], halle, haupt: TR[0], status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: [{ funktion: 'Haupttrainer:in', name: TR[0] }], assistenz: [] }, x);
const termine = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['U16', 'U18'], auswahl: { kader: [], spielt: ['U16'], coTrainings: false }, trainerListe: TR, rueckblick: [],
  termine: [T('t1', 0, 'VSE'), T('t2', 0, 'MSE', { beginn: '16:00', ende: '17:30', training: 'U18', kader: 'U18' }), T('t3', 1, 'VSK'), T('t4', 1, '', { training: 'Turnier', ort: 'Turnier MS Eugendorf', beginn: '14:00', ende: '17:00' })] });
const mon = (nr, jahr, name, x) => Object.assign({ nr, jahr, name, stunden: '10:00', einheiten: '5', trainingstage: '5', turniertage: '0', lohn: '150,00 €', status: '', kader: [] }, x);
const PRAE = { ok: true, saison: '2026/27', monate: [mon(9, 2026, 'September'), mon(10, 2026, 'Oktober')], summe: { stunden: '20:00', lohn: '300,00 €', turnierbetrag: '0' }, uebermittlungen: [], stand: new Date().toISOString(), vorsaison: { saison: '2025/26', monate: [mon(8, 2026, 'August', { lohn: '90,00 €' })] } };
const ANSICHT = process.env.NUR || '';
(async () => {
  const browser = await chromium.launch();
  for (const [name, opt, thema] of [['promax', devices['iPhone 14 Pro Max'], 'dunkel'], ['klein', devices['iPhone SE'], 'hell'], ['pc', { viewport: { width: 1280, height: 800 } }, 'dunkel']].filter((x) => !ANSICHT || x[0] === ANSICHT)) {
    const auf = async (rolle, hash, mehr) => {
      const U = { name: 'Obmann Olga', vorname: 'Olga', email: 'o@x.at', rollen: [rolle], kader: ['U16'], spielt: ['U16'], mitgliedsId: 'M0001', hatTrainerdatei: false };
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], plan: Object.assign(plan(), mehr), kaputt: false, ctx };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); }, { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': rolle, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.setDefaultTimeout(6000); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a); let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: U };
        if (a.aktion === 'saisonplan') x = s.plan;
        if (a.aktion === 'termine') x = termine();
        if (a.aktion === 'saisonBlock') { if (s.kaputt) x = { ok: false, text: 'Testfehler.' }; else { const l = s.plan.bloecke, i = l.findIndex((b) => b.id === a.block.id); if (a.weg) l.splice(i, 1); else if (i < 0) l.push(a.block); else l[i] = a.block; x = { ok: true, id: a.block.id, block: a.weg ? undefined : a.block }; } }
        if (a.aktion === 'saisonTrainer') x = { ok: true, text: 'Trainer:innen gespeichert.', trainer: a.liste.filter((t) => t.an || !t.neu).map((t) => ({ name: t.name, aktiv: true, rolle: t.rolle, an: t.an, neu: t.rolle, datei: !t.neu, dazu: !!t.neu, email: t.email || '' })) };
        if (a.aktion === 'saisonFertig') x = { ok: true, text: 'Haken gespeichert.', fertig: a.wert ? { am: new Date().toISOString(), von: 'Obmann Olga' } : null };
        if (a.aktion === 'prae') x = PRAE;
        if (a.aktion === 'news') x = { ok: true, news: [] };
        if (a.aktion === 'bilder') x = { ok: true, bilder: {} };
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.letzter = (aktion) => s.aufrufe.filter((x) => x.aktion === aktion).pop();
      await s.page.goto(URL0 + hash); return s;
    };
    let s = await auf('obmann', '#saison'), p = s.page;
    const bild = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: `${OUT}/saison-${name}-${n}.png` }));
    const mitte = (sel) => p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const speichern = async (vor) => { for (let i = 0; i < 40 && s.aufrufe.filter((x) => x.aktion === 'saisonBlock').length <= vor; i++) await p.waitForTimeout(50); await p.waitForTimeout(80); return s.letzter('saisonBlock'); };
    const zahl = () => s.aufrufe.filter((x) => x.aktion === 'saisonBlock').length;
    // Ziel im Plan: Mitte der Tagesspalte, y = Uhrzeit (über die gedrehte Fläche gerechnet)
    const punkt = (tag, min) => p.evaluate(([t, m]) => { const e = document.querySelector(`.sp-spalte[data-tag="${t}"] .sp-spur`).getBoundingClientRect(), rot = document.querySelector('.sp-dialog').dataset.rot, q = (m - 720) / 600;
      return rot === '0' ? [e.left + e.width / 2, e.top + e.height * q] : rot === '90' ? [e.right - e.width * q, e.top + e.height / 2] : [e.left + e.width * q, e.top + e.height / 2]; }, [tag, min]);
    const ziehen = async (id, ziel, vorher) => {   // hält 450 ms, zieht in Schritten; greift an der Oberkante
      const m = await mitte(`.sp-flaeche [data-sp="${id}"]`);
      await p.mouse.move(m[0], m[1]); await p.mouse.down(); await p.waitForTimeout(450);
      const geh = await p.$('.sp-geist'); await p.mouse.move((m[0] + ziel[0]) / 2, (m[1] + ziel[1]) / 2, { steps: 4 }); await p.mouse.move(ziel[0], ziel[1], { steps: 4 });
      if (vorher) await vorher(); await p.mouse.up(); return !!geh;
    };
    await p.waitForSelector('#spOeffnen'); await p.waitForFunction(() => !document.querySelector('#spTrainer').disabled);
    ok((await p.$$eval('.sp-knoepfe button', (l) => l.map((x) => x.textContent.trim()).join('|'))) === 'Wochenplan öffnen|Wochenplan übernehmen|Trainer neue Saison', `${name}: drei Knöpfe`); await bild('seite');
    { const t = await p.evaluate(() => { const r = document.querySelector('.sp-knoepfe').parentElement.getBoundingClientRect(); return [r.left + 4, r.top + 4, r.right - 4, r.bottom - 4]; });
      await p.mouse.move(t[0], t[1]); await p.mouse.down(); await p.mouse.move(t[2], t[3], { steps: 5 }); await p.mouse.up(); await p.keyboard.press('Control+a');
      ok(await p.evaluate(() => String(getSelection())) === '', `${name}: Text der Seite lässt sich nicht markieren`);
      ok(await p.evaluate(() => { const i = document.createElement('input'); i.value = 'abc'; document.body.append(i); i.focus(); i.select(); const g = i.selectionEnd - i.selectionStart === 3 && getComputedStyle(i).webkitUserSelect === 'text'; i.remove(); return g; }), `${name}: in Eingabefeldern geht es weiter`); }
    await p.click('#spOeffnen'); await p.waitForSelector('.sp-weich');
    const hoch = name !== 'pc', masse = await p.evaluate(() => { const r = document.querySelector('.sp-flaeche').getBoundingClientRect(); return [r.left, r.top, r.width - innerWidth, r.height - innerHeight].map(Math.round).join(); });
    ok(masse === '0,0,0,0' && await p.$eval('.sp-dialog', (d) => d.dataset.rot) === (hoch ? '90' : '0'), `${name}: füllt den Bildschirm, gedreht ` + masse);
    ok(await p.$$eval('.sp-spalte', (l) => l.length) === 7 && await p.$eval('.sp-zeiten .sp-spur', (e) => e.textContent) === '1213141516171819202122', `${name}: 7 Tage, 12 bis 22 Uhr`);
    ok(await p.$$eval('.sp-raster .sp-block', (l) => l.length) === 15 && await p.$$eval('.sp-raster button.sp-block', (l) => l.length) === 8, `${name}: alle 15 Trainings, 8 in VSE aktiv`); await bild('planer');
    await p.click('[data-sp-halle=VSK]'); ok(await p.$$eval('.sp-raster button.sp-block strong', (l) => l.map((x) => x.textContent).sort().join()) === 'Hobby Kraiwiesen,Kleinfeld,Mixedliga', `${name}: VSK zeigt Mixed und Hobby`); await p.click('[data-sp-halle=VSE]');
    // Verschieben mit Einrasten: Minivolleys (Mo 15–16) → Mittwoch, greift in der Mitte (15:30), Ziel 14:35 → Oberkante 14:05 → 14:00
    let n = zahl(), kreis = '', linie = '';
    ok(await ziehen('b0000', await punkt('Mittwoch', 14 * 60 + 35), async () => { kreis = await p.$$eval('.sp-spalte.sp-hier', (l) => l.map((x) => x.dataset.tag).join()); linie = await p.$eval('.sp-linie b', (e) => e.textContent); await bild('ziehen'); }), `${name}: langes Halten hebt den Block`);
    let a = await speichern(n); ok(kreis === 'Mittwoch' && linie === '14:00' && a.block.tag === 'Mittwoch' && a.block.beginn === '14:00' && a.block.ende === '15:00' && a.block.halle === 'VSE', `${name}: Tag eingekreist, rastet ein ` + [kreis, linie, a.block.beginn]);
    ok(!(await p.$('.sp-maske')), `${name}: Ziehen öffnet keine Bearbeitung`);
    const frei = () => p.evaluate(() => [...document.querySelectorAll('.sp-dialog, .sp-dialog *, main *, header *')].filter((e) => !e.closest('input, textarea, [contenteditable="true"]') && !/none/.test(getComputedStyle(e).webkitUserSelect || getComputedStyle(e).userSelect)).length + '|' + getSelection());
    ok(await frei() === '0|', `${name}: nach langem Halten ist nichts markiert und nirgends etwas markierbar ` + await frei());
    // Um 180° drehen (Knopf und Sensor), auch dort stimmt das Ziehen
    if (hoch) {
      await p.click('.sp-drehen'); await p.waitForTimeout(450); ok(await p.$eval('.sp-dialog', (d) => d.dataset.rot) === '-90', `${name}: 180° gedreht`);
      n = zahl(); await ziehen('b0000', await punkt('Sonntag', 13 * 60 + 32)); a = await speichern(n); ok(a.block.tag === 'Sonntag' && a.block.beginn === '13:00', `${name}: Ziehen auch umgedreht ` + a.block.tag + a.block.beginn); await bild('umgedreht');
      const lage = (gamma) => p.evaluate((g) => { window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 5, gamma: g })); return document.querySelector('.sp-dialog').dataset.rot; }, gamma);
      ok(await lage(-60) === '90' && await lage(-10) === '90' && await lage(60) === '-90' && await lage(-60) === '90', `${name}: Lagesensor`); await p.waitForTimeout(450);
      const g = p.viewportSize(); await p.setViewportSize({ width: g.height, height: g.width }); await p.waitForTimeout(450); ok(await p.$eval('.sp-dialog', (d) => d.dataset.rot) === '0', `${name}: dreht das System selbst, keine Doppeldrehung`); await bild('system-quer'); await p.setViewportSize(g); await p.waitForTimeout(450);
    }
    // Zwischenlager: hinein verliert Halle und Zeit, heraus bekommt die aktive Halle
    n = zahl(); await ziehen('b0004', await mitte('.sp-lager')); a = await speichern(n); ok(a.block.tag === '' && a.block.halle === '' && a.block.beginn === '' && a.block.minuten === 120, `${name}: ins Zwischenlager`);
    ok(await p.$$eval('.sp-lose', (l) => l.length) === 1, `${name}: liegt im Lager`); await bild('lager');
    await p.click('.sp-griff'); ok(await p.$eval('.sp-seite', (e) => e.classList.contains('sp-zugeklappt')) && await p.$eval('.sp-griff', (e) => e.dataset.zahl) === '1', `${name}: Spalte ausgeblendet`); await p.waitForTimeout(300); await bild('lager-zu'); await p.click('.sp-griff'); await p.waitForTimeout(300);
    await p.click('[data-sp-halle=MSE]'); n = zahl(); await ziehen('b0004', await punkt('Freitag', 15 * 60 + 5)); a = await speichern(n); ok(a.block.tag === 'Freitag' && a.block.halle === 'MSE' && Number(a.block.ende.slice(0, 2)) - Number(a.block.beginn.slice(0, 2)) === 2, `${name}: zurück in den Plan ` + a.block.beginn + a.block.ende);
    // Antippen: Bearbeiten
    await p.click('[data-sp=b0001]'); await p.waitForSelector('.sp-maske'); ok(await p.$eval('.sp-maske', (e) => { const f = document.querySelector('.sp-flaeche'); return e.offsetHeight <= f.clientHeight && e.offsetWidth <= f.clientWidth; }), `${name}: Bearbeiten passt auf den Bildschirm`); await bild('bearbeiten');
    await p.click('[data-wahl=tag] [data-wert=Donnerstag]'); await p.click('[data-z=beginn][data-um="15"]'); await p.click('[data-z=ende][data-um="-15"]'); await p.click('[data-wahl=halle] [data-wert=VSE]'); await p.click(`[data-wahl=haupt] [data-wert="${TR[2]}"]`);
    ok(/Fuchs Lena ist gleichzeitig bei 2LLD/.test(await p.textContent('.sp-warnung')), `${name}: Hinweis auf Überschneidung`);
    n = zahl(); await p.click('[data-m=ok]'); a = await speichern(n); ok([a.block.tag, a.block.beginn, a.block.ende, a.block.halle, a.block.haupt].join() === 'Donnerstag,17:15,19:00,VSE,Fuchs Lena', `${name}: gespeichert ` + [a.block.tag, a.block.beginn, a.block.ende, a.block.halle, a.block.haupt].join());
    // Anderer Verein als Hallenblocker, dann löschen
    await p.click('.sp-plus'); await p.waitForSelector('.sp-maske'); await bild('plus'); await p.click('[data-wert=Yoga]'); n = zahl(); await p.click('[data-m=ok]'); a = await speichern(n); ok(a.neu && a.block.art === 'Blocker' && a.block.training === 'Yoga' && /^[a-z0-9]{4,20}$/.test(a.block.id), `${name}: Yoga eingetragen`); await bild('yoga');
    await p.click(`[data-sp="${a.block.id}"]`); n = zahl(); await p.click('[data-m=weg]'); ok(zahl() === n, `${name}: Löschen fragt nach`); await p.click('[data-m=weg]'); a = await speichern(n); ok(a.weg === true && !(await p.$(`[data-sp="${a.block.id}"]`)), `${name}: gelöscht`);
    await p.click('.sp-plus'); await p.fill('.sp-eigen input', 'Musikverein'); await p.press('.sp-eigen input', 'Enter'); await p.waitForSelector('[data-m=ok]'); ok(/Musikverein/.test(await p.textContent('.sp-mkopf')), `${name}: eigener Name`); await p.keyboard.press('Escape'); ok(!(await p.$('.sp-maske')) && !!(await p.$('.sp-dialog')), `${name}: Escape schließt nur die Bearbeitung`);
    // Zurück und Vorwärts: gelöschtes Yoga kommt wieder, dann die Bearbeitung davor, danach alles wieder vor
    const yoga = a.block.id, bl = () => { const x = s.plan.bloecke.find((q) => q.id === 'b0001'); return [x.tag, x.beginn, x.halle, x.haupt].join(); };
    ok(await p.$eval('.sp-vor', (e) => e.disabled) && !(await p.$eval('.sp-zurueck', (e) => e.disabled)), `${name}: Vorwärts erst nach Zurück`);
    n = zahl(); await p.click('.sp-zurueck'); a = await speichern(n); ok(a.neu && a.block.id === yoga && !!(await p.$(`[data-sp="${yoga}"]`)), `${name}: Zurück holt Gelöschtes`);
    n = zahl(); await p.click('.sp-zurueck'); a = await speichern(n); ok(a.weg && a.block.id === yoga, `${name}: Zurück nimmt den neuen Block weg`);
    n = zahl(); await p.click('.sp-zurueck'); await speichern(n); ok(bl() === 'Montag,17:00,MSE,Bauer Emil' && await p.$eval('[data-sp-halle=MSE]', (e) => e.classList.contains('aktiv')), `${name}: Zurück stellt Tag, Zeit, Halle und Trainer:in her ` + bl());
    for (let i = 0; i < 3; i++) { n = zahl(); await p.click('.sp-vor'); await speichern(n); }
    ok(bl() === 'Donnerstag,17:15,VSE,Fuchs Lena' && await p.$eval('.sp-vor', (e) => e.disabled) && !s.plan.bloecke.some((x) => x.id === yoga), `${name}: Vorwärts bis zum letzten Stand ` + bl());
    ok(await p.evaluate(() => { const f = document.querySelector('.sp-flaeche'), h = document.querySelector('.sp-hallen'), w = document.querySelector('.sp-werkzeug'), t = document.querySelector('.sp-titel'); return Math.abs(h.offsetLeft + h.offsetWidth / 2 - f.offsetWidth / 2) <= 6 && t.scrollWidth <= t.clientWidth && w.scrollWidth <= w.clientWidth && [...w.children].filter((x) => x.offsetWidth)[0].offsetLeft >= h.offsetLeft + h.offsetWidth; }), `${name}: Hallen mittig, nichts überlappt`); await bild('kopf');
    // Fehler beim Speichern: Block springt zurück
    s.kaputt = true; n = zahl(); await p.click('[data-sp-halle=VSE]'); await ziehen('b0003', await punkt('Samstag', 18 * 60)); await speichern(n); await p.waitForTimeout(200); ok(/Nicht gespeichert: Testfehler/.test(await p.textContent('.sp-meldung')) && !!(await p.$('.sp-spalte[data-tag=Dienstag] [data-sp=b0003]')), `${name}: Fehler nimmt zurück`); s.kaputt = false;
    await p.click('.sp-zu'); await p.waitForSelector('.sp-dialog', { state: 'detached' }); ok(true, `${name}: X schließt`);
    // Trainer:innen, dazu eine neue über „+“
    await p.click('#spTrainer'); await p.waitForSelector('.sp-trainer'); ok(await p.$$eval('.sp-trainer input:checked', (l) => l.length) === 7 && await p.$$eval('.sp-trainer select', (l) => l[0].options.length) === 6, `${name}: aktive Trainer:innen angehakt, sechs Rollen`);
    await p.uncheck(`[data-name="${TR[1]}"]`); await p.selectOption(`[aria-label="Rolle von ${TR[0]}"]`, 'Trainer'); ok(/\(6\)/.test(await p.textContent('.sp-ffuss button')), `${name}: Zähler`); await bild('trainer');
    await p.click('.sp-dazu'); await p.fill('[name=suche]', 'Neuhofer Mia'); ok(await p.inputValue('[name=vorname]') === 'Mia' && await p.inputValue('[name=email]') === 'mia@example.org', `${name}: + übernimmt Name und E-Mail aus den Mitgliedern`);
    await p.click('#spNeu button[type=submit]'); ok(/Rolle wählen/.test(await p.textContent('#spNeu .meldung')), `${name}: ohne Rolle geht es nicht`); await p.selectOption('#spNeu select', 'Assistent'); await bild('trainer-neu'); await p.click('#spNeu button[type=submit]');
    ok(await p.isVisible('[data-name="Neuhofer Mia"]') && /\(7\)/.test(await p.textContent('.sp-ffuss button')), `${name}: neue Trainerin in der Liste`);
    await p.click('.sp-dazu'); await p.fill('[name=vorname]', 'Paula'); await p.fill('[name=nachname]', 'Auer'); await p.click('#spNeu button[type=submit]'); ok(/steht schon in der Liste/.test(await p.textContent('#spNeu .meldung')), `${name}: niemand doppelt`); await p.click('[data-ab]'); await bild('trainer-dazu');
    await p.click('.sp-ffuss button'); await p.waitForSelector('.sp-fenster', { state: 'detached' }); a = s.letzter('saisonTrainer'); const mia = a.liste.find((x) => x.name === 'Neuhofer Mia');
    ok(a.liste.length === 9 && !a.liste[1].an && a.liste[0].rolle === 'Trainer' && a.jahr === 2027 && mia.neu && mia.an && mia.rolle === 'Assistent' && mia.email === 'mia@example.org' && a.liste[0].neu === undefined, `${name}: Trainer übernommen`);
    // Übernehmen setzt den Haken „Plan überarbeitet“, er lässt sich auch direkt wegnehmen
    const fertig = () => s.aufrufe.filter((x) => x.aktion === 'saisonFertig');
    ok(!(await p.isChecked('#spFertig')), `${name}: Haken noch leer`);
    await p.click('#spUebernehmen'); await p.waitForSelector('.sp-los'); const fr = await p.textContent('.sp-frage'); ok(/15 Trainings/.test(fr) && /Nicht mehr Trainer:in: Bauer Emil/.test(fr) && /nicht mehr dabei/.test(fr) && !fertig().length, `${name}: erst der Überblick`); await bild('uebernehmen');
    await p.click('.sp-los'); await p.waitForFunction(() => document.querySelector('#spFertig').checked && /von Obmann Olga/.test(document.querySelector('.sp-fertig').textContent)); ok(fertig().length === 1 && fertig()[0].wert === true, `${name}: Haken gesetzt`); await bild('fertig');
    await p.click('#spFertig'); await p.waitForFunction(() => /erinnert dich/.test(document.querySelector('.sp-fertig').textContent)); await p.waitForTimeout(100); ok(fertig().length === 2 && fertig()[1].wert === false && !(await p.isChecked('#spFertig')), `${name}: Haken wieder weg`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `${name}: nichts ragt hinaus`); ok(!s.fehler.length, `${name}: keine Seitenfehler ` + s.fehler.join()); await s.ctx.close();
    // Vorstand liest nur
    s = await auf('obmann', '#saison', { darf: false }); p = s.page; await p.waitForSelector('#spOeffnen'); await p.waitForTimeout(400); ok(await p.$eval('#spUebernehmen', (e) => e.disabled) && await p.$eval('#spTrainer', (e) => e.disabled), `${name}: ohne Recht gesperrt`);
    await p.click('#spOeffnen'); await p.waitForSelector('.sp-weich'); await p.click('[data-sp=b0000]'); ok(!(await p.$('.sp-maske')) && await p.$eval('.sp-plus', (e) => e.hidden), `${name}: nur ansehen`); await s.ctx.close();
    // Nach dem Wechsel: Stand und Hinweise, beim Trainer der offene August
    s = await auf('obmann', '#saison', { wechsel: { kurz: '26/27', am: new Date().toISOString(), hinweise: ['Ein Hinweis.'] } }); p = s.page; await p.waitForSelector('.sp-hinweise'); ok(/Saison 26\/27 umgestellt/.test(await p.textContent('.sp-stand')), `${name}: Ergebnis der Umstellung`); await s.ctx.close();
    s = await auf('trainer', '#prae'); p = s.page; await p.waitForSelector('#praeVorsaison'); ok(/August 2026/.test(await p.textContent('#praeVorsaison')) && await p.$$eval('#praeVorsaison form.uebermitteln', (l) => l.length) === 1, `${name}: August der alten Saison zum Übermitteln`); await bild('prae'); ok(!s.fehler.length, `${name}: PRAE ohne Seitenfehler ` + s.fehler.join()); await s.ctx.close();
    // Hallen-Knöpfe im normalen Kalender
    for (const rolle of ['spieler', 'trainer', 'obmann']) {
      s = await auf(rolle, '#termine'); p = s.page; await p.waitForSelector('.hallen-leiste');
      for (const sicht of ['liste', 'heute', 'woche', 'monat']) {
        const quer = sicht === 'woche' || sicht === 'monat', wo = quer ? '.kal-dialog ' : '#termineInhalt ';
        await p.click(`[data-sicht=${sicht}]`); await p.waitForTimeout(quer ? 500 : 150); if (!(await p.$(wo + '[data-kalender-halle].aktiv'))) await p.click(wo + '[data-kalender-halle=MSE]');
        const l = await p.$$eval(wo + '[data-ht]', (x) => x.filter((e) => e.offsetParent).map((e) => [e.dataset.ht, Number(getComputedStyle(e).opacity) < 0.5]));
        ok(l.some((x) => !x[1]) && (quer ? l.length > 1 && l.every((x) => x[1] === (x[0] !== 'MSE')) : l.every((x) => x[0] === 'MSE')), `${name}/${rolle}/${sicht}: nur MSE farbig (${l.length})`); if (rolle === 'spieler') await bild('kalender-' + sicht);
        if (quer) { await p.click('[data-kal-zurueck]'); await p.waitForSelector('.kal-dialog', { state: 'detached' }); }
      }
      await p.click('[data-kalender-halle=MSE]'); ok(await p.$$eval('[data-ht]', (x) => x.every((e) => getComputedStyle(e).opacity === '1')), `${name}/${rolle}: nochmal tippen zeigt alles`);
      if (rolle !== 'obmann') ok(!(await p.$('a[href="#saison"]')), `${name}/${rolle}: kein Saisonplan`); ok(!s.fehler.length, `${name}/${rolle}: keine Seitenfehler ` + s.fehler.join()); await s.ctx.close();
    }
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
