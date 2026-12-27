// Aufruf: node tests/ui-zzm.test.js . /tmp/shots  (0.9.118: Mitglieder nach Bereichen, Übersicht, Beitrittsdatum im Profil und beim Obmann)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8867;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const KADER = ['1LL Mixed', '2LL Mixed', '2LLD', '3LLD', 'Anfänger', 'Hobby Kids', 'Hobby Kraiwiesn', 'Hobby Mixed', 'KF+', 'Kleinfeld', 'Minivolleys', 'U13', 'U14', 'U14 LK', 'U16 T1', 'U18', 'U20'];
const VOR = ['Anna', 'Berta', 'Clara', 'Dora', 'Emma', 'Franziska', 'Greta', 'Hanna', 'Ida', 'Jana'], NACH = ['Adam', 'Berger', 'Huber-Mitterlechner', 'Lang', 'Moser', 'Pichler', 'Rainer'];
const heuer = new Date().getFullYear();
// 34 Mitglieder: je Kader zwei; die beiden aus der U18 spielen auch 2LLD, die aus der 3LLD auch Mixed
const stand = () => KADER.flatMap((k, i) => [0, 1].map((n) => {
  const nr = i * 2 + n + 1, jung = /Mini|Anf|Kids|KF|Klein|^U1/.test(k), jg = String(heuer - (jung ? 8 + (nr % 9) : 20 + nr));
  const beitritt = nr % 3 === 0 ? { wert: '', auto: false } : { wert: nr % 3 === 1 ? String(heuer - (nr % 5)) : `${heuer - 1 - (nr % 4)}-01`, auto: false };
  return { zeile: 4 + nr, id: 'M' + String(nr).padStart(4, '0'), status: 'Aktiv', vorname: VOR[nr % 10], nachname: NACH[nr % 7], jahrgang: jg, geburtsdatum: '01.01.' + jg, mobil: '', email: '', kopf: null, beitritt,
    kader: k === 'U18' ? [k, '2LLD'] : k === '3LLD' ? [k, '1LL Mixed'] : k === 'Hobby Mixed' && n ? [k, '2LL Mixed'] : [k], karte: null };
}));
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['promax', { ...devices['iPhone 14 Pro Max'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (rollen, hash, alt) => {
      const U = { name: 'Obmann Olga', vorname: 'Olga', email: 'o@x.at', rollen, kader: [], spielt: ['U14'], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: false };
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { aufrufe: [], fehler: [], ml: stand() };
      const profil = { ok: true, id: 'M0001', mitglied: true, vorname: 'Olga', nachname: 'Obmann', geburtsdatum: '03.04.2010', kader: ['U14'], rollen, spielt: ['U14'], social: [], beitritt: { wert: '', auto: false },
        weitere: [{ id: 'M0002', vorname: 'Paul', nachname: 'Obmann', geburtsdatum: '01.01.2016', kader: ['KF+'], beitritt: { wert: '2025-01-05', auto: true } }] };
      if (alt) { s.ml.forEach((m) => { delete m.beitritt; }); delete profil.beitritt; delete profil.weitere[0].beitritt; }
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': rollen[0] === 'spieler' ? 'spieler' : 'obmann', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(U), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); s.aufrufe.push(a);
        let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: U };
        if (a.aktion === 'mitglieder') x = { ok: true, obmann: true, alle: a.alle, kaderListe: KADER.map((n) => ({ name: n, anzahl: s.ml.filter((m) => m.kader.includes(n)).length })), kaderAlle: KADER, ohneKader: 0, reaktiviert: [], zahlungenOffen: [], mitglieder: s.ml };
        if (a.aktion === 'profil') x = profil;
        if (a.aktion === 'team') x = { ok: true, gruppen: [] };
        if (a.aktion === 'verteiler') x = { ok: true, verteiler: [] };
        if (a.aktion === 'probeListe') x = { ok: true, kaderListe: KADER, liste: [] };
        if (a.aktion === 'bilder') x = { ok: true, bilder: {} };
        if (a.aktion === 'beitrittSetzen') { const m = s.ml.find((q) => q.id === a.id); if (a.ansicht === 'obmann') m.beitritt = { wert: a.wert, auto: false }; x = { ok: true, beitritt: { wert: a.wert, auto: false }, text: 'Gespeichert.' }; }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      s.zuletzt = (aktion) => s.aufrufe.filter((x) => x.aktion === aktion).pop(); s.zu = () => ctx.close();
      await s.page.goto(URL0 + hash); return s;
    };
    let s = await auf(['obmann'], '#mitglieder'), p = s.page;
    const bild = (n, voll) => p.waitForTimeout(250).then(() => p.screenshot({ path: `${OUT}/zzm-${name}-${n}.png`, fullPage: !!voll }));
    const breit = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1 && [...document.querySelectorAll('.mg-kacheln button, .mg-bereiche button, .mg-sortieren button, .beitritt, .mg-person')].filter((e) => e.offsetParent).every((e) => e.scrollWidth <= e.clientWidth + 1));
    const kader = () => p.$$eval('.mg-bereich:not([hidden]) .mg-kader .fin-name', (l) => l.map((x) => x.firstChild.textContent.trim()).join());
    await p.waitForSelector('#mgUebersicht .mg-kacheln');
    // Übersicht: jede Person einmal bei „Gesamt“, sonst je Bereich
    ok(await p.$$eval('.mg-kacheln button', (l) => l.map((x) => x.dataset.filter + x.querySelector('strong').textContent).join()) === 'alle34,nachwuchs20,erwachsen8,mixed10', `${name}: Zahlen je Bereich ` + await p.$$eval('.mg-kacheln button', (l) => l.map((x) => x.textContent).join()));
    ok(await breit() && await p.$$eval('#mgDauer .mg-balken strong', (l) => l.reduce((n, x) => n + Number(x.textContent), 0)) === 23 && /23 von 34 Mitgliedern/.test(await p.textContent('#mgDauer')), `${name}: Mitgliedsdauer`); await bild('uebersicht', true);
    await p.click('[data-filter=nachwuchs]'); ok(/Nachwuchs/.test(await p.textContent('#mgAlter h2')) && await p.$$eval('#mgAlter .mg-kennzahlen strong', (l) => l[1].textContent + '/' + l[2].textContent) === '20/0', `${name}: Filter Nachwuchs`);
    await p.click('#mgListe > summary'); await p.click('[data-sort=dauer]');
    ok(await p.$eval('#mgListe', (e) => e.open) && (await p.$$('.mg-liste li')).length === 20 && /Beitritt offen/.test(await p.textContent('.mg-liste li:last-child')) && await breit(), `${name}: Liste nach Mitgliedsdauer`); await bild('liste', true);
    // Obmann trägt das Datum in der Person ein, die Übersicht zieht nach
    await p.click('.mg-liste li:last-child .mg-person'); await p.waitForSelector('.mg-dialog'); await p.click('.mg-dialog .fin-unter > summary');
    await p.selectOption('.mg-dialog .beitritt [name=monat]', '09'); await p.selectOption('.mg-dialog .beitritt [name=jahr]', String(heuer - 3)); await p.click('.mg-dialog .beitritt [type=submit]');
    await p.waitForSelector('.mg-dialog .beitritt-auf'); const a = s.zuletzt('beitrittSetzen');
    ok(a.wert === `${heuer - 3}-09` && a.ansicht === 'obmann' && /September/.test(await p.textContent('.mg-dialog .beitritt')), `${name}: Obmann trägt ein`); await bild('obmann-person');
    await p.click('.mg-dialog [data-zu]'); await p.waitForFunction(() => /15 von 20/.test(document.querySelector('#mgDauer').textContent)).catch(() => {}); ok(/\b1[45] von 20/.test(await p.textContent('#mgDauer')) && await p.$eval('#mgListe', (e) => e.open), `${name}: Übersicht nachgezogen, Filter bleibt`);
    // Bereiche
    await p.click('[data-bereich=damen]'); ok(await kader() === 'Minivolleys,Anfänger,Hobby Kids,KF+,Kleinfeld,U13,U14,U14 LK,U16 T1,U18,U20,2LLD,3LLD', `${name}: Damen: ` + await kader());
    ok(/Nachwuchs 20 Mitglieder.*Erwachsene 8 Mitglieder/s.test(await p.$$eval('.mg-bereich:not([hidden]) .mg-titel', (l) => l.map((x) => x.textContent).join())) && await breit(), `${name}: Nachwuchs und Erwachsene`); await bild('damen', true);
    await p.click('[data-bereich=herren]'); ok(/keine Herrenteams/.test(await p.textContent('.mg-bereich:not([hidden])')), `${name}: Herren leer`);
    await p.click('[data-bereich=mixed]'); ok(await kader() === '1LL Mixed,2LL Mixed,Hobby Kraiwiesn,Hobby Mixed' && !(await p.$('[data-bereich=weitere]')), `${name}: Mixed`); await bild('mixed');
    // 0.9.121: Hobby Mixed trennt, wer auch LL spielt
    const hm = p.locator('.mg-bereich:not([hidden]) .mg-kader', { hasText: 'Hobby Mixed' }); await hm.locator('summary').first().click();
    ok((await hm.locator('.mg-titel').allTextContents()).join() === 'Nur Hobby Mixed 1 Mitglied,Auch in einem LL-Team 1 Mitglied' && (await hm.locator('ul.mitglieder').count()) === 2 && await breit(), `${name}: Hobby Mixed ohne LL extra`); await bild('hobby-mixed', true);
    await hm.locator('.mg-person').first().click(); await p.waitForSelector('.mg-dialog'); ok((await p.$$eval('.mg-dialog [data-wahl].aktiv', (l) => l.map((x) => x.dataset.wahl).join())) === 'Hobby Mixed', `${name}: richtige Person im Menü`); await p.click('.mg-dialog [data-zu]');
    ok(await p.evaluate(() => /Noch niemand/.test(mgKaderListe('Hobby Mixed', [{ kader: ['Hobby Mixed', '1LL Mixed'] }], () => '')) && mgKaderListe('2LL Mixed', [], () => 'x') === 'x'), `${name}: niemand nur Hobby Mixed`);
    ok(await p.evaluate(() => ['Herren', '1LLH'].every((k) => mgBereichVon(k) === 'herren') && ['U19', '1LLD', '3DLL', 'LL Damen'].every((k) => mgBereichVon(k) === 'erwachsen') && mgBereichVon('Ferientraining') === 'weitere'), `${name}: Zuordnung nach Namen`);
    ok(!s.fehler.length, `${name}: keine JS-Fehler ${s.fehler.join(' | ')}`); await s.zu();
    // Profil: selbst eintragen, automatisches Datum des Kindes ist fest
    s = await auf(['spieler'], '#profil'); p = s.page; await p.waitForSelector('[data-beitritt=M0001] form'); await p.$eval('[data-beitritt=M0001]', (e) => e.scrollIntoView({ block: 'center' })); await bild('profil');
    ok(/5\. Jänner 2025/.test(await p.textContent('[data-beitritt=M0002]')) && !(await p.$('[data-beitritt=M0002] form')) && await breit(), `${name}: automatisches Datum nur lesbar`);
    await p.selectOption('[data-beitritt=M0001] [name=jahr]', '2019'); await p.click('[data-beitritt=M0001] [type=submit]'); await p.waitForSelector('[data-beitritt=M0001] .beitritt-auf');
    ok(s.zuletzt('beitrittSetzen').wert === '2019' && s.zuletzt('beitrittSetzen').ansicht === 'spieler' && /2019 · rund/.test(await p.textContent('[data-beitritt=M0001]')) && !(await p.isVisible('[data-beitritt=M0001] form')), `${name}: Mitglied trägt nur das Jahr ein`); await bild('profil-fertig');
    ok(!s.fehler.length, `${name}: Profil ohne JS-Fehler ${s.fehler.join(' | ')}`); await s.zu();
    // Vorstand liest nur; alter Server ohne Beitritt
    s = await auf(['vorstand'], '#mitglieder'); p = s.page; await p.click('#mgListe > summary'); await p.click('.mg-liste li:nth-child(2) .mg-person'); await p.waitForSelector('.mg-dialog'); ok(!(await p.$('.mg-dialog .beitritt form')), `${name}: Vorstand nur lesend`); await s.zu();
    s = await auf(['obmann'], '#mitglieder', true); p = s.page; await p.waitForSelector('.mg-kacheln'); ok(!(await p.$('#mgDauer')) && !(await p.$('[data-sort=dauer]')) && !s.fehler.length, `${name}: alter Server ohne Mitgliedsdauer`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
