// Aufruf: node tests/ui-zr.test.js . /tmp/shots  (0.9.58: Instagram-Nachrichten, Karussell ohne Überschneiden, Anwesenheit mit vollem Balken und Kaderwechsel ohne Anfrage)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp', PORT = Number(process.env.PORT) || 8863;
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(PORT);
const API = 'https://script.google.com/macros/s/TEST/exec', URL0 = `http://localhost:${PORT}/`;
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const ICH = { name: 'Bergmann Bea', vorname: 'Bea', email: 'b@x.at', rollen: ['obmann', 'kassier', 'trainer', 'spieler'], kader: [], spielt: [], mitgliedsId: 'M0001', wer: 'kind', hatTrainerdatei: true, shop: true };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const BILD = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><rect width="1080" height="1350" fill="#234"/><text x="60" y="150" font-size="140" fill="#fff">2. LANDESLIGA</text><circle cx="540" cy="760" r="300" fill="#d5ae49"/></svg>').toString('base64');
const TEXT = '2. Landesliga\n\nErfolgreicher Spieltag für unsere zweite Landesliga! Gegen zwei starke Gegner konnten wir uns mit 3:0 und 3:1 durchsetzen. Danke an alle, die uns in der Halle angefeuert haben, und an das Buffet-Team.\n\nWeiter geht es im Jänner mit @usc_test.\n.\n#usceugendorf #volleyball';
const news = [1, 2].map((n) => ({ id: 'IG|' + n, art: 'insta', titel: 'Neu auf Instagram', datum: iso(-n), text: n === 1 ? TEXT : 'Kurzer Beitrag', url: 'https://www.instagram.com/p/' + n + '/', link: '#instagram', insta: '1790000000000000' + n, sortierung: '' }))
  .concat({ id: 'N1', art: 'info', titel: 'Halle gesperrt', datum: iso(1), text: 'Bitte beachten' });
