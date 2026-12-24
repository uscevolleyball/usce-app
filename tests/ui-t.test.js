// Aufruf: node tests/ui-t.test.js . /tmp/shots  (0.9.18: Update-News, Eltern/Kind-Abfrage mit Kind-QR-Tour, Tutorial)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8780);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const ELTERN = { name: 'Kelnreiter Hannah', vorname: 'Hannah', email: 'eltern@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0070' };
const OBMANN = { shop: true, name: 'Bammer Philipp', vorname: 'Philipp', email: 'p@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const basis = { ok: true, stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], termine: [], rueckblick: [] };

async function seite(browser, opt, b, init) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript(init || (() => {}));
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  const aufrufe = []; let wer = '';
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, r => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'werSetzen') wer = a.wer;
    const profil = { ok: true, vorname: 'Hannah', nachname: 'Kelnreiter', id: 'M0070', mitglied: true, kader: ['Kleinfeld'], email: b.email, kindQrIds: wer === 'eltern' ? ['M0070'] : [] };
    const antw = { ich: { ok: true, benutzer: Object.assign({}, b, { wer }) }, termine: basis, news: { ok: true, news: [] }, profil, team: { ok: true, gruppen: [] },
      trainingsRegeln: { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } }, bilder: { ok: true, bilder: {} },
      werSetzen: { ok: true, wer: a.wer, benutzer: Object.assign({}, b, { wer: a.wer }) },
      kindQr: { ok: true, art: 'kind', link: 'https://example.invalid/#kind=abc', text: 'Eigener Zugang für Hannah Kelnreiter: einmal scannen.' } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8780/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  return { ctx, page, fehler, aufrufe };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    // 1) Erstanmeldung Elternteil: Begrüßung → Abfrage → Hinweis → Tour zum Kind-QR
    const { ctx, page, fehler, aufrufe } = await seite(browser, opt, ELTERN);
    await page.goto('http://localhost:8780/#start'); await page.reload();
    await page.waitForSelector('dialog.tut-willkommen[open]');
    await page.click('dialog.tut-willkommen [value="spaeter"]');
    await page.waitForSelector('dialog.tut-eltern[open]', { timeout: 8000 });
    ok(/Wer nutzt diesen Zugang/.test(await page.textContent('dialog.tut-eltern')), name + ': Abfrage Elternteil oder Kind nach der Begrüßung');
    ok(await page.evaluate(() => updateKarten(benutzer).length === 0), name + ': neue Installation → keine Update-Karte');
    await page.screenshot({ path: `${OUT}/${name}-eltern-frage.png` });
    await page.click('dialog.tut-eltern [value="eltern"]');
    await page.waitForSelector('dialog.tut-eltern [value="tour"]');
    ok(aufrufe.some(a => a.aktion === 'werSetzen' && a.wer === 'eltern'), name + ': Elternteil gespeichert');
    ok(/Eigener Zugang fürs Kind/.test(await page.textContent('dialog.tut-eltern')), name + ': Hinweis Kind-Zugang');
    await page.screenshot({ path: `${OUT}/${name}-eltern-hinweis.png` });
    await page.click('dialog.tut-eltern [value="tour"]');
    await page.waitForSelector('#tourBlase');
    await page.waitForFunction(() => /Tipp oben auf dein Profilbild/.test(document.querySelector('#tourBlase').textContent), null, { timeout: 8000 });   // 0.9.56: der Finger führt hin, die App springt nicht selbst
    await page.waitForTimeout(400); await page.click('#profilKnopf');
    await page.waitForFunction(() => /QR-Zugang/.test(document.querySelector('#tourBlase').textContent) && location.hash === '#profil', null, { timeout: 8000 });
    await page.waitForSelector('[data-kind-qr]');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${name}-eltern-tour1.png` });
    await page.click('[data-kind-qr]');
    await page.waitForFunction(() => /scannt dein Kind/.test(document.querySelector('#tourBlase').textContent), null, { timeout: 8000 });
    ok(aufrufe.some(a => a.aktion === 'kindQr' && a.id === 'M0070'), name + ': Tour führt zum Kind-QR (Learning by doing)');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${name}-eltern-tour2.png` });
    ok(await page.evaluate(() => localStorage.getItem('usce.wer') === 'eltern'), name + ': Wahl am Gerät gemerkt');
    await page.goto('http://localhost:8780/#start'); await page.reload(); await page.waitForTimeout(3500);
    ok(!(await page.$('dialog.tut-eltern[open]')), name + ': Abfrage kommt nur einmal');
    // Anleitung: Thema + erneut fragen
    await page.evaluate(() => { location.hash = '#hilfe'; });
    await page.waitForSelector('#tutWer');
    ok(/eigener Zugang fürs Kind/i.test(await page.textContent('#tut-spieler')), name + ': Tutorial-Thema Kind-QR');
    await page.click('#tutWer');
    await page.waitForSelector('dialog.tut-eltern[open]');
    await page.click('dialog.tut-eltern [value="kind"]');
    await page.waitForSelector('dialog.tut-eltern [value="ok"]');
    ok(aufrufe.some(a => a.aktion === 'werSetzen' && a.wer === 'kind'), name + ': Abfrage erneut → Kind gespeichert');
    await page.click('dialog.tut-eltern [value="ok"]');
    ok(fehler.length === 0, name + ': keine JS-Fehler (Eltern) ' + fehler.join(' | '));
    await ctx.close();

    // 2) Bestehende Nutzer:in nach dem Update (zuletzt 0.9.23 gesehen): 2 Karten (0.9.26, 0.9.24) als Karussell-Stapel, bleiben 3 Tage
    const o = await seite(browser, opt, OBMANN, () => { try { localStorage.setItem('usce.tutorial.start', '2026-12-17'); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'obmann');
      if (!localStorage.getItem('usce.neu.gesehen')) { localStorage.setItem('usce.neu.gesehen', '0.9.23'); localStorage.setItem('usce.neu.weg', JSON.stringify(['0.9.83', '0.9.82', '0.9.81', '0.9.75', '0.9.73', '0.9.72', '0.9.71', '0.9.51', '0.9.43', '0.9.40', '0.9.35', '0.9.34', '0.9.32', '0.9.30', '0.9.29'])); } } catch (e) { /* leer */ } });
    await o.page.goto('http://localhost:8780/#updates'); await o.page.reload();
    await o.page.waitForSelector('#karteUpdate');
    const vers = await o.page.$$eval('.neu-bahn .karte-update', l => l.map(k => k.dataset.neuVersion));
    ok(vers.join() === '0.9.26,0.9.24', name + ': zwei Update-Karten im Stapel, neueste zuerst ' + vers.join());
    const txt = await o.page.textContent('#karteUpdate');
    ok(/Neu in Version 0\.9\.26/.test(txt) && /Leistungskader/.test(txt) && !/eigenes Design einreichen/.test(txt), name + ': Update-Karte zeigt Neuigkeiten');
    ok(await o.page.$('#karteUpdate [data-neu-tour="o-trikot"]') !== null, name + ': direkter Klick aufs neue Tutorial');
    const ueberlauf = await o.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(!ueberlauf, name + ': Update-Karten ohne Überlauf');
    await o.page.screenshot({ path: `${OUT}/${name}-update-karte.png` });
    const nb = await o.page.locator('.neu-bahn').boundingBox();
    const wischK = async (von, bis, dy = 0) => {
      const y = nb.y + 60; await o.page.mouse.move(nb.x + von, y); await o.page.mouse.down();
      for (let i = 1; i <= 8; i++) { await o.page.mouse.move(nb.x + von + (bis - von) * i / 8, y + dy * i / 8); await o.page.waitForTimeout(25); }
      await o.page.mouse.up(); await o.page.waitForTimeout(600);
    };
    const sichtbar = () => o.page.$$eval('.neu-bahn .karte-update', l => l.filter(k => !k.hidden).map(k => k.dataset.neuVersion).join());
    await wischK(nb.width * 0.5, nb.width * 0.45, 120);
    ok(await sichtbar() === '0.9.26', name + ': senkrechte Geste blättert nicht um');
    // mitten im Wischen: Würfel-Drehung sichtbar
    await o.page.mouse.move(nb.x + nb.width * 0.8, nb.y + 60); await o.page.mouse.down();
    for (let i = 1; i <= 4; i++) { await o.page.mouse.move(nb.x + nb.width * (0.8 - 0.1 * i), nb.y + 60); await o.page.waitForTimeout(25); }
    const dreh = await o.page.$$eval('.neu-bahn .karte-update', l => l.filter(k => !k.hidden).map(k => k.style.transform));
    ok(dreh.length === 2 && dreh.every(t => /rotateY\(-?[1-9]/.test(t)), name + ': Würfel-Drehung beim Wischen ' + dreh.join(' | '));
    await o.page.screenshot({ path: `${OUT}/${name}-update-wuerfel.png` });
    await o.page.mouse.move(nb.x + nb.width * 0.1, nb.y + 60); await o.page.mouse.up(); await o.page.waitForTimeout(600);
    ok(await sichtbar() === '0.9.24', name + ': Würfel-Wisch blättert weiter');
    await wischK(nb.width * 0.1, nb.width * 0.8);
    await wischK(nb.width * 0.8, nb.width * 0.1);
    ok(await sichtbar() === '0.9.24' && await o.page.$eval('.neu-punkte', p => p.querySelectorAll('i')[1].classList.contains('an')), name + ': nach links wischen → Karte 2, Punkt 2 aktiv');
    await wischK(nb.width * 0.8, nb.width * 0.1);
    ok(await sichtbar() === '0.9.26', name + ': endlos – nach der letzten wieder die erste');
    await wischK(nb.width * 0.1, nb.width * 0.8);
    ok(await sichtbar() === '0.9.24', name + ': nach rechts wischen von der ersten → letzte Karte');
    const hs = await o.page.$$eval('.neu-bahn .karte-update', l => l.map(k => k.style.minHeight));
    ok(hs.length === 2 && hs[0] && hs.every(h => h === hs[0]), name + ': alle Update-Karten gleich hoch ' + hs.join());
    const lh = await o.page.$eval('.neu-bahn', b => b.getBoundingClientRect().height - b.querySelector('.karte-update:not([hidden])').getBoundingClientRect().height);
    ok(Math.abs(lh) < 2, name + ': Höhe passt zur sichtbaren Karte (' + lh + ')');
    await o.page.screenshot({ path: `${OUT}/${name}-update-karte-2.png` });
    await o.page.reload(); await o.page.waitForSelector('#karteUpdate'); await o.page.waitForTimeout(500);
    ok((await o.page.$$('.neu-bahn .karte-update')).length === 2, name + ': bleibt nach Neustart stehen');
    await o.page.evaluate(() => { const e = JSON.parse(localStorage.getItem('usce.neu.erst')); e['0.9.24'] = new Date(Date.now() - 4 * 864e5).toISOString(); localStorage.setItem('usce.neu.erst', JSON.stringify(e)); });
    await o.page.reload(); await o.page.waitForSelector('#karteUpdate'); await o.page.waitForTimeout(500);
    ok(!(await o.page.$('.neu-bahn')) && /0\.9\.26/.test(await o.page.textContent('#karteUpdate')), name + ': nach 3 Tagen fällt 0.9.24 weg, 0.9.26 bleibt');
    await o.page.click('#knopfNeuZu');
    ok(await o.page.$('#karteUpdate') === null, name + ': „Ausblenden“ blendet aus');
    await o.page.reload(); await o.page.waitForSelector('#keineNeuheiten'); await o.page.waitForTimeout(800);
    ok(await o.page.$('#karteUpdate') === null, name + ': bleibt nach Neustart weg');
    await o.page.evaluate(() => { location.hash = '#start'; }); await o.page.waitForSelector('#startNews');
    ok(o.fehler.length === 0, name + ': keine JS-Fehler (Update) ' + o.fehler.join(' | '));
    // Reiter-Stapel (Obmann, 0.9.19): 4 Tasten mit Punkten; nach links wischen dreht zum nächsten Reiter und öffnet ihn, rechts zurück; kurzer Wisch federt zurück
    const tasten = await o.page.$$eval('#navi a', l => l.map(a => (a.dataset.stapel || '-') + ':' + a.dataset.reiter));
    ok(tasten.join('|') === '-:updates|verein:start events live instagram|kalender:termine spieltage buffet ferien hallen|mitglieder:mitglieder anwesenheit trikot|finanzen:finanzen obmann gehalt fin-beitrag fin-sponsoren fin-buffet fin-events fin-foerderung fin-halle fin-verband fin-material fin-turniere fin-ausbildung fin-versicherung fin-spenden fin-ruecklagen fin-camp|fanshop:fanshop shop-fruehling shop-ostern shop-sommer shop-herbst shop-winter shop-weihnachten shop-sonder shop-maskottchen kollektionen', name + ': Obmann-Stapel ' + tasten.join('|'));
    ok(await o.page.$$eval('#navi a[data-stapel=kalender] .st-punkte i', l => l.length) === 5, name + ': Kalender-Stapel zeigt 5 Punkte');
    const kal = await o.page.locator('#navi a[data-stapel=kalender]').boundingBox();
    // 0.9.32: Taste unten wischt nicht mehr – gewischt wird in der Bildschirmmitte
    const wischTaste = async (von, bis) => {
      const y = kal.y + kal.height / 2;
      await o.page.mouse.move(kal.x + von, y); await o.page.mouse.down();
      for (let i = 1; i <= 8; i++) { await o.page.mouse.move(kal.x + von + (bis - von) * i / 8, y); await o.page.waitForTimeout(30); }
      await o.page.mouse.up(); await o.page.waitForTimeout(400);
    };
    await wischTaste(kal.width * 0.9, kal.width * 0.1);
    ok(!(await o.page.$('.st-wuerfel')), name + ': Schieben auf der Taste unten dreht keinen Reiter-Würfel');
    await o.page.evaluate(() => { location.hash = '#start'; }); await o.page.waitForTimeout(400);
    await o.page.click('#navi a[data-stapel=kalender]');
    await o.page.waitForFunction(() => location.hash === '#termine');
    await o.page.waitForFunction(() => /Spieltage/.test((document.querySelector('#reiterLeiste') || {}).textContent || '') && document.querySelector('#reiterLeiste a.aktiv'), null, { timeout: 8000 }).catch(() => {});
    ok((await o.page.$$eval('#reiterLeiste a', l => l.map(a => a.textContent.replace(/\u00ad/g, '')).join('|'))) === 'Termine|Spieltage|Buffet|Ferienplan|Hallen' && /Termine/.test(await o.page.textContent('#reiterLeiste a.aktiv')), name + ': Reiterleiste oben zeigt den Stapel');
    const wisch = async (von, bis, dy = 0) => {
      const vp = o.page.viewportSize(), y = Math.min(vp.height - 160, 420);
      await o.page.mouse.move(vp.width * von, y); await o.page.mouse.down();
      for (let i = 1; i <= 10; i++) { await o.page.mouse.move(vp.width * (von + (bis - von) * i / 10), y + dy * i / 10); await o.page.waitForTimeout(25); }
      await o.page.mouse.up(); await o.page.waitForTimeout(650);
    };
    await wisch(0.5, 0.45);
    ok(await o.page.evaluate(() => location.hash) === '#termine', name + ': kurzer Wisch in der Mitte federt zurück');
    await wisch(0.5, 0.48, 200);
    ok(await o.page.evaluate(() => location.hash) === '#termine', name + ': senkrecht = scrollen, kein Reiterwechsel');
    await wisch(0.85, 0.15);
    await o.page.waitForFunction(() => location.hash === '#spieltage');
    ok(await o.page.$eval('#navi a[data-stapel=kalender]', a => a.classList.contains('aktiv') && /Spieltage/.test(a.textContent) && a.querySelectorAll('.st-punkte i')[1].classList.contains('an')) && /Spieltage/.test(await o.page.textContent('#reiterLeiste a.aktiv')), name + ': in der Mitte nach links wischen → Spieltage, Taste + Leiste nachgezogen');
    await wisch(0.15, 0.85);
    await o.page.waitForFunction(() => location.hash === '#termine');
    await wisch(0.15, 0.85);
    await o.page.waitForFunction(() => location.hash === '#hallen');
    ok(true, name + ': nach rechts wischen → voriger Reiter, rundherum (Termine → Hallen)');
    ok(await o.page.evaluate(() => (getSelection().toString() || '').length === 0), name + ': keine Textauswahl nach dem Wischen ' + await o.page.evaluate(() => getSelection().toString().slice(0, 80)));
    await o.page.click('#reiterLeiste a[data-reiter-sprung=spieltage]');
    await o.page.waitForFunction(() => location.hash === '#spieltage');
    ok(true, name + ': Reiterleiste antippen springt direkt');
    await o.page.evaluate(() => { location.hash = '#hallen'; }); await o.page.waitForTimeout(300);
    await o.page.evaluate(() => { location.hash = '#start'; }); await o.page.reload(); await o.page.waitForSelector('#navi a[data-stapel=kalender]');
    await o.page.click('#navi a[data-stapel=kalender]');
    await o.page.waitForFunction(() => location.hash === '#hallen');
    ok(true, name + ': kurz tippen öffnet den zuletzt genutzten Reiter');
    await o.page.locator('#navi').screenshot({ path: `${OUT}/${name}-stapel-leiste.png` });
    await o.ctx.close();

    // 3) Tipp auf einen Kopf im Termin → Profil der Person, „‹ Zurück“ führt in den Termin zurück
    const SP = { name: 'Huber Sepp', vorname: 'Sepp', email: 's@x.at', rollen: ['spieler'], kader: [], spielt: ['U13'], mitgliedsId: 'M0001', wer: 'kind' };
    const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    const tm = Object.assign({}, basis, { spieler: true, auswahl: { spielt: ['U13'] }, termine: [{ id: 'a1', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'U13 Training', kader: 'U13', ort: 'VS Eugendorf', halle: 'VSE',
      haupt: 'Bammer Philipp', status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [{ funktion: 'Verantwortlich 🔑', name: 'Bammer Philipp' }, { funktion: 'Verantwortlich 🔑', name: 'Gast Gerda' }], trainerKoepfe: { 'Bammer Philipp': { k: 'c'.repeat(24), n: 'Phil' } }, kannZusagen: true, meineAntwort: 'zu',
      zusagen: { zu: ['Lang Lena'], ab: [], koepfe: [{ k: 'b'.repeat(24), n: 'Lena', a: 'zu' }] } }] });
    const ctx3 = await browser.newContext({ ...opt, serviceWorkers: 'block' });
    await ctx3.addInitScript(() => { try { localStorage.setItem('usce.tutorial.start', 'x'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'spieler'); } catch (e) { /* leer */ } });
    const p3 = await ctx3.newPage(); const f3 = []; p3.on('pageerror', e => f3.push(e.message)); const a3 = [];
    await p3.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await p3.route(API, r => {
      const a = JSON.parse(r.request().postData()); a3.push(a);
      const antw = { ich: { ok: true, benutzer: SP }, termine: tm, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} }, terminExtras: { ok: true, chat: [], fahrten: [] },
        person: { ok: true, k: a.k, anzeige: 'Lena', stufe: 'mitglied', vorname: 'Lena', nachname: 'Lang', kader: ['U13'], trainer: false } }[a.aktion];
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
    });
    await p3.goto('http://localhost:8780/');
    await p3.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); }, SP);
    await p3.goto('http://localhost:8780/#termine'); await p3.reload();
    await p3.waitForSelector('.tk[data-termin]');
    await p3.click('.tk[data-termin]');
    await p3.waitForSelector('.pkopf-link');
    const tk = await p3.$$eval('.tkopf', l => l.map(f => f.textContent.replace(/\s+/g, ' ').trim()));
    ok(tk.join('|') === 'P Phil🔑|G Gerda🔑' && !/Verantwortlich|Schlüssel/.test(await p3.textContent('.td')), name + ': Trainer:innen als Köpfe mit 🔑, ohne „Verantwortlich (Schlüssel)“ ' + tk.join('|'));
    ok(!!(await p3.$('a.pkopf-link[href="#person/' + 'c'.repeat(24) + '"] .tkopf')), name + ': Trainer-Kopf führt ins Profil');
    await p3.locator('.td').screenshot({ path: `${OUT}/${name}-trainer-koepfe.png` });
    const vorher = await p3.evaluate(() => location.hash);
    await p3.click('a.pkopf-link[href="#person/' + 'b'.repeat(24) + '"]');
    await p3.waitForFunction(() => /Lang/.test(document.getElementById('personInhalt')?.textContent || ''));
    ok(a3.some(a => a.aktion === 'person' && a.k === 'b'.repeat(24) && a.ansicht === 'spieler'), name + ': Profil der Person geladen (mit Ansicht)');
    ok(/U13/.test(await p3.textContent('#personInhalt')) && !/Telefon/.test(await p3.textContent('#personInhalt')), name + ': Mitglied sieht Name + Kader, kein Telefon');
    await p3.screenshot({ path: `${OUT}/${name}-person.png` });
    const zb = await p3.evaluate(() => { const z = document.querySelector('.person-karte [data-zurueck]').getBoundingClientRect(), k = document.querySelector('.person-karte').getBoundingClientRect(); return z.left - k.left < 40 && z.top - k.top < 40; });
    ok(zb, name + ': Zurück oben links');
    await p3.click('.person-karte [data-zurueck]');
    await p3.waitForFunction((h) => location.hash === h, vorher);
    ok(true, name + ': Zurück führt in den Termin (' + vorher + ')');
    ok(f3.length === 0, name + ': keine JS-Fehler (Person) ' + f3.join(' | '));
    await ctx3.close();
  }
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exitCode = 1; srv.close(); });
