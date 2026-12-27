// Aufruf: node tests/ui-zc.test.js .  (0.9.41: Knopftext in allen Reitern/Ansichten mittig, nichts abgeschnitten)
//
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.argv[2]), OUT = process.argv[3] || '/tmp';
const typ = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': typ[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(8796);
const API = 'https://script.google.com/macros/s/TEST/exec';
const ok = (c, m) => { if (!c) { console.error('FEHLER: ' + m); process.exitCode = 1; } else console.log('ok  ' + m); };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const OB = { shop: true, name: 'Ibertsberger Sebastian', vorname: 'Sebastian', email: 'b@x.at', rollen: ['obmann', 'trainer', 'spieler'], kader: [], spielt: ['Kleinfeld'], hatTrainerdatei: true };
const SP = { name: 'Berger Anna', vorname: 'Anna', email: 'a@x.at', rollen: ['spieler'], kader: [], spielt: ['Kleinfeld'], mitgliedsId: 'M0001' };
const tr = [{ funktion: 'Haupttrainer:in', name: OB.name }];
const T = (id, n, extra) => Object.assign({ id, datum: iso(n), beginn: '18:00', ende: '20:00', training: 'Kleinfeld', kader: 'Kleinfeld', ort: 'VS Eugendorf', halle: 'VSE', haupt: OB.name,
  status: 'geplant', grund: '', hinweis: '', meins: true, grundAnzeige: 'haupt', trainer: tr, assistenz: [] }, extra || {});
let durchgefuehrt = false, regelnOffen = false;
const regelnAntwort = () => ({ ok: true, trainings: [{ training: 'Kleinfeld', kader: ['Kleinfeld'], haupt: [OB.name], regel: regelnOffen ? { min: 4, max: 0, frist: 24, spaet: 3 } : { min: 4, grund: true }, vorschlagGrund: true }],
  offen: regelnOffen ? ['Kleinfeld'] : [], standard: { frist: 24, spaet: 3 } });
const termine = () => ({ ok: true, stand: new Date().toISOString(), von: iso(0), bis: iso(42), ferien: [], sperren: [], kaderListe: ['Kleinfeld'], auswahl: { kader: [], coTrainings: false },
  trainerListe: [OB.name],
  rueckblick: [T('x', -1, durchgefuehrt ? { vergangen: true, grund: 'Durchgeführt (nachgetragen)' } : { vergangen: true, status: 'entfällt', grund: 'App (Mindestteilnehmer)', kannDurchfuehren: true })],
  termine: [0, 1, 2, 3, 4, 5, 6].map((n) => T('t' + n, n, { beginn: '18:00', ende: '20:00', zusagen: { zu: ['A', 'B', 'C'], ab: ['D'] } })).concat([T('u0', 0, { beginn: '16:30', ende: '18:00', training: 'Minivolleys', kader: 'Minivolleys' })]) });

async function seite(browser, opt, b, init) {
  const ctx = await browser.newContext({ ...opt, serviceWorkers: 'block' });
  await ctx.addInitScript(init || (() => { localStorage.setItem('usce.tutorial.start', '1'); localStorage.setItem('usce.wer', 'kind'); localStorage.setItem('usce.neu.gesehen', '9.9.9'); }));
  const page = await ctx.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  const aufrufe = [];
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `window.USCE_CONFIG={apiUrl:'${API}'};` }));
  await page.route(API, async r => {
    const a = JSON.parse(r.request().postData()); aufrufe.push(a);
    if (a.aktion === 'terminDurchgefuehrt') durchgefuehrt = true;
    if (a.aktion === 'profilBild') await new Promise((res) => setTimeout(res, 1500));
    const antw = { ich: { ok: true, benutzer: b }, termine: termine(), news: { ok: true, news: [] }, bilder: { ok: true, bilder: {} },
      mitglieder: { ok: true, obmann: false, kaderListe: [{ name: 'Kleinfeld', anzahl: 2 }], stand: '', kader: a.kader || undefined,
        mitglieder: a.kader ? [{ vorname: 'Anna', nachname: 'Berger', jahrgang: '2014', kader: ['Kleinfeld'], kopf: { k: 'b'.repeat(24), n: 'Anni' } }, { vorname: 'Ben', nachname: 'Huber', jahrgang: '2013', kader: ['Kleinfeld'], kopf: null }] : undefined },
      trainingsRegelSpeichern: { ok: true, text: 'Gespeichert.' }, einladungen: { ok: true, kaderListe: ['Kleinfeld'], personen: [] }, probeListe: { ok: true, kaderListe: ['Kleinfeld'], liste: [] },
      person: { ok: true, k: 'b'.repeat(24), anzeige: 'Anni', stufe: 'trainer', vorname: 'Anna', nachname: 'Berger', kader: ['Kleinfeld'] },
      spieltage: { ok: true, spieltage: [{ id: 'S0000', quelle: 'app', datum: iso(-20), kader: ['Kleinfeld'], bezeichnung: 'Turnier Hallein', ort: 'Hallein', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }, { id: 'S0001', quelle: 'app', datum: iso(5), kader: ['Kleinfeld'], bezeichnung: 'Turnier Seekirchen', ort: 'BG Seekirchen', beginn: '10:00', heim: false, live: {}, darfAendern: false, darfLive: false }], darfEintragen: false, kaderWahl: [], auswahl: { kader: [], orte: ['Oberndorf Stadthalle'], fragen: [], bis: '2099-08-31' }, orte: [] },
      eingaben: { ok: true, belege: [], sondertage: [], monat: '' }, trainingsRegeln: regelnAntwort(), events: { ok: true, heute: iso(0), events: [], live: [] },
      profil: { ok: true, name: b.name, email: b.email, rollen: b.rollen, spielt: b.spielt, vorname: 'Anna', nachname: 'Berger', id: 'M0001', mitglied: true, kader: ['Kleinfeld'], personKey: 'a'.repeat(24), weitere: [], trikot: { betrag: 40 }, trikotInfo: { bezahlt: 'bestand', nummer: 7 } },
      team: { ok: true, gruppen: [] }, extras: { ok: true, fahrten: [], chat: [] }, terminExtras: { ok: true, fahrten: [], chat: [] },
      terminDurchgefuehrt: { ok: true, text: 'Termin als durchgeführt eingetragen.' },
      profilBild: { ok: true, text: 'Profilbild gespeichert.' } }[a.aktion];
    r.fulfill({ contentType: 'application/json', body: JSON.stringify(antw || { ok: true }) });
  });
  await page.goto('http://localhost:8796/');
  await page.evaluate((bb) => { localStorage.setItem('usce.token', 'T'); localStorage.setItem('usce.benutzer', JSON.stringify(bb)); localStorage.setItem('usce.mitgliedFrage', 'nein'); }, b);
  return { ctx, page, fehler, aufrufe };
}