const KADER = ['Anfänger', 'Hobby Kids', 'Hobby Kraiwiesn', 'KF+', 'Kleinfeld', 'U12', 'U13', 'U14', 'U16 T1', 'U18 T2'];
const kaderDaten = (k, nr) => {
  const n = 36, termine = Array.from({ length: n }, (_, i) => ['tr', iso(-(n - i) * 2), '18:00', k + '-Training']), leer = k === 'Hobby Kraiwiesn';
  return { trainings: n, turniere: 0, letztesTraining: iso(-2), letztesTurnier: '', termine, personen: Array.from({ length: 25 }, (_, p) => {
    const v = leer ? [] : [[0, 1, 'Krank: Fieber', 0], [1, 2, 'Schule / Arbeit', 1]].concat(Array.from({ length: 20 - (p % 9) }, (_, i) => [i + 2, 0, '', 0])), tr = [0, 0, 0, 0];
    v.forEach((x) => tr[x[1]]++); tr[3] = n - v.length;
    return { name: p === 0 ? 'Maximiliane Oberhuber-Unterberger' : `Person${p} ${k} ${nr}`, tr, tu: [0, 0, 0, 0], ohneListe: false, kopf: null, ab: 0, v };
  }) };
};
const ALLE = Object.fromEntries(KADER.map((k, i) => [k, kaderDaten(k, i)]));
// 0.9.106: Kader-Knöpfe sehen aus wie die Reiter oben, im Vereinslayout und in jeder Vorlage, hell und dunkel
const layoutPruefen = (page, feld, knopf) => page.evaluate(async ([feld, knopf]) => {
  const H = window.layoutHilfen, r = document.documentElement, war = r.dataset.thema, warte = () => new Promise((f) => setTimeout(f, 250)), schlecht = [];
  const stil = (q) => { const c = getComputedStyle(document.querySelector(q)); return ['color', 'backgroundColor', 'backgroundImage', 'borderTopColor', 'borderTopWidth', 'boxShadow', 'fontSize', 'fontWeight', 'padding', 'lineHeight'].map((k) => c[k]).join('|'); };
  if (!document.querySelector(feld + ' ' + knopf + '.aktiv')) document.querySelector(feld + ' ' + knopf).click();
  for (const n of [''].concat(H.VORLAGEN.map((v) => v[0]))) for (const t of ['hell', 'dunkel']) {
    n ? (localStorage.setItem('usce.layout', '{"grund":"#123456"}'), localStorage.setItem('usce.layout.name', n)) : (localStorage.removeItem('usce.layout'), localStorage.removeItem('usce.layout.name'));
    r.dataset.thema = t === 'hell' ? 'dunkel' : 'hell'; await warte(); r.dataset.thema = t; await warte();
    for (const z of ['.aktiv', ':not(.aktiv)']) if (stil('.reiter-leiste a' + z) !== stil(feld + ' ' + knopf + z)) schlecht.push((n || 'Verein') + ' ' + t + z);
  }
  localStorage.removeItem('usce.layout'); localStorage.removeItem('usce.layout.name'); r.dataset.thema = war === 'hell' ? 'dunkel' : 'hell'; await warte(); r.dataset.thema = war; await warte();
  return schlecht;
}, [feld, knopf]);
(async () => {
  const browser = await chromium.launch();
  for (const [name, opt, thema] of [['promax', { ...devices['iPhone 14 Pro Max'], viewport: { width: 440, height: 860 } }, 'dunkel'], ['klein', { ...devices['iPhone SE'], viewport: { width: 320, height: 568 } }, 'hell'], ['pc', { viewport: { width: 1280, height: 900 } }, 'dunkel']]) {
    for (const server of name === 'promax' ? ['neu', 'alt'] : ['neu']) {
      const t = `${name}/${server}`, ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' }), aufrufe = [], fehler = [];
      await ctx.addInitScript((x) => { for (const k in x) if (localStorage.getItem(k) === null) localStorage.setItem(k, x[k]); },
        { 'usce.tutorial.start': 'test', 'usce.wer': 'kind', 'usce.neu.gesehen': '9.9.9', 'usce.startansicht': 'zuletzt', 'usce.ansicht': 'trainer', 'usce.token': 'T', 'usce.benutzer': JSON.stringify(ICH), 'usce.mitgliedFrage': 'nein', 'usce.sprache': 'de', 'usce.thema': thema });
      const page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(e.message));
      await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
      await page.route(API, async (r) => {
        const a = JSON.parse(r.request().postData()); aufrufe.push(a);
        const liste = { ok: true, stand: new Date().toISOString(), seit: '2026-09-01', kaderListe: KADER.map((k) => ({ name: k, anzahl: 25, pflicht: k === 'U14' })) };
        const antw = { ich: { ok: true, benutzer: ICH }, news: { ok: true, news }, mitglieder: { ok: true, kaderListe: KADER.map((k) => ({ name: k, anzahl: 9 })), kader: a.kader, mitglieder: a.kader ? [] : undefined }, instagram: { ok: true, beitraege: news.filter((n) => n.insta).map((n) => ({ id: n.insta, zeit: n.datum + 'T12:00:00.000Z', art: 'Bild', text: n.text, link: n.url, bild: true })) }, instaBild: { ok: true, id: a.id, bild: BILD },
          anwesenheit: a.alle && server === 'neu' ? Object.assign({ alle: ALLE }, liste) : a.kader ? Object.assign({ kader: a.kader }, liste, ALLE[a.kader]) : liste };
        if (a.aktion === 'anwesenheit') await new Promise((w) => setTimeout(w, 500));
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw[a.aktion] || { ok: true, news: [], liste: [], personen: [], bilder: {}, termine: [], rueckblick: [], events: [], live: [], kaderListe: [] }) }).catch(() => {});
      });
      if (server === 'neu') {
        await page.goto(URL0 + '#instagram'); await page.waitForSelector('.insta-beitrag .insta-bild:not([hidden])');
        const m = await page.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), k = q('#instaInhalt'), b = q('.insta-beitrag .insta-bild'), x = q('.insta-beitrag .insta-text'); return { rand: Math.abs(b.left - k.left) + Math.abs(b.right - k.right), hoch: b.height / b.width, unter: x.top >= b.bottom - 1, blase: (() => { const r = q('.insta-beitrag .insta-rahmen'); return Math.abs(b.left - r.left) + Math.abs(b.right - r.right) <= 3 && x.bottom <= r.bottom && b.top >= r.top; })(), breit: document.documentElement.scrollWidth <= innerWidth }; });
        ok((name === 'pc' || m.rand <= 40) && m.blase && m.unter && m.breit && (name === 'pc' || Math.abs(m.hoch - 1.25) < 0.02), `${t}: eine Blase um Bild und Text, Bild unbeschnitten ${JSON.stringify(m)}`);
        ok(await page.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), r = q('.insta-beitrag .insta-rahmen'), z = q('.insta-beitrag .insta-klein'), k = q('#instaInhalt'); return z.left < r.left && z.top < r.top && z.right > r.left && z.bottom > r.top && z.left >= k.left; }), `${t}: Zeichen oben im Eck der Blase`);
        ok(await page.evaluate(() => { const [a, b] = Array.from(document.querySelectorAll('.insta-beitrag .insta-rahmen'), (e) => e.getBoundingClientRect()); return b.left > a.right || (b.top - a.bottom >= 20 && b.top - a.bottom <= 50); }), `${t}: eine Zeile Abstand zur nächsten Blase`);
        ok(await page.textContent('.insta-beitrag .insta-titel') === '2. Landesliga' && (await page.$$('.insta-beitrag details p')).length === 3 && await page.textContent('.insta-beitrag .insta-tags') === '#usceugendorf #volleyball', `${t}: Überschrift, Absätze und Hashtags gegliedert`);
        ok(!/📸/.test(await page.textContent('#instaInhalt')) && await page.isVisible('.insta-beitrag .insta-klein svg'), `${t}: Instagram-Zeichen statt Kamera`);
        await page.click('.insta-beitrag summary'); ok(await page.isVisible('.insta-beitrag details p'), `${t}: langer Text klappt auf`);
        await page.$eval('#instaInhalt', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 200)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/zr-${name}-news.png` });
        await page.$eval('.insta-beitrag .insta-text', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 330)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/zr-${name}-text.png` });
        // Kartenstapel (0.9.61): Karte wandert seitlich heraus und hinten hinein; Ebenentausch nur neben dem Stapel; alles deckend
        for (const [wo, sel, bild] of [['Stapel unten', '#navi a', 'karussell'], ['Reiter im Stapel', '.reiter-leiste a', 'karussell-innen']]) {
          await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
          const tasten = await page.$$(sel), a = await tasten[0].boundingBox(), e = await tasten[tasten.length - 1].boundingBox(), y = a.y + a.height / 2, von = a.x + a.width / 2, bis = Math.min(e.x + e.width / 2, opt.viewport.width - 50);
          await page.mouse.move(von, y); await page.mouse.down(); await page.waitForTimeout(700);
          const lesen = () => page.$$eval('.stapel-karussell .sk-karte', (l) => l.map((k) => { const r = k.getBoundingClientRect(), c = getComputedStyle(k); return { l: r.left, r: r.right, z: Number(c.zIndex), o: Number(c.opacity), da: c.visibility !== 'hidden', vorne: k.classList.contains('vorne') }; }));
          const folge = async (von1, bis1, name1) => {
            let alt = await lesen(), eng = 999, tausche = 0, deckend = true, reihe = [alt.findIndex((k) => k.vorne)];
            for (let i = 1; i <= 110; i++) {
              await page.mouse.move(von1 + (bis1 - von1) * i / 110, y); await page.waitForTimeout(18);
              const neu = await lesen(), v = neu.findIndex((k) => k.vorne); if (v !== reihe[reihe.length - 1]) reihe.push(v);
              deckend = deckend && neu.every((k) => k.o === 1);
              for (let m = 0; m < neu.length; m++) for (let n = m + 1; n < neu.length; n++) if (neu[m].da && neu[n].da && alt[m].da && alt[n].da && (neu[m].z > neu[n].z) !== (alt[m].z > alt[n].z)) {
                tausche++; for (const s of [alt, neu]) eng = Math.min(eng, Math.max(s[m].l, s[n].l) - Math.min(s[m].r, s[n].r));
              }
              if (name1 && i % 10 === 4 && i <= 34) await page.screenshot({ path: `${OUT}/zr-${name}-${bild}-${i}.png` });
              alt = neu;
            }
            return { eng: Math.round(eng), tausche, deckend, reihe: reihe.join('') };
          };
          const hin = await folge(von, bis, true), her = await folge(bis, von, false);
          ok(hin.tausche && hin.eng >= 0 && her.eng >= 0 && hin.deckend && her.deckend, `${t}: ${wo}: Karten tauschen nur neben dem Stapel die Ebene ${JSON.stringify([hin, her])}`);
          ok(her.reihe === hin.reihe.split('').reverse().join('') && hin.reihe.length >= 3, `${t}: ${wo}: zurück läuft es genau umgekehrt`);
          await page.mouse.move(von, y + (sel === '#navi a' ? -400 : 300)); await page.mouse.up(); await page.waitForTimeout(400);
        }
      }
      await page.goto(URL0 + '#anwesenheit'); await page.reload(); await page.waitForSelector('[data-anw-kader="U14"]');
      ok(/Bitte einen Kader wählen/.test(await page.textContent('#anwErgebnis')), `${t}: erst Kader wählen`);
      const anders = await layoutPruefen(page, '#anwKader', '.chip');
      ok(anders.length === 0, `${t}: Anwesenheit: Kader-Knöpfe wie die Reiter oben ${anders.join(', ')}`);
      const vorher = aufrufe.filter((x) => x.aktion === 'anwesenheit').length;
      const ms = await page.evaluate(() => { const k = document.querySelector('[data-anw-kader="U14"]'), t0 = performance.now(); k.click(); return [performance.now() - t0, k.classList.contains('aktiv'), !!document.querySelector('.anw-balken')]; });
      ok(ms[1] && (server === 'alt' || (ms[2] && ms[0] < 200)), `${t}: Tipp sofort sichtbar${server === 'neu' ? ', Auswertung in ' + Math.round(ms[0]) + ' ms' : ''}`);
      if (server === 'alt') { await page.click('[data-anw-kader="U12"]'); await page.waitForSelector('.anw-balken'); await page.waitForTimeout(700); }   // zwei schnelle Tipps: der letzte gilt
      const soll = server === 'alt' ? 'U12' : 'U14'; ok(new RegExp(soll + ' ').test(await page.textContent('.anw-liste')) && await page.$eval('.chip.aktiv', (e) => e.dataset.anwKader) === soll, `${t}: Kader ${soll} angezeigt`);
      if (server === 'neu') {
        for (const k of KADER) await page.click(`[data-anw-kader="${k}"]`); await page.click('[data-anw-kader="U14"]');
        ok(aufrufe.filter((x) => x.aktion === 'anwesenheit').length === vorher, `${t}: elfmal gewechselt ohne Anfrage`);
        await page.click('[data-anw-kader="Hobby Kraiwiesn"]'); ok(/noch keine Zu- oder Absage/.test(await page.textContent('#anwErgebnis')) && !/0 %/.test(await page.textContent('#anwErgebnis')), `${t}: ohne Antworten keine 0 %`);
        await page.click('[data-anw-kader="U14"]');
      }
      const z = await page.$$eval('.anw-zeile', (l) => l.map((e) => { const b = e.querySelector('.anw-balken').getBoundingClientRect(), n = e.querySelector('.anw-name'), r = e.getBoundingClientRect(); return { rechts: Math.round(r.right - b.right), b: Math.round(b.width), ganz: n.scrollWidth <= n.clientWidth + 1, text: e.innerText }; }));
      ok(z.every((x) => x.rechts === 0 && x.b === z[0].b && x.ganz && !/krank/i.test(x.text)), `${t}: Balken überall gleich lang bis zum Rand, Name ganz, keine Abwesenheiten zugeklappt ${JSON.stringify(z[0])}`);
      await page.click('.anw-zeile .anw-name'); ok(/1× krank · 1× abgesagt/.test(await page.textContent('.anw-verlauf')) && (await page.$$('.anw-verlauf li')).length === (server === 'neu' ? 36 : 36), `${t}: aufgeklappt mit Abwesenheiten`);
      await page.$eval('.anw-liste', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 230)); await page.waitForTimeout(150); await page.screenshot({ path: `${OUT}/zr-${name}-anw.png` });
      if (opt.hasTouch && server === 'neu') {   // leicht verrutschter Tipp zählt als Tipp, nicht als Blättern
        const k = await page.$('[data-anw-kader="KF+"]'); await k.scrollIntoViewIfNeeded(); await page.$eval('#anwKader', (e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 230)); await page.waitForTimeout(150);
        const b = await k.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 14, y + 1, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(100);
        ok(await page.$eval('.chip.aktiv', (e) => e.dataset.anwKader) === 'KF+', `${t}: verrutschter Tipp wählt trotzdem`);
      }
      if (server === 'neu') {   // 0.9.106: Kader und Mitglieder ebenso, dazu Feedback-Absender und Layout-Auswahl in den Tastenfarben
        for (const [ansicht, seite] of [['trainer', 'kader']]) {   // 0.9.114: der Obmann hat hier Karten je Kader (ui-zzl)
          await page.evaluate(([a, h]) => { localStorage.setItem('usce.ansicht', a); location.hash = '#' + h; }, [ansicht, seite]); await page.reload(); await page.waitForSelector('.kader-liste .kader-knopf');
          const x = await layoutPruefen(page, '.kader-liste', '.kader-knopf'); ok(x.length === 0, `${t}: ${ansicht}/${seite}: Kader-Knöpfe wie die Reiter oben ${x.join(', ')}`);
          await page.screenshot({ path: `${OUT}/zr-${name}-${seite}.png` });
        }
        await page.evaluate(() => { localStorage.setItem('usce.layout', '{"grund":"#123456"}'); localStorage.setItem('usce.layout.name', 'Kirschrot-Schwarz'); });
        await page.reload(); await page.waitForSelector('.kader-liste .kader-knopf');
        await page.waitForTimeout(400);   // Farbübergang der Reiter abwarten
        const farben = (q) => page.evaluate((q) => { const c = getComputedStyle(document.querySelector(q)); return c.backgroundColor + ' ' + c.color; }, q), an = await farben('.reiter-leiste a.aktiv'), aus = await farben('.reiter-leiste a:not(.aktiv)');
        await page.click('#menueKnopf'); await page.evaluate(() => { document.getElementById('menueLayout').open = true; }); await page.waitForSelector('.lo-vorlage.aktiv');
        ok(await farben('.lo-vorlage.aktiv') === an && await farben('.lo-vorlage:not(.aktiv)') === aus, `${t}: Layout-Auswahl in den Tastenfarben`);
        await page.screenshot({ path: `${OUT}/zr-${name}-layoutwahl.png` });
        await page.reload(); await page.waitForSelector('.fb-knopf'); await page.click('.fb-knopf'); await page.waitForSelector('.fb-wahl input:checked + span');
        ok(await farben('.fb-wahl input:checked + span') === an && await farben('.fb-wahl input:not(:checked) + span') === aus, `${t}: Feedback-Absender in den Tastenfarben`);
        await page.screenshot({ path: `${OUT}/zr-${name}-feedback.png` });
        await page.click('.fb-zu');
      }
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: nicht zu breit`); ok(!fehler.length, `${t}: keine JS-Fehler ${fehler.join(' | ')}`);
      await ctx.close();
    }
  }
  await browser.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
