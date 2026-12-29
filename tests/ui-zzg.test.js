// Aufruf: node tests/ui-zzg.test.js . /tmp/shots [iphone|klein|pc]  (0.9.91: Erster Einstieg für Eltern und Kinder, Elternteil bestätigen)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', NUR = process.argv[4];
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT = Number(process.env.PORT) || 8837, API = 'https://script.google.com/macros/s/TEST/exec';
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

const LENA = { id: 'M0001', vorname: 'Lena', nachname: 'Muster', kader: ['U13'] }, PAUL = { id: 'M0002', vorname: 'Paul', nachname: 'Muster', kader: ['U11'] };
const KONTO = { name: 'Muster Lena', vorname: 'Lena', email: 'familie.muster@example.at', rollen: ['spieler'], kader: [], spielt: ['U13'], mitgliedsId: 'M0001', kinder: [], wer: '', eltern: null, einstiegFertig: false };
const TRAINERIN = { ...KONTO, name: 'Muster Eva', vorname: 'Eva', rollen: ['trainer', 'spieler'], mitgliedsId: 'M0009', hatTrainerdatei: true };
const OBMANN = { ...KONTO, name: 'Ob Mann', vorname: 'Ob', rollen: ['obmann', 'spieler'], mitgliedsId: 'M0010', wer: 'kind', einstiegFertig: true };
const TERMINE = { ok: true, heute: iso(0), stand: new Date().toISOString(), ferien: [], sperren: [], kaderListe: ['U13'], spieler: true, auswahl: { spielt: ['U13'] }, rueckblick: [],
  termine: [{ id: 'a1', datum: iso(1), beginn: '18:00', ende: '20:00', training: 'U13', kader: 'U13', ort: 'MS Eugendorf', halle: 'MSE', haupt: 'Trainer Tom', status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: '', trainer: [], kannZusagen: true, meineAntwort: '' }] };