(async () => {
  const browser = await chromium.launch();
  const seiten = ['start', 'termine', 'spieltage', 'eingaben', 'beleg', 'prae', 'anwesenheit', 'kader', 'buffet', 'trikot', 'events', 'live', 'profil', 'fanshop', 'kollektionen', 'hilfe', 'mitglieder', 'obmann', 'gehalt', 'hallen', 'kassa'];
  const probleme = {}; let geprueft = 0;
  for (const [dev, opt] of [['iphone', devices['iPhone 13']], ['pc', { viewport: { width: 1280, height: 900 } }]]) {
    for (const ans of ['trainer', 'obmann', 'spieler', 'kassier']) {
      const { ctx, page } = await seite(browser, opt, Object.assign({}, OB, { rollen: ['obmann', 'trainer', 'spieler', 'kassier'] }));
      await page.evaluate((a) => { localStorage.setItem('usce.startansicht', 'zuletzt'); localStorage.setItem('usce.ansicht', a); }, ans);
      for (const s of seiten) {
        await page.goto('http://localhost:8796/#' + s); if (s === seiten[0]) await page.reload();
        await page.waitForTimeout(700);
        const r = await page.evaluate(() => {
          const aus = []; window.__n = (window.__n || 0);
          const els = [...document.querySelectorAll('button, a.knopf, label.knopf, a.knopf-leise, label.knopf-leise, a.knopf-mini, .chip, .pb-knopf, a.live-knopf')]
            .filter((e) => !e.closest('.as-taste, .navi, .wr-block, .tk, dialog:not([open]), [hidden]') && e.offsetParent && e.getClientRects().length);
          for (const e of els) {
            const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
            const b = e.getBoundingClientRect(); if (b.width < 20 || b.height < 16) continue;
            const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect();
            if (!t.width || !e.textContent.trim()) continue; window.__n++;
            const pl = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), pr = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
            const innen = (b.left + pl + b.right - pr) / 2, text = (t.left + t.right) / 2;
            const dx = text - innen, dy = (t.top + t.bottom) / 2 - (b.top + b.bottom) / 2;
            const breit = t.width < b.width - pl - pr - 4;
            const ueber = e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible';
            if ((breit && Math.abs(dx) > 3) || Math.abs(dy) > 4 || ueber) aus.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')} „${e.textContent.trim().slice(0, 30)}“ dx=${dx.toFixed(1)} dy=${dy.toFixed(1)}${ueber ? ' ABGESCHNITTEN' : ''}`);
          }
          return aus;
        });
        geprueft += await page.evaluate(() => { const n = window.__n; window.__n = 0; return n; }); r.forEach((x) => { const k = x.replace(/ dx=.*/, ''); (probleme[k] = probleme[k] || new Set()).add(`${dev}/${ans}/${s}` + x.slice(x.indexOf(' dx='))); });
      }
      await ctx.close();
    }
  }
  console.log('geprüft:', geprueft, 'Problemarten:', Object.keys(probleme).length); if (Object.keys(probleme).length) process.exitCode = 1; else console.log('ok  alle Knopftexte mittig'); for (const [k, v] of Object.entries(probleme)) console.log('FEHLER: ' + k, '→', [...v].slice(0, 3).join(' ; '), v.size > 3 ? `(+${v.size - 3})` : '');
  await browser.close(); srv.close();
})().catch((e) => { console.error('FEHLER: ' + e.message); process.exitCode = 1; srv.close(); });
