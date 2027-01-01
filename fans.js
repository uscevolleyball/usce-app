/* USCE Vereinsapp – Fan-Zugang und Instagram (lädt vor app.js, braucht dessen Hilfsfunktionen erst beim Aufruf)
   Fans (Rolle „fan“) sehen nur die Team-Ebene: Spieltage, Livestreams, Instagram. Die Daten dafür kommen aus der
   eigenen Aktion „fan“ – das Backend lehnt alles andere ab, die Oberfläche blendet es zusätzlich aus. */
'use strict';

const INSTA_KONTO = 'usc_eugendorf_volleyball', INSTA_URL = 'https://www.instagram.com/usc_eugendorf_volleyball';

/** Echtes Fan-Konto (kein Mitglied). */
function istFanKonto(b) { return !!b && !!b.fan && (b.rollen || []).length === 1 && b.rollen[0] === 'fan'; }
/** Fan-Ansicht: Fan-Konto oder die App-Betreuung in der Ansicht „Fan“ (0.9.63, eigener verknüpfter Fan-Zugang). */
function istFan(b) { return istFanKonto(b) || (!!b && !istGast(b) && ansicht(b) === 'fan'); }

// ── Fan-Ansicht: gleiche Seiten wie für Mitglieder, andere Quelle ──
// 0.9.63 (Basti 23.12.): Ein Fan folgt den Personen, deren Fan-Code er eingelöst hat. „Meine Teams“ sind deren Kader.

let fanKaderMein = [];   // Kader aus der letzten Antwort

function fanNurMeine() { return fanKaderMein.length > 0 && lesen('usce.fan.alle') !== '1'; }

/** Antwort der Aktion „fan“ in die Form von „events“ (Events, Live) bringen; Live gefiltert auf die eigenen Teams, Events zeigen alle Heimspiele. */
async function fanDaten(art) {
  const r = await api('fan', { token: lesen(SPEICHER.token) });
  if (!r.ok) return r;
  fanKaderMein = r.lieblinge || [];
  if (art === 'events') return { ok: true, heute: r.heute, live: [], events: r.spieltage.filter((x) => x.heim && x.datum >= r.heute)
    .map((x) => ({ art: 'heimspiel', titel: 'Heimspiel ' + x.kader.join(', '), datum: x.datum, beginn: x.beginn, ort: x.ort, text: x.bezeichnung, live: x.live || {} })) };
  const nur = fanNurMeine(), live = [];
  r.spieltage.forEach((x) => Object.keys(x.live || {}).forEach((k) => { if (!nur || fanKaderMein.includes(k)) live.push({ datum: x.datum, kader: k, bezeichnung: x.bezeichnung, ort: x.ort, url: x.live[k] }); }));
  return { ok: true, heute: r.heute, events: [], live: live.sort((x, y) => y.datum.localeCompare(x.datum)) };
}

/** Umschalter „Meine Teams / Alle Teams“ über Kalender und Livestreams. */
function fanFilterZeigen(ziel, neu) {
  if (!istFan(benutzer) || !fanKaderMein.length) return;
  const nur = fanNurMeine(), d = document.createElement('div');
  d.className = 'fs-filter fan-filter';
  d.innerHTML = `<button type="button" class="${nur ? 'aktiv' : ''}" aria-pressed="${nur}" data-fan-filter="">Meine Teams</button><button type="button" class="${nur ? '' : 'aktiv'}" aria-pressed="${!nur}" data-fan-filter="1">Alle Teams</button>`;
  ziel.prepend(d);
  d.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => { schreiben('usce.fan.alle', k.dataset.fanFilter); neu(); }));
}

function fanStart(b) {
  // 0.9.91: Mama/Papa kommt von hier mit einem Tipp zum Kind (dort wird zu- und abgesagt)
  const kinder = b.eltern ? b.eltern.kinder : [];
  return `${STORY_PLATZ}<section class="karte"><h2 class="hallo">Hallo ${esc(b.eltern ? b.eltern.name : b.vorname || b.name)}</h2><p class="hinweis">Schön, dass du uns unterstützt!</p>
      ${kinder.length ? `<div class="ein-reihe fan-kinder">${kinder.map((k) => `<button type="button" class="pb-knopf" data-zum-kind="${esc(k.id)}">Trainings von ${esc(k.vorname)}</button>`).join('')}</div>` : ''}</section>
    <div id="fanNews"></div>
    <section class="karte" id="fanNaechste"><h2>Nächste Spiele</h2><p class="hinweis">Wird geladen …</p></section>`;
}

function fanSpielHtml(x) {
  return `<li class="news-eintrag"><span class="news-icon" aria-hidden="true">${x.heim ? '🏠' : '🏐'}</span>
      <div><strong>${esc(x.kader.join(', '))}</strong>${x.bezeichnung ? `<span>${esc(x.bezeichnung)}</span>` : ''}<span class="news-zeit">${esc(datumText(x.datum))}${x.beginn ? ' · ' + esc(x.beginn) : ''}</span>
        ${x.ort ? `<span class="hinweis klein">📍 ${esc(x.ort)}</span>` : ''}${liveKnoepfe(x, false).trim()}</div></li>`;
}

