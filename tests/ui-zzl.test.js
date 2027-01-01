// Aufruf: node tests/ui-zzl.test.js . /tmp/shots  (0.9.114: Obmann – Karten je Kader, „Nicht zugewiesen“, Menü einer Person mit Kader umstellen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8866;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const KADER = ['1LL Mixed', '2LL Mixed', '2LLD', '3DLL', 'Anfänger', 'Kleinfeld', 'Minivolleys', 'U13', 'U14', 'U14 LK', 'U16 LK', 'U16 T1'];
const zeile = (feld, text, bezahlt) => ({ feld, text, betrag: 140, bezahlt, faellig: '2026-09-15', gemeldet: '' });
const M = (nr, vorname, nachname, jahrgang, kader, x = {}) => Object.assign({ zeile: 4 + nr, id: 'M' + String(nr).padStart(4, '0'), status: 'Aktiv', vorname, nachname, jahrgang, geburtsdatum: '01.02.' + jahrgang, kader, mobil: '+43 660 000000' + nr, email: vorname.toLowerCase() + '@example.org', inApp: true,
  strasse: 'Weg 1', plz: 'D-83395', ort: 'Freilassing', kopf: { k: String(nr).repeat(24).slice(0, 24), n: vorname }, karte: { art: 'semester', tarif: 'Kleinfeld', zeilen: [zeile('sem1', '1. Semester', true), zeile('sem2', '2. Semester', false)], sonder: false } }, x);
