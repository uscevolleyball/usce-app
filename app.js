// USCE Vereinsapp – Startseite, Installation, Anmeldung
'use strict';

const APP_VERSION = '0.6.0';
document.getElementById('version').textContent = APP_VERSION;

// Emblem frisch laden: beim Start und jedes Mal, wenn die App wieder in den Vordergrund kommt
// (iPhone setzt Home-Bildschirm-Apps oft nur fort, ohne neu zu laden)
const emblemBild = document.querySelector('.emblem');
function emblemNeuLaden() {
  emblemBild.src = 'emblem/aktuell.png?t=' + Date.now();
}
emblemNeuLaden();

// Service Worker registrieren und regelmäßig nach Updates fragen
if ('serviceWorker' in navigator) {
  let registrierung = null;
  const hatteController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    .then((r) => { registrierung = r; })
    .catch((err) => console.warn('Service Worker nicht registriert:', err));

  // Neue Version aktiv → Seite einmal neu laden, damit sie sofort sichtbar ist
  let neuGeladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatteController || neuGeladen) return;
    neuGeladen = true;
    window.location.reload();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    emblemNeuLaden();
    if (registrierung) registrierung.update().catch(() => {});
  });
} else {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') emblemNeuLaden();
  });
}

// Android/Chrome: eigener Installieren-Knopf, sobald der Browser es anbietet
let installAngebot = null;
const installKnopf = document.getElementById('installKnopf');

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installAngebot = e;
  installKnopf.hidden = false;
});

installKnopf.addEventListener('click', async () => {
  if (!installAngebot) return;
  installAngebot.prompt();
  await installAngebot.userChoice;
  installAngebot = null;
  installKnopf.hidden = true;
});

window.addEventListener('appinstalled', () => {
  installKnopf.hidden = true;
});

// ── Menü in der Kopfzeile: Einstellungen, Startbildschirm, Abmelden ──
const menue = document.getElementById('menue');
const menueKnopf = document.getElementById('menueKnopf');
const menueHintergrund = document.getElementById('menueHintergrund');

function menueOeffnen(auf) {
  menue.hidden = !auf;
  menueHintergrund.hidden = !auf;
  menueKnopf.setAttribute('aria-expanded', auf ? 'true' : 'false');
  menueKnopf.setAttribute('aria-label', auf ? 'Menü schließen' : 'Menü öffnen');
}
menueKnopf.addEventListener('click', () => menueOeffnen(menue.hidden));
menueHintergrund.addEventListener('click', () => menueOeffnen(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menue.hidden) { menueOeffnen(false); menueKnopf.focus(); } });
document.getElementById('knopfAbmelden').addEventListener('click', () => { menueOeffnen(false); abmelden(); });

// Darstellung: dunkel (Standard), hell oder wie das Gerät
const THEMA_SPEICHER = 'usce.thema';
const systemHell = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
function themaWahl() { try { return localStorage.getItem(THEMA_SPEICHER) || 'dunkel'; } catch (e) { return 'dunkel'; } }
function themaAnwenden() {
  const wahl = themaWahl();
  const thema = wahl === 'system' ? (systemHell && systemHell.matches ? 'hell' : 'dunkel') : wahl;
  document.documentElement.dataset.thema = thema;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', thema === 'hell' ? '#f4f3ef' : '#000000');
  menue.querySelectorAll('[data-thema]').forEach((b) => {
    b.classList.toggle('aktiv', b.dataset.thema === wahl);
    b.setAttribute('aria-pressed', b.dataset.thema === wahl ? 'true' : 'false');
  });
}
menue.querySelectorAll('[data-thema]').forEach((b) => b.addEventListener('click', () => {
  try { localStorage.setItem(THEMA_SPEICHER, b.dataset.thema); } catch (e) { /* privat */ }
  themaAnwenden();
}));
if (systemHell && systemHell.addEventListener) systemHell.addEventListener('change', themaAnwenden);
themaAnwenden();

// Startseite und Ansicht beim Öffnen (am Gerät gespeichert)
const ANSICHT_NAMEN = { trainer: 'Trainer:in', obmann: 'Obmann', spieler: 'Spieler:in' };

/** Seiten, die die Person in irgendeiner ihrer Ansichten sieht. */
function startseitenFuer(b) {
  const alt = lesen('usce.ansicht'), sichtbar = new Set();
  Object.keys(ANSICHT_NAMEN).filter((a) => hatRolle(b, a)).concat([null]).forEach((a) => {
    if (a) schreiben('usce.ansicht', a);
    Object.keys(SEITEN).forEach((k) => { if (SEITEN[k].sichtbar(b)) sichtbar.add(k); });
  });
  schreiben('usce.ansicht', alt);
  return Object.keys(SEITEN).filter((k) => sichtbar.has(k));
}

/** Beim App-Start: gewählte Ansicht einmal setzen ('zuletzt' = nichts ändern). */
function startansichtAnwenden(b) {
  const w = lesen('usce.startansicht');
  if (w && w !== 'zuletzt' && hatRolle(b, w)) schreiben('usce.ansicht', w);
}

function menueBenutzer(b) {
  ['menueStart', 'menueKalender', 'menuePush', 'knopfNeuLaden', 'knopfAbmelden'].forEach((id) => { document.getElementById(id).hidden = !b; });
  if (!b) return;
  setTimeout(pushAuffrischen, 3000);
  const seiten = startseitenFuer(b), aktS = lesen('usce.startseite') || 'start';
  const wahlS = document.getElementById('wahlStartseite');
  wahlS.innerHTML = seiten.map((k) => `<option value="${k}"${k === aktS ? ' selected' : ''}>${esc(SEITEN[k].titel)}</option>`).join('');
  const ansichten = Object.keys(ANSICHT_NAMEN).filter((a) => hatRolle(b, a));
  document.getElementById('menueAnsichtWahl').hidden = ansichten.length < 2;
  const aktA = lesen('usce.startansicht') || 'zuletzt';
  document.getElementById('wahlStartansicht').innerHTML = ['zuletzt'].concat(ansichten)
    .map((a) => `<option value="${a}"${a === aktA ? ' selected' : ''}>${a === 'zuletzt' ? 'Zuletzt verwendet' : ANSICHT_NAMEN[a]}</option>`).join('');
}
document.getElementById('wahlStartseite').addEventListener('change', (e) => schreiben('usce.startseite', e.target.value));
document.getElementById('wahlStartansicht').addEventListener('change', (e) => schreiben('usce.startansicht', e.target.value));

// Daten neu laden: Gerätespeicher leeren, aktuelle Seite frisch vom Server
document.getElementById('knopfNeuLaden').addEventListener('click', () => {
  menueOeffnen(false);
  datenLoeschen();
  seiteZeichnen();
});

