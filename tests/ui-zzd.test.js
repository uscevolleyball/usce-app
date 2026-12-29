// Aufruf: [PORT=…] node tests/ui-zzd.test.js . /tmp/shots  (0.9.85: „Dabei“/„Nicht dabei“ auf der Terminkarte, Gründe als Knöpfe, nächstes Training oben)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8879;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const EVA = { name: 'Eltern Eva', vorname: 'Eva', email: 'e@x.at', rollen: ['spieler'], kader: [], spielt: ['U18'], mitgliedsId: 'M1', wer: 'kind' };
const BEA = { ...EVA, name: 'Bergmann Bea', vorname: 'Bea', rollen: ['trainer', 'spieler'], kader: ['Kleinfeld'], hatTrainerdatei: true };
const T = (id, datum, x) => ({ id, datum, tag: '', beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Obermann Paul', trainer: [{ funktion: 'Haupttrainer:in', name: 'Obermann Paul' }], assistenz: [], status: 'geplant', grund: '', hinweis: '', meins: true, kannZusagen: true, meineAntwort: '', zusagen: { zu: ['Huber Anna', 'Lang Lea'], ab: [] }, ...x });
const daten = () => [T('a1', '2026-12-29', { pflicht: true }), T('a2', '2026-12-30', { training: 'Hobby', kader: 'Hobby' }), T('a3', '2027-01-07', { standard: 'zu', meineAntwort: 'zu', meineAuto: true }), T('a4', '2027-01-08', { status: 'entfällt', grund: 'Halle gesperrt', kannZusagen: false }), T('a5', '2027-01-12', { spaetGesperrt: true, nachFrist: true, fristText: 'Mo 11.01. 18:00', regel: { min: 6, max: 12, frist: 24, zu: 5 }, ampel: { benutzt: 3, limit: 3, farbe: 'rot' } })];
(async () => {
  const browser = await chromium.launch();
  await Promise.all([['iphone', { ...devices['iPhone 14'] }, 'dunkel'], ['klein', { ...devices['iPhone SE'] }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']].map(async ([name, opt, thema]) => {
    const auf = async (wer, ansicht, seite) => {
      const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), s = { gesendet: [], fehler: [], ablehnen: null, warten: 0, termine: daten() };
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': ansicht, 'usce.token': 'T', 'usce.benutzer': JSON.stringify(wer), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      s.page = await ctx.newPage(); s.page.on('pageerror', (e) => s.fehler.push(e.message));
      await s.page.clock.install({ time: new Date('2026-12-28T15:00:00+01:00') }); await s.page.clock.resume();
      await s.page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await s.page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); let x = { ok: true };
        if (a.aktion === 'ich') x = { ok: true, benutzer: wer };
        if (a.aktion === 'termine') x = { ok: true, termine: s.termine, rueckblick: [], von: '2026-12-28', bis: '2027-03-04', sperren: [], ferien: [], kaderListe: ['U18', 'Hobby'], auswahl: { kader: wer.kader, spielt: wer.spielt }, trainerListe: [] };
        if (a.aktion === 'news') x = { ok: true, news: s.termine.filter((t) => t.kannZusagen && !t.meineAntwort && ['a1', 'a5'].includes(t.id)).map((t) => ({ id: 'Z|' + t.id, art: 'pflicht', titel: 'Bitte zu- oder absagen: ' + t.id, datum: t.datum, text: '', termin: t.id })) };
        if (a.aktion === 'terminExtras') x = { ok: true, fahrten: [], chat: [] };
        if (a.aktion === 'zusage') {
          s.gesendet.push(a); if (s.warten) await new Promise((w) => setTimeout(w, s.warten));
          if (s.ablehnen) x = s.ablehnen; else {
            const t = s.termine.find((q) => q.id === a.id), auto = !a.antwort && t.standard === 'zu';
            Object.assign(t, { meineAntwort: auto ? 'zu' : a.antwort, meineAuto: auto, meinGrund: a.grund || '' }); x = { ok: true, antwort: t.meineAntwort, auto, text: 'Gespeichert.' };
          }
        }
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
      });
      await s.page.goto(URL0 + seite);
      s.zu = () => ctx.close(); s.letzte = () => s.gesendet.at(-1) || {};
      s.text = (id, re) => s.page.waitForFunction(([i, q]) => new RegExp(q).test((document.querySelector(`[data-zl="${i}"]`) || {}).textContent || ''), [id, re]);
      s.knopf = (id, w) => s.page.click(`[data-zl="${id}"] [data-zw="${w}"]`); s.da = (id, w) => s.page.isVisible(`[data-zl="${id}"] [data-zw="${w}"]`);
      s.foto = async (n) => { await s.page.waitForTimeout(250); await s.page.screenshot({ path: `${OUT}/zzd-${name}-${n}.png` }); };
      s.passt = () => s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-zl] button')].every((k) => k.scrollWidth <= k.clientWidth + 1 && k.getBoundingClientRect().height >= 40));
      return s;
    };
    // ── Startseite Mitglied: nächstes Training ganz oben ──
    let s = await auf(EVA, 'spieler', '#start'), p = s.page; await p.waitForSelector('#startErstes [data-zl="a1"]'); await p.waitForSelector('#startNews li:not([hidden])');
    ok(/Hallo Eva.*Dein nächstes Training.*Morgen · Di/s.test(await p.textContent('#startErstes')) && await p.evaluate(() => document.querySelector('#seite > .story-platz:empty + *').id === 'startErstes'), `${name}: nächstes Training zuerst, mit „Morgen“`);
    if (name === 'iphone') ok(await p.$eval('[data-zl="a1"] [data-zw="ab"]', (k) => k.getBoundingClientRect().bottom < document.getElementById('navi').getBoundingClientRect().top), `${name}: Knöpfe ohne Rollen sichtbar`);
    ok(await p.$$eval('#startNews li:not([hidden])', (l) => l.length === 1 && /a5/.test(l[0].textContent)), `${name}: offene Antwort nicht doppelt in den News`);
    ok(await p.$$eval('#startNaechste [data-termin]', (l) => l.map((x) => x.dataset.termin).join()) === 'a2,a3,a4', `${name}: danach die weiteren Termine`);
    ok(!(await p.$('[data-zl="a4"]')), `${name}: Ausfall ohne Knöpfe`); ok(await s.passt(), `${name}: alles passt`); await s.foto('start');
    // Pflicht-Kader: „Nicht dabei“ sendet noch nichts, der Tipp auf den Grund schon
    await s.knopf('a1', 'ab'); ok(!s.gesendet.length && await p.$$eval('[data-zl="a1"] [data-zw^="g-"]', (l) => l.map((x) => x.dataset.zw).join()) === 'g-krank,g-verletzt,g-schule,g-urlaub,g-sonstiges', `${name}: Gründe, ohne „ohne Angabe“`); ok(await s.passt(), `${name}: Gründe passen`); await s.foto('gruende');
    await s.knopf('a1', 'g-krank'); await s.text('a1', 'Nicht dabei · Krank'); await p.waitForFunction(() => !document.querySelector('[data-zl-laeuft]'));
    ok(s.letzte().antwort === 'ab' && s.letzte().grund === 'krank' && s.gesendet.length === 1, `${name}: zwei Tipps, Absage mit Grund`); await s.foto('abgesagt');
    // Ändern, zurücknehmen
    await s.knopf('a1', 'aendern'); await s.knopf('a1', 'zu'); await s.text('a1', 'Du bist dabei'); ok(s.letzte().antwort === 'zu', `${name}: geändert auf dabei`);
    await s.knopf('a1', 'aendern'); await s.knopf('a1', 'weg'); await p.waitForSelector('[data-zl="a1"] [data-zw="zu"]'); await p.waitForFunction(() => !document.querySelector('[data-zl-laeuft]')); ok(s.letzte().antwort === '', `${name}: Antwort zurückgenommen`);
    // Sonstiges: Text ist Pflicht, bleibt bei Fehler stehen
    await s.knopf('a1', 'ab'); await s.knopf('a1', 'g-sonstiges'); let n = s.gesendet.length; await s.knopf('a1', 'senden'); await s.text('a1', 'kurz schreiben'); ok(s.gesendet.length === n, `${name}: Sonstiges braucht Text`);
    s.ablehnen = { ok: false, fehler: 'STATUS', text: 'Das Training hat schon begonnen.' }; await p.fill('[data-zl="a1"] input', 'Zahnarzt <b>'); await s.foto('sonstiges'); await p.press('[data-zl="a1"] input', 'Enter'); await s.text('a1', 'schon begonnen');
    ok(s.letzte().kommentar === 'Zahnarzt <b>' && await s.da('a1', 'zu') && !(await p.$('[data-zl="a1"] .zl-stand')), `${name}: Fehler sichtbar, alter Stand zurück`); s.ablehnen = null;
    // nicht Pflicht: auch ohne Angabe; automatisch zugesagt: gleich „Nicht dabei“
    await s.knopf('a2', 'ab'); await s.knopf('a2', 'g-'); await s.text('a2', 'Nicht dabei'); ok(s.letzte().id === 'a2' && s.letzte().antwort === 'ab' && !s.letzte().grund, `${name}: ohne Angabe`);
    ok(/Automatisch dabei/.test(await p.textContent('[data-zl="a3"]')) && await s.da('a3', 'ab'), `${name}: automatisch dabei`); await s.knopf('a3', 'ab'); await s.knopf('a3', 'g-urlaub'); await s.text('a3', 'Urlaub'); await p.waitForFunction(() => !document.querySelector('[data-zl-laeuft]'));
    await s.knopf('a3', 'aendern'); await s.knopf('a3', 'weg'); await s.text('a3', 'Automatisch dabei'); ok(true, `${name}: zurückgenommen = wieder automatisch`);
    // zwei schnelle Tipps bei langsamem Server: Anzeige springt nicht zurück
    s.warten = 700; await s.knopf('a1', 'zu'); await s.knopf('a2', 'aendern'); await s.knopf('a2', 'zu'); await s.text('a1', 'Du bist dabei'); await s.text('a2', 'Du bist dabei'); await p.waitForTimeout(900); ok(/Du bist dabei/.test(await p.textContent('[data-zl="a1"]')) && /Du bist dabei/.test(await p.textContent('[data-zl="a2"]')), `${name}: beide bleiben stehen`);
    await p.waitForFunction(() => !document.querySelector('[data-zl-laeuft]')); s.warten = 0; await p.waitForTimeout(500); ok(/Du bist dabei/.test(await p.textContent('[data-zl="a1"]')) && s.termine.filter((t) => ['a1', 'a2'].includes(t.id)).every((t) => t.meineAntwort === 'zu'), `${name}: beide gespeichert`); ok(!s.fehler.length, `${name}: Start ohne JS-Fehler ${s.fehler.join('|')}`); await s.zu();
    // ── Terminliste und geöffneter Termin ──
    s = await auf(EVA, 'spieler', '#termine'); p = s.page; await p.click('[data-sicht=liste]'); await p.waitForSelector('#termineListe [data-zl="a1"]'); ok(await s.passt(), `${name}: Liste passt`); await s.foto('liste');
    await s.knopf('a1', 'zu'); await s.text('a1', 'Du bist dabei'); ok(await p.evaluate(() => location.hash) === '#termine' && s.letzte().antwort === 'zu', `${name}: in der Liste, Termin öffnet sich nicht`);
    await p.click('[data-termin="a5"]'); await p.waitForSelector('.td [data-zl="a5"]');
    ok(await p.$eval('.td [data-zl="a5"] [data-zw="zu"]', (k) => k.disabled) && await p.isVisible('.td .ampel-rot') && !(await p.$eval('.td [data-zl="a5"] [data-zw="ab"]', (k) => k.disabled)), `${name}: Rot sperrt „Dabei“, „Nicht dabei“ geht`);
    if (name === 'iphone') ok(await p.$eval('.td [data-zw="ab"]', (k) => k.getBoundingClientRect().bottom < document.getElementById('navi').getBoundingClientRect().top), `${name}: im Termin ohne Rollen sichtbar`);
    ok(await p.evaluate(() => { const z = [...document.querySelectorAll('.td > *')], i = z.findIndex((x) => x.matches('[data-zl]')); return /MS Eugendorf/.test(z[i - 1].textContent) && !document.querySelector('form.zusage'); }), `${name}: gleich unter Datum und Ort`); await s.foto('termin');
    await s.knopf('a5', 'ab'); await s.knopf('a5', 'g-schule'); await s.text('a5', 'Schule'); ok(s.letzte().id === 'a5' && s.letzte().grund === 'schule' && !s.fehler.length, `${name}: im Termin abgesagt ${s.fehler.join('|')}`); await s.zu();
    // ── Trainer:in, die selbst spielt: Knöpfe in der Liste, Startseite wie bisher ──
    s = await auf(BEA, 'trainer', '#start'); p = s.page; await p.waitForSelector('#startNaechste [data-zl="a1"]'); ok(!(await p.$('#startErstes')) && /Hallo Bea/.test(await p.textContent('#seite')) && !s.fehler.length, `${name}: Trainer-Startseite bleibt`); await s.zu();
  }));
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
