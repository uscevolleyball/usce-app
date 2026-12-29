// Aufruf: node tests/ui-zz.test.js . /tmp/shots [Variante]  (0.9.70/71: Zeitstrahl 1.9.–31.8. über der Terminliste, „Heute“ als Regler)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8829, API = 'https://script.google.com/macros/s/TEST/exec';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const P = (rollen) => ({ name: 'Muster Max', vorname: 'Max', email: 'm@x.at', rollen, kader: ['U18'], spielt: ['U18'], mitgliedsId: 'M1', kinder: [], hatTrainerdatei: true });
let aufrufe, warten = 0, kaputt = false;
const SB = (() => { const h = new Date(), j = h.getMonth() >= 8 ? h.getFullYear() : h.getFullYear() - 1; return { von: j + '-09-01', bis: (j + 1) + '-08-31' }; })();
const tage = (von, bis) => Math.round((new Date(bis + 'T12:00') - new Date(von + 'T12:00')) / 864e5);
function termine(a) {   // jeden 3. Tag ein Training
  const t = (n) => ({ id: 't' + n, datum: iso(n), tag: '', beginn: '18:00', ende: '20:00', training: 'U18', kader: 'U18', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Muster Max', status: 'geplant', grund: '', hinweis: '', trainer: [], gefuehrtVon: '', assistenz: [], meins: true, vergangen: n < 0, kannAssistenz: n < 0 });
  const zurueck = a.saison ? tage(SB.von, iso(0)) : 14, vor = a.bisEnde ? tage(iso(0), SB.bis) : 70, l = [], rb = [];
  for (let n = 1; n <= vor; n += 3) l.push(t(n));
  for (let n = -1; n >= -zurueck; n -= 3) rb.push(t(n));
  if (a.saison && zurueck) rb.push(t(-zurueck));
  return { ok: true, saison: !!a.saison, rueckblickAb: iso(-zurueck), termine: l, rueckblick: rb, sperren: [], ferien: [], kaderListe: ['U18'], trainerListe: [], auswahl: { kader: ['U18'], spielt: ['U18'] }, von: iso(0), bis: iso(vor), stand: new Date().toISOString() };
}
async function seite(browser, opt, b, ansicht, hash, speicher = {}) {
  aufrufe = []; const fehler = [], ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { if (sessionStorage.da) return; sessionStorage.da = 1; Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])); },
    Object.assign({ 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.tutorial.start': 'x', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.sprache': 'de', 'usce.mitgliedFrage': 'nein', 'usce.startansicht': 'zuletzt', 'usce.ansicht': ansicht, 'usce.thema': opt.colorScheme === 'light' ? 'hell' : 'dunkel' }, speicher));
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, async (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); if (a.bisEnde && warten) await new Promise((w) => setTimeout(w, warten)); let x = { ok: true, news: [], bilder: {}, fahrten: [], chat: [], spieltage: [], events: [], live: [], personen: [], kaderListe: [], gruppen: [], liste: [] };
    if (a.aktion === 'ich') x = { ok: true, benutzer: b };
    if (a.aktion === 'termine') x = a.bisEnde && kaputt ? { ok: false, fehler: 'X', text: 'Server streikt.' } : termine(a);
    if (a.aktion === 'trainingsRegeln') x = { ok: true, trainings: [], offen: [], haupttrainer: false, zusageStandard: '' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }); });
  await p.goto(`http://localhost:${PORT}/${hash}`); await p.waitForSelector('#navi:not([hidden])');
  return { p, ctx, fehler };
}