/** Server im Kleinen: merkt sich, was die Einführung speichert. */
async function seite(browser, opt, start, { geschwister = false, sprache = 'de', speicher = {} } = {}) {
  let b = JSON.parse(JSON.stringify(start)); const aufrufe = [], fehler = [], ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript((x) => { if (sessionStorage.da) return; sessionStorage.da = 1; Object.keys(x).forEach((k) => localStorage.setItem(k, x[k])); },
    { 'usce.token': 'T', 'usce.benutzer': JSON.stringify(b), 'usce.sprache': sprache, 'usce.mitgliedFrage': 'nein', 'usce.neu.gesehen': '9.9.9', ...speicher });
  const p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message + (process.env.STACK ? e.stack : "")));
  let anfragen = [{ id: 'q1', mail: 'opa@example.at', konto: 'Muster Karl', wer: 'Papa', kind: 'Lena Muster', am: iso(0), vorschlaege: [{ id: 'M0001', name: 'Muster Lena', kader: ['U13'] }, { id: 'M0021', name: 'Muster Lena', kader: ['U18'] }] },
    { id: 'q2', mail: 'x@example.at', konto: 'Fremd Fritz', wer: 'Mama', kind: 'Unbekannt Uli', am: iso(0), vorschlaege: [] }];
  const antwort = (a) => {
    const alle = geschwister ? [LENA, PAUL] : [LENA], hat = () => (b.eltern ? b.eltern.kinder.map((k) => k.id) : []);
    switch (a.aktion) {
      case 'ich': return { ok: true, benutzer: b };
      case 'werSetzen': b = { ...b, wer: a.wer === 'kind' ? 'kind' : 'eltern' }; return { ok: true, wer: b.wer, benutzer: b };
      case 'einstiegKind': {
        const m = a.id ? alle.find((x) => x.id === a.id) : alle.find((x) => a.name.toLowerCase().includes(x.vorname.toLowerCase()));
        if (!m) return { ok: true, treffer: null, text: 'nichts' };
        const kinder = ((b.eltern || {}).kinder || []).concat([{ id: m.id, vorname: m.vorname }]), fremd = b.rollen.length > 1 ? [b.mitgliedsId.split(',')[0]] : [];
        b = { ...b, wer: 'eltern', fanFrei: true, eltern: { wer: a.wer, name: a.wer === 'papa' ? 'Papa' : 'Mama', kinder }, mitgliedsId: fremd.concat(kinder.map((k) => k.id)).join(','), kinder: kinder.length > 1 ? kinder : [] };
        return { ok: true, treffer: m, benutzer: b, weitere: alle.filter((x) => !hat().includes(x.id)).map((x) => ({ id: x.id, vorname: x.vorname })) };
      }
      case 'einstiegAnfrage': return { ok: true, text: 'Deine Anfrage ist beim Obmann.' };
      case 'einstiegFertig': b = { ...b, einstiegFertig: true }; return { ok: true };
      case 'einstiegEntscheiden': anfragen = anfragen.filter((x) => x.id !== a.id); return { ok: true, text: a.ablehnen ? 'Abgelehnt.' : 'Verknüpft.' };
      case 'verteiler': return { ok: false };
      case 'mitglieder': return { ok: true, obmann: true, kaderListe: [], mitglieder: [], elternAnfragen: anfragen };
      case 'termine': return TERMINE;
      case 'profil': return { ok: true, mitglied: true, id: 'M0001', vorname: 'Lena', nachname: 'Muster', kader: ['U13'], email: b.email, kindQrIds: hat(), kinder: b.kinder, weitere: hat().includes('M0002') ? [{ ...PAUL }] : [] };
      case 'kindQr': return { ok: true, art: 'kind', link: 'https://example.invalid/#kind=abc', text: 'Eigener Zugang: einmal scannen.' };
      case 'fan': return { ok: true, heute: iso(0), kaderListe: ['U13'], lieblinge: ['U13'], selbst: true, name: 'Mama', von: 'Lena', folgt: [{ id: 'x', name: 'Lena', kader: ['U13'], erste: true }], spieltage: [] };
      case 'trainingsRegeln': return { ok: true, trainings: [], offen: [], standard: { frist: 24, spaet: 3 } };
      default: return { ok: true, personen: [], liste: [], antraege: [], mitglieder: [], kaderListe: [], termine: [], news: [], spieltage: [], events: [], live: [], fehler: [], buffet: [], beitraege: [], gruppen: [], bilder: {}, vorname: 'Lena' };
    }
  };
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await p.route(API, (r) => { const a = JSON.parse(r.request().postData()); aufrufe.push(a); r.fulfill({ contentType: 'application/json', body: JSON.stringify(antwort(a)) }); });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('#navi:not([hidden])');
  const gab = (n, f = () => true) => aufrufe.some((a) => a.aktion === n && f(a));
  return { p, ctx, fehler, aufrufe, gab, sicht: () => p.evaluate(() => ansicht(benutzer)), titel: (t) => p.waitForFunction((x) => { const h = document.querySelector('#einstieg h2'); return h && h.textContent.includes(x); }, t, { timeout: 9000 }) };
}
const passt = (p) => p.evaluate(() => { const d = document.getElementById('einstieg'); return document.documentElement.scrollWidth <= document.documentElement.clientWidth && (!d || d.scrollWidth <= d.clientWidth + 1); });
/** Führt die laufende Anleitung bis zum Ende, tippt immer genau dorthin, wohin die Hand zeigt. */
async function tourDurch(p, bild) {
  const texte = [];
  for (let i = 0; i < 60; i++) {
    const s = await p.evaluate(() => { if (typeof tour === 'undefined' || !tour) return null; const b = document.getElementById('tourBlase'); return { art: tour.art, i: tour.i, offen: b && !b.hidden, text: b ? b.innerText : '', weiter: !!document.querySelector('#tourBlase [data-tour=weiter]') }; });
    if (!s) return texte;
    if (s.offen && s.art === 'ziel') {
      if (!texte.length || texte[texte.length - 1].i !== s.i) { texte.push(s); await p.waitForTimeout(350); if (bild) await bild('tour' + s.i);
        s.frei = await p.evaluate(() => { if (!tour || !tour.el) return true; const a = tour.el.getBoundingClientRect(), b = document.getElementById('tourBlase').getBoundingClientRect(); return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; }); }
      if (s.weiter) await p.click('#tourBlase [data-tour=weiter]'); else await p.evaluate(() => tour.el.click());
    } else if (s.offen && s.art === 'weg') await p.evaluate(() => tour.el && tour.el.click());
    else if (s.offen && s.art === 'fehlt') { texte.push({ ...s, fehlt: true }); if (s.weiter) await p.click('#tourBlase [data-tour=weiter]'); }
    await p.waitForTimeout(450);
  }
  throw new Error('Anleitung endet nicht: ' + JSON.stringify(texte.slice(-1)));
}