// Kalender-Abo: persönlicher Link (Apps Script liefert .ics)
const kalender = document.getElementById('menueKalender');
let kalenderErneuern = false;
async function kalenderLaden(neu) {
  const ziel = document.getElementById('kalenderInhalt');
  ziel.innerHTML = '<p class="hinweis">Wird geladen …</p>';
  const r = await api('kalenderAbo', { token: lesen(SPEICHER.token), neu: !!neu });
  if (!r.ok) {
    ziel.innerHTML = `<p class="meldung fehler">${esc(r.fehler === 'NETZ' ? r.text : 'Das Kalender-Abo ist noch nicht freigeschaltet.')}</p>`;
    return;
  }
  const https = API_URL + '?ics=' + encodeURIComponent(r.abo);
  const webcal = https.replace(/^https:/, 'webcal:');
  const google = 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal);
  ziel.innerHTML = `<p class="hinweis">Deine Trainings der nächsten 4 Monate im Handykalender. Der Kalender aktualisiert sich von selbst (meist alle paar Stunden).</p>
    <a class="knopf" href="${esc(webcal)}">iPhone / Mac: abonnieren</a>
    <a class="knopf knopf-leise" href="${esc(google)}" target="_blank" rel="noopener">Google Kalender / Android</a>
    <button type="button" class="knopf knopf-leise" id="kalenderKopieren">Link kopieren</button>
    <p class="hinweis">Der Link ist persönlich, bitte nicht weitergeben.</p>
    <button type="button" class="knopf knopf-leise knopf-klein" id="kalenderNeu">Neuen Link erzeugen</button>
    <p id="kalenderMeldung" class="hinweis" role="status" aria-live="polite">${r.neu && neu ? 'Neuer Link erstellt. Der alte zeigt ab jetzt keine Termine mehr.' : ''}</p>`;
  document.getElementById('kalenderKopieren').addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(https); ok = true; } catch (e) { /* alter Browser */ }
    document.getElementById('kalenderMeldung').textContent = ok ? 'Link kopiert.' : https;
  });
  kalenderErneuern = false;
  document.getElementById('kalenderNeu').addEventListener('click', (e) => {
    if (!kalenderErneuern) {
      kalenderErneuern = true;
      e.target.textContent = 'Wirklich? Alter Link hört auf zu funktionieren';
      return;
    }
    kalenderLaden(true);
  });
}
kalender.addEventListener('toggle', () => { if (kalender.open) kalenderLaden(false); });

// Benachrichtigungen (Firebase Cloud Messaging). Das SDK wird erst beim Einschalten geladen.
const PUSH_KONFIG = (window.USCE_CONFIG || {}).firebase || null;
const PUSH_VAPID = ((window.USCE_CONFIG || {}).vapidKey || '').trim();
const PUSH_SDK = './vendor/firebase'; // Firebase JS SDK 13.4.0, siehe vendor/firebase/HERKUNFT.txt
const PUSH_SPEICHER = 'usce.push', PUSH_ZEIT = 'usce.push.zeit';
const pushMenue = document.getElementById('menuePush');

function pushZustand() {
  if (!PUSH_KONFIG || !PUSH_VAPID) return 'vorbereitung';
  const kannPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installiert = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (ios && !installiert) return 'startbildschirm';
  if (!kannPush) return 'nicht-moeglich';
  if (Notification.permission === 'denied') return 'blockiert';
  return lesen(PUSH_SPEICHER) && Notification.permission === 'granted' ? 'an' : 'aus';
}

function pushZeichnen(text, fehler) {
  const z = pushZustand(), ziel = document.getElementById('pushInhalt');
  const texte = {
    vorbereitung: 'Push-Nachrichten sind in Vorbereitung.',
    startbildschirm: 'Am iPhone/iPad gehen Benachrichtigungen nur, wenn die App auf dem Startbildschirm liegt. Bitte zuerst dort ablegen (siehe „Auf den Startbildschirm legen“) und die App von dort öffnen.',
    'nicht-moeglich': 'Dieser Browser kann keine Benachrichtigungen empfangen.',
    blockiert: 'Benachrichtigungen sind für diese App blockiert. Bitte in den Einstellungen des Geräts bzw. Browsers erlauben und dann hier einschalten.',
    aus: 'Kurze Nachricht aufs Handy, wenn eines deiner Trainings abgesagt wird' + (hatRolle(benutzer, 'obmann') ? ' oder eine PRAE übermittelt wird' : '') + '. Gilt nur für dieses Gerät.',
    an: 'Auf diesem Gerät eingeschaltet.'
  };
  ziel.innerHTML = `<p class="hinweis">${esc(texte[z])}</p>` +
    (z === 'aus' || z === 'blockiert' ? '<button type="button" class="knopf" id="pushEin">Einschalten</button>' : '') +
    (z === 'an' ? '<button type="button" class="knopf knopf-leise" id="pushTest">Testnachricht senden</button>' +
      '<button type="button" class="knopf knopf-leise knopf-klein" id="pushAus">Ausschalten</button>' : '') +
    `<p id="pushMeldung" class="hinweis${fehler ? ' fehler' : ''}" role="status" aria-live="polite">${esc(text || '')}</p>`;
  const ein = document.getElementById('pushEin'), test = document.getElementById('pushTest'), aus = document.getElementById('pushAus');
  if (ein) ein.addEventListener('click', pushEinschalten);
  if (test) test.addEventListener('click', pushTesten);
  if (aus) aus.addEventListener('click', pushAusschalten);
}

function pushBeschaeftigt(text) {
  document.querySelectorAll('#pushInhalt button').forEach((k) => { k.disabled = true; });
  document.getElementById('pushMeldung').textContent = text;
}

async function pushSdk() {
  const [fbApp, fbMsg] = await Promise.all([import(PUSH_SDK + '/firebase-app.js'), import(PUSH_SDK + '/firebase-messaging.js')]);
  const app = fbApp.getApps()[0] || fbApp.initializeApp(PUSH_KONFIG);
  return { msg: fbMsg.getMessaging(app), fbMsg, reg: await navigator.serviceWorker.ready };
}

async function pushGeraetToken() {
  const s = await pushSdk();
  return s.fbMsg.getToken(s.msg, { vapidKey: PUSH_VAPID, serviceWorkerRegistration: s.reg });
}

async function pushEinschalten() {
  // Erlaubnis zuerst und direkt aus dem Tipp heraus (iOS verlangt das)
  const erlaubnis = await Notification.requestPermission();
  if (erlaubnis !== 'granted') { pushZeichnen('Ohne Erlaubnis keine Benachrichtigungen.', true); return; }
  pushBeschaeftigt('Wird eingeschaltet …');
  try {
    const fcm = await pushGeraetToken();
    const r = await api('pushAnmelden', { token: lesen(SPEICHER.token), fcm, geraet: geraetName() });
    if (!r.ok) { pushZeichnen(r.text || 'Einschalten hat nicht geklappt.', true); return; }
    schreiben(PUSH_SPEICHER, fcm);
    schreiben(PUSH_ZEIT, String(Date.now()));
    pushZeichnen(r.eingerichtet ? 'Eingeschaltet. Mit „Testnachricht senden“ kannst du es ausprobieren.' : 'Eingeschaltet. Der Server wird gerade noch eingerichtet, Nachrichten kommen in Kürze.');
  } catch (e) {
    console.warn('Push', e);
    pushZeichnen('Einschalten hat nicht geklappt. Bitte später nochmals versuchen.', true);
  }
}

async function pushAusschalten() {
  pushBeschaeftigt('Wird ausgeschaltet …');
  const fcm = lesen(PUSH_SPEICHER);
  try { const s = await pushSdk(); await s.fbMsg.deleteToken(s.msg); } catch (e) { /* offline: Server räumt später auf */ }
  if (fcm) await api('pushAbmelden', { token: lesen(SPEICHER.token), fcm });
  schreiben(PUSH_SPEICHER, null);
  schreiben(PUSH_ZEIT, null);
  pushZeichnen('Ausgeschaltet.');
}