const lage = (p) => p.evaluate(() => {
  const r = (e) => e && e.getBoundingClientRect(), zs = r(document.getElementById('zeitstrahl')), navi = r(document.getElementById('navi')).top, kopf = Math.max(...[...document.querySelectorAll('.kopf, .kopf > .ansicht-leiste:not([hidden])')].map((x) => r(x).bottom));
  const schau = document.querySelector('.zs-schau'), alle = [...document.querySelectorAll('#termineListe .tk-tag')], tage = schau ? [...schau.querySelectorAll('.tk-tag')] : alle, oben = tage.find((e) => r(e).bottom > zs.bottom + 2);
  const k = document.querySelector('.zs-regler'), h = r(k), pf = r(document.querySelector('.zs-pfeil')), li = r(document.querySelector('.zs-linie')), a = r(document.querySelector('[data-anfang]')), e = r(document.querySelector('[data-ende]')), aus = r(document.getElementById('vergangenesAus'));
  return { text: k.textContent, oben: oben && oben.dataset.tag, obenY: oben && r(oben).top - zs.bottom, alle: alle.map((x) => x.dataset.tag), da: tage.filter((x) => r(x).bottom > zs.bottom && r(x).top < navi).map((x) => x.dataset.tag), p: (pf.left + pf.width / 2 - li.left) / li.width, mitte: h.left + h.width / 2 - pf.left - pf.width / 2, ueber: h.bottom <= pf.top + 1,
    klebt: Math.abs(zs.top - kopf) < 2, frei: h.left >= 0 && h.right <= innerWidth && a.right < li.left && e.left > li.right, aus: !!aus && aus.top > zs.bottom && aus.bottom <= navi, ausDa: !!aus, heute: document.querySelectorAll('[data-heute]').length, breit: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    li: { x: li.left, b: li.width }, kx: h.left + h.width / 2, ky: h.top + h.height / 2, laedt: k.classList.contains('laedt'), zieht: !!document.querySelector('.zs-mitte.zieht'), zug: reglerZug, y: scrollY, schau: !!schau, lagen: tage.filter((x) => r(x).bottom > zs.bottom && r(x).top < navi).map((x) => x.dataset.tag + '@' + Math.round(r(x).top) + '/' + Math.round(r(x).left) + '/' + Math.round(r(x).width)).join(' '), auswahl: String(getSelection()), griff: document.body.classList.contains('navi-druck') };
});
const ruhe = async (p) => { let y = -1; for (let i = 0; i < 40; i++) { const n = await p.evaluate(() => scrollY); if (n === y) break; y = n; await p.waitForTimeout(100); } await p.waitForTimeout(60); };
const kurz = (d) => Number(d.slice(8)) + '.' + Number(d.slice(5, 7)) + '.';
const naechster = (alle, ziel) => alle.reduce((x, d) => (!x || Math.abs(tage(d, ziel)) <= Math.abs(tage(x, ziel)) ? d : x), '');
const nah = (a, b, l) => Math.abs(tage(a, b)) <= Math.ceil(2 * 364 / l.li.b);   // ein Bildpunkt sind 2 bis 3 Tage
const fertig = (p) => p.waitForFunction(() => terminVoll && !vollLaden.laeuft);
async function variante(browser, t, opt) {
  const foto = (p, n) => p.screenshot({ path: `${OUT}/zz-${t}-${n}.png` }), SAISON = tage(SB.von, SB.bis);
  for (const ansicht of ['trainer', 'spieler', 'obmann']) {
    warten = 0; kaputt = false;
    const { p, ctx, fehler } = await seite(browser, opt, P(['obmann', 'trainer', 'spieler']), ansicht, '#termine'), T = t + '/' + ansicht;
    await p.click('[data-sicht=liste]'); await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(300); await foto(p, ansicht + '-1-start');
    let l = await lage(p); const soll = tage(SB.von, iso(0)) / SAISON;
    ok(l.text === 'Heute' && Math.abs(l.p - soll) < 0.02 && Math.abs(l.mitte) < 1.5 && l.ueber, `${T}: Regler steht auf Heute (${l.p.toFixed(3)} / ${soll.toFixed(3)})`);
    ok(l.alle[0] === iso(1) && !l.ausDa, T + ': Liste beginnt heute, Vergangenes zu');
    ok(l.frei && l.breit && l.heute === 1, T + ': nichts überdeckt ' + JSON.stringify([l.frei, l.breit, l.heute]));
    ok(!aufrufe.some((a) => a.bisEnde || a.saison), T + ': beim Öffnen nur der kurze Zeitraum');
    ok(!!(await p.$('#letzteTage')) === (ansicht !== 'spieler'), T + ': Hinweis zum Nachtragen nur für Trainer:in/Obmann');
    // Ziehen: Liste läuft mit, noch bevor die ganze Saison da ist
    warten = 700; await p.locator('.zs-regler').scrollIntoViewIfNeeded(); l = await lage(p);
    const x = (teil) => l.li.x + l.li.b * teil;
    const ziehen = async (teil) => { await p.mouse.move(x(teil), l.ky, { steps: 6 }); await p.waitForTimeout(80); return lage(p); };
    await p.mouse.move(l.kx, l.ky); await p.mouse.down(); let m = await ziehen(soll + 0.1);
    ok(m.zieht && m.laedt && m.text === kurz(m.oben) && m.klebt && Math.abs(m.p - soll - 0.1) < 0.02, `${T}: Regler folgt dem Finger, oben steht ${m.oben} (${m.text})`); l.ky = m.ky;
    await fertig(p); m = await ziehen(0.8); await foto(p, ansicht + '-2-mai');
    const tagBei = (teil) => { const d = new Date(SB.von + 'T12:00'); d.setDate(d.getDate() + Math.round(teil * SAISON)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    ok(nah(m.zug, tagBei(0.8), l) && m.oben === naechster(m.alle, m.zug) && m.text === kurz(m.oben) && m.obenY >= 0 && m.obenY < 20, `${T}: oberster Termin ist der nächste zum Regler (${m.oben} / ${m.zug} / ${tagBei(0.8)})`);
    m = await ziehen(soll + 2 / l.li.b); ok(m.text === 'Heute' && m.oben === iso(1), T + ': beim Drüberfahren steht „Heute“');
    m = await ziehen(0.1); await foto(p, ansicht + '-3-okt'); ok(nah(m.zug, tagBei(0.1), l) && m.oben === naechster(m.alle, m.zug) && m.text === kurz(m.oben) && m.oben < iso(0), `${T}: Vergangenes klappt beim Ziehen auf (${m.oben})`);
    const e1 = await ziehen(0.5), e2 = await ziehen(1), e3 = await ziehen(0.3); ok(e1.y === e2.y && e2.y === e3.y && e1.schau && e1.oben !== e3.oben && e1.klebt && e2.klebt && e3.klebt, `${T}: beim Ziehen steht die Seite still (${e1.y})`);
    ok(e1.griff && !e1.auswahl, T + ': beim Ziehen wird kein Text markiert');
    await ziehen(1); const vor = await lage(p); await foto(p, ansicht + '-3b-ende-zug'); await p.mouse.up(); await p.waitForTimeout(250); const nach = await lage(p); await foto(p, ansicht + '-3c-ende-los');
    ok(!nach.schau && !nach.griff && nach.lagen === vor.lagen, `${T}: Ende loslassen verschiebt nichts (${vor.lagen} → ${nach.lagen})`);
    await p.mouse.move(nach.kx, nach.ky); await p.mouse.down(); m = await ziehen(0.1);
    await p.mouse.up(); await p.waitForTimeout(250); let n = await lage(p); ok(n.lagen === m.lagen && !n.schau, `${T}: Loslassen verschiebt nichts (${m.lagen} → ${n.lagen})`); ok(n.aus, T + ': „Vergangenes ausblenden“ sichtbar'); ok(n.oben === m.oben && !n.zieht && Math.abs(n.p - 0.1) < 0.02, T + ': nach dem Loslassen bleibt alles stehen');
    ok(aufrufe.filter((a) => a.bisEnde).length === 1, T + ': Saison nur einmal geladen');
    // Rollen: Regler läuft mit; leises Nachladen verschiebt nichts
    await p.evaluate(() => scrollBy(0, 900)); await ruhe(p); n = await lage(p); ok(n.oben > m.oben && n.text === kurz(n.oben) && n.klebt && Math.abs(n.p - tage(SB.von, n.oben) / SAISON) < 0.02, `${T}: beim Rollen läuft der Regler mit (${n.text})`);
    const y = await p.evaluate(() => scrollY); await p.evaluate(() => termineStill()); await p.waitForTimeout(900); await ruhe(p); ok(Math.abs(await p.evaluate(() => scrollY) - y) < 3 && (await lage(p)).text === n.text, T + ': leises Nachladen verschiebt nichts');
    // Termin öffnen und zurück
    await p.evaluate((d) => document.querySelector(`[data-tag="${d}"] .tk`).click(), n.oben); await p.waitForSelector('[data-zurueck]'); await p.click('[data-zurueck]'); await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(900); await ruhe(p);
    const z = await lage(p); ok(z.oben === n.oben && z.text === n.text, `${T}: zurück an derselben Stelle (${z.oben})`);
    // Antippen = heute, Linie antippen = dorthin, Enden
    await p.click('.zs-regler'); await p.waitForTimeout(500); await ruhe(p); n = await lage(p); ok(n.text === 'Heute' && n.oben === iso(1), `${T}: Regler antippen springt zu heute (${n.text}, ${n.oben})`);
    await p.mouse.click(x(0.7), n.ky + 32); await ruhe(p); n = await lage(p); ok(Math.abs(tage(n.oben, tagBei(0.7))) <= Math.ceil(2 * 364 / l.li.b) + 2, `${T}: Linie antippen (${n.oben})`);
    await p.click('[data-anfang]'); await ruhe(p); n = await lage(p); await foto(p, ansicht + '-4-sept'); ok(n.oben === SB.von && n.text === '1.9.' && n.p < 0.01 && n.aus && n.alle.includes(iso(-1)), `${T}: Anfang (${n.oben}, ${n.text})`);
    await p.click('[data-ende]'); await ruhe(p); n = await lage(p); await foto(p, ansicht + '-5-ende'); ok(n.da.includes(n.alle[n.alle.length - 1]) && n.p > 0.99, T + ': Ende, letzter Termin sichtbar');
    ok(await p.locator('#saisonEnde').count() === 1, T + ': Hinweis Saisonende');
    // mit dem Finger (Berührung statt Maus)
    if (opt.hasTouch) {
      await p.evaluate(() => document.querySelector('[data-heute]').click()); await p.waitForTimeout(500); await ruhe(p); n = await lage(p);
      const c = await ctx.newCDPSession(p), tipp = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: n.ky }] });
      await tipp('touchStart', n.kx); for (let i = 1; i <= 6; i++) await tipp('touchMove', n.kx + i * 10); await p.waitForTimeout(100);
      const f = await lage(p); await tipp('touchEnd'); await p.waitForTimeout(250); const g = await lage(p);
      ok(f.zieht && f.oben > n.oben && f.klebt && !g.zieht && g.oben === f.oben, `${T}: Ziehen mit dem Finger (${n.oben} → ${g.oben})`);
    }
    // Tastatur
    await p.focus('.zs-regler'); await p.keyboard.press('Home'); await ruhe(p); await p.keyboard.press('ArrowRight'); await ruhe(p); n = await lage(p); ok(n.oben === naechster(n.alle, tagBei(7 / SAISON)), T + ': Pfeiltaste, eine Woche weiter');
    // Ausblenden
    await p.evaluate(() => document.getElementById('vergangenesAus').click()); await ruhe(p); n = await lage(p); ok(!n.ausDa && n.alle[0] === iso(1) && n.text === 'Heute' && n.oben === iso(1), T + ': Vergangenes ausgeblendet');
    // andere Ansichten behalten ihren Heute-Knopf; Neustart beginnt wieder kurz
    await p.evaluate(() => document.querySelector('[data-sicht=woche]').click()); ok(await p.locator('.kal-dialog [data-kal-heute]').count() === 1, T + ': Woche mit eigenem Heute-Knopf'); await p.click('[data-kal-zurueck]'); await p.waitForSelector('.kal-dialog', { state: 'detached' });
    await p.evaluate(() => document.querySelector('[data-sicht=liste]').click()); aufrufe.length = 0; await p.reload(); await p.click('[data-sicht=liste]'); await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(300); ok(!aufrufe.some((a) => a.bisEnde) && (await lage(p)).text === 'Heute', T + ': Neustart lädt nur den kurzen Zeitraum');
    // Anfang direkt nach dem Öffnen: springt nach dem Laden; Serverfehler: Meldung, Liste bleibt
    await p.click('[data-anfang]'); await fertig(p); await ruhe(p); ok((await lage(p)).oben === SB.von, T + ': Anfang springt nach dem Laden');
    await p.reload(); await p.click('[data-sicht=liste]'); await p.waitForSelector('#zeitstrahl'); await p.waitForTimeout(300); kaputt = true; await p.click('[data-ende]'); await p.waitForSelector('.kurz-meldung.fehler'); ok((await lage(p)).alle.length > 10 && await p.evaluate(() => !terminVoll), T + ': Fehler beim Laden, Liste bleibt');
    ok(!fehler.length, T + ': keine Skriptfehler ' + fehler.join(' | ')); await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch(), nur = process.argv[4];
  const v = { iphone: { ...devices['iPhone 13'] }, hell: { ...devices['iPhone 13'], colorScheme: 'light' }, klein: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }, pc: { viewport: { width: 1280, height: 850 } } };
  for (const k of Object.keys(v)) if (!nur || nur === k) await variante(browser, k, v[k]);
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
