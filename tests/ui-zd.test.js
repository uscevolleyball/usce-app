// Aufruf: node tests/ui-zd.test.js .  (0.9.43: Feedback-Knopf in der Fußzeile, Fenster mit Absender, Formatierung, Bildern, Versand, Tour)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8797);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const B = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };

async function seite(browser, opt, antwortFeedback) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); });
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  const aufrufe = [];
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, r => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    const antw = { ich: { ok: true, benutzer: B }, termine: { ok: true, termine: [], ferien: [], sperren: [], kaderListe: [], auswahl: {} }, news: { ok: true, news: [] },
      feedback: antwortFeedback() }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8797/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, B);
  await page.goto('http://localhost:8797/#termine'); await page.reload(); await page.waitForTimeout(900);
  return { ctx, page, fehler, aufrufe };
}

(async () => {
  const browser = await chromium.launch();
  for (const [dev, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    let antwort = { ok: false, fehler: 'NETZ', text: 'Keine Verbindung.' };
    const { ctx, page, fehler, aufrufe } = await seite(browser, opt, () => antwort);
    // Knopf liegt in der Fußzeile unter der Stapel-Leiste, ganz sichtbar
    const lage = await page.evaluate(() => {
      const k = document.getElementById('feedbackKnopf').getBoundingClientRect(), n = document.getElementById('navi').getBoundingClientRect();
      return { k: { top: k.top, bottom: k.bottom, h: k.height }, navUnten: n.bottom, vh: innerHeight, sichtbar: getComputedStyle(document.getElementById('feedbackKnopf')).display !== 'none' };
    });
    ok(lage.sichtbar && lage.k.top >= lage.navUnten - 1 && lage.k.bottom <= lage.vh, dev + ': Feedback-Knopf unter den Stapeln sichtbar ' + JSON.stringify(lage));
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('feedbackKnopf')).borderRadius) === '999px', dev + ': Knopf im Pillen-Format');

    await page.click('#feedbackKnopf'); await page.waitForTimeout(300);
    ok(await page.isVisible('.fb-dialog'), dev + ': Fenster öffnet sich');
    ok(await page.isChecked('input[name="fbAbs"][value="profil"]'), dev + ': Absender voreingestellt = eigenes Profil');
    ok((await page.textContent('.fb-absender')).includes('Anna'), dev + ': eigener Name als Absender wählbar');
    for (const c of ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'indent', 'outdent']) ok(await page.isVisible(`.fb-taste[data-cmd="${c}"]`), dev + ': Taste ' + c);

    // leeres Absenden → Hinweis, keine Anfrage
    await page.click('#fbSenden'); await page.waitForTimeout(200);
    ok((await page.textContent('.fb-meldung')).includes('Betreff') && !aufrufe.some(a => a.aktion === 'feedback'), dev + ': ohne Betreff kein Versand');

    await page.fill('#fbBetreff', 'Test-Betreff');
    await page.click('#fbText');
    await page.keyboard.type('Erstens ');
    await page.click('[data-cmd="bold"]'); await page.keyboard.type('fett'); await page.click('[data-cmd="bold"]');
    await page.click('[data-cmd="italic"]'); await page.keyboard.type(' kursiv'); await page.click('[data-cmd="italic"]');
    await page.keyboard.press('Enter');
    await page.click('[data-cmd="insertOrderedList"]'); await page.keyboard.type('Punkt A'); await page.keyboard.press('Enter');
    await page.click('[data-cmd="indent"]'); await page.keyboard.type('Unterpunkt');
    const html = await page.innerHTML('#fbText');
    ok(/<b>fett<\/b>/.test(html) && /<i>(\s|&nbsp;)*kursiv<\/i>/.test(html) && /<ol>[\s\S]*<li>Punkt A<\/li>[\s\S]*<ol>[\s\S]*Unterpunkt/.test(html), dev + ': Formatierung + Nummerierung mit Unterpunkt ' + html);
    ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'fbText'), dev + ': Fokus bleibt im Textfeld nach Tastendruck');

    await page.setInputFiles('#fbBilder', [path.join(ROOT, 'icons/icon-192.png'), path.join(ROOT, 'icons/icon-512.png')]); await page.waitForTimeout(800);
    ok(await page.locator('.fb-bild').count() === 2, dev + ': zwei Bilder als Vorschau');
    await page.click('.fb-bild-weg[data-i="1"]');
    ok(await page.locator('.fb-bild').count() === 1, dev + ': Bild entfernen');

    // langer Text
    await page.evaluate(() => { const e = document.getElementById('fbText'); e.insertAdjacentHTML('beforeend', '<div>' + 'Vorschlag '.repeat(5000) + '</div>'); e.dispatchEvent(new Event('input')); });

    // Fehler beim Senden: Text bleibt
    await page.click('#fbSenden'); await page.waitForTimeout(500);
    ok(await page.isVisible('#fbText') && (await page.textContent('.fb-meldung')).includes('Keine Verbindung'), dev + ': Fehler → Meldung, Text bleibt');
    // Schließen und wieder öffnen → Entwurf erhalten
    await page.click('.fb-zu'); await page.waitForTimeout(200);
    ok(!(await page.isVisible('.fb-dialog')), dev + ': Fenster schließt');
    await page.click('#feedbackKnopf'); await page.waitForTimeout(300);
    ok(await page.inputValue('#fbBetreff') === 'Test-Betreff' && (await page.innerHTML('#fbText')).includes('<b>fett</b>') && await page.locator('.fb-bild').count() === 1, dev + ': Entwurf bleibt erhalten');

    await page.check('input[name="fbAbs"][value="anonym"]', { force: true });
    ok((await page.textContent('.fb-abs-info')).includes('weder deinen Namen'), dev + ': Hinweis anonym');
    antwort = { ok: true, text: 'Deine Nachricht ist beim Verein angekommen (anonym).' };
    await page.click('#fbSenden'); await page.waitForTimeout(600);
    const fb = aufrufe.filter(a => a.aktion === 'feedback').pop();
    ok(fb && fb.anonym === true && fb.betreff === 'Test-Betreff' && fb.html.includes('<b>fett</b>') && fb.text.includes('Vorschlag') && fb.text.length > 40000, dev + ': Anfrage mit anonym, Betreff, HTML, langem Text');
    ok(fb && fb.bilder.length === 1 && /^image\/(jpeg|png)$/.test(fb.bilder[0].mime) && fb.bilder[0].daten.length > 100 && fb.version && fb.geraet, dev + ': Bild + Version + Gerät mitgeschickt');
    ok(await page.isVisible('.fb-fertig'), dev + ': Danke-Anzeige');
    await page.click('.fb-ok'); await page.waitForTimeout(200);
    await page.click('#feedbackKnopf'); await page.waitForTimeout(300);
    ok(await page.inputValue('#fbBetreff') === '' && await page.locator('.fb-bild').count() === 0, dev + ': nach Senden leerer Entwurf');
    await page.click('.fb-zu');
    if (dev === 'iphone') await page.screenshot({ path: OUT + '/zd-fuss.png' });

    // Tour „feedback“: Klick auf den Knopf, dann Schritte im Fenster
    await page.evaluate(() => tourStarten('feedback')); await page.waitForTimeout(700);
    await page.click('#feedbackKnopf'); await page.waitForTimeout(900);
    const imFenster = await page.evaluate(() => !!document.querySelector('.fb-dialog #tourBlase') && !!document.querySelector('.fb-dialog #tourRing') && !document.getElementById('tourRing').hidden);
    ok(imFenster, dev + ': Tour zeigt Ring und Blase im Fenster');
    for (let i = 0; i < 4; i++) { await page.click('#tourBlase [data-tour="weiter"]'); await page.waitForTimeout(500); }
    ok(!(await page.$('#tourBlase')), dev + ': Tour bis zum Ende durchgelaufen');
    ok(fehler.length === 0, dev + ': keine Skriptfehler ' + fehler.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.close();
})();
