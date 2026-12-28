// Aufruf: node tests/ui-y.test.js . /tmp/shots  (0.9.35: Reiter vorab laden – Performance-Update)
//
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8799);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const TR = { name: 'Trainer Tom', vorname: 'Tom', email: 't@x.at', rollen: ['trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const SP = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };
const OB = { name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer'], kader: [], spielt: [], hatTrainerdatei: true };
const KA = { name: 'Kassier Karl', vorname: 'Karl', email: 'k@x.at', rollen: ['kassier'], kader: [], spielt: [] };
const LESEN = ['termine', 'news', 'spieltage', 'events', 'prae', 'unterschrift', 'eingaben', 'mitglieder', 'probeListe', 'praeFreigaben', 'obmann', 'antraege',
  'beitraegeOffen', 'jkHallen', 'sperren', 'trainergehalt', 'anwesenheit', 'buffet', 'profil', 'team', 'trikot', 'kassa', 'kassaBelege', 'kassaCamp', 'kassaBank', 'campHinweis'];

async function seite(browser, b, ansicht, verzoegerung) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([a]) => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9');
    localStorage.setItem('usce.sprache', 'de'); if (a) localStorage.setItem('usce.startansicht', 'zuletzt'), localStorage.setItem('usce.ansicht', a); }, [ansicht]);
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', (e) => fehler.push(e.message + ' @ ' + (String(e.stack).split('\n')[1] || '').trim()));
  const aufrufe = [];
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, async (r) => {
    const a = JSON.parse(r.request().postData()); a.t = Date.now(); aufrufe.push(a);
    if (verzoegerung && LESEN.includes(a.aktion)) await warte(verzoegerung);
    const antw = { ich: { ok: true, benutzer: b }, news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
      termine: { ok: true, stand: new Date().toISOString(), termine: [], rueckblick: [], ferien: [], sperren: [], kaderListe: [], auswahl: { kader: [], coTrainings: false } },
      events: { ok: true, events: [], live: [] }, spieltage: { ok: true, spieltage: [], kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] },
      trainingsRegeln: { ok: true, trainings: [], offen: [], standard: {} } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true, text: 'ok' }) });
  });
  await page.goto('http://localhost:8799/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  await page.goto('http://localhost:8799/#start'); await page.reload();
  return { ctx, page, fehler, aufrufe };
}
// Die Attrappe antwortet meist nur { ok: true } – Zeichenfehler der Reiter sind hier egal, nur Fehler im Vorlade-Code zählen
const eigene = (f) => f.filter((x) => /vorrat|vorlad|stapelVon|apiDirekt|at api /i.test(x));
const zahl = (aufrufe, aktion, ab) => aufrufe.filter((a) => a.aktion === aktion && (!ab || a.t >= ab)).length;

