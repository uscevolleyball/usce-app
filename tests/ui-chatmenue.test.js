// Aufruf: node tests/ui-chatmenue.test.js . /tmp/shots  (0.9.132: Chat-Nachricht lange drücken → Kopieren, Löschen). Alle Namen sind erfunden.
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2] || '.'), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8891;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const FREMD = 'Treffpunkt 17:30 <b>beim</b> Haupteingang & bitte pünktlich';
const ICH = { name: 'Neuhofer Mia', vorname: 'Mia', email: 'mia@example.org', rollen: ['spieler'], kader: ['U16'], spielt: ['U16'], mitgliedsId: 'M0001' };
(async () => {
  const browser = await chromium.launch();
  for (const [name, opt, thema] of [['iphone', devices['iPhone 14 Pro Max'], 'dunkel'], ['klein', devices['iPhone SE'], 'hell'], ['android', devices['Pixel 7'], 'dunkel'], ['pc', { viewport: { width: 1280, height: 800 } }, 'hell']]) {
    const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); }, { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'spieler', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.thema': thema, 'usce.sprache': 'de' });
    const p = await ctx.newPage(), fehler = [], aufrufe = []; let kaputt = false;
    let chat = [{ zeile: 3, name: 'Paula A.', text: FREMD, meins: false }, { zeile: 4, name: 'Mia N.', text: 'Bin dabei', meins: true, darfLoeschen: true }, { zeile: 5, name: 'Emil B.', text: 'Danke', meins: false }]
      .map((c) => Object.assign({ zeit: new Date().toISOString(), k: 'k' + c.zeile, voll: c.name, darfLoeschen: false }, c));
    p.setDefaultTimeout(6000); p.on('pageerror', (e) => fehler.push(e.message));
    await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
    await p.route(API, async (r) => {
      const a = JSON.parse(r.request().postData()); aufrufe.push(a); let x = { ok: true };
      if (a.aktion === 'ich') x = { ok: true, benutzer: ICH };
      if (a.aktion === 'termine') x = { ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['U16'], auswahl: { kader: [], spielt: ['U16'], coTrainings: false }, trainerListe: [], rueckblick: [],
        termine: [{ id: 't1', datum: iso(2), beginn: '18:00', ende: '19:30', training: 'U16', kader: 'U16', ort: 'VS Eugendorf', halle: 'VSE', haupt: 'Auer Paula', status: 'geplant', grund: '', zusagen: { zu: 0, ab: 0, koepfe: [] } }] };
      if (a.aktion === 'terminExtras') x = { ok: true, chat, fahrten: [] };
      if (a.aktion === 'chatLoeschen') { if (kaputt) x = { ok: false, text: 'Testfehler.' }; else chat = chat.filter((c) => c.zeile !== a.zeile); }
      if (a.aktion === 'news') x = { ok: true, news: [] };
      if (a.aktion === 'bilder') x = { ok: true, bilder: {} };
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
    });
    await p.goto(URL0 + '#termine/t1');
    await p.waitForSelector('.chat-blase');
    const cdp = await ctx.newCDPSession(p), pc = name === 'pc', B = (z) => `.chat-blase[data-zeile="${z}"]`, menue = '.chat-menue[open]';
    const mitte = async (sel) => { await p.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(120); return p.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); };
    const touch = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [pt] : [] });
    const halten = async (sel, ms, dx = 0) => {
      const m = await mitte(sel);
      if (pc) { await p.mouse.move(m.x, m.y); await p.mouse.down(); if (dx) await p.mouse.move(m.x + dx, m.y); await p.waitForTimeout(ms); await p.mouse.up(); }
      else { await touch('touchStart', m); if (dx) await touch('touchMove', { x: m.x + dx, y: m.y }); await p.waitForTimeout(ms); await touch('touchEnd'); }
      await p.waitForTimeout(150);
    };
    const druck = (sel) => pc ? p.click(sel) : p.tap(sel);
    const offen = () => p.$(menue).then(Boolean);

    ok(!(await p.$('.chat-weg')), name + ': kein ✕ mehr an der Nachricht');
    await halten(B(3), 120); ok(!(await offen()), name + ': kurzer Tipp öffnet nichts');
    await halten(B(3), 700, 30); ok(!(await offen()), name + ': Ziehen öffnet nichts');
    await p.waitForTimeout(400);
    await halten(B(3), 700); ok(await offen(), name + ': langes Drücken öffnet das Menü und es bleibt nach dem Loslassen offen');
    ok((await p.$$eval(menue + ' button', (l) => l.map((x) => x.textContent.trim()).join())) === 'Kopieren', name + ': fremde Nachricht: nur Kopieren');
    await druck(menue + ' [data-m="kopie"]'); await p.waitForTimeout(150);
    ok((await p.evaluate(() => navigator.clipboard.readText())) === FREMD, name + ': Text unverändert in der Zwischenablage');
    ok(!(await offen()) && /Nachricht kopiert/.test(await p.textContent('.kurz-meldung')), name + ': Menü zu, Meldung da');

    await halten(B(4), 700);
    ok((await p.$$eval(menue + ' button', (l) => l.map((x) => x.textContent.trim()).join())) === 'Kopieren,Löschen', name + ': eigene Nachricht: Kopieren und Löschen');
    const r = await p.$eval(menue, (e) => { const q = e.getBoundingClientRect(); return q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight; });
    ok(r, name + ': Menü ganz im Bild');
    await p.waitForTimeout(200); await p.screenshot({ path: `${OUT}/chatmenue-${name}.png` });
    if (pc) await p.mouse.click(5, 5); else await p.touchscreen.tap(5, 5);
    await p.waitForTimeout(150); ok(!(await offen()) && !aufrufe.some((a) => a.aktion === 'chatLoeschen'), name + ': daneben tippen schließt ohne Löschen');

    kaputt = true; await halten(B(4), 700); await druck(menue + ' [data-m="weg"]'); await p.waitForTimeout(250);
    ok(await p.isVisible(B(4)) && /Testfehler/.test(await p.textContent('.kurz-meldung')), name + ': Fehler beim Löschen: Nachricht wieder da, Meldung');
    kaputt = false; await halten(B(4), 700); await druck(menue + ' [data-m="weg"]'); await p.waitForTimeout(100);
    ok(!(await p.isVisible(B(4)).catch(() => false)), name + ': gelöschte Nachricht sofort weg');
    await p.waitForFunction(() => /\(2\)/.test(document.querySelector('#terminExtras').textContent));
    const l = aufrufe.filter((a) => a.aktion === 'chatLoeschen').pop(); ok(l.zeile === 4 && l.id === 't1', name + ': richtige Nachricht am Server gelöscht');
    if (pc) {
      await p.click(B(5), { button: 'right' }); await p.waitForTimeout(100); ok(await offen(), 'pc: Rechtsklick öffnet das Menü');
      await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok(!(await offen()), 'pc: Escape schließt');
      await p.focus(B(5)); await p.keyboard.press('Enter'); await p.waitForTimeout(100); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
      ok((await p.evaluate(() => navigator.clipboard.readText())) === 'Danke', 'pc: Enter, Enter kopiert');
      await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('nein')); }); await p.click(B(3), { button: 'right' }); await p.click(menue + ' [data-m="kopie"]'); await p.waitForTimeout(150);
      ok((await p.evaluate(() => navigator.clipboard.readText())) === FREMD, 'pc: Ersatzweg für ältere Browser kopiert auch');
    }
    ok(!fehler.length, name + ': keine Fehler ' + fehler.join('; '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