async function mama(browser, t, opt) {
  const s = await seite(browser, opt, KONTO, { geschwister: true }), p = s.p, bild = (n) => p.screenshot({ path: `${OUT}/zzg-${t}-${n}.png` });
  await s.titel('Wem gehöre ich?'); await p.waitForTimeout(400); await bild('1-wem');
  ok(/familie\.muster@example\.at/.test(await p.textContent('#einstieg')) && (await p.$$eval('#einstieg .tut-wer button', (l) => l.map((x) => x.textContent).join())) === 'Mama,Papa,Mir selbst', t + ': fragt mit E-Mail nach Mama, Papa, mir selbst');
  ok(await passt(p), t + ': nichts ragt hinaus');
  await p.click('#einstieg [value=mama]'); await s.titel('Wie heißt dein Kind?'); ok(s.gab('werSetzen', (a) => a.wer === 'mama'), t + ': Mama gespeichert');
  await p.fill('#einKindName', 'Falsch Name'); await p.keyboard.press('Enter'); await p.waitForSelector('[data-ein=anfrage]'); await bild('2-nicht-gefunden');
  ok(!(await p.$('.ein-haken')), t + ': falscher Name wird nicht bestätigt');
  await p.fill('#einKindName', 'lena muster'); await p.click('#einstieg form button'); await p.waitForSelector('.ein-haken'); await p.waitForTimeout(900); await bild('3-gefunden');
  ok(/Lena Muster/.test(await p.textContent('.ein-kinder')) && await passt(p), t + ': Bestätigungszeichen mit Name');
  await p.click('[data-auch=M0002]'); await p.waitForFunction(() => document.querySelectorAll('.ein-haken').length === 2); ok(s.gab('einstiegKind', (a) => a.id === 'M0002'), t + ': Geschwisterkind mit einem Tipp');
  await p.click('[data-ein=weiter]'); await s.titel('Eure Profile sind fertig'); await p.waitForTimeout(300); await bild('4-profile');
  ok((await p.$$('.ein-profil')).length === 3 && await passt(p), t + ': Profile für Mama und beide Kinder');
  await p.click('[data-ein=weiter]'); await s.titel('ein eigenes Handy?'); await bild('5-handy');
  // mittendrin schließen und weitermachen
  await p.reload(); await s.titel('ein eigenes Handy?'); ok(true, t + ': nach dem Schließen geht es dort weiter');
  await p.click('[data-qr=M0002]'); const q = await tourDurch(p, (n) => bild('6-qr-' + n));
  ok(q.length === 2 && !q.some((x) => x.fehlt) && s.gab('kindQr', (a) => a.id === 'M0002'), t + ': Hand führt zum QR-Code des richtigen Kindes ' + JSON.stringify(q.map((x) => x.i)));
  if (t !== 'klein') ok(q.every((x) => x.frei), t + ': das Fenster verdeckt den QR-Code nicht');
  await s.titel('auch Lena'); ok(true, t + ': danach die Frage fürs andere Kind');
  await p.click('[data-ein=nein]'); await s.titel('Kurz durch die App'); await p.click('[data-ein=los]');
  const w = await tourDurch(p, (n) => bild('7-' + n)), verdeckt = w.filter((x) => !x.frei).map((x) => x.i), alles = w.map((x) => x.text).join('\n'); ok(!verdeckt.length, t + ': kein Schritt verdeckt sein Ziel ' + verdeckt);
  ok(!w.some((x) => x.fehlt) && /alle Termine/.test(alles) && /Ein Tipp genügt/.test(alles) && /12 Stunden/.test(alles) && /hier wechselst du/i.test(alles) && /Benachrichtigungen/.test(alles) && /nachlesen/.test(alles), t + ': Minitutorial zeigt Termine, Zusage, Absagegrund, Ansichten, Menü');
  await s.titel('Welches Handy hast du?'); await p.waitForTimeout(400); await bild('8-handy');
  const inst = () => p.textContent('#einstieg .tut-install'), an = () => p.$$eval('[data-geraet][aria-pressed=true]', (l) => l.map((x) => x.dataset.geraet).join());
  ok(await an() === (t === 'iphone' ? 'ios' : '') && s.gab('einstiegFertig') && await passt(p), t + ': erkanntes Gerät ist vorausgewählt, am PC keines');
  await p.click('[data-geraet=android]'); ok(/Chrome/.test(await inst()) && !/Safari/.test(await inst()) && await an() === 'android', t + ': Android → Chrome'); await bild('8-android');
  await p.click('[data-geraet=ios]'); ok(/Teilen-Symbol/.test(await inst()) && !/Chrome|Nur in/.test(await inst()), t + ': iPhone → Teilen-Symbol');
  await p.reload(); await s.titel('Welches Handy hast du?'); ok(true, t + ': auch hier geht es nach dem Schließen weiter');
  await p.click('[data-ein=weiter]'); await s.titel('Herzlich willkommen im USCE Volleyball!'); await p.waitForTimeout(900); await bild('9-ende');
  ok(await p.$eval('.ein-ende img', (i) => i.complete && i.naturalWidth > 0) && await passt(p), t + ': Widder mit Daumen hoch');
  ok(await widder(p) === 'dame', t + ': Mama begrüßt die Widderdame');
  await p.click('[data-ein=fertig]'); await p.waitForSelector('[data-zum-kind]'); await p.waitForTimeout(500); await bild('9-fan-start');
  ok(await s.sicht() === 'fan' && /Hallo Mama/.test(await p.textContent('#seite')) && s.gab('einstiegFertig'), t + ': landet in der Fan-Ansicht');
  ok((await p.$$eval('#ansichtLeiste button', (l) => l.map((x) => x.textContent.trim()).join())) === 'Fan,Kinder', t + ': zwei Ansichten: Fan, Kinder');
  ok((await p.textContent('#profilKnopf')).trim() === 'M', t + ': Profilknopf zeigt Mama');
  await p.click('[data-zum-kind=M0002]'); await p.waitForFunction(() => location.hash === '#termine' && ansicht(benutzer) === 'spieler'); ok(await p.evaluate(() => localStorage.getItem('usce.kind')) === 'M0002', t + ': Knopf führt zu den Trainings des richtigen Kindes');
  await p.click('[data-sicht=liste]'); await p.waitForSelector('[data-zl]'); await bild('10-kind-termine');
  await p.evaluate(() => ansichtWaehlen('fan')); await p.waitForTimeout(300); ok(await s.sicht() === 'fan', t + ': zurück zu Fan');
  await p.evaluate(() => { location.hash = '#profil'; }); await p.waitForSelector('[data-profil-kind]'); await p.waitForTimeout(300); await bild('11-fan-profil');
  await p.click('[data-profil-kind]'); await p.waitForFunction(() => location.hash === '#profil' && ansicht(benutzer) === 'spieler'); ok(true, t + ': vom Fan-Profil ins Profil des Kindes');
  await p.reload(); await p.waitForSelector('#navi:not([hidden])'); await p.waitForTimeout(2500);
  ok(!(await p.$('#einstieg')) && await s.sicht() === 'fan', t + ': kommt nur einmal, App öffnet als Fan');
  await p.evaluate(() => { location.hash = '#termine'; }); await p.waitForTimeout(500); ok(await s.sicht() === 'spieler', t + ': Link auf Termine öffnet die Ansicht des Kindes');
  ok(!s.fehler.length, t + ': keine JS-Fehler ' + s.fehler.join(' | ')); await s.ctx.close();
}