async function pushTesten() {
  pushBeschaeftigt('Wird gesendet …');
  const r = await api('pushTest', { token: lesen(SPEICHER.token) });
  pushZeichnen(r.ok ? r.text : (r.text || 'Senden hat nicht geklappt.'), !r.ok);
}

/** Beim Start: Erlaubnis entzogen → abmelden; sonst Token höchstens wöchentlich auffrischen. */
async function pushAuffrischen() {
  const alt = lesen(PUSH_SPEICHER);
  if (!alt || !lesen(SPEICHER.token) || !PUSH_KONFIG || !('Notification' in window)) return;
  try {
    if (Notification.permission !== 'granted') {
      schreiben(PUSH_SPEICHER, null);
      await api('pushAbmelden', { token: lesen(SPEICHER.token), fcm: alt });
      return;
    }
    if (Date.now() - Number(lesen(PUSH_ZEIT) || 0) < 7 * 86400000) return;
    const fcm = await pushGeraetToken();
    const r = await api('pushAnmelden', { token: lesen(SPEICHER.token), fcm, geraet: geraetName() });
    if (r.ok) {
      if (fcm !== alt) api('pushAbmelden', { token: lesen(SPEICHER.token), fcm: alt });
      schreiben(PUSH_SPEICHER, fcm);
      schreiben(PUSH_ZEIT, String(Date.now()));
    }
  } catch (e) { /* nächstes Mal */ }
}
pushMenue.addEventListener('toggle', () => { if (pushMenue.open) pushZeichnen(); });

// App-Info: Version, nach Update suchen
document.getElementById('infoVersion').textContent = APP_VERSION;
document.getElementById('knopfUpdate').addEventListener('click', async () => {
  const m = document.getElementById('updateMeldung');
  m.textContent = 'Suche nach Updates …';
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (!reg) { m.textContent = 'Hier nicht möglich. Seite neu laden holt die neueste Version.'; return; }
    await reg.update();
    m.textContent = reg.installing || reg.waiting
      ? 'Neue Version gefunden, sie wird gleich geladen …'
      : 'Du hast die aktuelle Version (' + APP_VERSION + ').';
  } catch (e) {
    m.textContent = 'Keine Verbindung. Bitte später nochmals versuchen.';
  }
});

// ───────────── Anmeldung und Sitzung (Phase A) ─────────────

const API_URL = ((window.USCE_CONFIG || {}).apiUrl || '').trim();
const SPEICHER = { token: 'usce.token', benutzer: 'usce.benutzer', email: 'usce.email' };
const $ = (id) => document.getElementById(id);

function lesen(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function schreiben(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* privat */ } }

/** Anfrage an die Apps-Script-Web-App. text/plain vermeidet die CORS-Vorabanfrage. */
async function api(aktion, daten = {}, wartezeit = 25000) {
  if (!API_URL) return { ok: false, fehler: 'NICHT_BEREIT', text: 'Die Anmeldung ist noch nicht eingerichtet.' };
  const abbruch = new AbortController();
  const timer = setTimeout(() => abbruch.abort(), wartezeit);
  try {
    const antwort = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ aktion }, daten)),
      signal: abbruch.signal,
      redirect: 'follow'
    });
    return await antwort.json();
  } catch (e) {
    return { ok: false, fehler: 'NETZ', text: 'Keine Verbindung. Bitte Internet prüfen und nochmals versuchen.' };
  } finally {
    clearTimeout(timer);
  }
}

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function benutzerAusSpeicher() {
  try { return JSON.parse(lesen(SPEICHER.benutzer) || 'null'); } catch (e) { return null; }
}

// ── Login-Ansicht ──

function loginZeigen() {
  $('ansichtApp').hidden = true;
  $('navi').hidden = true;
  menueBenutzer(null);
  $('ansichtLogin').hidden = false;
  $('loginNichtBereit').hidden = !!API_URL;
  $('formEmail').hidden = !API_URL;
  $('formCode').hidden = true;
  $('eingabeEmail').value = lesen(SPEICHER.email) || '';
  meldung('');
}

function meldung(text, fehler) {
  const m = $('loginMeldung');
  m.textContent = text || '';
  m.classList.toggle('fehler', !!fehler);
}

function beschaeftigt(form, an) {
  form.querySelectorAll('button, input').forEach((el) => { el.disabled = an; });
}

$('formEmail').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('eingabeEmail').value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { meldung('Bitte eine gültige E-Mail-Adresse eingeben.', true); return; }
  beschaeftigt(e.target, true);
  meldung('Code wird angefordert …');
  const r = await api('codeAnfordern', { email });
  beschaeftigt(e.target, false);
  if (!r.ok) { meldung(r.text || 'Das hat nicht geklappt.', true); return; }
  schreiben(SPEICHER.email, email);
  $('codeAn').textContent = email;
  $('formEmail').hidden = true;
  $('formCode').hidden = false;
  $('eingabeCode').value = '';
  meldung('Der Code gilt ' + (r.minuten || 10) + ' Minuten. Auch im Spam-Ordner nachsehen.');
  $('eingabeCode').focus();
});

$('formCode').addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = $('eingabeCode').value.replace(/\D/g, '');
  if (code.length !== 6) { meldung('Der Code hat 6 Ziffern.', true); return; }
  beschaeftigt(e.target, true);
  meldung('Wird geprüft …');
  const r = await api('codePruefen', { email: lesen(SPEICHER.email), code, geraet: geraetName() });
  beschaeftigt(e.target, false);
  if (!r.ok) { meldung(r.text || 'Code ungültig.', true); return; }
  schreiben(SPEICHER.token, r.token);
  schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
  location.hash = '#start';
  appZeigen(r.benutzer);
});

$('eingabeCode').addEventListener('input', (e) => {
  const v = e.target.value.replace(/\D/g, '').slice(0, 6);
  if (v !== e.target.value) e.target.value = v;
});

$('knopfZurueck').addEventListener('click', () => {
  $('formCode').hidden = true;
  $('formEmail').hidden = false;
  meldung('');
  $('eingabeEmail').focus();
});

function geraetName() {
  const ua = navigator.userAgent;
  const art = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Gerät';
  const app = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'App' : 'Browser';
  return art + ' · ' + app;
}

// ── Angemeldet: Navigation und Seiten ──

let benutzer = null;

const SEITEN = {
  start: { titel: 'Start', sichtbar: () => true, zeichnen: seiteStart },
  termine: { titel: 'Termine', sichtbar: (b) => hatRolle(b, 'trainer') || hatRolle(b, 'obmann'), zeichnen: seiteTermine },
  prae: { titel: 'PRAE', sichtbar: (b) => ansicht(b) === 'trainer', zeichnen: seitePrae },
  eingaben: { titel: 'Eingaben', sichtbar: (b) => ansicht(b) === 'trainer' && hatRolle(b, 'trainer') && b.hatTrainerdatei !== false, zeichnen: seiteEingaben },
  obmann: { titel: 'Obmann', sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: seiteObmann }
};

/** Aktuelle Ansicht: wer beide Rollen hat, wählt; die Wahl bleibt am Gerät gespeichert. */
function ansicht(b) {
  const hatT = hatRolle(b, 'trainer'), hatO = hatRolle(b, 'obmann');
  if (hatT && hatO) return lesen('usce.ansicht') === 'obmann' ? 'obmann' : 'trainer';
  return hatO ? 'obmann' : 'trainer';
}

