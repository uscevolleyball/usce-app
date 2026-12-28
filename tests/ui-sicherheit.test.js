// Aufruf: node tests/ui-sicherheit.test.js . /tmp/shots  (0.9.129: Content-Security-Policy, Kassier-Seite, überall abmelden, Serverdiagnose)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8893;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = { name: 'Muster Mia', vorname: 'Mia', email: 'mia@x.at', rollen: ['admin', 'spieler'], kader: [], spielt: ['U18'], mitgliedsId: 'M0001', wer: 'kind', kinder: [] };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const skripte = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => 'sha256-' + crypto.createHash('sha256').update(m[1]).digest('base64'));
  ok(skripte.length === 1 && skripte.every((h) => csp.includes(h)), 'Prüfwert des Startskripts stimmt');
  ok(!/script-src[^;]*unsafe/.test(csp) && !/\son(click|error|load)=/.test(html), 'keine eingebetteten Skripte erlaubt oder nötig');

  const br = await chromium.launch();
  const neu = async (benutzer, antworten = {}) => {
    const ctx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    const z = { anfragen: [], csp: [], fehler: [] };
    ctx.on('page', (p) => { p.on('console', (m) => { if (/Content Security Policy/.test(m.text())) z.csp.push(m.text()); }); p.on('pageerror', (e) => z.fehler.push(e.message)); });
    await ctx.route('https://script.google.com/**', (r) => {
      const a = JSON.parse(r.request().postData()); z.anfragen.push(a);
      r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(antworten[a.aktion] || (a.aktion === 'ich' ? { ok: true, benutzer } : { ok: true, news: [], termine: [], rueckblick: [], sperren: [], ferien: [] })) });
    });
    if (benutzer) await ctx.addInitScript((b) => { try { sessionStorage.length; } catch (e) { return; } if (sessionStorage.getItem('da')) return; sessionStorage.setItem('da', '1'); localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(b)); localStorage.setItem('usce.tutorial.start', 'x'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); }, benutzer);
    return { ctx, z, p: await ctx.newPage() };
  };

  // Kassier-Seite
  const LINK = 'ab'.repeat(32);
  { const { ctx, z, p } = await neu(null, { kassierInfo: { ok: true, name: '<b>Müßig</b> Jörg', titel: 'November 2026', summe: '92,50 €', erledigt: '' }, kassierErledigt: { ok: true, text: '✓ Danke! Als überwiesen bestätigt.' } });
    await p.goto(URL0 + 'kassier.html#' + LINK); await p.waitForSelector('#knopf:visible');
    ok(/<b>Müßig<\/b> Jörg · November 2026 · Betrag: 92,50 €/.test(await p.textContent('#info')), 'Kassier: Angaben als Text, kein HTML');
    ok(z.anfragen.length === 1 && z.anfragen[0].aktion === 'kassierInfo' && z.anfragen[0].link === LINK, 'Öffnen bestätigt noch nichts');
    await p.screenshot({ path: OUT + '/kassier.png' });
    await p.click('#knopf'); await p.waitForFunction(() => /Danke/.test(document.getElementById('meldung').textContent));
    ok(z.anfragen.filter((a) => a.aktion === 'kassierErledigt' && a.link === LINK).length === 1 && !(await p.isVisible('#knopf')), 'Knopf „Überweisung erledigt“ bestätigt genau einmal');
    ok(!z.csp.length && !z.fehler.length, 'Kassier: keine Fehler ' + JSON.stringify([z.csp, z.fehler])); await ctx.close(); }
  { const { ctx, z, p } = await neu(null, { kassierInfo: { ok: false, text: 'Dieser Link ist ungültig oder abgelaufen.' } });
    await p.goto(URL0 + 'kassier.html#kaputt'); await p.waitForFunction(() => /ungültig/.test(document.getElementById('meldung').textContent)); ok(!z.anfragen.length && !(await p.isVisible('#knopf')), 'kaputter Link fragt den Server nicht');
    await p.goto(URL0 + 'kassier.html?x#' + LINK); await p.waitForFunction(() => /ungültig/.test(document.getElementById('meldung').textContent)); ok(!(await p.isVisible('#knopf')), 'abgelaufener Link ohne Knopf'); await ctx.close(); }

  // App: Richtlinie wirkt, Menü
  { const { ctx, z, p } = await neu(B, { ueberallAbmelden: { ok: true, text: 'Du bist auf allen Geräten abgemeldet.' }, diagnose: { ok: true, version: '0.9.129', langsam: [{ am: new Date().toISOString(), aktion: 'termine', ansicht: 'obmann', ms: 7400 }], fehlerLetzter: { am: new Date().toISOString(), aktion: 'news', ansicht: '', text: '<img src=x>', zeilen: ['App.gs:1'] } } });
    await p.goto(URL0); await p.waitForSelector('#navi:not([hidden])');
    ok(!z.csp.length, 'App startet ohne Verstoß gegen die Richtlinie ' + JSON.stringify(z.csp));
    const push = await p.evaluate(async () => { const a = await import('./vendor/firebase/firebase-app.js'), m = await import('./vendor/firebase/firebase-messaging.js'); return [a.SDK_VERSION, typeof m.getToken, a.initializeApp(window.USCE_CONFIG.firebase, 'test').options.projectId]; });
    ok(push.join() === '13.5.1,function,usce-app', 'Push-Bibliothek lädt: ' + push);
    await p.click('#menueKnopf'); ok(await p.isVisible('#knopfUeberall'), 'Knopf „Auf allen Geräten abmelden“'); await p.locator('#knopfUeberall').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/menue.png' });
    await p.click('#menueInfo summary'); await p.click('#knopfDiagnose'); await p.waitForFunction(() => /7\.4 s/.test(document.getElementById('diagnoseText').textContent));
    ok(/<img src=x>/.test(await p.textContent('#diagnoseText')) && !(await p.$('#diagnoseText img')), 'Serverdiagnose als reiner Text');
    p.once('dialog', (d) => d.dismiss()); await p.click('#knopfUeberall'); await p.waitForTimeout(150); ok(!z.anfragen.some((a) => a.aktion === 'ueberallAbmelden') && await p.evaluate(() => !!localStorage.getItem('usce.token')), 'Abbrechen meldet nicht ab');
    p.once('dialog', (d) => d.accept()); await p.click('#knopfUeberall'); await p.waitForSelector('#ansichtLogin:not([hidden])');
    ok(z.anfragen.some((a) => a.aktion === 'ueberallAbmelden' && a.token === 'T') && await p.evaluate(() => !localStorage.getItem('usce.token')), 'überall abgemeldet, auch hier');
    ok(!z.fehler.length, 'keine Skriptfehler ' + z.fehler);
    // Eingeschleustes darf nicht laufen (die Verstöße danach sind gewollt)
    const boese = await p.evaluate(async () => { window.pwn = 0; const d = document.createElement('div'); d.innerHTML = '<img src="x" onerror="window.pwn=1">'; document.body.append(d); const s = document.createElement('script'); s.textContent = 'window.pwn=2'; document.body.append(s);
      let raus = true; try { await fetch('https://example.org/?t=1', { mode: 'no-cors' }); } catch (e) { raus = false; } await new Promise((w) => setTimeout(w, 200)); return [window.pwn, raus]; });
    ok(boese[0] === 0 && boese[1] === false && z.csp.length >= 3, 'eingeschleustes Skript läuft nicht und nichts geht an fremde Server'); await ctx.close(); }
  for (const [name, b, sicht] of [['QR-Zugang', { ...B, rollen: ['spieler'], email: 'm0001@kind.usce.invalid' }, false], ['Mitglied', { ...B, rollen: ['spieler'] }, true]]) {
    const { ctx, p } = await neu(b); await p.goto(URL0); await p.waitForSelector('#navi:not([hidden])'); await p.click('#menueKnopf');
    ok((await p.isVisible('#knopfUeberall')) === sicht && await p.isHidden('#diagnose'), name + ': überall abmelden ' + (sicht ? 'da' : 'nicht da') + ', keine Diagnose'); await ctx.close(); }
  await br.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