const widder = (p) => p.$$eval('.ein-ende img', (l) => l.map((i) => /widder-(\w+)/.exec(i.src)[1]).join());
async function rest(browser, t, opt) {
  // Papa, ein Kind, Englisch, Name passt nicht → Anfrage
  let s = await seite(browser, opt, KONTO, { sprache: 'en' }), p = s.p;
  await s.titel('Who do I belong to?'); await p.click('#einstieg [value=papa]'); await s.titel('your child’s name');
  await p.fill('#einKindName', 'Uli Unbekannt'); await p.keyboard.press('Enter'); await p.click('[data-ein=anfrage]'); await p.waitForSelector('[data-ein=danach]'); ok(s.gab('einstiegAnfrage', (a) => a.name === 'Uli Unbekannt' && a.wer === 'papa'), t + ': Anfrage an den Obmann (EN)');
  await p.click('[data-ein=danach]'); await s.titel('A quick tour'); await p.click('[data-ein=spaeter]'); ok(!(await p.$('#einstieg')), t + ': „Später“ schließt');
  await p.reload(); await s.titel('A quick tour'); await p.click('[data-ein=los]'); const w = await tourDurch(p); ok(w.length >= 8 && /All dates are here/.test(w[0].text) && !/Hier |Wichtig/.test(w.map((x) => x.text).join()), t + ': Minitutorial auf Englisch, ' + w.length + ' Schritte');
  await s.titel('Which phone do you have?'); await p.click('[data-geraet=android]'); ok(/Open this page in Chrome/.test(await p.textContent('.tut-install')), t + ': Anleitung auf Englisch'); await p.click('[data-ein=weiter]'); await s.titel('Welcome to USCE Volleyball!'); ok(await widder(p) === 'herr', t + ': Papa begrüßt der Widder'); await p.screenshot({ path: `${OUT}/zzg-${t}-en-ende.png` }); ok(!s.fehler.length, t + ': keine JS-Fehler (EN) ' + s.fehler.join(' | ')); await s.ctx.close();
  // Papa mit einem Kind: Ansicht heißt wie das Kind
  s = await seite(browser, opt, KONTO); p = s.p; await s.titel('Wem gehöre ich?'); await p.click('#einstieg [value=papa]'); await s.titel('Wie heißt'); await p.fill('#einKindName', 'Lena'); await p.keyboard.press('Enter'); await p.waitForSelector('.ein-haken'); await p.click('[data-ein=weiter]'); await s.titel('Eure Profile');
  ok(/zwischen „Fan“ und „Lena“/.test(await p.textContent('#einstieg')) && (await p.$$eval('#ansichtLeiste button', (l) => l.map((x) => x.textContent.trim()).join())) === 'Fan,Lena', t + ': Ansichten Fan und Lena');
  await p.screenshot({ path: `${OUT}/zzg-${t}-papa-profile.png` });
  await p.click('[data-ein=weiter]'); await s.titel('Hat Lena ein eigenes Handy?'); await p.click('[data-qr]'); await p.waitForFunction(() => typeof tour !== 'undefined' && tour); await p.keyboard.press('Escape'); await s.titel('Kurz durch die App'); ok(true, t + ': Anleitung abgebrochen → Einführung geht weiter'); await s.ctx.close();
  // Welcher Widder? Kinder und Damen 'w', Herren 'm', nicht bekannt beide
  for (const [w, soll] of [['w', 'dame'], ['m', 'herr'], ['', 'dame,herr']]) {
    s = await seite(browser, opt, { ...KONTO, widder: w }); p = s.p; await s.titel('Wem gehöre ich?'); await p.click('#einstieg [value=kind]'); await s.titel('Kurz durch'); await p.click('[data-ein=nein]'); await s.titel('Welches Handy'); await p.click('[data-ein=weiter]'); await s.titel('Herzlich'); await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/zzg-${t}-widder-${w || 'beide'}.png` });
    ok(await widder(p) === soll && await passt(p) && await p.$$eval('.ein-ende img', (l) => l.every((i) => i.naturalWidth > 0)), t + ': Widder ' + (w || 'unbekannt') + ' → ' + soll); await s.ctx.close();
  }
  // Mir selbst
  s = await seite(browser, opt, KONTO); p = s.p; await s.titel('Wem gehöre ich?'); await p.click('#einstieg [value=kind]'); await s.titel('Kurz durch die App'); await p.click('[data-ein=nein]'); await s.titel('Welches Handy'); await p.click('[data-ein=weiter]'); await s.titel('Herzlich willkommen'); await p.click('[data-ein=fertig]'); await p.waitForTimeout(300);
  ok(await s.sicht() === 'spieler' && !(await p.$('#einstieg')), t + ': „Mir selbst“ → normale Mitgliederansicht'); await s.ctx.close();
  // Trainerin und Mama
  s = await seite(browser, opt, TRAINERIN); p = s.p; await s.titel('Wem gehöre ich?'); await p.click('#einstieg [value=mama]'); await s.titel('Wie heißt'); await p.fill('#einKindName', 'Lena'); await p.keyboard.press('Enter'); await p.waitForSelector('.ein-haken'); await p.click('[data-ein=weiter]'); await s.titel('Eure Profile');
  ok(/bisherigen Ansichten bleiben/.test(await p.textContent('#einstieg')) && (await p.$$eval('.as-karte b', (l) => l.map((x) => x.textContent).join())) === 'Fan,Mitglied,Trainer:in' && await p.evaluate(() => startStandard(benutzer)) === 'spieler', t + ': Trainerin behält ihre Ansichten'); await s.ctx.close();
  // Bestehende Nutzer:innen und zweites Gerät
  s = await seite(browser, opt, KONTO, { speicher: { 'usce.tutorial.start': '2026-12-17' } }); await s.p.waitForTimeout(2000); ok(!(await s.p.$('#einstieg')), t + ': wer die App schon nutzt, wird nicht gefragt'); await s.ctx.close();
  s = await seite(browser, opt, { ...KONTO, wer: 'kind', einstiegFertig: true }); await s.p.waitForTimeout(2000); ok(!(await s.p.$('#einstieg')), t + ': auf dem zweiten Gerät nicht nochmals'); await s.ctx.close();
  // Obmann bestätigt
  s = await seite(browser, opt, OBMANN, { speicher: { 'usce.tutorial.start': 'x', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'obmann' } }); p = s.p; await p.evaluate(() => { location.hash = '#mitglieder'; }); await p.waitForSelector('#elternAnfragen'); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/zzg-${t}-obmann.png` });
  ok(await passt(p) && !(await p.$('.eltern-form input:checked')), t + ': Obmann sieht Anfragen, bei zwei Treffern ist nichts vorausgewählt');
  await p.click('[data-id=q1] [type=submit]'); ok(!s.gab('einstiegEntscheiden'), t + ': ohne Auswahl geschieht nichts'); await p.click('[data-id=q1] input[value=M0001]'); await p.click('[data-id=q1] [type=submit]'); await p.waitForFunction(() => /Verknüpft/.test(document.querySelector('[data-id=q1] .meldung').textContent));
  ok(s.gab('einstiegEntscheiden', (a) => a.id === 'q1' && a.mitglied === 'M0001'), t + ': bestätigt'); await p.click('[data-id=q2] [data-ablehnen]'); ok(!s.gab('einstiegEntscheiden', (a) => a.ablehnen), t + ': Ablehnen fragt nach'); await p.click('[data-id=q2] [data-ablehnen]'); await p.waitForTimeout(300); ok(s.gab('einstiegEntscheiden', (a) => a.id === 'q2' && a.ablehnen), t + ': abgelehnt');
  ok(!s.fehler.length, t + ': keine JS-Fehler (Obmann) ' + s.fehler.join(' | ')); await s.ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), alle = { iphone: { ...devices['iPhone 13'] }, klein: { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }, pc: { viewport: { width: 1280, height: 900 } } };
  for (const [t, opt] of Object.entries(alle)) if (!NUR || NUR === t) { await mama(browser, t, opt); await rest(browser, t, opt); }
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER:', e); process.exit(1); });