function ansichtLeiste(b) {
  const bar = $('ansichtLeiste');
  if (!(hatRolle(b, 'trainer') && hatRolle(b, 'obmann'))) { bar.hidden = true; return; }
  const a = ansicht(b);
  bar.innerHTML = `<span>Ansicht</span><div class="umschalter" role="group" aria-label="Ansicht wählen">
      <button type="button" data-ansicht="trainer" class="${a === 'trainer' ? 'aktiv' : ''}" aria-pressed="${a === 'trainer'}">Trainer:in</button>
      <button type="button" data-ansicht="obmann" class="${a === 'obmann' ? 'aktiv' : ''}" aria-pressed="${a === 'obmann'}">Obmann</button>
    </div>`;
  bar.hidden = false;
  bar.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => {
    if (k.dataset.ansicht === ansicht(benutzer)) return;
    schreiben('usce.ansicht', k.dataset.ansicht);
    appZeigen(benutzer);
  }));
}

function hatRolle(b, r) { return !!b && (b.rollen || []).indexOf(r) >= 0; }

function appZeigen(b) {
  benutzer = b;
  $('ansichtLogin').hidden = true;
  $('ansichtApp').hidden = false;
  const navi = $('navi');
  navi.innerHTML = Object.keys(SEITEN).filter((k) => SEITEN[k].sichtbar(b))
    .map((k) => `<a href="#${k}" data-seite="${k}">${SEITEN[k].titel}</a>`).join('');
  navi.hidden = false;
  menueBenutzer(b);
  document.body.classList.add('mit-navi');
  ansichtLeiste(b);
  seiteZeichnen();
}

function seiteZeichnen() {
  if (!benutzer) return;
  let name = location.hash ? location.hash.slice(1) : (lesen('usce.startseite') || 'start');
  if (!SEITEN[name] || !SEITEN[name].sichtbar(benutzer)) name = 'start';
  $('navi').querySelectorAll('a').forEach((a) => {
    const aktiv = a.dataset.seite === name;
    a.classList.toggle('aktiv', aktiv);
    if (aktiv) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('seite').innerHTML = SEITEN[name].zeichnen(benutzer);
  $('seite').dataset.seite = name;
  window.scrollTo(0, 0);
  if (SEITEN[name].laden) SEITEN[name].laden(benutzer);
}

window.addEventListener('hashchange', seiteZeichnen);

const ROLLEN_NAME = { obmann: 'Obmann / Vorstand', trainer: 'Trainer:in' };

function seiteStart(b) {
  const rollen = (b.rollen || []).map((r) => `<span class="marke">${esc(ROLLEN_NAME[r] || r)}</span>`).join(' ');
  return `<section class="karte">
      <h2>Hallo ${esc(b.vorname || b.name)}</h2>
      <p>${rollen || '<span class="hinweis">Keine Rolle hinterlegt</span>'}</p>
      <p class="hinweis">Angemeldet als ${esc(b.email)}</p>
    </section>
    <section class="karte" id="startNaechste"><h2>Nächste Trainings</h2><p class="hinweis">Wird geladen …</p></section>`;
}

// ── Daten laden: zuerst aus dem Gerät, dann frisch vom Server ──

const DATEN_PREFIX = 'usce.daten.';

async function datenLaden(schluessel, aktion, extra, zeichne) {
  const seite = $('seite').dataset.seite;
  const alt = lesen(DATEN_PREFIX + schluessel);
  if (alt) { try { zeichne(JSON.parse(alt), true); } catch (e) { /* kaputt */ } }
  const r = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, extra || {}));
  if ($('seite').dataset.seite !== seite) return;        // inzwischen weitergeblättert
  if (r.ok) {
    schreiben(DATEN_PREFIX + schluessel, JSON.stringify(r));
    zeichne(r, false);
  } else if (r.fehler === 'SITZUNG') {
    sitzungBeenden(r.text);
  } else if (r.fehler === 'NETZ') {
    $('offlineHinweis').hidden = false;
    if (!alt) zeichne(null, false, r.text);
  } else {
    zeichne(null, false, r.text || 'Daten konnten nicht geladen werden.');
  }
}

function fehlerKarte(text) {
  return `<section class="karte"><p class="meldung fehler">${esc(text)}</p></section>`;
}

function standZeile(r, ausGeraet) {
  if (!r || !r.stand) return '';
  const d = new Date(r.stand);
  const t = d.toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `<p class="stand">${ausGeraet ? 'Gespeichert' : 'Stand'} ${esc(t)}</p>`;
}