/** Vom Fan zum Kind: Ansicht Mitglied, das richtige Kind, gewünschte Seite. */
function zumKind(id, seite) {
  if (lesen('usce.kind') !== id && (benutzer.kinder || []).length > 1) {
    schreiben('usce.kind', id);
    Object.keys(localStorage).filter((x) => x.indexOf(DATEN_PREFIX) === 0).forEach((x) => localStorage.removeItem(x));   // gespeicherte Daten gehören zum anderen Kind
  }
  schreiben('usce.ansicht', 'spieler');
  history.pushState(null, '', '#' + seite);
  appZeigen(benutzer);
}
async function fanStartLaden() {
  document.querySelectorAll('[data-zum-kind]').forEach((k) => k.addEventListener('click', () => zumKind(k.dataset.zumKind, 'termine')));
  fanNewsLaden();
  const r = await api('fan', { token: lesen(SPEICHER.token) });
  if (!$('fanNaechste')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { $('fanNaechste').innerHTML = `<h2>Nächste Spiele</h2><p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const lieb = fanKaderMein = r.lieblinge || [];
  const kommend = r.spieltage.filter((x) => x.datum >= r.heute && (!lieb.length || x.kader.some((k) => lieb.includes(k)))).slice(0, 5);
  $('fanNaechste').innerHTML = `<h2>Nächste Spiele</h2>${kommend.length ? `<ul class="news-liste ev-liste">${kommend.map(fanSpielHtml).join('')}</ul>` : `<p class="hinweis">Gerade ist kein Spiel ${lieb.length ? 'deiner Teams ' : ''}geplant.</p>`}
    <a class="pb-knopf pb-knopf-umriss" href="#spieltage">Zum Kalender</a>`;
}
/** 0.9.82 (Basti 24.12.): Auf Start steht nur ein Hinweis auf den neuesten Beitrag, 3 Tage lang. Die Beiträge selbst sind im Reiter Instagram. */
const INSTA_HINWEIS_MS = 3 * 864e5;
function instaHinweis(zeit) {
  return `<li class="news-eintrag news-insta"><span class="news-icon" aria-hidden="true"><span class="social-insta">${($('instaKnopf') || { innerHTML: '' }).innerHTML}</span></span>
      <div><strong><a href="#instagram">Neuer Beitrag auf Instagram</a></strong><span class="news-zeit">${esc(zeit)}</span><span class="news-text"><a href="#instagram">Im Reiter Instagram ansehen</a></span></div></li>`;
}
/** Höchstens ein Hinweis, und auch aus dem Gerätespeicher nie älter als 3 Tage. */
function instaNurHinweis(news) {
  let da = false;
  return news.filter((n) => n.art !== 'insta' || (!da && Date.now() - Date.parse(n.datum + 'T23:59:59') < INSTA_HINWEIS_MS && (da = true)));
}
/** News für Fans: derselbe Hinweis. */
async function fanNewsLaden() {
  const r = await api('instagram', { token: lesen(SPEICHER.token) }), ziel = $('fanNews');
  if (!ziel || !r.ok) return;
  const neu = (r.beitraege || [])[0];   // neueste zuerst
  if (!neu || Date.now() - Date.parse(neu.zeit) >= INSTA_HINWEIS_MS) return;
  ziel.innerHTML = `<section class="karte karte-news"><h2>News</h2><ul class="news-liste">${instaHinweis(datumText(neu.zeit.slice(0, 10)))}</ul></section>`;
}

// ── Kalender: nur Spiele, dazu das Kalender-Abo ──

async function fanKalenderLaden() {
  const r = await api('fan', { token: lesen(SPEICHER.token) }), ziel = $('stInhalt');
  if (!ziel) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || 'Nicht geladen.'); return; }
  fanKaderMein = r.lieblinge || [];
  const nur = fanNurMeine(), alle = r.spieltage.filter((x) => !nur || x.kader.some((k) => fanKaderMein.includes(k)));
  const liste = (l) => {
    const monate = {}; l.forEach((x) => { const m = x.datum.slice(0, 7); (monate[m] = monate[m] || []).push(x); });
    return Object.keys(monate).map((m) => `<h3 class="tag">${MONATE_LANG[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}</h3><ul class="st-liste">${monate[m].map((x) => `<li class="st-eintrag${x.heim ? ' st-heim' : ''}${x.datum < r.heute ? ' st-vorbei' : ''}">
      <div class="st-datum"><strong>${esc(x.datum.slice(8, 10))}.</strong><span>${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(x.datum + 'T12:00').getDay()]}</span></div>
      <div class="st-text"><span><strong>${x.heim ? '🏠 ' : ''}${esc(x.kader.join(', '))}</strong>${x.bezeichnung ? ' · ' + esc(x.bezeichnung) : ''}</span><span class="hinweis klein">${x.ort ? '📍 ' + esc(x.ort) : 'Ort folgt'}${x.beginn ? ' · ' + esc(x.beginn) : ''}</span></div><span></span>
      <div class="st-live">${liveKnoepfe(x, false)}</div></li>`).join('')}</ul>`).join('');
  };
  const kommend = alle.filter((x) => x.datum >= r.heute), vorbei = alle.filter((x) => x.datum < r.heute).reverse();
  ziel.innerHTML = `<section class="karte"><h2>Kalender</h2>
      <p class="hinweis klein">${nur ? 'Spiele von ' + esc(fanKaderMein.join(', ')) : 'Spiele aller Teams'}. 🏠 = Heimspiel.</p>
      <details class="fan-abo" id="fanAbo"><summary class="pb-knopf">📅 Kalender-Abo</summary><div id="fanAboInhalt"><p class="hinweis">Wird geladen …</p></div></details>
      ${kommend.length ? liste(kommend) : '<p class="hinweis">Gerade ist kein Spiel geplant.</p>'}
      ${vorbei.length ? `<details class="fan-konto fan-vorbei"><summary>Vergangene Spiele (${vorbei.length})</summary>${liste(vorbei)}</details>` : ''}</section>`;
  fanFilterZeigen(ziel, fanKalenderLaden);
  $('fanAbo').addEventListener('toggle', () => { if ($('fanAbo').open && !$('fanAbo').dataset.da) { $('fanAbo').dataset.da = '1'; fanAboLaden(); } });
}

/** Abo-Link: Was darin steht, bestimmt der Server – immer die Spiele der Kader, denen der Fan gerade folgt. */
async function fanAboLaden() {
  const r = await api('kalenderAbo', { token: lesen(SPEICHER.token) }), ziel = $('fanAboInhalt');
  if (!ziel) return;
  if (!r.ok) { delete $('fanAbo').dataset.da; ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  ziel.innerHTML = `<p class="hinweis klein">Kostenlos: Die Spiele ${fanKaderMein.length ? 'von ' + esc(fanKaderMein.join(', ')) : 'deiner Teams'} erscheinen in deinem Handykalender und bleiben von selbst aktuell. Folgst du noch jemandem, kommen diese Spiele automatisch dazu.</p>
    <div class="auswahl-gitter"><label class="auswahl"><input type="radio" name="fanAbo" value="spieltage" checked> Alle Spiele</label><label class="auswahl"><input type="radio" name="fanAbo" value="heimspiele"> Nur Heimspiele</label></div>
    <div class="knopf-reihe" id="fanAboLinks"></div><p class="hinweis klein">Der Link gehört dir, bitte nicht weitergeben.</p>`;
  const links = () => {
    const https = API_URL + '?ics=' + encodeURIComponent(r.abo) + '&art=' + ziel.querySelector('[name=fanAbo]:checked').value, webcal = https.replace(/^https:/, 'webcal:');
    $('fanAboLinks').innerHTML = `<a class="pb-knopf" href="${esc(webcal)}">iPhone / Mac</a><a class="pb-knopf pb-knopf-umriss" href="${esc('https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal))}" target="_blank" rel="noopener">Google / Android</a>
      <button type="button" class="pb-knopf pb-knopf-umriss">Link kopieren</button>`;
    const k = $('fanAboLinks').querySelector('button');
    k.addEventListener('click', async () => { try { await navigator.clipboard.writeText(https); k.textContent = 'Kopiert ✓'; } catch (x) { prompt('Link kopieren:', https); } });
  };
  ziel.querySelectorAll('[name=fanAbo]').forEach((x) => x.addEventListener('change', links));
  links();
}

// ── Profil: wem ich folge, weiteren Code scannen, Foto, Zugang ──

function fanProfil() {
  return `<section class="karte" id="fanFolge"><h2>Wem ich folge</h2><p class="hinweis">Wird geladen …</p></section>
    <section class="karte" id="fanTeams" hidden></section><section class="karte" id="fanBild" hidden></section><div id="fanKontoPlatz"></div>`;
}
async function fanProfilLaden() {
  const r = await api('fan', { token: lesen(SPEICHER.token) }), ziel = $('fanFolge');
  if (!ziel) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<h2>Wem ich folge</h2><p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const folgt = r.folgt || []; fanKaderMein = r.lieblinge || [];
  const mein = (f) => ((benutzer.eltern || {}).kinder || []).find((k) => k.vorname.split(/\s+/).pop() === f.name);   // 0.9.91: das eigene Kind (Server schickt den letzten Vornamen)
  ziel.innerHTML = `<h2>Wem ich folge</h2>
    <ul class="liste fan-folge">${folgt.map((f) => `<li><span class="ava" aria-hidden="true">${esc((f.name || '?').charAt(0).toUpperCase())}</span>
      <div><strong>${esc(f.name)}</strong><span class="hinweis klein">${f.kader.length ? esc(f.kader.join(', ')) : 'derzeit in keinem Kader'}</span></div>
      ${mein(f) ? `<button type="button" class="pb-knopf" data-profil-kind="${esc(mein(f).id)}">Profil</button>` : f.erste ? '<span></span>' : `<button type="button" class="pb-knopf pb-knopf-umriss" data-entfolgen="${esc(f.id)}" data-name="${esc(f.name)}">Entfolgen</button>`}</li>`).join('')}</ul>
    <button type="button" class="pb-knopf" id="fanScan">Weiteren Fan-Code scannen</button>
    <p class="hinweis klein">Kennst du noch jemanden bei uns? Lass dir einen Fan-Code zeigen, dann siehst du auch diese Spiele.</p>
    <p class="meldung" id="fanFolgeMeldung" role="status" aria-live="polite"></p>`;
  $('fanScan').addEventListener('click', fanScannen);
  ziel.querySelectorAll('[data-profil-kind]').forEach((k) => k.addEventListener('click', () => zumKind(k.dataset.profilKind, 'profil')));
  ziel.querySelectorAll('[data-entfolgen]').forEach((k) => k.addEventListener('click', async () => {
    if (!window.confirm(`${k.dataset.name} nicht mehr folgen? Zum Wieder-Folgen brauchst du einen neuen Code.`)) return;
    k.disabled = true;
    const a = await api('fanEntfolgen', { token: lesen(SPEICHER.token), id: k.dataset.entfolgen });
    if (!$('fanFolge')) return;
    if (a.ok) await fanProfilLaden(); else k.disabled = false;
    fanFolgeMeldung(a);
  }));
  if (!folgt.some((f) => f.kader.length)) {   // z. B. Person ohne Kader: Teams selbst wählen wie bisher
    $('fanTeams').hidden = false;
    $('fanTeams').innerHTML = `<h2>Meine Teams</h2><form id="formFanTeams" class="formular">${fanKaderWahl(r.kaderListe, fanKaderMein)}
      <button type="submit" class="pb-knopf">Speichern</button><p class="meldung" role="status" aria-live="polite"></p></form>`;
    $('formFanTeams').addEventListener('submit', (e) => { e.preventDefault(); schreibAnfrage(e.target, 'fanKader', { kader: fanGewaehlt(e.target) }, (a) => { fanKaderMein = a.lieblinge || []; }); });
  } else $('fanTeams').hidden = true;
  if (r.selbst) {
    $('fanKontoPlatz').innerHTML = benutzer.eltern ? '<section class="karte"><p class="hinweis klein">Das ist dein Fan-Zugang. Er ist mit deinem Kind verknüpft. Mitgliedsbeitrag, Trikot und Termine findest du im Profil deines Kindes.</p></section>'
      : '<section class="karte"><p class="hinweis klein">Das ist dein eigener Fan-Zugang. Er ist mit deinem Mitgliedsprofil verknüpft, deshalb folgst du dir selbst. Alles andere siehst du hier genau wie ein Fan.</p></section>';
    return;
  }
  fanBildZeigen(r);
  $('fanKontoPlatz').innerHTML = `<section class="karte"><details class="fan-konto"><summary>Mein Fan-Zugang</summary>
      <p class="hinweis klein">Der Verein speichert deinen Namen, wem du folgst und dein Foto, falls du eines hochlädst – sonst nichts. Du kannst den Zugang jederzeit selbst löschen.</p>
      <form id="formFanWeg" class="formular"><button type="submit" class="pb-knopf pb-knopf-umriss">Zugang löschen</button><p class="meldung" role="status" aria-live="polite"></p></form></details></section>`;
  $('formFanWeg').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.confirm('Fan-Zugang wirklich löschen? Für einen neuen brauchst du wieder einen Fan-Code.')) return;
    const a = await schreibAnfrage(e.target, 'fanAustreten', {});
    if (a && a.ok) sitzungBeenden(a.text);
  });
}
function fanFolgeMeldung(a) {
  const m = $('fanFolgeMeldung');
  if (m) { m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok); }
}

// ── 0.9.63: Fan-Code in der App scannen (Kamera, Foto oder Link) ──
// Nötig, weil die App am Startbildschirm des iPhones eine eigene Anmeldung hat: Die normale Kamera würde Safari öffnen.

/** jsQR (Apache-2.0, vendor/jsqr) nur laden, wenn das Gerät QR-Codes nicht selbst lesen kann. */
let jsqrVersprechen = null;
function jsqrLaden() {
  if (!jsqrVersprechen) jsqrVersprechen = new Promise((gut, schlecht) => {
    const s = document.createElement('script'); s.src = 'vendor/jsqr/jsQR.js';
    s.onload = () => (window.jsQR ? gut(window.jsQR) : schlecht(new Error('QR-Leser nicht geladen.')));
    s.onerror = () => { jsqrVersprechen = null; schlecht(new Error('QR-Leser nicht geladen. Bitte Internetverbindung prüfen.')); };
    document.head.appendChild(s);
  });
  return jsqrVersprechen;
}
async function qrLeser() {
  try {
    if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
      const d = new window.BarcodeDetector({ formats: ['qr_code'] });
      return async (leinwand) => { const l = await d.detect(leinwand); return l.length ? l[0].rawValue : ''; };
    }
  } catch (x) { /* dann jsQR */ }
  const jsQR = await jsqrLaden();
  return async (leinwand) => {
    const b = leinwand.getContext('2d').getImageData(0, 0, leinwand.width, leinwand.height), t = jsQR(b.data, b.width, b.height);
    return t ? t.data : '';
  };
}
function fanCodeAus(text) { const m = /#fan=([a-f0-9]{32,})/i.exec(String(text || '')); return m ? m[1] : ''; }

function fanScannen() {
  const d = document.createElement('dialog');
  d.className = 'fs-dialog fan-scan'; d.setAttribute('aria-label', 'Fan-Code scannen');
  d.innerHTML = `<h2>Fan-Code scannen</h2><div class="fan-kamera" hidden><video playsinline muted autoplay></video><i aria-hidden="true"></i></div>
    <p class="hinweis" data-scan="status" role="status" aria-live="polite">Kamera wird gestartet …</p>
    <div class="knopf-reihe"><label class="pb-knopf pb-knopf-umriss" for="fanScanBild">Bild auswählen</label><input type="file" accept="image/*" id="fanScanBild" class="nur-vorlesen">
      <button type="button" class="pb-knopf pb-knopf-umriss" data-scan="zu">Schließen</button></div>
    <form class="formular" data-scan="link"><label>Oder Link einfügen<input name="link" inputmode="url" autocomplete="off" placeholder="https://…#fan=…"></label><button type="submit" class="pb-knopf pb-knopf-umriss">Weiter</button></form>`;
  document.body.appendChild(d);
  const status = d.querySelector('[data-scan=status]'), video = d.querySelector('video'), leinwand = document.createElement('canvas');
  let strom = null, zu = false, uhr = 0;
  const melden = (t, f) => { status.textContent = t; status.classList.toggle('fehler', !!f); status.classList.toggle('meldung', !!f); };
  const schluss = () => { zu = true; clearTimeout(uhr); if (strom) strom.getTracks().forEach((x) => x.stop()); strom = null; if (d.open) d.close(); d.remove(); };
  const gefunden = (text) => {
    const code = fanCodeAus(text);
    if (!code) { melden('Das ist kein Fan-Code vom USC Eugendorf Volleyball.', true); return false; }
    schluss(); fanFolgenFragen(code); return true;
  };
  const malen = (quelle, b, h, max) => { const f = Math.min(1, max / Math.max(b, h)); leinwand.width = Math.max(1, Math.round(b * f)); leinwand.height = Math.max(1, Math.round(h * f)); leinwand.getContext('2d', { willReadFrequently: true }).drawImage(quelle, 0, 0, leinwand.width, leinwand.height); };
  d.addEventListener('close', () => { if (!zu) schluss(); });
  d.querySelector('[data-scan=zu]').addEventListener('click', schluss);
  d.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); gefunden(e.target.link.value); });
  d.querySelector('#fanScanBild').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    melden('Bild wird gelesen …');
    const url = URL.createObjectURL(f);
    try {
      const lesenQr = await qrLeser(), img = new Image(); img.src = url; await img.decode();
      let text = '';
      for (const max of [1000, 600, 1800]) { if (text) break; malen(img, img.naturalWidth, img.naturalHeight, max); text = await lesenQr(leinwand); }   // je nach Bild klappt eine andere Größe
      if (zu) return;
      if (text) gefunden(text); else melden('In diesem Bild ist kein QR-Code zu erkennen.', true);
    } catch (x) { if (!zu) melden(/QR-Leser/.test(x.message || '') ? x.message : 'Dieses Bild kann nicht gelesen werden.', true); } finally { URL.revokeObjectURL(url); }
  });
  d.showModal();
  (async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { melden('Hier ist keine Kamera verfügbar. Wähle ein Bild des Codes aus oder füge den Link ein.'); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      if (zu) { s.getTracks().forEach((x) => x.stop()); return; }
      strom = s; video.srcObject = s; d.querySelector('.fan-kamera').hidden = false;
      await video.play().catch(() => {});
    } catch (x) { if (!zu) melden(x && x.name === 'NotAllowedError' ? 'Die Kamera ist nicht freigegeben. Erlaube sie in den Einstellungen, wähle ein Bild des Codes aus oder füge den Link ein.' : 'Die Kamera lässt sich nicht öffnen. Wähle ein Bild des Codes aus oder füge den Link ein.'); return; }
    let lesenQr;
    try { lesenQr = await qrLeser(); } catch (x) { if (!zu) melden(x.message, true); return; }
    if (zu) return;
    melden('Halte die Kamera auf den Fan-Code.');
    const blick = async () => {
      if (zu) return;
      if (video.videoWidth) { try { malen(video, video.videoWidth, video.videoHeight, 640); const text = await lesenQr(leinwand); if (zu || (text && gefunden(text))) return; } catch (x) { /* nächstes Bild */ } }
      uhr = setTimeout(blick, 180);
    };
    blick();
  })();
}

/** Code gelesen: zeigen, wem man folgen würde, dann bestätigen. */
async function fanFolgenFragen(code, danach) {
  const d = document.createElement('dialog');
  d.className = 'fan-dialog fan-scan'; d.innerHTML = '<p class="hinweis">Code wird geprüft …</p>';
  document.body.appendChild(d);
  const zu = () => { if (d.open) d.close(); d.remove(); };
  d.addEventListener('close', () => d.remove());
  d.showModal();
  const p = await api('fanPruefen', { code });
  if (!d.isConnected) return;
  if (!p.ok) { d.innerHTML = `<h2>Fan-Code</h2><p class="meldung fehler">${esc(p.text || 'Das hat nicht geklappt.')}</p><button type="button" class="pb-knopf">Schließen</button>`; d.querySelector('button').addEventListener('click', zu); return; }
  d.innerHTML = `<h2>${esc(p.von)} folgen?</h2><p>${(p.kader || []).length ? 'Du siehst dann auch die Spiele von ' + esc(p.kader.join(', ')) + '.' : 'Diese Person ist derzeit in keinem Kader.'}</p>
    <p class="hinweis klein">${esc(p.von)} sieht deinen Namen und dein Foto, falls du eines hochgeladen hast.</p>
    <form class="formular"><div class="knopf-reihe"><button type="submit" class="pb-knopf">Folgen</button><button type="button" class="pb-knopf pb-knopf-umriss">Abbrechen</button></div><p class="meldung" role="status" aria-live="polite"></p></form>`;
  d.querySelector('button[type=button]').addEventListener('click', zu);
  d.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = await schreibAnfrage(e.target, 'fanFolgen', { code });
    if (!a || !a.ok) return;
    zu();
    if (danach) danach();
    if ($('fanFolge')) { await fanProfilLaden(); fanFolgeMeldung(a); } else kurzMeldung(a.text);
  });
}

/** 0.9.50: Freiwilliges Foto des Fans – sehen nur das einladende Mitglied und der Vorstand. */
function fanBildZeigen(r) {
  const k = $('fanBild');
  if (!k) return;
  k.hidden = false;
  k.innerHTML = `<h2>Mein Foto</h2><div class="pb-reihe"><span class="ava ava-gross">${r.bild ? `<img src="${esc(r.bild)}" alt="Dein Foto">` : esc((benutzer.name || '?').charAt(0).toUpperCase())}</span>
      <div class="pb-knoepfe"><label class="pb-knopf" for="fanBildDatei"><span>${r.bild ? 'Foto ändern' : 'Foto hochladen'}</span></label><input type="file" accept="image/*" id="fanBildDatei" class="nur-vorlesen">
        ${r.bild ? '<button type="button" class="pb-knopf pb-knopf-umriss" id="fanBildWeg">Entfernen</button>' : ''}</div></div>
    <label class="auswahl"><input type="checkbox" id="fanBildJa"${r.bild ? ' checked' : ''}> <span>${esc((r.folgt || []).map((f) => f.name).join(', ') || r.von || 'Wer mich eingeladen hat')} und der Vorstand dürfen mein Foto sehen, ebenso alle, denen ich später folge (bei Kindern: Zustimmung eines Elternteils).</span></label>
    <p class="hinweis klein">Freiwillig. Andere Mitglieder und Fans sehen es nicht.</p><p class="meldung" role="status" aria-live="polite"></p>`;
  const m = k.querySelector('.meldung'), zeig = (t, f) => { m.textContent = t; m.classList.toggle('fehler', !!f); };
  const senden = async (d) => {
    zeig('Wird gespeichert …');
    const a = await api('profilBild', Object.assign({ token: lesen(SPEICHER.token) }, d), 60000);
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) { zeig(a.text || 'Nicht gespeichert.', true); return; }
    if (!$('fanBild')) return;
    fanBildZeigen(Object.assign({}, r, { bild: a.bild }));
    $('fanBild').querySelector('.meldung').textContent = a.bild ? 'Foto gespeichert.' : 'Foto entfernt.';
  };
  $('fanBildJa').addEventListener('change', (e) => { if (r.bild && !e.target.checked) { e.target.checked = true; zeig('Zum Zurückziehen bitte dein Foto mit „Entfernen“ löschen.'); } });   // 0.9.74
  $('fanBildDatei').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!$('fanBildJa').checked) { zeig('Bitte zuerst die Zustimmung anhaken.', true); e.target.value = ''; return; }
    let bild;
    try { bild = await bildZuschneiden(f); } catch (x) { zeig('Dieses Bild kann nicht gelesen werden.', true); return; } finally { e.target.value = ''; }
    if (!bild) return;   // abgebrochen
    senden({ bild, zustimmung: true });
  });
  if ($('fanBildWeg')) $('fanBildWeg').addEventListener('click', () => senden({ entfernen: true }));
}
function fanKaderWahl(liste, gewaehlt) {
  return `<fieldset class="hallen-wahl"><legend>Welche Teams interessieren dich?</legend><div class="auswahl-gitter">${(liste || []).map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${gewaehlt.includes(k) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></fieldset>`;
}
function fanGewaehlt(f) { return Array.from(f.querySelectorAll('input[name=kader]:checked')).map((x) => x.value); }

// ── Fan-QR einlösen ──

function fanCode() { const m = /^#fan=([a-f0-9]{32,})$/i.exec(location.hash || ''); return m ? m[1] : ''; }

async function fanZeigen(code) {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht'); $('navi').hidden = true; $('ansichtLogin').hidden = true;
  const v = $('ansichtEinladung');
  v.hidden = false;
  v.innerHTML = '<h2>Willkommen!</h2><p class="hinweis">QR-Code wird geprüft …</p>';
  const da = lesen(SPEICHER.token) ? benutzerAusSpeicher() : null;
  if (da && ansichtMoeglich(da, 'fan')) {   // 0.9.63: Fan (oder App-Betreuung) löst einen weiteren Code ein
    history.replaceState(null, '', location.pathname);
    v.hidden = true;
    schreiben('usce.ansicht', 'fan'); location.hash = '#profil';
    appZeigen(da);
    fanFolgenFragen(code);
    return;
  }
  if (lesen(SPEICHER.token)) {
    v.innerHTML = `<h2>Fan-Zugang</h2><p>Auf diesem Gerät ist schon jemand in der App angemeldet. Bitte den QR-Code auf einem anderen Handy scannen – oder hier zuerst abmelden.</p>
      <button type="button" class="pb-knopf pb-knopf-umriss" id="knopfFanZurueck">Zur App</button>`;
    $('knopfFanZurueck').addEventListener('click', () => { history.replaceState(null, '', location.pathname); v.hidden = true; starten(); });
    return;
  }
  const p = await api('fanPruefen', { code });
  if (!p.ok) { v.innerHTML = `<h2>Fan-Zugang</h2><p class="meldung fehler">${esc(p.text)}</p>`; return; }
  v.innerHTML = `<h2>Werde Fan des USC Eugendorf Volleyball</h2>
    <p>${esc(p.von)} lädt dich ein. Du siehst ${(p.kader || []).length ? 'die Spiele von ' + esc(p.kader.join(', ')) : 'alle Spieltage'}, Livestreams und unser Instagram – ohne E-Mail und ohne Passwort.</p>
    <form id="formFanEin" class="formular" novalidate><label>Dein Name<input name="name" autocomplete="nickname" required maxlength="40" placeholder="Vorname genügt"></label>
      ${(p.kader || []).length ? '' : fanKaderWahl(p.kaderListe, [])}
      <p class="hinweis klein">Gespeichert werden nur dein Name und wem du folgst, später auf Wunsch auch ein Foto. Der Code gilt einmal. Weitere Codes kannst du danach in der App scannen.</p>
      <button type="submit" class="pb-knopf">Los geht's</button><p class="meldung" role="status" aria-live="polite"></p></form>`;
  const f = $('formFanEin');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = f.querySelector('.meldung'), d = { code, name: f.querySelector('[name=name]').value.trim(), kader: fanGewaehlt(f), geraet: geraetName() };
    if (!d.name) { m.textContent = 'Bitte einen Namen eingeben.'; m.classList.add('fehler'); return; }
    beschaeftigt(f, true); m.textContent = 'Wird angelegt …'; m.classList.remove('fehler');
    const r = await api('fanEinloesen', d);
    beschaeftigt(f, false);
    if (!r.ok) { m.textContent = r.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    schreiben(SPEICHER.token, r.token);
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    history.replaceState(null, '', location.pathname);
    v.hidden = true;
    appZeigen(r.benutzer);
  });
}

// ── Mitglieder: Fan einladen, eigene Fans verwalten (Ansicht Mitglied: im Profil, sonst auf der Startseite) ──

function fanKarteHtml(b) {
  const alle = ansicht(b) === 'obmann', profil = ansicht(b) === 'spieler';
  return `<section class="karte" id="fanKarte"${profil ? ' data-koepfe="1"' : ''}><h2>${profil ? 'Meine Fans' : 'Fans'}</h2>
      <p class="hinweis klein">Lade Familie und Freunde als Fans ein: Sie sehen die Spiele deiner Teams, Livestreams und Instagram – keine Namen, Bilder oder Chats. Du kannst beliebig viele einladen. Ein Code gilt für eine Person, 7 Tage.</p>
      <div class="knopf-reihe"><button type="button" class="pb-knopf" id="fanNeu">Fan einladen</button>
        ${profil ? '' : `<button type="button" class="pb-knopf pb-knopf-umriss" id="fanListeKnopf">${alle ? 'Alle Fans' : 'Meine Fans'}</button>`}</div>
      <p class="meldung" id="fanMeldung" role="status" aria-live="polite"></p><div id="fanQr"></div><div id="fanListe"></div></section>`;
}
function fanKarteLaden() {
  if (!$('fanKarte')) return;
  const m = $('fanMeldung');
  $('fanNeu').addEventListener('click', async () => {
    const k = $('fanNeu'); k.disabled = true; m.classList.remove('fehler'); m.textContent = 'Code wird erstellt …';
    const a = await api('fanQr', { token: lesen(SPEICHER.token) });
    k.disabled = false;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!$('fanQr')) return;
    if (!a.ok) { m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    m.textContent = '';
    qrBoxZeigen($('fanQr'), a, `Gilt für eine Person, bis ${new Date(a.gueltigBis).toLocaleDateString('de-AT')}. Für weitere Fans einfach nochmals „Fan einladen“ tippen.`);
    if ($('fanListe').childElementCount) fanListeLaden();
  });
  if ($('fanKarte').dataset.koepfe) { fanListeLaden(); return; }
  $('fanListeKnopf').addEventListener('click', () => { if ($('fanListe').childElementCount) $('fanListe').innerHTML = ''; else fanListeLaden(); });
}
async function fanListeLaden() {
  const ziel = $('fanListe');
  if (!ziel.childElementCount) ziel.innerHTML = '<p class="hinweis">Wird geladen …</p>';
  const r = await api('fanListe', { token: lesen(SPEICHER.token) });
  if (!$('fanListe')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  r.liste = r.liste || [];
  const tag = (x) => new Date(x).toLocaleDateString('de-AT'), obmann = r.alle && r.kannAendern;
  const knopf = (x, art, text) => `<button type="button" class="pb-knopf pb-knopf-umriss" data-fan="${esc(x.id)}" data-art="${art}" data-name="${esc(x.name)}">${text}</button>`;
  const ava = (x) => { if (x.k && !bildSpeicher[x.k]) delete bildSpeicher[x.k]; return `<span class="ava"${x.k ? ` data-pk="${esc(x.k)}"` : ''}>${esc((x.name || '?').charAt(0).toUpperCase())}</span>`; };   // fehlende Fotos neu fragen
  const zeile = (x) => `<li data-fan-zeile="${esc(x.id)}"><div class="fan-kopfzeile">${x.status === 'Offen' ? '' : ava(x)}<div><strong>${esc(x.name || 'Offener Code')}</strong>
      <span class="hinweis klein">${[x.status === 'Offen' ? 'gültig bis ' + tag(x.bis) : x.status === 'Gesperrt' ? 'gesperrt' : x.status === 'Folgt' ? 'folgt seit ' + tag(x.seit) : 'Fan seit ' + tag(x.seit), x.von ? (x.status === 'Folgt' ? 'Code von ' : 'eingeladen von ') + x.von : ''].filter(Boolean).map(esc).join(' · ')}</span></div></div>
      <span class="knopf-reihe">${!r.kannAendern ? '' : x.status === 'Offen' ? knopf(x, 'zurueckziehen', 'Zurückziehen') : x.status === 'Folgt' ? knopf(x, 'entfernen', 'Entfernen') : x.status === 'Aktiv' ? knopf(x, 'sperren', 'Sperren') : obmann ? knopf(x, 'entsperren', 'Freigeben') : ''}${obmann && !['Offen', 'Folgt'].includes(x.status) ? knopf(x, 'loeschen', 'Löschen') : ''}</span></li>`;
  const fans = r.liste.filter((x) => x.status !== 'Offen'), offen = r.liste.filter((x) => x.status === 'Offen');
  // Eigene Fans: Köpfe mit Foto und Name (Basti 22.12.), Tipp zeigt Details und „Sperren“. Obmann: Liste mit einladender Person.
  ziel.innerHTML = !r.alle && r.liste.length ? `${fans.length ? `<div class="koepfe fan-koepfe">${fans.map((x) => `<button type="button" class="fan-kopf" data-fan-kopf="${esc(x.id)}" aria-expanded="false"><span class="pkopf${x.status === 'Gesperrt' ? ' pkopf-ab' : ''}">${ava(x)}<span class="fan-name">${esc(x.name)}</span></span></button>`).join('')}</div>` : '<p class="hinweis">Noch keine Fans von dir eingeladen.</p>'}
      <ul class="liste fan-liste" id="fanDetail"></ul>${offen.length ? `<details class="fan-offen"><summary>Offene Codes (${offen.length})</summary><ul class="liste fan-liste">${offen.map(zeile).join('')}</ul></details>` : ''}`
    : r.liste.length ? `<ul class="liste fan-liste">${r.liste.map(zeile).join('')}</ul>`
    : `<p class="hinweis">Noch keine Fans${r.alle ? '' : ' von dir eingeladen'}.</p>`;
  bilderLaden(ziel);
  const koepfe = Array.from(ziel.querySelectorAll('[data-fan-kopf]'));
  koepfe.forEach((k) => k.addEventListener('click', () => {
    const auf = k.getAttribute('aria-expanded') !== 'true';
    koepfe.forEach((x) => x.setAttribute('aria-expanded', String(auf && x === k)));
    $('fanDetail').innerHTML = auf ? zeile(fans.find((x) => x.id === k.dataset.fanKopf)) : '';
    if (auf) { bilderLaden($('fanDetail')); fanKnoepfe($('fanDetail')); }
  }));
  fanKnoepfe(ziel);
}
function fanKnoepfe(ziel) {
  ziel.querySelectorAll('[data-fan]').forEach((k) => k.addEventListener('click', async () => {
    const m = $('fanMeldung');
    if (k.dataset.art === 'loeschen' && !window.confirm(`Fan-Zugang von „${k.dataset.name}“ löschen?`)) return;
    k.disabled = true;
    const a = await api('fanStatus', { token: lesen(SPEICHER.token), id: k.dataset.fan, art: k.dataset.art });
    if (!$('fanMeldung')) return;
    m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
    fanListeLaden();
  }));
}

// ── Instagram ──

function seiteInstagram() {
  return `${STORY_PLATZ}<section class="karte insta-kopf"><span class="insta-knopf insta-gross" aria-hidden="true">${($('instaKnopf') || { innerHTML: '' }).innerHTML}</span>
      <div><h2>USC Eugendorf Volleyball</h2><p class="hinweis klein">@${INSTA_KONTO.replace(/_/g, "_<wbr>")}</p>
      <a class="pb-knopf" href="${INSTA_URL}" target="_blank" rel="noopener noreferrer">Auf Instagram folgen</a></div></section>
    <div id="instaEinrichtung"></div><div id="instaInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>`;
}
/** Beitragstext gliedern: kurze erste Zeile = Überschrift, Absätze, Hashtags am Ende klein und gesammelt, @Konten und #Themen farbig. */
function instaText(roh) {
  const zeilen = String(roh || '').replace(/\r/g, '').split('\n').map((z) => z.replace(/[\u200b\u2800]/g, '').trim()).map((z) => (/^[.\-–_•·*]+$/.test(z) ? '' : z));   // Punkte/Striche als Platzhalter für Leerzeilen
  const tags = [];
  while (zeilen.length && (!zeilen[zeilen.length - 1] || /^(#[\p{L}\p{N}_]+\s*)+$/u.test(zeilen[zeilen.length - 1]))) { const z = zeilen.pop(); if (z) tags.unshift(...z.match(/#[\p{L}\p{N}_]+/gu)); }
  while (zeilen.length && !zeilen[0]) zeilen.shift();
  const kopf = zeilen.length && zeilen[0].length <= 60 && (zeilen.length === 1 || !zeilen[1] || zeilen[0].length <= 40) ? zeilen.shift() : '';
  const absaetze = zeilen.join('\n').split(/\n{2,}/).map((a) => a.trim()).filter(Boolean);
  return { kopf, absaetze, tags: Array.from(new Set(tags)) };
}
const instaFarbig = (t) => esc(t).replace(/(^|[\s(])([#@][\p{L}\p{N}_.]*[\p{L}\p{N}_])/gu, '$1<span class="insta-tag">$2</span>');
/** 0.9.61 (Basti 23.12.): je Beitrag eine Nachrichtenblase, die Bild und Text umschließt, Instagram-Zeichen oben im Eck. Seit 0.9.82 nur im Reiter Instagram. */
function instaBeitrag(x) {
  const zeichen = `<span class="insta-knopf insta-klein" aria-hidden="true">${($('instaKnopf') || { innerHTML: '' }).innerHTML}</span>`;
  const t = instaText(x.text), p = (l) => l.map((a) => `<p>${instaFarbig(a)}</p>`).join('');
  const ganz = p(t.absaetze) + (t.tags.length ? `<p class="insta-tags">${esc(t.tags.join(' '))}</p>` : '');
  const erster = t.absaetze[0] || '', kurz = erster.length > 170 ? erster.slice(0, 150).replace(/\s+\S*$/, '') + ' …' : erster;
  const lang = t.absaetze.length > 1 || kurz !== erster || t.tags.length > 0;
  const text = !lang ? ganz : `<details><summary>${kurz ? `<span>${instaFarbig(kurz)}</span> ` : ''}<span class="insta-mehr">mehr</span></summary>${ganz}</details>`;
  return `<div class="insta-blase">${zeichen}<div class="insta-rahmen">${x.id || x.art === 'Video' ? `<a class="insta-bild-link" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer" aria-label="Beitrag vom ${esc(x.zeit)} auf Instagram ansehen">${x.id ? `<img class="insta-bild" data-insta="${esc(x.id)}" alt="" hidden>` : ''}<span class="insta-platz" aria-hidden="true">${x.art === 'Video' ? '▶' : ''}</span></a>` : ''}
      <div class="insta-text"><span class="insta-zeit">${esc(x.zeit)}${!x.art || x.art === 'Bild' ? '' : ' · ' + esc(x.art)}</span><strong class="insta-titel">${esc(t.kopf || x.titel || 'USC Eugendorf Volleyball')}</strong>
      ${text}<a class="insta-hin" href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Auf Instagram ansehen ↗</a></div></div></div>`;
}
async function instagramLaden() {
  const r = await api('instagram', { token: lesen(SPEICHER.token) }), ziel = $('instaInhalt');
  if (!ziel) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || 'Nicht geladen.'); return; }
  const e = r.einrichtung;   // nur Ansicht Obmann
  $('instaEinrichtung').innerHTML = e && (!e.token || e.fehler || e.storys) ? `<section class="karte karte-hinweis"><p class="hinweis">${e.token ? (e.fehler ? 'Der letzte Abruf hat nicht geklappt: ' + esc(e.fehler) : 'Die Storys können noch nicht abgerufen werden: ' + esc(e.storys)) : 'Die Verbindung zu Instagram ist noch nicht eingerichtet (Token fehlt).'}</p></section>` : '';
  ziel.className = r.beitraege.length ? 'insta-raster' : '';
  ziel.innerHTML = r.beitraege.length ? r.beitraege.map((x) => `<article class="insta-beitrag">${instaBeitrag({ id: x.bild ? x.id : '', art: x.art, link: x.link, zeit: datumText(x.zeit.slice(0, 10)), text: x.text })}</article>`).join('')
    : `<section class="karte"><p class="hinweis">Noch keine Beiträge in der App. Bis dahin findest du alles direkt auf Instagram.</p></section>`;
  instaBilderLaden(ziel);
}

const INSTA_BILDER = {};   // schon geladene Bilder dieser Sitzung
const INSTA_CACHE = 'usce-insta';   // bleibt am Gerät (sw.js lässt ihn beim Update stehen)

async function instaBild(id) {
  if (INSTA_BILDER[id]) return INSTA_BILDER[id];
  const schluessel = new URL('./insta-bild/' + id, location.href).href;
  let speicher = null;
  try { speicher = await caches.open(INSTA_CACHE); const da = await speicher.match(schluessel); if (da) return (INSTA_BILDER[id] = await da.text()); } catch (x) { speicher = null; }
  const r = await api('instaBild', { token: lesen(SPEICHER.token), id }, 60000);
  if (!r.ok || !/^data:image\//.test(r.bild || '')) return '';
  try { if (speicher) await speicher.put(schluessel, new Response(r.bild)); } catch (x) { /* Speicher voll: dann eben nur für jetzt */ }
  return (INSTA_BILDER[id] = r.bild);
}
/** Bilder erst laden, wenn sie in die Nähe des sichtbaren Bereichs kommen. */
function instaBilderLaden(ziel) {
  const bilder = Array.from(ziel.querySelectorAll('img[data-insta]'));
  const setze = async (el) => { const u = await instaBild(el.dataset.insta); if (u && el.isConnected) { el.src = u; el.hidden = false; el.parentElement.classList.add('da'); } };
  if (!('IntersectionObserver' in window)) { bilder.forEach(setze); return; }
  const io = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); setze(x.target.querySelector('img[data-insta]')); } }), { rootMargin: '400px' });
  bilder.forEach((el) => io.observe(el.parentElement));
}

// ── 0.9.82 (Basti 24.12.): Storys – runder Kreis mit Ring ganz oben (Start und Instagram), Antippen öffnet sie groß ──
// Gleiche Antwort wie der Reiter Instagram, also keine zusätzliche Abfrage. Ohne laufende Story bleibt der Platz leer.
// Bilder kommen über die App; Videos zeigen ihr Vorschaubild und laufen auf Instagram.

const STORY_PLATZ = '<div class="story-platz"></div>', STORY_GESEHEN = 'usce.story.gesehen', STORY_DAUER = 6000;
const storysAktiv = (l) => (Array.isArray(l) ? l : []).filter((x) => Date.now() - Date.parse(x.zeit) < 864e5);
function storysGesehen() { try { const l = JSON.parse(lesen(STORY_GESEHEN) || '[]'); return Array.isArray(l) ? l : []; } catch (x) { return []; } }

async function storysLaden() {
  const ziel = document.querySelector('.story-platz');
  if (!ziel || !benutzer || istGast(benutzer)) return;
  const platz = DATEN_PREFIX + 'storys';
  try { storysZeigen(ziel, JSON.parse(lesen(platz) || '[]')); } catch (x) { /* kaputt */ }
  const r = await api('instagram', { token: lesen(SPEICHER.token) });
  if (!r.ok) return;
  schreiben(platz, JSON.stringify(r.storys || []));
  if (ziel.isConnected) storysZeigen(ziel, r.storys);
}
function storysZeigen(ziel, alle) {
  const l = storysAktiv(alle);
  if (!l.length) { ziel.innerHTML = ''; return; }
  const weg = storysGesehen(), neu = l.filter((x) => !weg.includes(x.id)).length;
  ziel.innerHTML = `<button type="button" class="story-kreis${neu ? ' neu' : ''}" aria-label="${neu ? 'Neue Story ansehen' : 'Story ansehen'}"><span class="story-ring"><img src="emblem/aktuell.png" alt=""></span><span class="story-name">${neu ? 'Neue Story' : 'Story'}</span></button>`;
  ziel.firstChild.addEventListener('click', () => storyOeffnen(l, () => { if (ziel.isConnected) { storysZeigen(ziel, l); if (ziel.firstChild) ziel.firstChild.focus({ preventScroll: true }); } }));
  const erste = l.find((x) => !weg.includes(x.id)) || l[0];
  if (erste.bild) storyBild(erste.id);   // schon holen, damit sie beim Antippen gleich da ist
}
const STORY_LAEUFT = {};
/** Bild einer Story, nur für diese Sitzung im Speicher (nach 24 Stunden ist sie ohnehin weg). */
function storyBild(id) {
  if (!STORY_LAEUFT[id]) STORY_LAEUFT[id] = api('instaBild', { token: lesen(SPEICHER.token), id }, 60000).then((r) => {
    if (r.ok && /^data:image\//.test(r.bild || '')) return r.bild;
    delete STORY_LAEUFT[id]; return '';
  });
  return STORY_LAEUFT[id];
}
function storyVor(zeit) {
  const min = Math.max(1, Math.round((Date.now() - Date.parse(zeit)) / 60000));
  return min < 60 ? `vor ${min} Min.` : `vor ${Math.floor(min / 60)} Std.`;
}
function storyOeffnen(l, danach) {
  const weg = storysGesehen(), d = document.createElement('dialog');
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = Math.max(0, l.findIndex((x) => !weg.includes(x.id))), uhr = 0, rest = 0, seit = 0, gedrueckt = 0;
  d.className = 'story-dialog'; d.setAttribute('aria-label', 'Story');
  d.innerHTML = `<div class="story-buehne"><img class="story-bild" alt="" hidden><p class="story-status" role="status"></p>
      <button type="button" class="story-seite story-zurueck" aria-label="Vorherige Story"></button><button type="button" class="story-seite story-weiter" aria-label="Nächste Story"></button></div>
    <div class="story-oben"><div class="story-balken" aria-hidden="true">${l.map(() => '<i><b></b></i>').join('')}</div>
      <div class="story-kopf"><img src="emblem/aktuell.png" alt=""><strong>USC Eugendorf Volleyball</strong><span class="story-zeit"></span>
      <button type="button" class="story-zu" aria-label="Schließen"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>
    <div class="story-unten"><a class="pb-knopf" target="_blank" rel="noopener noreferrer"></a></div>`;
  document.body.appendChild(d);
  const q = (s) => d.querySelector(s), bild = q('.story-bild'), status = q('.story-status'), balken = Array.from(d.querySelectorAll('.story-balken i'));
  const halt = () => { if (uhr) { clearTimeout(uhr); uhr = 0; rest -= Date.now() - seit; } d.classList.add('steht'); };
  const lauf = () => { if (ruhig || uhr || rest <= 0 || !d.open || document.hidden) return; seit = Date.now(); uhr = setTimeout(() => { uhr = 0; zeige(i + 1); }, rest); d.classList.remove('steht'); };
  const zeige = async (n) => {
    if (n >= l.length) { d.close(); return; }
    i = Math.max(0, n);
    const x = l[i], g = storysGesehen();
    clearTimeout(uhr); uhr = 0; rest = 0;
    if (!g.includes(x.id)) schreiben(STORY_GESEHEN, JSON.stringify(g.concat(x.id).slice(-60)));
    d.classList.add('steht');
    balken.forEach((b, k) => { b.className = k < i ? 'fertig' : ''; });
    q('.story-zeit').textContent = storyVor(x.zeit);
    q('.story-unten a').href = x.link; q('.story-unten a').textContent = x.art === 'Video' ? '▶ Video auf Instagram ansehen' : 'Auf Instagram ansehen';
    bild.hidden = true; bild.removeAttribute('src'); bild.alt = x.text || 'Story vom USC Eugendorf Volleyball';
    status.textContent = x.bild ? 'Wird geladen …' : 'Diese Story gibt es nur auf Instagram.';
    if (l[i + 1] && l[i + 1].bild) storyBild(l[i + 1].id);
    if (x.bild) {
      const u = await storyBild(x.id);
      if (!d.open || l[i] !== x) return;
      if (u) { bild.src = u; bild.hidden = false; status.textContent = ''; } else status.textContent = 'Das Bild konnte nicht geladen werden.';
    }
    rest = STORY_DAUER; void d.offsetWidth; balken[i].className = 'jetzt';
    if (!gedrueckt) lauf();
  };
  // Gedrückt halten = anhalten (wie auf Instagram); ein kurzer Tipp links/rechts blättert
  let lang = false;
  q('.story-buehne').addEventListener('pointerdown', () => { gedrueckt = Date.now(); lang = false; halt(); });
  ['pointerup', 'pointercancel'].forEach((e) => d.addEventListener(e, () => { if (!gedrueckt) return; lang = Date.now() - gedrueckt > 350; gedrueckt = 0; lauf(); }));
  const tipp = (r) => () => { if (lang) { lang = false; return; } zeige(i + r); };
  q('.story-zurueck').addEventListener('click', tipp(-1)); q('.story-weiter').addEventListener('click', tipp(1));
  q('.story-buehne').addEventListener('contextmenu', (e) => e.preventDefault());
  q('.story-zu').addEventListener('click', () => d.close());
  d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') zeige(i + 1); else if (e.key === 'ArrowLeft') zeige(i - 1); });
  const sicht = () => (document.hidden ? halt() : lauf()), schliessen = () => d.close();
  document.addEventListener('visibilitychange', sicht); window.addEventListener('hashchange', schliessen);
  d.addEventListener('close', () => { clearTimeout(uhr); document.removeEventListener('visibilitychange', sicht); window.removeEventListener('hashchange', schliessen); d.remove(); danach(); });
  d.tabIndex = -1; d.showModal();
  d.focus();   // 0.9.147: sonst fokussiert showModal die Tippfläche „zurück“, am iPhone mit Goldrahmen mitten im Bild
  zeige(i);
}