(async () => {
  const browser = await chromium.launch();

  // ── Trainer:in: alle Reiter werden vorab geladen, beim Antippen keine neue Anfrage ──
  {
    const { ctx, page, fehler, aufrufe } = await seite(browser, TR, 'trainer');
    await warte(6000);
    ['spieltage', 'eingaben', 'prae', 'unterschrift', 'anwesenheit', 'mitglieder', 'probeListe', 'trikot', 'events', 'termine'].forEach((x) => ok(zahl(aufrufe, x) >= 1, `Trainer: ${x} vorgeladen`));
    ok(zahl(aufrufe, 'obmann') === 0 && zahl(aufrufe, 'trainergehalt') === 0, 'Trainer: keine Obmann-Daten');
    ok(aufrufe.find((a) => a.aktion === 'mitglieder').ansicht === 'trainer', 'Trainer: Kader mit Ansicht trainer');
    const vorher = aufrufe.length, ab = Date.now();
    for (const s of ['termine', 'spieltage', 'eingaben', 'anwesenheit', 'prae', 'beleg', 'kader', 'trikot', 'events', 'live']) {
      await page.evaluate((x) => { location.hash = '#' + x; }, s); await warte(400);
    }
    const neu = aufrufe.slice(vorher).filter((a) => !['bilder', 'trikotBild', 'trainingsRegeln'].includes(a.aktion)).map((a) => a.aktion);
    ok(neu.length === 0, 'Trainer: Reiter öffnen ohne neue Anfragen (neu: ' + neu.join(',') + ')');
    await page.evaluate(() => { location.hash = '#spieltage'; }); await warte(300);
    ok(!(await page.textContent('#seite')).includes('Wird geladen'), 'Trainer: Spieltage sofort gezeichnet');
    ok(eigene(fehler).length === 0, 'Trainer: keine JS-Fehler im Vorladen ' + eigene(fehler).join(' | '));
    await ctx.close();
  }

  // ── Mitglied ──
  {
    const { ctx, page, aufrufe, fehler } = await seite(browser, SP, 'spieler');
    await warte(6000);
    ['profil', 'team', 'spieltage', 'events', 'buffet', 'termine', 'news', 'campHinweis'].forEach((x) => ok(zahl(aufrufe, x) >= 1, `Mitglied: ${x} vorgeladen`));
    ok(zahl(aufrufe, 'termine') === 1, 'Mitglied: Termine nur einmal (Start + Reiter teilen sich die Antwort)');
    const vorher = aufrufe.length;
    for (const s of ['termine', 'spieltage', 'profil', 'buffet', 'events']) { await page.evaluate((x) => { location.hash = '#' + x; }, s); await warte(400); }
    const neu = aufrufe.slice(vorher).filter((a) => !['bilder', 'trikotBild'].includes(a.aktion)).map((a) => a.aktion);
    ok(neu.length === 0, 'Mitglied: Reiter öffnen ohne neue Anfragen (neu: ' + neu.join(',') + ')');
    ok(eigene(fehler).length === 0, 'Mitglied: keine JS-Fehler im Vorladen ' + eigene(fehler).join(' | '));
    await ctx.close();
  }

  // ── Kassier ──
  {
    const { ctx, page, aufrufe } = await seite(browser, KA, 'kassier');
    await warte(6000);
    ['kassa', 'antraege', 'kassaBelege', 'kassaCamp', 'kassaBank', 'events'].forEach((x) => ok(zahl(aufrufe, x) >= 1, `Kassier: ${x} vorgeladen`));
    ok(zahl(aufrufe, 'kassa') === 1, 'Kassier: Kassa nur einmal (Startkarte + Reiter)');
    await ctx.close();
  }

  // ── Obmann: nur der aktuelle Stapel, beim Stapelwechsel der neue ──
  {
    const { ctx, page, aufrufe, fehler } = await seite(browser, OB, 'obmann');
    await warte(5000);
    ok(zahl(aufrufe, 'events') >= 1, 'Obmann: Stapel Verein vorgeladen (Events)');
    ['obmann', 'trainergehalt', 'mitglieder', 'jkHallen', 'sperren', 'spieltage', 'praeFreigaben'].forEach((x) => ok(zahl(aufrufe, x) === 0, `Obmann: ${x} beim Start NICHT vorgeladen`));
    let ab = Date.now();
    await page.evaluate(() => { location.hash = '#termine'; }); await warte(3500);
    ['spieltage', 'buffet', 'jkHallen', 'sperren'].forEach((x) => ok(zahl(aufrufe, x, ab) >= 1, `Obmann: Wechsel in Kalender lädt ${x}`));
    ok(zahl(aufrufe, 'obmann') === 0 && zahl(aufrufe, 'mitglieder') === 0, 'Obmann: andere Stapel bleiben ungeladen');
    ab = Date.now();
    await page.evaluate(() => { location.hash = '#spieltage'; }); await warte(300);
    await page.evaluate(() => { location.hash = '#hallen'; }); await warte(2500);
    ok(zahl(aufrufe, 'spieltage', ab) === 0 && zahl(aufrufe, 'sperren', ab) === 0 && zahl(aufrufe, 'jkHallen', ab) === 0, 'Obmann: innerhalb des Stapels keine neuen Anfragen');
    ab = Date.now();
    await page.evaluate(() => { location.hash = '#obmann'; }); await warte(3000);
    ok(zahl(aufrufe, 'trainergehalt', ab) === 1, 'Obmann: Wechsel in Finanzen lädt Gehalt vor');
    ok(zahl(aufrufe, 'mitglieder') === 0, 'Obmann: Mitglieder-Stapel weiterhin ungeladen');
    ab = Date.now();
    await page.evaluate(() => { location.hash = '#mitglieder'; }); await warte(3000);
    ['anwesenheit', 'trikot'].forEach((x) => ok(zahl(aufrufe, x, ab) >= 1, `Obmann: Wechsel in Mitglieder lädt ${x}`));
    ok(aufrufe.filter((a) => a.aktion === 'mitglieder').every((a) => a.ansicht === 'obmann'), 'Obmann: Mitglieder mit Ansicht obmann');
    ok(eigene(fehler).length === 0, 'Obmann: keine JS-Fehler im Vorladen ' + eigene(fehler).join(' | '));
    await ctx.close();
  }

  // ── Schreiben leert den Vorrat; Anfrage läuft noch → wird abgewartet statt doppelt gestellt ──
  {
    const { ctx, page, aufrufe } = await seite(browser, TR, 'trainer', 2500);
    await warte(3000);   // Vorladen läuft (Antworten brauchen 2,5 s)
    const ab = Date.now();
    await page.evaluate(() => { location.hash = '#profil'; }); await warte(4000);   // 0.9.65: einzelne Tasten (Profil) kommen vor den Stapeln
    ok(zahl(aufrufe, 'profil') === 1 && zahl(aufrufe, 'profil', ab) === 0, 'Laufende Vorlade-Anfrage wird abgewartet, nicht doppelt gestellt');
    await page.evaluate(() => api('buffetSpeichern', { token: 'T' })); const ab2 = Date.now();
    await page.evaluate(() => { location.hash = '#trikot'; }); await warte(3000);
    ok(zahl(aufrufe, 'trikot', ab2) === 1, 'Nach einer Änderung wird frisch geladen');
    ok(await page.evaluate(() => VORRAT.size > 0 && VORRAT.size < 4), 'Vorrat nach Änderung geleert (nur der gerade geöffnete Reiter)');
    await ctx.close();
  }

  // ── Update-Karte „Performance-Update“ ──
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '0.9.34'); localStorage.setItem('usce.sprache', 'de'); });
    const page = await ctx.newPage();
    await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await page.route(API, (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, benutzer: SP, news: [], termine: [], events: [], live: [] }) }));
    await page.goto('http://localhost:8799/');
    await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, SP);
    await page.goto('http://localhost:8799/#updates'); await page.reload(); await warte(1500);
    const t = await page.textContent('#updatesInhalt');
    ok(t.includes('Performance-Update') && t.includes('0.9.35'), 'Update-Karte heißt „Performance-Update“');
    await page.screenshot({ path: path.join(OUT, 'performance-update.png') });
    await ctx.close();
  }

  await browser.close(); srv.close();
})();