const stand = () => [M(1, 'Anna', 'Berger', '2014', ['U14', 'Kleinfeld']), M(2, 'Ben', 'Adam', '2013', ['U14'], { kopf: null, email: '', inApp: false, karte: { art: 'semester', tarif: 'Kleinfeld', zeilen: [zeile('sem1', '1. Semester', false), zeile('sem2', '2. Semester', false)], sonder: false } }), M(3, 'Clara', 'Huber-Mitterlechner', '2012', ['U14', 'U14 LK']), M(4, 'Dora', 'Neu', '2015', [])];
const REAKT = { id: 'M0080', zeile: 20, vorname: 'Rita', nachname: 'Rück', kader: [], kaderAlt: ['U13', 'Kein aktiver Kader'], am: '2026-12-20', wartet: true };
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (rollen) => {
      const U = { name: 'Obmann Olga', vorname: 'Olga', email: 'o@x.at', rollen, kader: [], spielt: [], mitgliedsId: '', wer: 'kind', hatTrainerdatei: false };
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ml: stand(), reakt: [REAKT], stoerung: false };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: U };
        if (a.aktion === 'mitglieder') x = { ok: true, obmann: true, alle: a.alle, kaderListe: KADER.map((n) => ({ name: n, anzahl: s.ml.filter((m) => m.kader.includes(n)).length })).filter((k) => k.anzahl), kaderAlle: KADER.concat(['Kein aktiver Kader', 'Ferientraining M+K']), ohneKader: s.ml.filter((m) => !m.kader.length).length, reaktiviert: s.reakt, zahlungenOffen: [], mitglieder: a.alle ? s.ml.map((m) => (rollen.includes('obmann') ? m : Object.assign({}, m, { inApp: undefined }))) : undefined };
        if (a.aktion === 'verteiler') x = { ok: true, verteiler: [] };
        if (a.aktion === 'probeListe') x = { ok: true, kaderListe: KADER, liste: [] };
        if (a.aktion === 'bilder') x = { ok: true, bilder: {} };
        if (a.aktion === 'kaderSetzen') { if (s.stoerung) x = { ok: false, fehler: 'STAND', text: 'Der Kader wurde inzwischen geändert.' }; else { const m = s.ml.find((q) => q.id === a.id); m.kader = a.kader; x = { ok: true, text: `${m.vorname} ist jetzt in ${a.kader.join(', ')}.` }; } }
        if (a.aktion === 'reaktivZuweisen') { s.reakt = []; if (!a.ablehnen) s.ml.push(M(80, 'Rita', 'Rück', '2013', a.kader)); x = { ok: true, text: a.ablehnen ? 'Rita bleibt inaktiv.' : 'Rita ist wieder dabei.' }; }
        if (a.aktion === 'mitgliedBezahlt') { s.ml.find((q) => q.id === a.id).karte.zeilen.find((z) => z.feld === a.feld).bezahlt = a.wert; x = { ok: true, text: 'gespeichert' }; }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.zuletzt = (aktion) => s.aufrufe.filter((x) => x.aktion === aktion).pop(); s.zu = () => ctx.close();
      await s.page.goto(URL0 + '#mitglieder'); await s.page.click('#mgBereiche [data-bereich=damen]'); await s.page.waitForSelector('#mgKader .mg-kader'); return s;
    };
    let s = await auf(['obmann']), p = s.page; const bild = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: `${OUT}/zzl-${name}-${n}.png` }));
    const breit = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && [...document.querySelectorAll('.mg-dialog, .mg-person')].every((e) => e.scrollWidth <= e.clientWidth + 1));
    const karte = (k) => `.mg-kader[data-auf="m:${k}"]`, weg = () => p.waitForSelector('.mg-dialog', { state: 'detached' });
    const mitSpeichern = async () => { const l = s.aufrufe.filter((x) => x.aktion === 'mitglieder').length; await p.click('.mg-form [type=submit]'); await weg(); while (s.aufrufe.filter((x) => x.aktion === 'mitglieder').length === l) await p.waitForTimeout(50); await p.waitForTimeout(300); };
    // Liste
    ok(await p.$eval('#mitgliederInhalt', (e) => e.firstElementChild.id === 'nichtZugewiesen' && e.firstElementChild.open), `${name}: „Nicht zugewiesen“ ganz oben und offen`);
    ok(/2 Mitglieder/.test(await p.textContent('#nichtZugewiesen summary')) && /Rück Rita.*möchte wieder mitmachen.*Neu Dora/s.test(await p.textContent('#nichtZugewiesen')), `${name}: Reaktivierte und Neue ohne Kader`);
    ok((await p.$$eval('.mg-kader .fin-name', (l) => l.map((x) => x.firstChild.textContent.trim()).join())) === 'Kleinfeld,U14,U14 LK' && !(await p.$('.mg-kader[open]')) && !(await p.$('#mitgliederInhalt .kader-liste')), `${name}: je Kader eine Karte, zu`); await bild('liste');
    await p.click(karte('U14') + ' > summary'); ok((await p.$$(karte('U14') + ' .mg-person')).length === 3 && await breit(), `${name}: alle Namen im Kader`); await p.$eval(karte('U14'), (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 330)); await bild('offen');
    // 0.9.143: nur das aktuelle Semester und die Spalte „App“
    const spalten = (n) => p.$$eval(karte('U14') + ' .mg-person', (l, x) => [...l.find((e) => e.textContent.includes(x)).querySelectorAll('.bz-spalte')].map((e) => e.textContent).join('|'), n);
    const sem = await p.evaluate(() => beitragSemester()), sp = sem === 'sem1' ? '1. S15.9.' : '2. S15.3.';
    ok(await p.evaluate(() => [[2027, 0, 1], [2027, 2, 14], [2027, 2, 15], [2027, 7, 31], [2027, 8, 1], [2026, 11, 31]].map((d) => beitragSemester(new Date(...d)).slice(3)).join('')) === '112211', `${name}: Semesterwechsel am 15.3. und 1.9.`);
    ok(await spalten('Berger') === sp + (sem === 'sem1' ? '✓' : '✗') + '|App✓' && await spalten('Adam') === sp + '✗|App✗', `${name}: ein Semester und App ${await spalten('Berger')}`);
    ok(/3 Mitglieder · 2 in der App/.test(await p.textContent(karte('U14') + ' > summary')), `${name}: Anzahl in der App je Kader`);
    // Kader umstellen
    await p.click(karte('U14') + ' .mg-person >> text=Berger'); await p.waitForSelector('.mg-dialog');
    ok(await p.$$eval('.mg-form [aria-pressed=true]', (l) => l.map((x) => x.dataset.wahl).join()) === 'Kleinfeld,U14' && await p.isDisabled('.mg-form [type=submit]') && await breit(), `${name}: Menü mit bisherigem Kader`);
    ok(!/Kein aktiver/.test(await p.textContent('.mg-dialog')) && /Ferientraining/.test(await p.textContent('.mg-weitere')) && !(await p.isVisible('.mg-weitere .kader-knopf')), `${name}: weitere Gruppen eingeklappt`); await bild('menue');
    await p.click('[data-wahl="U14"]'); await p.click('[data-wahl="U14 LK"]'); await mitSpeichern();
    let a = s.zuletzt('kaderSetzen'); ok(a.id === 'M0001' && a.kader.join() === 'Kleinfeld,U14 LK' && a.vorher.join() === 'U14,Kleinfeld', `${name}: umgestellt ${a.kader}`);
    ok(await p.$eval(karte('U14'), (e) => e.open && !/Berger/.test(e.textContent)) && /Berger/.test(await p.textContent(karte('U14 LK'))) && /Anna ist jetzt/.test(await p.textContent('.kurz-meldung')), `${name}: Liste nachgezogen, Karte bleibt offen`);
    // inzwischen im Sheet geändert
    s.stoerung = true; await p.click(karte('U14') + ' .mg-person >> text=Adam'); await p.click('.mg-form [data-wahl="Kleinfeld"]'); await mitSpeichern(); ok(/inzwischen geändert/.test(await p.textContent('.kurz-meldung.fehler')), `${name}: Hinweis und Liste neu`); s.stoerung = false; await p.click(karte('U14') + ' .mg-person >> text=Adam');
    // Daten, Beitrag, Stammdaten
    await p.click('.mg-dialog .fin-unter > summary'); ok(/kein App-Zugang/i.test(await p.textContent('.mg-dialog')) && await p.isVisible('.mg-dialog .kind-qr') && await p.isVisible('.mg-dialog .familie-form') && await breit(), `${name}: Daten, Familie und QR im Menü`); await bild('daten');
    await p.check('.mg-dialog .bezahlt-haken[data-feld=' + sem + ']'); await p.waitForFunction(() => /gespeichert/.test(document.querySelector('.mg-dialog .bezahlt .meldung').textContent)); await p.click('.mg-dialog [data-zu]'); await weg();
    await p.waitForFunction((q) => { const e = [...document.querySelectorAll(q + ' .mg-person')].find((x) => /Adam/.test(x.textContent)); return e && e.querySelectorAll('.bz-ok').length === 1; }, karte('U14')); ok(true, `${name}: Beitrag abgehakt, Liste zeigt es`);
    // zuweisen und Reaktivierung
    await p.click('#nichtZugewiesen .mg-person >> text=Neu'); await p.click('.mg-form [data-wahl="U14"]'); await mitSpeichern(); ok(s.zuletzt('kaderSetzen').vorher.length === 0 && !/Dora/.test(await p.textContent('#nichtZugewiesen')), `${name}: Neue zugewiesen`);
    await p.click('#nichtZugewiesen .mg-person'); ok(/20\.12\.2026.*Vorher: U13\./s.test(await p.textContent('.mg-form')) && await p.getAttribute('[data-wahl="U13"]', 'aria-pressed') === 'true' && !(await p.$('.mg-dialog .fin-unter')), `${name}: Reaktivierung mit früherem Kader`); await bild('reaktiv');
    await p.click('[data-ablehnen]'); ok(!s.zuletzt('reaktivZuweisen'), `${name}: Ablehnen fragt nach`); await mitSpeichern(); a = s.zuletzt('reaktivZuweisen');
    ok(a.kader.join() === 'U13' && !a.ablehnen && !(await p.$('#nichtZugewiesen')) && !!(await p.$(karte('U13'))), `${name}: bestätigt, Karte „Nicht zugewiesen“ weg`);
    ok(!s.fehler.length, `${name}: keine JS-Fehler ${s.fehler.join(' | ')}`); await s.zu();
    // Vorstand: nur lesen
    s = await auf(['vorstand']); p = s.page; await p.click(karte('U14') + ' > summary'); await p.click(karte('U14') + ' .mg-person'); await p.waitForSelector('.mg-dialog');
    ok(!(await p.$('.mg-form')) && !(await p.$('.mitglied-bearbeiten')) && !s.fehler.length, `${name}: Vorstand kann nichts umstellen ${s.fehler.join(' | ')}`);
    ok(!/App[✓✗]|in der App/.test(await p.textContent('#mgKader')), `${name}: Vorstand ohne Spalte App`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