const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MON = ['Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

function datumText(iso) {
  const [j, m, t] = iso.split('-').map(Number);
  const d = new Date(j, m - 1, t);
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const diff = Math.round((d - heute) / 86400000);
  const vor = diff === 0 ? 'Heute · ' : diff === 1 ? 'Morgen · ' : '';
  return `${vor}${WT[d.getDay()]}, ${t}. ${MON[m - 1]}`;
}

function kurzDatum(iso) {
  const [, m, t] = iso.split('-').map(Number);
  return `${t}.${m}.`;
}

const STATUS_KLASSE = { geplant: 'ok', entfällt: 'aus', abgesagt: 'aus', verschoben: 'warn' };

function terminZeile(t, mitAktionen) {
  const aus = t.status === 'entfällt' || t.status === 'abgesagt';
  const trainer = (t.trainer || [{ funktion: 'Haupttrainer:in', name: t.haupt }]).filter((x) => x.name)
    .map((x) => `<span class="leise trainer-zeile"><em>${esc(x.funktion)}</em> ${esc(x.name)}</span>`).join('');
  const marke = t.grundAnzeige === 'kader' ? '<span class="marke marke-klein">gewählter Kader</span>'
    : t.grundAnzeige === 'co' ? `<span class="marke marke-klein">${esc(t.meineFunktion)}</span>` : '';
  return `<li class="termin${aus ? ' termin-aus' : ''}${t.meins === false ? ' termin-fremd' : ''}">
      <div class="termin-zeit">${esc(t.beginn)}<span>${esc(t.ende)}</span></div>
      <div class="termin-text">
        <strong>${esc(t.training)}</strong>${marke}
        <span>${esc(t.ort)}${t.halle ? ' · ' + esc(t.halle) : ''}${t.kader && t.kader !== t.training ? ' · ' + esc(t.kader) : ''}</span>
        ${trainer}
        ${t.grund ? `<span class="${aus ? 'grund' : 'hinweis-text'}">${esc(t.grund)}</span>` : ''}
        ${t.hinweis ? `<span class="hinweis-text">${esc(t.hinweis)}</span>` : ''}
      </div>
      ${t.status !== 'geplant' ? `<span class="status status-${STATUS_KLASSE[t.status] || 'warn'}">${esc(t.status)}</span>` : ''}
      ${mitAktionen ? terminAktionen(t) : ''}
    </li>`;
}

function termineListe(r, mitAktionen) {
  if (!r.termine.length) return '<p class="hinweis">Keine Trainings in diesem Zeitraum.</p>';
  const tage = {};
  r.termine.forEach((t) => { (tage[t.datum] = tage[t.datum] || []).push(t); });
  return Object.keys(tage).map((d) => `<h3 class="tag">${esc(datumText(d))}</h3>
      <ul class="termine">${tage[d].map((t) => terminZeile(t, mitAktionen)).join('')}</ul>`).join('');
}

/** Absagen (eigenes Training als Haupttrainer:in) bzw. eigene Absage zurücknehmen. */
function terminAktionen(t) {
  const teile = [];
  if (t.kannTrotzdem || t.trotzdemGesetzt) {
    teile.push(`<form class="trotzdem" data-id="${esc(t.id)}" data-wert="${t.kannTrotzdem ? '1' : ''}">
        <button type="submit" class="knopf ${t.kannTrotzdem ? '' : 'knopf-leise '}knopf-klein">${t.kannTrotzdem ? 'Findet trotzdem statt' : 'Doch nicht – fällt aus'}</button>
        <p class="hinweis klein">Deine Entscheidung: setzt bzw. entfernt den Haken „Training trotzdem“ in deiner Trainerdatei.</p>
        <p class="meldung" role="status" aria-live="polite"></p></form>`);
  }
  if (t.kannAbsagen) {
    teile.push(`<details class="aktion"><summary>Absagen</summary>
        <form class="absage" data-id="${esc(t.id)}">
          <label>Grund<input type="text" name="grund" maxlength="120" required placeholder="z. B. krank, Halle belegt"></label>
          <label class="auswahl"><input type="checkbox" name="ausfall" checked> In meiner Stundenliste als Ausfall eintragen</label>
          <p class="hinweis klein">Nur dieses Training fällt in deiner Trainerdatei aus. Deine anderen Gruppen an diesem Tag zählen weiter (Haken „Training trotzdem“).</p>
          <button type="submit" class="knopf knopf-warn">Training absagen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form></details>`);
  }
  if (t.kannZuruecknehmen) {
    teile.push(`<form class="zuruecknehmen" data-id="${esc(t.id)}"><button type="submit" class="knopf knopf-leise knopf-klein">Absage zurücknehmen</button>
        <p class="meldung" role="status" aria-live="polite"></p></form>`);
  }
  return teile.join('');
}

/** Schreibende Anfrage mit Rückmeldung im Formular; bei Erfolg Daten neu laden. */
async function schreibAnfrage(form, aktion, daten, danach, wartezeit = 60000) {
  const m = form.querySelector('.meldung');
  form.querySelectorAll('button, input, select').forEach((el) => { el.disabled = true; });
  if (m) { m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler'); }
  const r = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten), wartezeit);
  form.querySelectorAll('button, input, select').forEach((el) => { el.disabled = false; });
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return r; }
  if (m) { m.textContent = r.text || (r.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !r.ok); }
  if (r.ok && danach) danach(r);
  return r;
}

function cacheVerwerfen(...schluessel) { schluessel.forEach((k) => schreiben(DATEN_PREFIX + k, null)); }

function hinweiseSperrenFerien(r) {
  const teile = [];
  (r.ferien || []).forEach((f) => teile.push(`<li><strong>${esc(f.name)}</strong> ${kurzDatum(f.von)}–${kurzDatum(f.bis)} · Ferientrainings statt Regeltraining</li>`));
  (r.sperren || []).forEach((s) => teile.push(`<li><strong>Sperre ${esc(s.halle)}</strong> ${kurzDatum(s.datum)}${s.von ? ' ' + esc(s.von) + '–' + esc(s.bis) : ''}${s.grund ? ' · ' + esc(s.grund) : ''}</li>`));
  return teile.length ? `<section class="karte karte-hinweis"><ul class="liste">${teile.join('')}</ul></section>` : '';
}

// ── Termine ──

