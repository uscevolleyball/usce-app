// Aufruf: node tests/ui-x.test.js . /tmp/shots  (0.9.34: Heute-Knopf, Layout-Vorlagen, Update-Karte schmal, Köpfe in Listen, Trainer-Einrichtung)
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
}).listen(8792);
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
        mitglieder: a.kader ? [{ vorname: 'Anna', nachname: 'Berger', jahrgang: '2014', kader: ['Kleinfeld'], kopf: { k: 'b'.repeat(24), n: 'Anni' } }, { vorname: 'Ben', nachname: 'Huber', jahrgang: '2013', kader: ['Kleinfeld'], id: 'M0002', kopf: null, ohneMail: true }] : undefined },
      trainingsRegelSpeichern: { ok: true, text: 'Gespeichert.' }, einladungen: { ok: true, kaderListe: ['Kleinfeld'], personen: [] }, probeListe: { ok: true, kaderListe: ['Kleinfeld'], liste: [] },
      person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', stufe: 'trainer', vorname: 'Anna', nachname: 'Berger', kader: ['Kleinfeld'] },
      spieltage: { ok: true, spieltage: [{ id: 'S0000', quelle: 'app', datum: iso(-20), kader: ['Kleinfeld'], bezeichnung: 'Turnier Hallein', ort: 'Hallein', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }, { id: 'S0001', quelle: 'app', datum: iso(5), kader: ['Kleinfeld'], bezeichnung: 'Turnier Seekirchen', ort: 'BG Seekirchen', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }], darfEintragen: false, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] },
      trainingsRegeln: regelnAntwort(), events: { ok: true, heute: iso(0), events: [], live: [] },
      profil: { ok: true, name: b.name, email: b.email, rollen: b.rollen, spielt: b.spielt, vorname: 'Anna', nachname: 'Berger', id: 'M0001', mitglied: true, kader: ['Kleinfeld'], personKey: 'a'.repeat(24), weitere: [], trikot: { betrag: 40 }, trikotInfo: { bezahlt: 'bestand', nummer: 7 } },
      team: { ok: true, gruppen: [] }, extras: { ok: true, fahrten: [], chat: [] }, terminExtras: { ok: true, fahrten: [], chat: [] },
      terminDurchgefuehrt: { ok: true, text: 'Termin als durchgeführt eingetragen.' },
      profilBild: { ok: true, text: 'Profilbild gespeichert.' } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8792/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  return { ctx, page, fehler, aufrufe };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    regelnOffen = true;
    // 1) Trainer: Einrichtung mit Pflichtfrage „Absage nur mit Begründung?“
    let { ctx, page, fehler, aufrufe } = await seite(browser, opt, OB);
    await page.evaluate(() => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', 'trainer'); localStorage.setItem('usce.terminsicht', 'woche'); });
    await page.goto('http://localhost:8792/#termine'); await page.reload();
    await page.waitForSelector('dialog.regel-dialog[open]', { timeout: 10000 });
    ok(/Einrichtung/.test(await page.textContent('dialog.regel-dialog h2')) && await page.$$eval('.te-punkt', l => l.length) === 4, name + ': Ersteinrichtung mit 4 freiwilligen Punkten');
    ok(/Vereinsregel/.test(await page.textContent('.regel-grund')), name + ': Hinweis auf bisherige Vereinsregel');
    await page.screenshot({ path: `${OUT}/${name}-einrichtung.png` });
    await page.click('form.regel-form button[type=submit]');
    await page.waitForTimeout(300);
    ok(!aufrufe.some(a => a.aktion === 'trainingsRegelSpeichern'), name + ': ohne Antwort zur Begründung wird nicht gespeichert');
    await page.check('form.regel-form input[name=grund][value=nein]');
    regelnOffen = false;
    await page.click('form.regel-form button[type=submit]');
    await page.waitForFunction(() => !document.querySelector('dialog.regel-dialog[open]'), null, { timeout: 8000 });
    const sp = aufrufe.find(a => a.aktion === 'trainingsRegelSpeichern');
    ok(sp && sp.grund === false && sp.erinnerung === true && sp.min === '4', name + ': gespeichert mit grund=nein, Erinnerung an');
    // 2) Heute-Knopf: Woche weiterblättern, Heute → zurück zur aktuellen Woche
    await page.waitForSelector('.wr-wisch');
    const kw0 = await page.textContent('.blaettern strong');
    await page.click('[data-blaettern="1"]');
    await page.waitForFunction((k) => document.querySelector('.blaettern strong').textContent !== k, kw0);
    await page.click('[data-heute]');
    await page.waitForFunction((k) => document.querySelector('.blaettern strong').textContent === k, kw0, { timeout: 5000 });
    ok(true, name + ': Heute springt zurück in die aktuelle Woche');
    await page.screenshot({ path: `${OUT}/${name}-heute-woche.png` });
    // 3) Spieltage: Heute-Linie zwischen vergangenem und nächstem Spieltag
    await page.evaluate(() => { location.hash = '#spieltage'; });
    await page.waitForSelector('#stHeute');
    const lage = await page.evaluate(() => { const l = [...document.querySelectorAll('#stInhalt li')].map(x => x.id === 'stHeute' ? 'H' : /Hallein/.test(x.textContent) ? 'A' : /Seekirchen/.test(x.textContent) ? 'B' : '?'); return l.join(''); });
    ok(lage === 'AHB', name + ': Heute-Linie zwischen den Spieltagen (' + lage + ')');
    ok(!!(await page.$('#stInhalt [data-heute]')), name + ': Heute-Knopf bei Spieltagen');
    await page.screenshot({ path: `${OUT}/${name}-spieltage-heute.png` });
    // 4) Kader: Köpfe mit Profilbild/Name, Tipp → Profil
    await page.evaluate(() => { location.hash = '#kader'; });
    await page.waitForSelector('.kader-knopf');
    await page.click('.kader-knopf');
    await page.waitForSelector('li.mit-kopf');
    ok(await page.$$eval('li.mit-kopf', l => l.length) === 2, name + ': Mitglieder mit Kopf');
    ok(/Anni/.test(await page.textContent('li.mit-kopf a.pkopf-link')) && !!(await page.$('li.mit-kopf .pkopf-ohne')), name + ': Spitzname unter dem Bild, ohne Zugang kein Link');
    // 0.9.107: grauer Kopf wird erklärt
    const marken = await page.$$eval('li.mit-kopf', (l) => l.map((x) => !!x.querySelector('summary .marke-ohne-zugang')));
    ok(marken.length === 2 && !marken[0] && marken[1], name + ': Marke „kein App-Zugang“ nur beim grauen Kopf');
    await page.click('li.mit-kopf:nth-child(2) summary');
    ok(/fehlt die E-Mail-Adresse.*Obmann.*QR-Zugang/.test(await page.textContent('li.mit-kopf:nth-child(2) .ohne-zugang')) && await page.isVisible('li.mit-kopf:nth-child(2) [data-kind-qr]'), name + ': Grund und QR-Zugang beim Aufklappen');
    await page.screenshot({ path: `${OUT}/${name}-ohne-zugang.png` });
    await page.screenshot({ path: `${OUT}/${name}-koepfe.png` });
    await page.click('li.mit-kopf a.pkopf-link');
    await page.waitForFunction(() => location.hash.startsWith('#person/'));
    await page.waitForFunction(() => /Anni/.test((document.getElementById('personInhalt') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    ok(aufrufe.some(a => a.aktion === 'person' && a.k === 'b'.repeat(24)), name + ': Tipp auf Kopf öffnet das Profil');
    // 5) Layout-Vorlagen
    await page.click('#menueKnopf');
    await page.click('#menueLayout summary');
    await page.waitForSelector('[data-vorlage]');
    ok(await page.$$eval('[data-vorlage]', l => l.map(b => b.textContent.trim()).join('|')) === 'Schwarz-Kirschrot|Kirschrot-Schwarz|Blau-Weiß|Orange-Schwarz|Lila-Gold|Lila-Weiß|Petrol-Anthrazit', name + ': 7 Vorlagen');
    await page.click('[data-vorlage="4"]');
    ok(/#d5ae49/i.test(await page.evaluate(() => document.getElementById('layoutStil').textContent)) && await page.evaluate(() => localStorage.getItem('usce.layout.name')) === 'Lila-Gold', name + ': Vorlage Lila-Gold angewendet');
    // 0.9.100: Schwarz-Rot entfällt → Schwarz-Kirschrot; ein eigenes Layout gleichen Namens bleibt
    for (const eigen of [false, true]) {
      await page.evaluate((e) => { const w = { karte: '#151515', grund: '#000000' }; localStorage.setItem('usce.layout', JSON.stringify(w)); localStorage.setItem('usce.layout.name', 'Schwarz-Rot'); e ? localStorage.setItem('usce.layout.liste', JSON.stringify([{ name: 'Schwarz-Rot', werte: w }])) : localStorage.removeItem('usce.layout.liste'); }, eigen);
      await page.reload(); await page.waitForFunction(() => window.layoutHilfen);
      const nm = await page.evaluate(() => localStorage.getItem('usce.layout.name')), fl = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--flaeche').trim());
      ok(eigen ? nm === 'Schwarz-Rot' && fl === '#151515' : nm === 'Schwarz-Kirschrot' && fl === '#151314', name + (eigen ? ': eigenes Layout „Schwarz-Rot“ bleibt' : ': Schwarz-Rot wird zu Schwarz-Kirschrot'));
    }
    await page.evaluate(() => localStorage.removeItem('usce.layout.liste')); await page.reload(); await page.waitForFunction(() => window.layoutHilfen);
    await page.click('#menueKnopf'); await page.evaluate(() => { document.getElementById('menueLayout').open = true; }); await page.waitForSelector('[data-vorlage]');
    // 0.9.93: Vorlagen folgen „Darstellung“ – auch wenn am Gerät noch der alte feste Farbsatz gespeichert ist
    const vorl = await page.evaluate(async () => {
      const H = window.layoutHilfen, r = document.documentElement, warte = () => new Promise((f) => setTimeout(f, 30)), schlecht = [];
      const farbe = (n) => getComputedStyle(r).getPropertyValue(n).trim();
      for (const [n, f] of H.VORLAGEN) for (const t of ['hell', 'dunkel']) {
        localStorage.setItem('usce.layout', JSON.stringify({ grund: '#123456' })); localStorage.setItem('usce.layout.name', n);
        r.dataset.thema = t === 'hell' ? 'dunkel' : 'hell'; await warte(); r.dataset.thema = t; await warte();
        if (farbe('--grund') !== f[t].grund || farbe('--flaeche') !== f[t].karte || H.schrift(farbe('--flaeche')) !== (t === 'hell' ? '#141414' : '#f4f4f2')) schlecht.push(n + ' ' + t);
        for (const k of ['aktiv', 'inaktiv', 'karte', 'grund']) if (H.kontrast(H.schrift(f[t][k]), f[t][k]) < 4.5) schlecht.push(n + ' ' + t + ' ' + k);
      }
      document.querySelector('[data-vorlage="4"]').click(); return schlecht;
    });
    // 0.9.105: Stapelkarten folgen dem Layout, sind einzeln einstellbar und immer lesbar
    const sk = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector('#layoutStapel .sk-karte.vorne')), z = (x) => '#' + x.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join(''); return [z(c.backgroundColor), z(c.color), z(getComputedStyle(document.querySelector('#layoutStapel i.an')).color)]; });
    await page.click('[data-vorlage="1"]'); ok((await sk())[0] === '#650a25', name + ': Stapelkarten in der Farbe der Vorlage ' + await sk());
    for (const f of ['#ffffff', '#0b5d2a', '#d5ae49']) {
      await page.evaluate((v) => { const i = document.querySelector('#lo-stapel'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, f);
      const w = await sk(), k = await page.evaluate(([a, b, c]) => [layoutHilfen.kontrast(a, b), layoutHilfen.kontrast(a, c)], w); ok(w[0] === f && k[0] >= 4.5 && k[1] >= 3, name + ': Stapelkarten ' + f + ' eingestellt und lesbar ' + k.map((x) => x.toFixed(1)));
    }
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('usce.layout')).karte) === '#650a25', name + ': übrige Farben bleiben');
    await page.evaluate(() => document.getElementById('layoutStapel').scrollIntoView({ block: 'center' })); await page.screenshot({ path: `${OUT}/${name}-stapelfarbe.png` });
    await page.click('[data-zurueck-feld="stapel"]'); ok((await sk())[0] === '#650a25', name + ': zurückgesetzt = wieder Kartenfarbe'); await page.click('[data-vorlage="4"]');
    ok(vorl.length === 0, name + ': jede Vorlage hell und dunkel passend und lesbar ' + vorl.join(', '));
    await page.evaluate(() => { const i = document.querySelector('#lo-karte'); i.value = '#2a1840'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.waitForSelector('#layoutSpeichern:not([hidden]) #layoutName');
    ok(await page.evaluate(() => { const w = JSON.parse(localStorage.getItem('usce.layout')); return w.karte === '#2a1840' && w.grund === '#130822' && !localStorage.getItem('usce.layout.name'); }), name + ': Vorlage geändert = eigenes Layout mit den übrigen Farben');
    const pos = await page.evaluate(() => { const i = document.getElementById('layoutName').getBoundingClientRect(), k = document.querySelector('#layoutSpeichern button').getBoundingClientRect(); return { ueber: i.bottom <= k.top + 1, breit: i.width >= k.width - 2 }; });
    ok(pos.ueber && pos.breit, name + ': Namensfeld groß über dem Speichern-Knopf');
    await page.screenshot({ path: `${OUT}/${name}-layout-vorlagen.png` });
    ok(fehler.length === 0, name + ': keine JS-Fehler ' + fehler.join(' | '));
    await ctx.close();
    // 6) Update-Karten schmäler, Punkte oben
    ({ ctx, page, fehler } = await seite(browser, opt, SP, () => { localStorage.setItem('usce.tutorial.start', '2026-12-17'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '0.9.30'); }));
    await page.goto('http://localhost:8792/#start'); await page.reload(); await page.waitForSelector('#seite .karte');
    const normal = await page.evaluate(() => document.querySelector('#seite .karte').getBoundingClientRect().width);
    await page.evaluate(() => { location.hash = '#updates'; }); await page.waitForSelector('.neu-stapel');
    const m = await page.evaluate(() => { const st = document.querySelector('.neu-stapel').getBoundingClientRect(), andere = [...document.querySelectorAll('#seite > .karte, #seite > section.karte')].find(k => !k.closest('#startUpdate')); const p = document.querySelector('.neu-punkte'), b = document.querySelector('.neu-bahn'); return { st: st.width, andere: andere ? andere.getBoundingClientRect().width : 0, oben: p && b ? p.getBoundingClientRect().top < b.getBoundingClientRect().top : false }; });
    ok(m.st < normal - 10, name + ': Update-Karte schmäler (' + Math.round(m.st) + ' < ' + Math.round(normal) + ')');
    ok(m.oben, name + ': Punkte über den Update-Karten');
    await page.screenshot({ path: `${OUT}/${name}-update-schmal.png` });
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.stack); process.exit(1); });