function seiteTermine() {
  return '<div id="termineInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

/** Auswahl für die Trainer-Ansicht: Kader (Checkboxen) und Co-Trainings. Gespeichert im Tab App-Benutzer. */
function auswahlKarte(r) {
  const gewaehlt = (r.auswahl && r.auswahl.kader) || [];
  const boxen = (r.kaderListe || []).map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${gewaehlt.indexOf(k) >= 0 ? ' checked' : ''}> ${esc(k)}</label>`).join('');
  const anzahl = gewaehlt.length + (r.auswahl && r.auswahl.coTrainings ? 1 : 0);
  return `<section class="karte"><details id="auswahlDetails">
      <summary>Was ich sehe${anzahl ? ` · ${gewaehlt.length} Kader${r.auswahl.coTrainings ? ' + Co-Trainings' : ''}` : ''}</summary>
      <p class="hinweis">Immer: Trainings, in denen du Haupttrainer:in bist. Zusätzlich:</p>
      <label class="auswahl auswahl-gross"><input type="checkbox" id="auswahlCo"${r.auswahl && r.auswahl.coTrainings ? ' checked' : ''}> Trainings, in denen ich 2. Trainer:in, Ersatz oder Assistent:in bin</label>
      <p class="hinweis">Trainings dieser Kader:</p>
      <div class="auswahl-gitter">${boxen || '<span class="hinweis">Keine Kader gefunden.</span>'}</div>
      <button type="button" class="knopf" id="auswahlSpeichern">Speichern</button>
      <p class="meldung" id="auswahlMeldung" role="status" aria-live="polite"></p>
    </details></section>`;
}

function termineLaden(b) {
  const alle = ansicht(b) === 'obmann';
  const schluessel = 'termine' + (alle ? '-alle' : '');
  datenLaden(schluessel, 'termine', { alle, tage: 42 }, (r, ausGeraet, fehler) => {
    const ziel = $('termineInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const offen = !!($('auswahlDetails') && $('auswahlDetails').open);
    ziel.innerHTML = `${alle ? '' : auswahlKarte(r)}${hinweiseSperrenFerien(r)}
      <section class="karte">
        <h2>${r.alle ? 'Alle Trainings' : 'Meine Trainings'} · 6 Wochen</h2>
        ${termineListe(r, !alle && !ausGeraet)}
        ${standZeile(r, ausGeraet)}
      </section>`;
    if (alle) return;
    if (offen) $('auswahlDetails').open = true;
    const neuLaden = (antwort) => {
      cacheVerwerfen('termine', 'termine-alle', 'prae', 'eingaben');
      setTimeout(() => { if ($('seite').dataset.seite === 'termine') seiteZeichnen(); }, 1500);
      return antwort;
    };
    ziel.querySelectorAll('form.absage').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      const grund = f.grund.value.trim();
      if (!grund) return;
      schreibAnfrage(f, 'terminAbsagen', { id: f.dataset.id, grund, ausfall: f.ausfall.checked }, neuLaden);
    }));
    ziel.querySelectorAll('form.trotzdem').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      schreibAnfrage(f, 'trotzdem', { id: f.dataset.id, wert: f.dataset.wert === '1' }, neuLaden);
    }));
    ziel.querySelectorAll('form.zuruecknehmen').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      schreibAnfrage(f, 'terminZuruecknehmen', { id: f.dataset.id }, neuLaden);
    }));
    $('auswahlSpeichern').addEventListener('click', async () => {
      const kader = Array.from(ziel.querySelectorAll('input[name=kader]:checked')).map((x) => x.value);
      const coTrainings = $('auswahlCo').checked;
      const knopf = $('auswahlSpeichern');
      knopf.disabled = true;
      $('auswahlMeldung').textContent = 'Wird gespeichert …';
      const antwort = await api('einstellungen', { token: lesen(SPEICHER.token), kader, coTrainings });
      knopf.disabled = false;
      if (!antwort.ok) {
        $('auswahlMeldung').textContent = antwort.text || 'Speichern hat nicht geklappt.';
        $('auswahlMeldung').classList.add('fehler');
        return;
      }
      schreiben(DATEN_PREFIX + schluessel, null);
      benutzer = Object.assign({}, benutzer, { kader: antwort.auswahl.kader, coTrainings: antwort.auswahl.coTrainings });
      schreiben(SPEICHER.benutzer, JSON.stringify(benutzer));
      seiteZeichnen();
    });
  });
}

function startLaden(b) {
  if (!hatRolle(b, 'trainer') && !hatRolle(b, 'obmann')) return;
  const alle = ansicht(b) === 'obmann';
  datenLaden('termine' + (alle ? '-alle' : ''), 'termine', { alle, tage: 42 }, (r, ausGeraet, fehler) => {
    const ziel = $('startNaechste');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = `<h2>Nächste Trainings</h2><p class="meldung fehler">${esc(fehler)}</p>`; return; }
    const naechste = r.termine.slice(0, 3);
    ziel.innerHTML = `<h2>Nächste Trainings</h2>
      ${naechste.length ? `<ul class="termine">${naechste.map((t) => terminZeile(Object.assign({}, t, { training: datumText(t.datum) + ' · ' + t.training }))).join('')}</ul>` : '<p class="hinweis">Keine Trainings in den nächsten Wochen.</p>'}
      <p><a href="#termine">Alle Termine</a></p>`;
  });
}

// ── Stunden und PRAE ──

const PRAE_KLASSE = { übermittelt: 'warn', freigegeben: 'ok', überwiesen: 'ok', zurückgewiesen: 'aus' };

function seitePrae() {
  return '<div id="praeInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

function praeLaden() {
  datenLaden('prae', 'prae', {}, (r, ausGeraet, fehler) => {
    const ziel = $('praeInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const jetzt = new Date();
    const zukunft = (m) => m.jahr > jetzt.getFullYear() || (m.jahr === jetzt.getFullYear() && m.nr > jetzt.getMonth() + 1);
    const zeilen = r.monate.map((m) => {
      const vorschau = zukunft(m);
      const abgelaufen = jetzt >= new Date(m.jahr, m.nr, 1);
      const offen = !m.status || m.status === 'zurückgewiesen';
      const knopf = abgelaufen && offen && !ausGeraet ? `<form class="uebermitteln" data-jahr="${m.jahr}" data-monat="${m.nr}">
          <div class="vorschau" hidden></div>
          <button type="submit" class="knopf knopf-klein">${m.status === 'zurückgewiesen' ? 'Erneut übermitteln' : 'Übermitteln'}</button>
          <p class="meldung" role="status" aria-live="polite"></p></form>` : '';
      const status = m.status || (vorschau ? 'Vorschau' : 'offen');
      const klasse = PRAE_KLASSE[m.status] || (vorschau ? 'leise' : 'offen');
      const kader = m.kader.length ? `<details><summary>${m.kader.length} Kader</summary><ul class="liste">${m.kader.map((k) => `<li>${esc(k.name)}: ${esc(k.trainings)} Trainings, ${esc(k.stunden)} h</li>`).join('')}</ul></details>` : '';
      return `<li class="monat${vorschau ? ' monat-vorschau' : ''}">
          <div class="monat-kopf"><strong>${esc(m.name)} ${m.jahr}</strong><span class="status status-${klasse}">${esc(status)}</span></div>
          <div class="monat-werte"><span>${esc(m.stunden)} h</span><span>${esc(m.einheiten)} Einheiten</span>${Number(m.turniertage) ? `<span>${esc(m.turniertage)} Turniertage</span>` : ''}<strong>${esc(m.lohn)}</strong></div>
          ${kader}
          ${knopf}
        </li>`;
    }).join('');
    ziel.innerHTML = `<section class="karte">
        <h2>Saison ${esc(r.saison)}</h2>
        <div class="kennzahlen"><div><span>Stunden</span><strong>${esc(r.summe.stunden)}</strong></div><div><span>Summe lt. Kalender</span><strong>${esc(r.summe.lohn)}</strong></div></div>
        <p class="hinweis">Künftige Monate sind eine Vorschau aus dem Trainingsplan.</p>
      </section>
      <section class="karte"><h2>Monate</h2><ul class="monate">${zeilen}</ul>${standZeile(r, ausGeraet)}</section>`;
    ziel.querySelectorAll('form.uebermitteln').forEach(praeFormular);
  });
}

/** Erst Vorschau holen (Summe, Warnungen), dann mit zweitem Tippen übermitteln. */
function praeFormular(f) {
  const daten = { jahr: Number(f.dataset.jahr), monat: Number(f.dataset.monat) };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = f.querySelector('.vorschau');
    if (f.dataset.bereit !== '1') {
      const r = await schreibAnfrage(f, 'praeVorschau', daten, null, 90000);
      if (!r.ok) return;
      f.querySelector('.meldung').textContent = '';
      v.innerHTML = `<p><strong>${euro(r.summe)}</strong> · ${r.einsatztage} Einsatztage${r.rechnungen ? ' · ' + r.rechnungen + ' Rechnung(en)' : ''}</p>
        ${(r.warnungen || []).map((w) => `<p class="meldung fehler">⚠ ${esc(w)}</p>`).join('')}
        <p class="hinweis klein">Nach dem Übermitteln ist der Monat gesperrt, bis der Obmann ihn freigibt oder zurückweist. Der Obmann bekommt eine E-Mail.</p>`;
      v.hidden = false;
      f.dataset.bereit = '1';
      f.querySelector('button').textContent = 'Jetzt übermitteln';
      return;
    }
    await schreibAnfrage(f, 'praeUebermitteln', daten, () => {
      v.hidden = true;
      f.querySelector('button').hidden = true;
      cacheVerwerfen('prae', 'eingaben');
      setTimeout(() => { if ($('seite').dataset.seite === 'prae') seiteZeichnen(); }, 2500);
    }, 90000);
  });
}

function euro(x) { return Number(x || 0).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }

// ── Eingaben: Sondertage und Belege (Phase C) ──

const SONDER_NAME = { zusatz: 'Zusatztraining', turnier: 'Turnier', ausfall: 'Urlaub/Ausfall' };

function heuteIso() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function seiteEingaben() {
  return '<div id="eingabenInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

function monatGesperrt(r, iso) {
  const [j, m] = iso.split('-').map(Number);
  return (r.gesperrt || []).indexOf(j + '-' + m) >= 0;
}

function eingabenLaden() {
  datenLaden('eingaben', 'eingaben', {}, (r, ausGeraet, fehler) => {
    const ziel = $('eingabenInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const gruppen = (r.gruppen || []).map((g) => `<option>${esc(g)}</option>`).join('');
    const heute = heuteIso();
    const kommend = (r.sondertage || []).filter((s) => s.datum >= heute);
    const vergangen = (r.sondertage || []).filter((s) => s.datum < heute);
    const sonderZeile = (s) => `<li><span class="eintrag-datum">${esc(datumText(s.datum))}</span>
        <span class="eintrag-text"><em>${esc(SONDER_NAME[s.art])}</em> ${esc(s.text)}</span>
        ${!ausGeraet && !monatGesperrt(r, s.datum) ? `<form class="entfernen" data-datum="${esc(s.datum)}" data-art="${esc(s.art)}"><button type="submit" class="knopf-mini" aria-label="Eintrag entfernen">Entfernen</button><p class="meldung" role="status"></p></form>` : ''}</li>`;
    ziel.innerHTML = `<section class="karte">
        <h2>Sondertag eintragen</h2>
        <form id="formSonder" class="formular">
          <label>Art<select name="art">
            <option value="zusatz">Zusatztraining</option><option value="turnier">Turnier (Turniertag)</option><option value="ausfall">Urlaub / Ausfall</option>
          </select></label>
          <label>Datum<input type="date" name="datum" required value="${heute}"></label>
          <div id="sonderZusatz" class="zeile-3">
            <label>Gruppe<select name="gruppe">${gruppen}</select></label>
            <label>Beginn<input type="time" name="beginn" value="18:00"></label>
            <label>Ende<input type="time" name="ende" value="19:30"></label>
          </div>
          <label>Beschreibung<input type="text" name="text" maxlength="120" placeholder="z. B. Trainingstag, Turnier Salzburg, Urlaub"></label>
          <p class="hinweis klein" id="sonderHinweis"></p>
          <button type="submit" class="knopf">Eintragen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form>
      </section>
      ${freiTageKarte(r, ausGeraet)}
      <section class="karte">
        <h2>Meine Sondertage</h2>
        ${kommend.length ? `<ul class="eintraege">${kommend.map(sonderZeile).join('')}</ul>` : '<p class="hinweis">Keine kommenden Einträge.</p>'}
        ${vergangen.length ? `<details><summary>Letzte 4 Wochen (${vergangen.length})</summary><ul class="eintraege">${vergangen.reverse().map(sonderZeile).join('')}</ul></details>` : ''}
      </section>
      <section class="karte">
        <h2>Beleg hochladen</h2>
        <form id="formBeleg" class="formular">
          <label>Rechnung (PDF oder Foto)<input type="file" name="datei" accept="application/pdf,image/*" required></label>
          <div class="zeile-2">
            <label>Datum<input type="date" name="datum" required value="${heute}"></label>
            <label>Betrag in €<input type="text" name="betrag" inputmode="decimal" required placeholder="0,00"></label>
          </div>
          <label>Beschreibung<input type="text" name="text" maxlength="120" placeholder="z. B. Bälle, Tape, Fahrtkosten"></label>
          <p class="hinweis klein">Der Beleg kommt mit der PRAE dieses Monats und wird auf freie Tage verteilt (höchstens 120 € je Tag).</p>
          <button type="submit" class="knopf">Hochladen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form>
        ${(r.belege || []).length ? `<details><summary>Meine Belege (${r.belege.length})</summary><ul class="eintraege">${r.belege.map((b) => `<li><span class="eintrag-datum">${esc(kurzDatum(b.datum))}</span><span class="eintrag-text">${esc(b.text || 'Beleg')}</span><strong>${euro(b.betrag)}</strong></li>`).join('')}</ul></details>` : ''}
        ${standZeile(r, ausGeraet)}
      </section>`;
    if (ausGeraet) {
      ziel.querySelectorAll('form button').forEach((k) => { k.disabled = true; });
      return;
    }
    eingabenFormulare(ziel, r);
  });
}

/** Trainings an Urlaubs- und Feiertagen: Haken "findet trotzdem statt" = Spalte J im Gruppenblatt. */
function freiTageKarte(r, ausGeraet) {
  const tage = r.freiTage || [];
  if (!tage.length) return '';
  return `<section class="karte" id="freiTage">
      <h2>Trainings an Urlaubs- und Feiertagen</h2>
      <p class="hinweis klein">Ohne Haken fällt das Training für dich aus (oder jemand anderer übernimmt). Mit Haken findet es trotzdem statt und zählt.</p>
      <ul class="eintraege frei-tage">${tage.map((t) => `<li><span class="eintrag-datum">${esc(datumText(t.datum))}</span>
          <span class="eintrag-text">${esc(t.grund)}</span>
          <div class="frei-trainings">${t.trainings.map((g) => `<label class="auswahl"><input type="checkbox" class="trotzdem-haken" data-datum="${esc(t.datum)}" data-gruppe="${esc(g.gruppe)}"${g.trotzdem ? ' checked' : ''}${ausGeraet || monatGesperrt(r, t.datum) ? ' disabled' : ''}>
              ${esc(g.gruppe)} ${esc(g.beginn)}–${esc(g.ende)} · findet trotzdem statt</label>`).join('')}</div></li>`).join('')}</ul>
      <p class="meldung" id="freiTageMeldung" role="status" aria-live="polite"></p>
    </section>`;
}

function eingabenFormulare(ziel, r) {
  ziel.querySelectorAll('input.trotzdem-haken').forEach((h) => h.addEventListener('change', async () => {
    const m = $('freiTageMeldung');
    h.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
    const a = await api('trotzdem', { token: lesen(SPEICHER.token), datum: h.dataset.datum, gruppe: h.dataset.gruppe, wert: h.checked }, 60000);
    h.disabled = false;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) h.checked = !h.checked;
    m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.');
    m.classList.toggle('fehler', !a.ok);
    if (a.ok) cacheVerwerfen('eingaben', 'prae', 'termine', 'termine-alle');
  }));
  const fs = $('formSonder');
  const artWechsel = () => {
    const art = fs.art.value;
    $('sonderZusatz').hidden = art !== 'zusatz';
    fs.text.required = art !== 'zusatz';
    $('sonderHinweis').textContent = art === 'zusatz' ? 'Die Zeiten kommen ins Gruppenblatt und zählen als Training.'
      : art === 'turnier' ? 'Zählt als Turniertag (Pauschale lt. Stundensätzen).'
        : 'Gilt in der Trainerdatei für alle deine Gruppen an diesem Tag (keine Stunden).';
  };
  fs.art.addEventListener('change', artWechsel);
  artWechsel();
  const neu = () => { cacheVerwerfen('eingaben', 'prae'); setTimeout(() => { if ($('seite').dataset.seite === 'eingaben') seiteZeichnen(); }, 1500); };
  fs.addEventListener('submit', (e) => {
    e.preventDefault();
    if (monatGesperrt(r, fs.datum.value)) { fs.querySelector('.meldung').textContent = 'Dieser Monat ist bereits übermittelt und gesperrt.'; return; }
    schreibAnfrage(fs, 'sondertag', { art: fs.art.value, datum: fs.datum.value, text: fs.text.value.trim(),
      gruppe: fs.gruppe.value, beginn: fs.beginn.value, ende: fs.ende.value }, neu);
  });
  ziel.querySelectorAll('form.entfernen').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'sondertagEntfernen', { datum: f.dataset.datum, art: f.dataset.art }, neu);
  }));
  const fb = $('formBeleg');
  fb.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datei = fb.datei.files[0];
    const m = fb.querySelector('.meldung');
    if (!datei) return;
    if (monatGesperrt(r, fb.datum.value)) { m.textContent = 'Dieser Monat ist bereits übermittelt und gesperrt.'; return; }
    m.textContent = 'Datei wird vorbereitet …';
    let teil;
    try { teil = await dateiVorbereiten(datei); } catch (err) { m.textContent = 'Datei konnte nicht gelesen werden.'; m.classList.add('fehler'); return; }
    if (teil.groesse > 10 * 1024 * 1024) { m.textContent = 'Die Datei ist größer als 10 MB.'; m.classList.add('fehler'); return; }
    schreibAnfrage(fb, 'belegHochladen', { name: teil.name, mime: teil.mime, daten: teil.daten, datum: fb.datum.value,
      betrag: fb.betrag.value, text: fb.text.value.trim() }, neu, 120000);
  });
}

/** Fotos verkleinern (max. 2000 px, JPEG), PDFs unverändert; Ergebnis als Base64. */
async function dateiVorbereiten(datei) {
  let blob = datei, name = datei.name || 'Beleg', mime = datei.type || 'application/pdf';
  if (/^image\//.test(mime) && window.createImageBitmap) {
    try {
      const bild = await createImageBitmap(datei);
      const f = Math.min(1, 2000 / Math.max(bild.width, bild.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bild.width * f); c.height = Math.round(bild.height * f);
      c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
      const klein = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
      if (klein && klein.size < datei.size) { blob = klein; mime = 'image/jpeg'; name = name.replace(/\.[^.]+$/, '') + '.jpg'; }
    } catch (e) { /* Format nicht lesbar (z. B. HEIC außerhalb Safari) → Original */ }
  }
  const daten = await new Promise((ok, fehler) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = fehler;
    r.readAsDataURL(blob);
  });
  return { name, mime, daten, groesse: blob.size };
}

// ── Obmann ──

const PRAE_KURZ = { übermittelt: 'eingereicht', freigegeben: 'frei', überwiesen: 'bezahlt', zurückgewiesen: 'zurück' };

function seiteObmann() {
  return '<div id="obmannInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

function obmannLaden() {
  datenLaden('obmann', 'obmann', {}, (r, ausGeraet, fehler) => {
    const ziel = $('obmannInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const kopf = r.monate.map((m) => `<th scope="col">${MON[m.monat - 1]}</th>`).join('');
    const zeilen = r.trainer.map((t) => `<tr><th scope="row">${esc(t.name)}</th>${r.monate.map((m) => {
      const z = t.zellen[m.key];
      if (!z) return '<td class="zelle-leer">–</td>';
      const titel = [z.status, z.summe ? z.summe + ' €' : '', z.begruendung].filter(Boolean).join(' · ');
      return `<td class="zelle-${PRAE_KLASSE[z.status] || 'warn'}" data-info="${esc(t.name + ', ' + MON[m.monat - 1] + ' ' + m.jahr + ': ' + titel)}" tabindex="0">${esc(PRAE_KURZ[z.status] || z.status)}</td>`;
    }).join('')}</tr>`).join('');
    const bg = r.budget || {};
    const gruppen = (bg.gruppen || []).filter((g) => [g.saldoSoll, g.saldoIst].some((v) => v && !/^-?0,00/.test(v)));
    const budget = gruppen.length || bg.summe ? `<section class="karte">
        <h2>Budget SOLL / IST</h2>
        <div class="tabelle-scroll"><table class="tabelle">
          <thead><tr><th>Gruppe</th><th>Saldo SOLL</th><th>Saldo IST</th><th>Abweichung</th></tr></thead>
          <tbody>${gruppen.map((g) => `<tr><th scope="row">${esc(g.gruppe)}</th><td>${esc(g.saldoSoll)}</td><td>${esc(g.saldoIst)}</td><td class="${/^-/.test(g.abw) ? 'minus' : ''}">${esc(g.abw)}</td></tr>`).join('')}
          ${bg.summe ? `<tr class="summe"><th scope="row">${esc(bg.summe.gruppe)}</th><td>${esc(bg.summe.saldoSoll)}</td><td>${esc(bg.summe.saldoIst)}</td><td class="${/^-/.test(bg.summe.abw) ? 'minus' : ''}">${esc(bg.summe.abw)}</td></tr>` : ''}</tbody>
        </table></div>
        ${bg.stand ? `<p class="stand">${esc(bg.stand)}</p>` : ''}
      </section>` : '';
    const monate = (bg.monate || []).length ? `<section class="karte"><h2>Trainerkosten lt. Kalender</h2>
        <ul class="liste-zahlen">${bg.monate.map((m) => `<li><span>${esc(m.monat)}</span><span>${esc(m.stunden)} h</span><strong>${esc(m.trainerkosten)}</strong></li>`).join('')}</ul></section>` : '';
    ziel.innerHTML = `<section class="karte">
        <h2>PRAE je Monat</h2>
        <div class="tabelle-scroll"><table class="tabelle matrix"><thead><tr><th>Trainer:in</th>${kopf}</tr></thead><tbody>${zeilen}</tbody></table></div>
        <p class="hinweis" id="matrixInfo" aria-live="polite">Feld antippen zeigt Summe und Begründung. – = noch nicht eingereicht.</p>
        ${standZeile(r, ausGeraet)}
      </section>${budget}${monate}`;
    ziel.querySelectorAll('td[data-info]').forEach((td) => {
      const zeigen = () => { $('matrixInfo').textContent = td.dataset.info; };
      td.addEventListener('click', zeigen);
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter') zeigen(); });
    });
  });
}

SEITEN.start.laden = startLaden;
SEITEN.termine.laden = termineLaden;
SEITEN.prae.laden = praeLaden;
SEITEN.eingaben.laden = eingabenLaden;
SEITEN.obmann.laden = obmannLaden;

function sitzungBeenden(text) {
  schreiben(SPEICHER.token, null);
  schreiben(SPEICHER.benutzer, null);
  datenLoeschen();
  benutzer = null;
  document.body.classList.remove('mit-navi');
  loginZeigen();
  if (text) meldung(text, true);
}

function datenLoeschen() {
  try {
    Object.keys(localStorage).filter((k) => k.indexOf(DATEN_PREFIX) === 0).forEach((k) => localStorage.removeItem(k));
  } catch (e) { /* privat */ }
}

async function abmelden() {
  const token = lesen(SPEICHER.token), fcm = lesen(PUSH_SPEICHER);
  sitzungBeenden();
  schreiben(PUSH_SPEICHER, null);
  schreiben(PUSH_ZEIT, null);
  if (!token) return;
  if (fcm) await api('pushAbmelden', { token, fcm }); // dieses Gerät bekommt nichts mehr
  api('abmelden', { token }); // Ergebnis egal; lokal ist abgemeldet
}

/** Start: mit gespeicherter Sitzung sofort anzeigen, dann im Hintergrund prüfen. */
async function starten() {
  const token = lesen(SPEICHER.token);
  const gespeichert = benutzerAusSpeicher();
  if (!token || !gespeichert) { loginZeigen(); return; }
  startansichtAnwenden(gespeichert);
  appZeigen(gespeichert);
  const r = await api('ich', { token });
  $('offlineHinweis').hidden = r.fehler !== 'NETZ';
  if (r.ok) {
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    if (JSON.stringify(r.benutzer) !== JSON.stringify(gespeichert)) appZeigen(r.benutzer);
  } else if (r.fehler === 'SITZUNG') {
    sitzungBeenden(r.text || 'Bitte neu anmelden.');
  }
}

window.addEventListener('online', () => { $('offlineHinweis').hidden = true; });
starten();
