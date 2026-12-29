// USCE Vereinsapp – Startseite, Installation, Anmeldung
'use strict';

const APP_VERSION = '0.9.132';
document.getElementById('version').textContent = APP_VERSION;

// Emblem: beim Start sofort aus dem Gerät (sw.js). Danach und jedes Mal, wenn die App wieder in den Vordergrund kommt,
// wird nur gefragt, ob es ein neues gibt (0.9.62; vorher bei jedem Start zweimal 645 KB geladen)
const emblemBild = document.querySelector('.emblem');
function emblemZeigen(url) {
  // 0.9.21: schwarzen Bildhintergrund im Gerät durchsichtig machen – das Emblem hängt über den Goldstrich und
  // stand im Hellmodus als schwarzer Kasten auf der hellen Seite (mix-blend-mode wirkt dort nicht).
  const img = new Image();
  img.onload = () => {
    try {
      const c = document.createElement('canvas'), f = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const m = Math.max(p[i], p[i + 1], p[i + 2]);
        if (m < 28) p[i + 3] = 0; else if (m < 64) p[i + 3] = Math.min(p[i + 3], Math.round((m - 28) / 36 * 255));
      }
      g.putImageData(d, 0, 0);
      emblemBild.src = c.toDataURL('image/png');
      emblemBild.classList.add('emblem-frei');
    } catch (e) { emblemBild.src = url; }
  };
  img.onerror = () => { emblemBild.src = url; };
  img.src = url;
}
async function emblemPruefen() {
  if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return;   // erster Besuch: gerade frisch geladen
  try {
    const r = await fetch('emblem/aktuell.png?pruefen=1');
    if (r.status !== 200) return;                                                // 204 = unverändert
    const leser = new FileReader();
    leser.onload = () => emblemZeigen(leser.result);
    leser.readAsDataURL(await r.blob());
  } catch (e) { /* offline: das bisherige Emblem bleibt */ }
}
emblemZeigen('emblem/aktuell.png');
setTimeout(emblemPruefen, 3000);   // erst nach den Daten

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
    emblemPruefen();
    if (registrierung) registrierung.update().catch(() => {});
  });
} else {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') emblemPruefen();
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
  document.documentElement.classList.toggle('menue-offen', auf);   // Seite dahinter sperren (CSS)
}
// iOS: Bei offenem Menü scrollt nur das Menü. Wischen außerhalb (Hintergrund) bewegt die Seite nicht,
// und am oberen/unteren Ende des Menüs wird die Bewegung nicht an die Seite dahinter weitergereicht.
let menueTouchY = null;
document.addEventListener('touchstart', (e) => { menueTouchY = menue.hidden ? null : e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (menue.hidden || e.touches.length !== 1) return;
  if (!menue.contains(e.target)) { if (e.cancelable) e.preventDefault(); return; }
  const y = e.touches[0].clientY, dy = menueTouchY == null ? 0 : y - menueTouchY; menueTouchY = y;
  const oben = menue.scrollTop <= 0, unten = menue.scrollTop + menue.clientHeight >= menue.scrollHeight - 1;
  if (e.cancelable && ((dy > 0 && oben) || (dy < 0 && unten))) e.preventDefault();
}, { passive: false });
menueKnopf.addEventListener('click', () => menueOeffnen(menue.hidden));
menueHintergrund.addEventListener('click', () => menueOeffnen(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menue.hidden) { menueOeffnen(false); menueKnopf.focus(); } });
document.getElementById('knopfAbmelden').addEventListener('click', () => { menueOeffnen(false); abmelden(); });
document.getElementById('knopfUeberall').addEventListener('click', () => ueberallAbmelden());   // 0.9.129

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
const ANSICHT_NAMEN = { fan: 'Fan', spieler: 'Mitglied', trainer: 'Trainer:in', obmann: 'Obmann', kassier: 'Kassier' };   // 0.9.4: Kassier   // 0.9.3: Mitglied zuerst (Hauptansicht)

/** Seiten, die die Person in irgendeiner ihrer Ansichten sieht. */
function startseitenFuer(b) {
  const sichtbar = new Set();
  Object.keys(ANSICHT_NAMEN).filter((a) => ansichtMoeglich(b, a)).concat(['']).forEach((a) => {
    Object.keys(SEITEN).forEach((k) => { if (!SEITEN[k].nichtAlsStart && (a ? seiteSichtbarIn(b, k, a) : SEITEN[k].sichtbar(b))) sichtbar.add(k); });
  });
  return Object.keys(SEITEN).filter((k) => sichtbar.has(k));
}

/** 0.9.91 (Basti 25.12.): Zugang, der nur einem Elternteil gehört – alle verknüpften Mitglieder sind bestätigte Kinder, keine weitere Rolle. */
function elternRein(b) {
  const el = b && b.eltern;
  if (!el || (b.rollen || []).length !== 1) return false;
  return String(b.mitgliedsId || '').split(',').map((x) => x.trim()).filter(Boolean).every((id) => el.kinder.some((k) => k.id === id));
}
/** Name einer Ansicht: Bei Mama und Papa heißt „Mitglied“ wie das Kind. */
function ansichtName(b, v) {
  if (v !== 'spieler' || !elternRein(b)) return ANSICHT_NAMEN[v];
  return b.eltern.kinder.length === 1 ? b.eltern.kinder[0].vorname : 'Kinder';
}
/** Ansicht beim Öffnen ohne eigene Wahl: Mama und Papa starten als Fan, alle anderen als Mitglied. */
function startStandard(b) { return elternRein(b) ? 'fan' : 'spieler'; }

/** Beim App-Start: gewählte Ansicht einmal setzen ('zuletzt' = nichts ändern). 0.9.63 (Basti 23.12.): ohne eigene Wahl „Mitglied“. */
function startansichtAnwenden(b) {
  const w = lesen('usce.startansicht') || startStandard(b);
  if (w !== 'zuletzt' && ansichtMoeglich(b, w)) schreiben('usce.ansicht', w);
}

function menueBenutzer(b) {
  if (!b) { zusageStandard = null; regelGeprueft = false; }
  standardMenue();   // 0.9.67
  ['menueStart', 'menueKalender', 'menuePush', 'knopfNeuLaden', 'knopfAbmelden', 'knopfUeberall'].forEach((id) => { document.getElementById(id).hidden = !b; });
  if (b && (!b.email || /\.invalid$/.test(b.email))) document.getElementById('knopfUeberall').hidden = true;   // QR-Zugang: kein Postfach für einen neuen Code
  document.getElementById('diagnose').hidden = !((b && b.rollen) || []).includes('admin');   // 0.9.129
  ['feedbackKnopf', 'knopfAnleitung'].forEach((id) => { document.getElementById(id).hidden = istFanKonto(b); });   // 0.9.49: Anleitung und Feedback sind für Mitglieder
  if (!b) return;
  if (istFanKonto(b)) { ['menueStart', 'menueKalender', 'menuePush'].forEach((id) => { document.getElementById(id).hidden = true; }); return; }   // 0.9.49
  if (istGast(b)) { ['menueStart', 'menueKalender'].forEach((id) => { document.getElementById(id).hidden = true; }); setTimeout(pushAuffrischen, 3000); return; }
  setTimeout(pushAuffrischen, 3000);
  const seiten = startseitenFuer(b), aktS = lesen('usce.startseite') || 'start';
  const wahlS = document.getElementById('wahlStartseite');
  wahlS.innerHTML = seiten.map((k) => `<option value="${k}"${k === aktS ? ' selected' : ''}>${esc(SEITEN[k].startTitel || SEITEN[k].titel)}</option>`).join('');
  const ansichten = Object.keys(ANSICHT_NAMEN).filter((a) => ansichtMoeglich(b, a));
  document.getElementById('menueAnsichtWahl').hidden = ansichten.length < 2;
  const aktA = lesen('usce.startansicht') || (ansichten.includes(startStandard(b)) ? startStandard(b) : 'zuletzt');
  document.getElementById('wahlStartansicht').innerHTML = ['zuletzt'].concat(ansichten)
    .map((a) => `<option value="${a}"${a === aktA ? ' selected' : ''}>${a === 'zuletzt' ? 'Zuletzt verwendet' : esc(ansichtName(b, a))}</option>`).join('');
}
document.getElementById('wahlStartseite').addEventListener('change', (e) => schreiben('usce.startseite', e.target.value));
document.getElementById('wahlStartansicht').addEventListener('change', (e) => schreiben('usce.startansicht', e.target.value));

// Daten neu laden: Gerätespeicher leeren, aktuelle Seite frisch vom Server.
// 0.9.62: Bei Obmann und Vorstand liest auch der Server alles neu aus den Sheets (Änderungen direkt im Sheet, sonst bis zu 10 Minuten)
document.getElementById('knopfNeuLaden').addEventListener('click', async () => {
  const ort = location.hash;
  menueOeffnen(false);
  if (benutzer && (hatRolle(benutzer, 'obmann') || hatRolle(benutzer, 'vorstand'))) {
    $('seite').innerHTML = '<section class="karte"><p class="hinweis">Wird geladen …</p></section>';
    await apiDirekt('neuLesen', { token: lesen(SPEICHER.token) });
  }
  datenLoeschen();
  VORRAT.clear(); vorladenStand = { zeit: 0, stapel: '' };   // 0.9.62: auch das Vorgeladene, sonst blieb es bis zu 5 Minuten stehen
  if (location.hash === ort) seiteZeichnen();                // inzwischen weitergetippt: die neue Seite steht schon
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
  // 0.9.13: Auswahl – meine Termine, alle Trainings eines Kaders (Trainer:innen), Spieltage oder Heimspiele eines Kaders
  const kl = (r.kaderListe || []).length ? r.kaderListe : (r.spielt || []);
  ziel.innerHTML = `<p class="hinweis"><strong>Kostenlos (free)</strong> – kein Bezahl-Abo. Termine kommen in deinen Handykalender und aktualisieren sich etwa stündlich. Jeder Eintrag zeigt die Zahl der Zu- und Absagen und hat einen Link direkt in den Termin der App; 2 Tage vorher erinnert dich der Kalender ans Zu- oder Absagen.</p>
    <fieldset class="hallen-wahl kal-wahl"><legend>Was abonnieren?</legend>
      <label class="auswahl"><input type="radio" name="kalArt" value="meine" checked> Meine Termine</label>
      ${r.trainer ? '<label class="auswahl"><input type="radio" name="kalArt" value="kader"> Alle Trainings eines Kaders</label>' : ''}
      <label class="auswahl"><input type="radio" name="kalArt" value="spieltage"> Alle Spieltage eines Kaders (Zuschauen)</label>
      <label class="auswahl"><input type="radio" name="kalArt" value="heimspiele"> Nur Heimspiele eines Kaders</label>
    </fieldset>
    <label class="kal-kader" hidden>Kader<select id="kalKader">${kl.map((k) => `<option${(r.spielt || []).includes(k) ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
    <div id="kalLinks"></div>
    <p class="hinweis">Der Link ist persönlich, bitte nicht weitergeben.</p>
    <button type="button" class="knopf knopf-leise knopf-klein" id="kalenderNeu">Neuen Link erzeugen</button>
    <p id="kalenderMeldung" class="hinweis" role="status" aria-live="polite">${r.neu && neu ? 'Neuer Link erstellt. Der alte zeigt ab jetzt keine Termine mehr.' : ''}</p>`;
  let https = '';
  const links = () => {
    const art = ziel.querySelector('input[name=kalArt]:checked').value;
    ziel.querySelector('.kal-kader').hidden = art === 'meine';
    const k = $('kalKader').value;
    https = API_URL + '?ics=' + encodeURIComponent(r.abo) + (art !== 'meine' && k ? '&art=' + art + '&k=' + encodeURIComponent(k) : '');
    const webcal = https.replace(/^https:/, 'webcal:');
    const google = 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(webcal);
    $('kalLinks').innerHTML = `<a class="knopf" href="${esc(webcal)}">iPhone / Mac: abonnieren</a>
      <a class="knopf knopf-leise" href="${esc(google)}" target="_blank" rel="noopener">Google Kalender / Android</a>
      <button type="button" class="knopf knopf-leise" id="kalenderKopieren">Link kopieren</button>`;
    document.getElementById('kalenderKopieren').addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(https); ok = true; } catch (e) { /* alter Browser */ }
      document.getElementById('kalenderMeldung').textContent = ok ? 'Link kopiert.' : https;
    });
  };
  ziel.querySelectorAll('input[name=kalArt]').forEach((x) => x.addEventListener('change', links));
  $('kalKader').addEventListener('change', links);
  links();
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
const PUSH_SDK = './vendor/firebase'; // Firebase JS SDK 13.5.1, siehe vendor/firebase/HERKUNFT.txt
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
pushMenue.addEventListener('toggle', () => { if (pushMenue.open) { pushZeichnen(); zustaendigLaden(); } });

// 0.9.119 (Basti 27.12.): Wer bekommt die Nachrichten zu Bestätigungen? Je Bereich eine oder mehrere Personen, nur für Obleute.
async function zustaendigLaden() {
  const ziel = document.getElementById('pushZustaendig');
  if (!hatRolle(benutzer, 'obmann')) { ziel.innerHTML = ''; return; }
  const r = await api('zustaendig', { token: lesen(SPEICHER.token) });
  if (r.ok && r.bereiche) { bereichNamenMerken(r); zustaendigZeichnen(r); } else ziel.innerHTML = '';   // älteres Backend oder keine Verbindung: Block weglassen
}

function zustaendigZeichnen(d, text, fehler) {
  const ziel = document.getElementById('pushZustaendig');
  ziel.innerHTML = `<p class="zust-titel">Wer bekommt Nachrichten zu Bestätigungen?</p>` +
    d.bereiche.map((b) => `<div class="zust-zeile" role="group" aria-label="${esc(b.name)}"><span>${esc(b.name)}</span><div class="chip-reihe">` +
      d.obleute.map((o) => { const an = b.mails.includes(o.email);
        return `<button type="button" class="chip${an ? ' aktiv' : ''}" aria-pressed="${an}" data-bereich="${esc(b.id)}" data-mail="${esc(o.email)}">${esc(o.name.split(' ').slice(-1)[0])}</button>`; }).join('') + '</div></div>').join('') +
    '<p class="hinweis">Gilt für Anmeldungen, Termine, Zahlungen und Trikots. Sehen und bestätigen könnt ihr weiterhin alles. Ist noch kein Kader bekannt, bekommen alle die Nachricht.</p>' +
    `<p id="zustMeldung" class="hinweis${fehler ? ' fehler' : ''}" role="status" aria-live="polite">${esc(text || '')}</p>`;
  ziel.querySelectorAll('.chip').forEach((k) => k.addEventListener('click', async () => {
    const b = d.bereiche.find((x) => x.id === k.dataset.bereich), m = k.dataset.mail;
    const mails = b.mails.includes(m) ? b.mails.filter((x) => x !== m) : b.mails.concat(m);
    if (!mails.length) { zustaendigZeichnen(d, 'Mindestens eine Person muss zuständig sein.', true); return; }
    ziel.querySelectorAll('.chip').forEach((x) => { x.disabled = true; });
    document.getElementById('zustMeldung').textContent = 'Wird gespeichert …';
    const r = await api('zustaendig', { token: lesen(SPEICHER.token), bereich: b.id, mails });
    if (r.ok) bereichNamenMerken(r);   // 0.9.123
    zustaendigZeichnen(r.ok ? r : d, r.ok ? 'Gespeichert.' : (r.text || 'Speichern hat nicht geklappt.'), !r.ok);
  }));
}

// App-Info: Version, nach Update suchen
document.getElementById('infoVersion').textContent = APP_VERSION;
document.getElementById('knopfDiagnose').addEventListener('click', async () => {   // 0.9.129: nur für die App-Betreuung, der Server prüft die Rolle
  const ziel = document.getElementById('diagnoseText');
  ziel.textContent = 'Wird geladen …';
  const r = await api('diagnose', { token: lesen(SPEICHER.token) });
  if (!r.ok) { ziel.textContent = r.text || 'Nicht geladen.'; return; }
  const f = r.fehlerLetzter || {}, zeit = (x) => (x ? new Date(x).toLocaleString('de-AT') : '');
  ziel.textContent = `Server ${r.version}\n\nLetzter Fehler: ${f.am ? `${zeit(f.am)} · ${f.aktion} ${f.ansicht}\n${f.text}\n${(f.zeilen || []).join(', ')}` : 'keiner'}\n\nLangsamste Anfragen:\n${
    (r.langsam || []).map((x) => `${zeit(x.am)} · ${x.aktion} ${x.ansicht} · ${(x.ms / 1000).toFixed(1)} s`).join('\n') || 'keine'}`;
});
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
// 0.9.13: „‹ Zurück“ im Termin-Detail – zurück zur vorherigen Seite (Liste), sonst zu den Terminen
document.addEventListener('click', (e) => {
  const k = e.target.closest && e.target.closest('[data-zurueck]');
  if (!k) return;
  e.preventDefault();
  if (history.length > 1 && document.referrer !== 'about:blank' && sessionStorage.getItem('usce.innen')) history.back(); else location.hash = '#termine';
});
window.addEventListener('hashchange', () => { try { sessionStorage.setItem('usce.innen', '1'); } catch (x) { /* privat */ } });

function lesen(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lesenJson(k) { try { return JSON.parse(lesen(k) || 'null'); } catch (e) { return null; } }
function schreiben(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* privat */ } }

/** Anfrage an die Apps-Script-Web-App. text/plain vermeidet die CORS-Vorabanfrage. */
async function apiDirekt(aktion, daten = {}, wartezeit = 25000) {
  if (!API_URL) return { ok: false, fehler: 'NICHT_BEREIT', text: 'Die Anmeldung ist noch nicht eingerichtet.' };
  const abbruch = new AbortController();
  const timer = setTimeout(() => abbruch.abort(), wartezeit);
  try {
    const antwort = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ aktion, ansicht: benutzer ? ansicht(benutzer) : '', fuer: benutzer ? kindAktiv(benutzer) : '' }, daten)),
      signal: abbruch.signal,
      redirect: 'follow'
    });
    const text = await antwort.text();
    offlineAnzeigen(false);
    try { return JSON.parse(text); } catch (x) { return { ok: false, fehler: 'NETZ', text: `Der Server hat gerade nicht richtig geantwortet (${antwort.status}). Bitte nochmals versuchen.` }; }
  } catch (e) {
    if (abbruch.signal.aborted) return { ok: false, fehler: 'NETZ', zeit: true, text: 'Der Server hat zu lange gebraucht (über ' + Math.round(wartezeit / 1000) + ' s). Bitte kurz warten und nochmals versuchen.' };
    return { ok: false, fehler: 'NETZ', text: navigator.onLine === false ? 'Keine Verbindung. Bitte Internet prüfen und nochmals versuchen.' : 'Die Verbindung zum Server wurde unterbrochen. Bitte nochmals versuchen.' };
  } finally {
    clearTimeout(timer);
  }
}

function offlineAnzeigen(an) { const h = $('offlineHinweis'); if (h) h.hidden = !an; }

const warte = (ms) => new Promise((w) => setTimeout(w, ms));
const sichtbarWarten = () => (!document.hidden ? Promise.resolve() : new Promise((w) => {
  const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); w(); } };
  document.addEventListener('visibilitychange', f);
}));

/**
 * 0.9.57 (Basti 22.12., Bankdaten „Keine Verbindung“): Eine lesende Anfrage, die unterwegs abreißt, wird bis zu zweimal wiederholt.
 * Das iPhone kappt laufende Anfragen, sobald die App in den Hintergrund geht – dann erst weiter, wenn sie wieder zu sehen ist.
 * Nicht bei „zu lange gebraucht“ und nicht ohne Internet. Nur für Lesendes: Schreibendes könnte schon angekommen sein.
 */
async function apiLesen(aktion, daten, wartezeit) {
  let r = await apiDirekt(aktion, daten, wartezeit);
  for (const pause of [1000, 3000]) {
    if (!r || r.fehler !== 'NETZ' || r.zeit || navigator.onLine === false) break;
    await sichtbarWarten(); await warte(pause);
    r = await apiDirekt(aktion, daten, wartezeit);
  }
  return r;
}

// ── 0.9.35 (Basti 19.12.): Reiter vorab laden – „Performance-Update“ ──
// Lesende Anfragen landen in einem Vorrat im Arbeitsspeicher (nie am Gerät gespeichert). Tippt man dann auf einen Reiter,
// ist die Antwort schon da. Mitglied, Trainer:in, Kassier: nach dem Start werden ALLE sichtbaren Reiter nacheinander
// im Hintergrund geladen. Obmann: nur der Stapel, in dem man gerade ist (beim Stapelwechsel der neue Stapel).
// Jede schreibende Anfrage leert den Vorrat (danach wird er verzögert neu befüllt), damit nichts Veraltetes erscheint.
const VORRAT_AKTIONEN = new Set(['termine', 'news', 'campHinweis', 'spieltage', 'events', 'prae', 'unterschrift', 'eingaben', 'mitglieder', 'probeListe',
  'praeFreigaben', 'obmann', 'antraege', 'beitraegeOffen', 'jkHallen', 'ferienplan', 'saisonplan', 'sperren', 'trainergehalt', 'anwesenheit', 'buffet', 'profil', 'team', 'trikot',
  'finanzen', 'kassa', 'kassaBelege', 'kassaCamp', 'campPlan', 'kassaBank', 'fan', 'instagram']);
// lesend, ohne Vorrat – leeren den Vorrat nicht
const OHNE_FOLGEN = new Set(['diagnose', 'zustaendig', 'beitragReminder', 'bilder', 'trikotBild', 'ich', 'person', 'terminExtras', 'extras', 'trainingsRegeln', 'kassaGruppen', 'verteiler', 'anmeldeVorlage', 'kalenderAbo',
  'uebergabe', 'pushAnmelden', 'pushTest', 'gast', 'kassaPdfs', 'kassaExport', 'codePruefen', 'codeAnfordern', 'einladungPruefen', 'familiePruefen', 'familieAntwort', 'feedback', 'praeVorschau', 'bankdaten',
  'einstiegFertig', 'einstiegAnfrage', 'fanListe', 'fanPruefen', 'fanQr', 'fanStatus', 'instaBild', 'wunschliste', 'wunschSetzen', 'shopFreigabe']);
let regelGeprueft = false;
let zusageStandard = null;   // 0.9.67: { m: 'zu' | 'offen' | '' } für Haupttrainer:innen, sonst null
const KOPFBILD = 'usce.daten.kopfbild.';   // 0.9.66: eigenes Profilbild für die Kopfzeile
const VORRAT = new Map();                 // Schlüssel → { zeit, antwort (Promise) }
const VORRAT_GUELTIG = 5 * 60000;         // älter = nicht mehr verwenden
const VORRAT_AUFFRISCHEN = 30000;         // älter = verwenden und dabei im Hintergrund frisch holen
let vorratNeuTimer = null, vorladenStand = { zeit: 0, stapel: '' }, vorladenLauf = 0;

function vorratSchluessel(aktion, daten) {
  const d = Object.assign({ aktion, ansicht: benutzer ? ansicht(benutzer) : '', fuer: benutzer ? kindAktiv(benutzer) : '' }, daten);
  return JSON.stringify(Object.keys(d).sort().map((k) => [k, d[k]]));
}

function vorratHolen(aktion, daten, wartezeit) {
  const k = vorratSchluessel(aktion, daten), e = { zeit: Date.now(), aktion, antwort: null }, kopfPlatz = kopfBildPlatz(benutzer);
  e.antwort = apiLesen(aktion, daten, wartezeit).then((r) => {
    if (!r || !r.ok) { if (VORRAT.get(k) === e) VORRAT.delete(k); }
    else if (kopfPlatz !== null && (aktion === 'profil' || (aktion === 'fan' && istFanKonto(benutzer)))) kopfBildSetzen(kopfPlatz, r.bild);   // 0.9.66
    return r;
  });
  VORRAT.set(k, e);
  return e;
}

// 0.9.55 (Basti 22.12., Ladezeiten): Diese Änderungen betreffen nur einige Reiter – alles andere bleibt im Vorrat, statt nach
// jedem Tipp komplett neu geladen zu werden. Aktionen, die hier fehlen, leeren weiterhin den ganzen Vorrat.
const FOLGEN_TERMIN = ['termine', 'spieltage', 'events', 'anwesenheit', 'profil', 'team', 'news', 'mitglieder', 'probeListe'];
const FOLGEN_EINSATZ = ['termine', 'spieltage', 'events', 'eingaben', 'prae', 'obmann', 'praeFreigaben', 'trainergehalt', 'news', 'ferienplan'];
const FOLGEN_FERIEN = FOLGEN_TERMIN.concat(FOLGEN_EINSATZ.filter((x) => !FOLGEN_TERMIN.includes(x)));   // 0.9.59
const FOLGEN_FINANZ = ['finanzen', 'antraege', 'kassa'];
const FOLGEN_CAMP = ['campPlan', 'campHinweis', 'kassaCamp', 'profil', 'mitglieder'];   // 0.9.88
const FOLGEN = { saisonBlock: ['saisonplan'], saisonTrainer: ['saisonplan'], saisonFertig: ['saisonplan'], campSpeichern: FOLGEN_CAMP, campAusschreiben: FOLGEN_CAMP, ferienSpeichern: FOLGEN_FERIEN, ferienSerie: FOLGEN_FERIEN, ferienLoeschen: FOLGEN_FERIEN, mixedSpeichern: FOLGEN_FERIEN, terminSerie: FOLGEN_FERIEN, mixedLoeschen: FOLGEN_FERIEN, reiheAnlegen: FOLGEN_FERIEN, reiheLoeschen: FOLGEN_FERIEN, terminAnfrage: FOLGEN_FERIEN, teameventSpeichern: FOLGEN_TERMIN, teameventLoeschen: FOLGEN_TERMIN, zusage: FOLGEN_TERMIN, zusageSetzen: FOLGEN_TERMIN, zusageStandard: FOLGEN_TERMIN, terminErsatz: FOLGEN_EINSATZ, ersatzEntfernen: FOLGEN_EINSATZ, vertretungZusagen: FOLGEN_EINSATZ, vertretungSuchen: ['termine', 'news'], zweitTrainer: FOLGEN_EINSATZ, assistenz: FOLGEN_EINSATZ,
  kassaBuchung: FOLGEN_FINANZ, kassaBuchungAendern: FOLGEN_FINANZ, kassaBuchungLoeschen: FOLGEN_FINANZ, antragStellen: FOLGEN_FINANZ, antragEntscheiden: FOLGEN_FINANZ, bankdatenSpeichern: ['kassaBank'], beitrittSetzen: ['profil', 'mitglieder'] };

function vorratLeeren(aktion) {
  const nur = FOLGEN[aktion];
  clearTimeout(vorratNeuTimer);
  if (nur) VORRAT.forEach((e, k) => { if (nur.includes(e.aktion)) VORRAT.delete(k); });
  else { VORRAT.clear(); vorladenStand = { zeit: 0, stapel: '' }; }
  vorratNeuTimer = setTimeout(() => vorladenStarten(benutzer, true), 15000);   // nach Änderungen gesammelt neu befüllen, nur was fehlt
}

async function api(aktion, daten = {}, wartezeit = 25000) {
  if (!VORRAT_AKTIONEN.has(aktion)) {
    if (OHNE_FOLGEN.has(aktion)) return apiDirekt(aktion, daten, wartezeit);
    vorratLeeren(aktion);
    const kopfPlatz = kopfBildPlatz(benutzer), r = await apiDirekt(aktion, daten, wartezeit);
    if (aktion === 'profilBild' && r && r.ok && kopfPlatz !== null) kopfBildSetzen(kopfPlatz, r.bild);   // 0.9.66
    vorratLeeren(aktion);   // 0.9.55: was während des Speicherns geladen wurde, kann noch den alten Stand haben
    return r;
  }
  const k = vorratSchluessel(aktion, daten), e = VORRAT.get(k);
  if (e && Date.now() - e.zeit < VORRAT_GUELTIG) {
    const r = await e.antwort;
    if (r && r.ok) {
      const alter = Date.now() - e.zeit;
      if (alter > VORRAT_AUFFRISCHEN && VORRAT.get(k) === e) vorratHolen(aktion, daten, Math.max(wartezeit, 60000));   // fürs nächste Mal
      return alter > VORRAT_AUFFRISCHEN ? Object.assign({}, r, { vorratAlter: alter }) : r;
    }
  }
  return vorratHolen(aktion, daten, wartezeit).antwort;
}

/** Welche Anfragen ein Reiter beim Öffnen stellt – muss zu den …Laden-Funktionen passen (gleiche Daten = gleicher Schlüssel). */
function vorladeAnfragen(b, seite) {
  const a = ansicht(b), monat = jkMonat || (() => { const h = new Date(); return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0'); })();
  const termine = () => (TERMIN_ROLLEN.some((r) => hatRolle(b, r)) ? [['termine', termineAnfrage(b, true).daten, 60000]] : []);
  return ({
    start: () => (a === 'fan' ? [['fan'], ['instagram']] : a === 'kassier' ? [['kassa']] : [['news', newsAnfrage(a)]].concat(a === 'spieler' || a === 'trainer' ? [['campHinweis']] : [], termine())),
    termine,
    spieltage: () => [[a === 'fan' ? 'fan' : 'spieltage']],
    events: () => [[a === 'fan' ? 'fan' : 'events']],
    live: () => [[a === 'fan' ? 'fan' : 'events']],
    instagram: () => [['instagram']],
    prae: () => [['prae']],
    eingaben: () => [['eingaben']],
    beleg: () => [['eingaben'], ['prae']],
    kader: () => [['mitglieder', { kader: mitgliederKader, ansicht: 'trainer' }], ['probeListe']],
    mitglieder: () => [['mitglieder', { alle: true, ansicht: 'obmann' }], ['probeListe']],
    obmann: () => [['obmann'], ['praeFreigaben', { neu: false }, 90000], ['trainergehalt']],
    finanzen: () => [['finanzen', {}, 60000], ['antraege']],   // 0.9.48: eine Antwort für alle Finanz-Reiter
    'fin-beitrag': () => (bereichAktiv(b) === 'mixed' ? [] : [['finanzen', {}, 60000]]).concat([['beitraegeOffen']]),
    'fin-camp': () => [['finanzen', {}, 60000], ['kassaCamp'], ['campPlan']],
    ferien: () => [['ferienplan']],
    saison: () => [['saisonplan']],
    hallen: () => [['jkHallen', { monat }], ['sperren']],
    anwesenheit: () => [['anwesenheit', { alle: true }, 60000]],
    buffet: () => [['buffet']],
    profil: () => (a === 'fan' ? [['fan']] : [['profil'], ['team']].concat(mitUnterschrift(b) ? [['unterschrift']] : [])),
    trikot: () => [['trikot']],
    kassa: () => [['kassa']],
    'kassa-budget': () => [['kassa']],
    'kassa-antraege': () => [['antraege']],
    'kassa-belege': () => [['kassaBelege']],
    'kassa-camp': () => [['kassaCamp']],
    'kassa-bank': () => [['kassaBank']]
  }[seite] || (() => []))();
}

/** Reiter nacheinander (höchstens 2 gleichzeitig) im Hintergrund laden; was frisch im Vorrat liegt, wird übersprungen. */
async function vorladen(b, seiten, nurFehlende) {
  const frisch = nurFehlende ? VORRAT_GUELTIG : VORRAT_AUFFRISCHEN * 2;
  const lauf = ++vorladenLauf, token = lesen(SPEICHER.token), gesehen = new Set(), liste = [];
  seiten.forEach((s) => vorladeAnfragen(b, s).forEach(([aktion, daten, zeit]) => {
    const d = Object.assign({ token }, daten || {}), k = vorratSchluessel(aktion, d), e = VORRAT.get(k);
    if (gesehen.has(k) || (e && Date.now() - e.zeit < frisch)) return;
    gesehen.add(k); liste.push([aktion, d, zeit || 60000]);
  }));
  const arbeiter = async () => {
    while (liste.length) {
      if (benutzer !== b || lauf !== vorladenLauf || document.hidden) return;   // abgemeldet, neuer Lauf (z. B. Ansicht gewechselt) oder App im Hintergrund
      const [aktion, d, zeit] = liste.shift();
      const da = VORRAT.get(vorratSchluessel(aktion, d));
      if (da && Date.now() - da.zeit < frisch) continue;   // 0.9.53: inzwischen beim Öffnen des Reiters geladen – nicht doppelt anfragen
      await vorratHolen(aktion, d, zeit).antwort;
    }
  };
  await Promise.all([arbeiter(), arbeiter()]);
}

/** Stapel (Schlüssel + Reiter), in dem ein Reiter liegt – oder der Reiter allein. */
function stapelVon(seite) {
  const name = reiterVon(benutzer, seite);
  const a = Array.from($('navi').querySelectorAll('a.stapel')).find((x) => x.dataset.mitglieder.split(',').includes(name));
  return a ? { id: a.dataset.stapel, seiten: a.dataset.mitglieder.split(',') } : { id: name, seiten: [name] };
}

/** Nach dem Start, nach Änderungen und wenn die App wieder in den Vordergrund kommt. */
function vorladenStarten(b, nurFehlende) {
  if (!b || b !== benutzer || b.gesperrt || istGast(b) || document.hidden) return;
  const jetzt = $('seite').dataset.seite || 'start';
  if (ansicht(b) === 'obmann') { obmannStapelVorladen(jetzt, nurFehlende || Date.now() - vorladenStand.zeit > VORRAT_GUELTIG, nurFehlende); return; }
  const st = stapelVon(jetzt), eintraege = naviEintraege(b);
  // 0.9.36: Reihenfolge – aktueller Stapel, dann einzelne Tasten (z. B. Profil, Buffet: ein Tipp entfernt), dann die übrigen Stapel
  const oben = ansicht(b) === 'spieler' || !ansichtMoeglich(b, 'spieler') ? ['profil'] : [];   // 0.9.66: Profilbild in der Kopfzeile
  const alle = eintraege.filter((e) => !e.stapel).map((e) => e.seite).concat(oben, eintraege.filter((e) => e.stapel).reduce((l, e) => l.concat(e.seiten), []));
  vorladenStand = { zeit: Date.now(), stapel: st.id };
  vorladen(b, st.seiten.concat(alle.filter((s) => !st.seiten.includes(s))).flatMap((s) => seitenVon(b, s)).filter((s) => s !== jetzt), nurFehlende);
}

/** Obmann: beim Wechsel in einen anderen Stapel dessen übrige Reiter vorladen. */
function obmannStapelVorladen(name, immer, nurFehlende) {
  if (!benutzer || ansicht(benutzer) !== 'obmann') return;
  const st = stapelVon(name);
  if (!immer && st.id === vorladenStand.stapel && Date.now() - vorladenStand.zeit < VORRAT_GUELTIG) return;
  vorladenStand = { zeit: Date.now(), stapel: st.id };
  vorladen(benutzer, st.seiten.flatMap((s) => seitenVon(benutzer, s)).filter((s) => s !== name), nurFehlende);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && benutzer && Date.now() - vorladenStand.zeit > VORRAT_GUELTIG) setTimeout(() => vorladenStarten(benutzer), 1500);
});

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function benutzerAusSpeicher() {
  try { return JSON.parse(lesen(SPEICHER.benutzer) || 'null'); } catch (e) { return null; }
}

// ── Login-Ansicht ──

function loginZeigen() {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht');
  $('navi').hidden = true;
  if ($('reiterLeiste')) $('reiterLeiste').hidden = true;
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
  schreiben(UEB_SPEICHER, null);
  startansichtAnwenden(r.benutzer);   // 0.9.91
  if (/^#termine\/./.test(location.hash)) ansichtZumLink(r.benutzer);   // 0.9.81: über einen geteilten Link gekommen, gleich zum Termin
  else location.hash = '#start';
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

// ── 0.9.32: Anmeldung vom Browser in die Startbildschirm-App mitnehmen (Basti 18.12.) ──
// iPhone/iPad: die App am Home-Bildschirm hat einen eigenen Speicher. Der Browser holt nach dem Login einen geheimen,
// einmal gültigen Übergabe-Code (7 Tage) und legt ihn (a) als Cookie ab (iOS übernimmt Cookies beim Hinzufügen)
// und (b) in die Startadresse des Manifests (?ueb=…). Die sichtbare Adresse bleibt unverändert, damit ein geteilter
// Link keinen Code enthält. Die App löst den Code beim ersten Start gegen eine eigene Sitzung ein.
const IST_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const istStartbildschirmApp = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const UEB_SPEICHER = 'usce.uebergabe', UEB_COOKIE = 'usce_ueb';
let uebergabeLaeuft = false;

function uebergabeCookie(code) {
  const pfad = location.pathname.replace(/[^/]*$/, '') || '/';
  document.cookie = `${UEB_COOKIE}=${code ? encodeURIComponent(code) : ''}; path=${pfad}; max-age=${code ? 7 * 86400 : 0}; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`;
}

function uebergabeAusStart() {
  const q = new URLSearchParams(location.search).get('ueb');
  const c = (document.cookie.split('; ').find((x) => x.indexOf(UEB_COOKIE + '=') === 0) || '').slice(UEB_COOKIE.length + 1);
  return q || decodeURIComponent(c || '');
}

function uebergabeAdresseAufraeumen() {
  if (!new URLSearchParams(location.search).has('ueb')) return;
  const url = new URL(location.href); url.searchParams.delete('ueb');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
}

/** Im Browser (iPhone/iPad, angemeldet): Code holen bzw. täglich erneuern und ins Manifest + Cookie legen. */
async function uebergabeVorbereiten() {
  if (!IST_IOS || istStartbildschirmApp() || !lesen(SPEICHER.token) || uebergabeLaeuft) return;
  let u = lesenJson(UEB_SPEICHER);
  if (!u || !u.code || Date.now() - (u.am || 0) > 864e5) {
    uebergabeLaeuft = true;
    const r = await api('uebergabe', { token: lesen(SPEICHER.token) });
    uebergabeLaeuft = false;
    if (!r.ok || !r.code) return;
    u = { code: r.code, bis: r.bis, am: Date.now() };
    schreiben(UEB_SPEICHER, JSON.stringify(u));
  }
  uebergabeCookie(u.code);
  uebergabeManifest(u.code);
}

function uebergabeManifest(code) {
  const link = document.querySelector('link[rel=manifest]');
  if (!link || link.dataset.ueb === code) return;
  fetch('manifest.webmanifest').then((r) => r.json()).then((m) => {
    const basis = new URL('./', location.href).href, abs = (x) => new URL(x, basis).href;
    m.start_url = basis + '?ueb=' + encodeURIComponent(code);
    m.scope = basis; m.id = basis;
    m.icons = (m.icons || []).map((i) => Object.assign({}, i, { src: abs(i.src) }));
    link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m));
    link.dataset.ueb = code;
  }).catch(() => { /* egal: Cookie bleibt als Weg */ });
}

/** In der Startbildschirm-App ohne Anmeldung: Übergabe-Code einlösen. true = angemeldet. */
async function uebergabeEinloesen() {
  const code = uebergabeAusStart();
  uebergabeAdresseAufraeumen();
  if (!code || lesen(SPEICHER.token)) return false;
  uebergabeCookie('');
  const r = await api('uebergabeEinloesen', { code, geraet: geraetName() });
  if (!r.ok || !r.token) return false;
  schreiben(SPEICHER.token, r.token);
  schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
  return true;
}

function geraetName() {
  const ua = navigator.userAgent;
  const art = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Gerät';
  const app = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'App' : 'Browser';
  return art + ' · ' + app;
}

// ── Angemeldet: Navigation und Seiten ──

let benutzer = null;

// 0.9.86 (Basti 24.12.): Finanzgruppen aus dem Tab „Finanzen“: [Schlüssel, Titel, Überschrift im Sheet, Block der Übersicht].
// Eigene Seiten haben nur noch Mitgliedsbeitrag und Trainingscamp (abhaken), alle anderen Gruppen klappen in der Übersicht auf.
const FIN_GRUPPEN = [
  ['gehalt', 'Trainergehalt', /^trainergehalt/i, 'Sportbetrieb'],
  ['fin-beitrag', 'Mitgliedsbeitrag', /^mitgliedsbeitr/i, 'Einnahmen'], ['fin-sponsoren', 'Sponsoren', /^sponsor/i, 'Einnahmen'], ['fin-buffet', 'Buffet-Heimspiele', /^buffet/i, 'Veranstaltungen'],
  ['fin-events', 'Ausflüge/Events', /^ausfl/i, 'Veranstaltungen'], ['fin-foerderung', 'Förderungen', /^förder/i, 'Einnahmen'], ['fin-halle', 'Hallenmiete', /^hallen/i, 'Sportbetrieb'],
  ['fin-verband', 'Verband & Spielbetrieb', /^verband/i, 'Sportbetrieb'], ['fin-material', 'Material & Dressen', /^material/i, 'Sportbetrieb'], ['fin-turniere', 'Turniere & Fahrten', /^turnier/i, 'Sportbetrieb'],
  ['fin-ausbildung', 'Aus- & Fortbildung', /^aus- /i, 'Sportbetrieb'], ['fin-versicherung', 'Versicherung & Verwaltung', /^versicherung/i, 'Verwaltung'], ['fin-spenden', 'Spenden & Merch', /^spenden/i, 'Einnahmen'],
  ['fin-ruecklagen', 'Rücklagen', /^rücklage/i, 'Verwaltung'], ['fin-camp', 'Trainingscamp', /^trainingscamp/i, 'Veranstaltungen']
];
const FIN_SYMBOL = { gehalt: 'person', 'fin-beitrag': 'euro', 'fin-sponsoren': 'stern', 'fin-buffet': 'tasse', 'fin-events': 'kalender', 'fin-foerderung': 'pdf', 'fin-halle': 'haus', 'fin-verband': 'pokal', 'fin-material': 'hemd',
  'fin-turniere': 'bus', 'fin-ausbildung': 'hut', 'fin-versicherung': 'schild', 'fin-spenden': 'herz', 'fin-ruecklagen': 'tresor', 'fin-camp': 'zelt' };
const finOffen = new Set();   // aufgeklappte Karten bleiben beim Auffrischen offen
const FIN_BLOECKE = ['Einnahmen', 'Sportbetrieb', 'Veranstaltungen', 'Verwaltung', 'Weitere Gruppen'];   // neue Gruppen aus dem Sheet landen im letzten Block

const SEITEN = {
  start: { titel: 'Start', sichtbar: () => true, zeichnen: seiteStart },
  termine: { titel: 'Termine', sichtbar: (b) => TERMIN_ROLLEN.some((r) => hatRolle(b, r)) && ansicht(b) !== 'kassier' && !istFan(b), zeichnen: seiteTermine },
  prae: { titel: 'PRAE', sichtbar: (b) => ansicht(b) === 'trainer', zeichnen: seitePrae },
  eingaben: { titel: 'Sondertrainings & Beleg', startTitel: 'Sondertrainings', sichtbar: (b) => ansicht(b) === 'trainer' && hatRolle(b, 'trainer') && b.hatTrainerdatei !== false, zeichnen: seiteEingaben },
  beleg: { titel: 'Beleg', sichtbar: (b) => ansicht(b) === 'trainer' && hatRolle(b, 'trainer') && b.hatTrainerdatei !== false, zeichnen: seiteEingaben },   // 0.9.18: eigene Seite, seit 0.9.105 im Reiter „Sondertrainings & Beleg“
  kader: { titel: 'Kader', sichtbar: (b) => ansicht(b) === 'trainer' && hatRolle(b, 'trainer'), zeichnen: seiteMitglieder },
  finanzen: { titel: 'Übersicht', startTitel: 'Finanzen', sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: () => seiteFinanzen('finanzen'), laden: () => finanzenLaden('finanzen') },
  obmann: { titel: 'PRAE & Gehalt', sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: seiteObmann },
  ferien: { titel: 'Ferienplan', sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: seiteFerien, laden: ferienLaden },   // 0.9.59 (ferien.js)
  saison: { get titel() { return 'Saisonplan ' + spSaisonKurz(); }, sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: seiteSaison, laden: saisonLaden },   // 0.9.131 (saisonplan.js)
  hallen: { titel: 'Hallen & Ferien', sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: seiteHallen },
  mitglieder: { titel: 'Mitglieder', sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: seiteMitglieder },
  anwesenheit: { titel: 'Anwesenheit', sichtbar: (b) => (ansicht(b) === 'trainer' && hatRolle(b, 'trainer')) || ansicht(b) === 'obmann', zeichnen: seiteAnwesenheit },
  buffet: { titel: 'Buffet', sichtbar: (b) => ansicht(b) === 'spieler' || ansicht(b) === 'obmann' || (hatRolle(b, 'buffet') && ansicht(b) !== 'kassier' && !istFan(b)), zeichnen: seiteBuffet },
  // 0.9.66 (Basti 23.12.): keine Taste unten, sondern das Profilbild oben – aus jeder Ansicht. Eltern mit mehreren Kindern brauchen
  // den Umschalter „Für …“ der Ansicht Mitglied, dort wechselt das Antippen in diese Ansicht (profilKnopf).
  profil: { titel: 'Profil', versteckt: true, sichtbar: (b) => !istGast(b) && (istFan(b) || ansicht(b) === 'spieler' || !ansichtMoeglich(b, 'spieler') || (b.kinder || []).length < 2), zeichnen: seiteProfil },
  spieltage: { titel: 'Spieltage', sichtbar: (b) => ansicht(b) === 'obmann' || (ansicht(b) === 'trainer' && hatRolle(b, 'trainer')) || (ansicht(b) === 'spieler' && !istGast(b)) || istFan(b), /* 0.9.32: auch Mitglieder (nur lesen) */ zeichnen: () => '<div id="stInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>', laden: spieltageLaden },
  instagram: { titel: 'Instagram', sichtbar: () => true, zeichnen: seiteInstagram, laden: instagramLaden },   // 0.9.49 (fans.js)
  events: { titel: 'Events', sichtbar: () => true, zeichnen: () => '<div id="evInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>', laden: () => eventsLaden('events') },
  live: { titel: 'Live', sichtbar: () => true, zeichnen: () => '<div id="evInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>', laden: () => eventsLaden('live') },
  // 0.9.46: jeder Kassa-Bereich hat eine eigene Adresse; seit 0.9.105 (Basti 25.12.) vier Reiter statt sieben, siehe UNTERSEITEN
  kassa: { titel: 'Zahlungen', startTitel: 'Kassa', sichtbar: (b) => ansicht(b) === 'kassier', zeichnen: seiteKassa },
  'kassa-antraege': { titel: 'Anträge', nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'kassier', zeichnen: seiteKassa },
  'kassa-budget': { titel: 'Budget', nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'kassier', zeichnen: seiteKassa },
  'kassa-belege': { titel: 'Belege & Export', nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'kassier', zeichnen: seiteKassa },
  'kassa-bank': { titel: 'Bankdaten', nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'kassier' && hatRolle(b, 'kassier'), /* 0.9.65: nicht für den Obmann */ zeichnen: seiteKassa },
  'kassa-export': { titel: 'Export', nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'kassier', zeichnen: seiteKassa },
  'kassa-camp': { titel: 'Camp', nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'kassier', zeichnen: seiteKassa },
  updates: { titel: 'Updates', nichtAlsStart: true, sichtbar: () => true, zeichnen: () => '<div id="updatesInhalt"></div>', laden: (b) => { if (typeof updateNewsZeigen === 'function') updateNewsZeigen(b); } },   // 0.9.46: Neuheiten-Karten (tutorial.js)
  trikot: { titel: 'Trikot', sichtbar: (b) => ansicht(b) === 'obmann' || (ansicht(b) === 'trainer' && hatRolle(b, 'trainer')), zeichnen: () => '<div id="trInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>', laden: trikotLaden }   // 0.9.20
};
[['fin-beitrag', 'Beiträge & Camp'], ['fin-camp', 'Camp']].forEach(([k, titel]) => {
  SEITEN[k] = { titel, nichtAlsStart: true, sichtbar: (b) => ansicht(b) === 'obmann', zeichnen: () => seiteFinanzen(k), laden: () => finanzenLaden(k) };
});
bereicheEinrichten(SEITEN);   // 0.9.123 (bereich.js)
// 0.9.46: Fanshop – eine Seite je Edition, seit 0.9.86 hinter einem einzigen Reiter mit Auswahlfeld (Daten und Darstellung in fanshop.js); 0.9.52: nur für freigeschaltete Personen
// 0.9.94 (Basti 25.12.): nur noch in den Ansichten Mitglied und Fan – Trainer:in, Obmann und Kassier haben ihn über ihre Ansicht Mitglied
const SHOP_ANSICHTEN = ['spieler', 'fan'];
const shopFrei = (b) => !!(b && b.shop) && SHOP_ANSICHTEN.includes(ansicht(b));
/** Hat die Person den Fanshop in irgendeiner ihrer Ansichten? (für Anleitung und Updates) */
const shopMoeglich = (b) => !!(b && b.shop) && SHOP_ANSICHTEN.some((v) => ansichtMoeglich(b, v));
SHOP_REITER.forEach(([k, titel]) => {
  SEITEN[k] = k === 'kollektionen' ? { titel, nichtAlsStart: true, sichtbar: shopFrei, zeichnen: seiteKollektionen, laden: kollektionenLaden }
    : { titel: k === 'fanshop' ? 'Fanshop' : titel, nichtAlsStart: k !== 'fanshop', sichtbar: shopFrei, zeichnen: () => seiteShop(k), laden: shopLaden };
});

// 0.9.86 (Basti 24.12.): Der Obmann hatte 40 Reiter, jetzt sind es 14. Verwandte Seiten teilen sich einen Reiter und haben oben einen
// Umschalter; jede behält ihre Adresse, damit Links und Benachrichtigungen weiter passen.
// [Reiter, [[Seite, Name im Umschalter], …]]
const UNTERSEITEN = {
  obmann: [['spieltage', [['spieltage', 'Spieltage'], ['buffet', 'Buffet'], ['live', 'Streams']]], ['hallen', [['hallen', 'Hallen'], ['ferien', 'Ferienplan']]],
    ['fin-beitrag', [['fin-beitrag', 'Beiträge'], ['fin-camp', 'Camp']]]],
  // 0.9.105 (Basti 25.12.): auch Trainer:innen und Kassier
  trainer: [['spieltage', [['spieltage', 'Spieltage'], ['buffet', 'Buffet']]], ['eingaben', [['eingaben', 'Sondertrainings'], ['beleg', 'Beleg']]]],
  kassier: [['kassa', [['kassa', 'PRAE'], ['kassa-antraege', 'Anträge'], ['kassa-bank', 'Bankdaten']]], ['kassa-belege', [['kassa-belege', 'Belege'], ['kassa-export', 'Export']]]]
};
const SHOP_SEITEN = ['fanshop', SHOP_REITER];   // Ansichten Mitglied und Fan

/** Reiter mit mehreren Seiten, zu dem eine Seite gehört – oder null. Nur Seiten, die die Person sehen darf (Bankdaten nur der Kassier, Buffet nur mit dieser Aufgabe). */
function unterGruppe(b, name) {
  const g = (UNTERSEITEN[ansicht(b)] || []).concat([SHOP_SEITEN]).find(([, seiten]) => seiten.some(([k]) => k === name));
  if (!g || g === SHOP_SEITEN) return g || null;
  const da = g[1].filter(([k]) => SEITEN[k].sichtbar(b));
  return da.length > 1 ? [g[0], da] : null;
}
/** Unter welchem Reiter eine Seite liegt (meistens sie selbst). */
function reiterVon(b, name) { const g = unterGruppe(b, name); return g ? g[0] : name; }
/** Alle Seiten eines Reiters. */
function seitenVon(b, reiter) { const g = unterGruppe(b, reiter); return g ? g[1].map(([k]) => k) : [reiter]; }

/** Umschalter oben auf der Seite. Der Fanshop hat zehn Seiten und bekommt stattdessen ein Auswahlfeld (shopWahlHtml in fanshop.js). */
function unterLeisteHtml(b, name) {
  const g = unterGruppe(b, name);
  if (!g || g === SHOP_SEITEN) return '';
  return `<div class="umschalter unter-leiste" id="unterLeiste" role="group" aria-label="Bereich wählen">${g[1].map(([k, n]) => `<button type="button" data-unter="${k}" class="${k === name ? 'aktiv' : ''}" aria-pressed="${k === name}">${esc(n)}</button>`).join('')}</div>`;
}
function unterLeisteBinden() {
  if ($('shopWahl')) $('shopWahl').addEventListener('change', (e) => { location.hash = '#' + e.target.value; });
  document.querySelectorAll('#unterLeiste [data-unter]').forEach((k) => k.addEventListener('click', () => { location.hash = '#' + k.dataset.unter; }));
}

// Frühere Reiter: alte Links, Benachrichtigungen und eine gespeicherte Startseite führen zur aufgeklappten Stelle
const FRUEHERE_REITER = { gehalt: 'obmann/saetze' };
FIN_GRUPPEN.forEach(([k]) => { if (k !== 'gehalt' && !SEITEN[k]) FRUEHERE_REITER[k] = 'finanzen/' + k; });

const ANSICHTEN = ['fan', 'spieler', 'trainer', 'obmann', 'kassier'];   // Reihenfolge im Umschalter; Standard ist die erste mögliche außer „Fan“
const TERMIN_ROLLEN = ['spieler', 'trainer', 'obmann'];   // wer Termine sieht (Kassier allein nicht)

let ansichtProbe = '';   // 0.9.56: „Gibt es den Reiter in dieser Ansicht?“ fragen, ohne umzuschalten
function seiteSichtbarIn(b, seite, v) {
  ansichtProbe = v;
  try { return SEITEN[seite].sichtbar(b); } finally { ansichtProbe = ''; }
}

/** Aktuelle Ansicht: wer mehrere Rollen hat, wählt; die Wahl bleibt am Gerät gespeichert. */
function ansicht(b) {
  if (istFanKonto(b)) return 'fan';   // 0.9.49
  const moeglich = ANSICHTEN.filter((r) => ansichtMoeglich(b, r));
  const gewaehlt = ansichtProbe || lesen('usce.ansicht');
  return moeglich.indexOf(gewaehlt) >= 0 ? gewaehlt : (moeglich.find((r) => r !== 'fan') || 'trainer');
}

function ansichtLeiste(b) {
  const bar = $('ansichtLeiste');
  const moeglich = ANSICHTEN.filter((r) => ansichtMoeglich(b, r));
  if (moeglich.length < 2) { bar.hidden = true; document.body.classList.remove('mit-ansicht', 'ansicht-zwei'); return; }
  const a = ansicht(b), stapel = moeglich.length > 2;
  bar.classList.toggle('mit-stapel', stapel);
  document.body.classList.toggle('ansicht-zwei', stapel);
  const kopf = document.querySelector('.kopf');
  if (kopf && bar.parentElement !== kopf) kopf.appendChild(bar);   // 0.9.13: fest auf dem Goldstrich der Kopfzeile
  document.body.classList.add('mit-ansicht');
  bar.hidden = false;
  if (stapel) { ansichtStapel(bar, moeglich, a); return; }
  bar.innerHTML = `<div class="umschalter" role="group" aria-label="Ansicht wählen">
      ${moeglich.map((r) => `<button type="button" data-ansicht="${r}" class="${a === r ? 'aktiv' : ''}" aria-pressed="${a === r}">${esc(ansichtName(b, r))}</button>`).join('')}
    </div>`;
  bar.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => ansichtWaehlen(k.dataset.ansicht)));
}

// ── 0.9.66 (Basti 23.12.): Profilbild in der Kopfzeile statt Reiter „Profil“ ──
// Neben den Ansicht-Knöpfen; wer nur eine Ansicht hat, sieht es links neben dem Menü. Das eigene Bild bleibt am Gerät, damit es
// beim Öffnen sofort da ist, und verschwindet beim Abmelden (datenLoeschen).

/** Zu wem das Bild gehört: '' = eigener Zugang, sonst Mitglieds-ID des gewählten Kindes. null = hier nicht eindeutig. */
function kopfBildPlatz(b) {
  if (!b || istGast(b)) return null;
  if (istFanKonto(b) || (b.kinder || []).length < 2) return '';
  return kindAktiv(b) || null;
}

function kopfBildLesen(b) {
  const kinder = (b.kinder || []).map((k) => k.id), wahl = lesen('usce.kind');
  const platz = kinder.length < 2 || istFanKonto(b) ? '' : (kinder.includes(wahl) ? wahl : kinder[0]);
  return { platz, bild: lesen(KOPFBILD + platz) };   // null = noch nie geladen, '' = kein Bild
}

function kopfBildSetzen(platz, bild) {
  schreiben(KOPFBILD + platz, /^data:image\//.test(bild || '') ? bild : '');
  if (benutzer) kopfBildZeigen(benutzer);
}

function kopfBildZeigen(b) {
  const a = $('profilKnopf');
  if (!a) return;
  const { bild } = kopfBildLesen(b), fan = b.eltern && ansicht(b) === 'fan';   // 0.9.91: Als Fan ist man Mama/Papa, nicht das Kind
  if (fan) a.textContent = b.eltern.name.charAt(0);
  else if (bild) a.innerHTML = `<img src="${esc(bild)}" alt="">`;
  else a.textContent = (kindVorname(b) || b.vorname || b.name || '?').charAt(0).toUpperCase();
}

function profilKnopf(b) {
  const alt = $('profilKnopf'); if (alt) alt.remove();
  const bar = $('ansichtLeiste'), a = document.createElement('a');
  a.id = 'profilKnopf'; a.className = 'ava profil-knopf'; a.href = '#profil'; a.title = 'Mein Profil'; a.setAttribute('aria-label', 'Mein Profil');
  if (bar.hidden) $('menueKnopf').before(a); else bar.appendChild(a);
  a.addEventListener('click', (e) => {
    if (SEITEN.profil.sichtbar(benutzer)) { if ($('seite').dataset.seite === 'profil') window.scrollTo(0, 0); return; }
    e.preventDefault();
    schreiben('usce.ansicht', 'spieler'); history.pushState(null, '', '#profil'); appZeigen(benutzer);
  });
  kopfBildZeigen(b);
  if (kopfBildLesen(b).bild === null) setTimeout(() => { if (benutzer === b && kopfBildPlatz(b) !== null && kopfBildLesen(b).bild === null) api(istFanKonto(b) ? 'fan' : 'profil', { token: lesen(SPEICHER.token) }, 60000); }, 4000);
}

function ansichtWaehlen(v) {
  const karten = v === 'obmann' && !(typeof tour !== 'undefined' && tour);   // 0.9.123: zwei Bereiche (bereich.js), nur die Anleitung führt ohne Umweg hin
  if (v === ansicht(benutzer)) { if (karten) bereichKarten(); return; }
  schreiben('usce.ansicht', v);
  const seite = (location.hash || '').slice(1).split('/')[0];   // 0.9.91: Als Fan gibt es die Seite nicht → Start, sonst spränge der Link gleich zurück zum Kind
  if (v === 'fan' && benutzer.eltern && SEITEN[seite] && !SEITEN[seite].sichtbar(benutzer)) history.replaceState(null, '', '#start');
  appZeigen(benutzer);
  if (karten) bereichKarten();
}

/**
 * 0.9.63 (Basti 23.12.): ab 3 Ansichten liegen die Knöpfe zwischen den beiden Goldstrichen übereinander wie die Karten beim
 * Schieben der Stapel. Nach links wischen zieht den vordersten Knopf heraus und schiebt ihn hinten hinein, nach rechts kommt der
 * hinterste nach vorne – endlos in beide Richtungen. Antippen klappt die Liste auf, Pfeiltasten drehen weiter.
 * Die Ansicht wechselt erst, wenn der Stapel kurz ruht; so lädt schnelles Weiterwischen nicht jede Ansicht dazwischen.
 */
function ansichtStapel(bar, liste, jetzt) {
  const zahl = liste.length, mod = (x) => ((x % zahl) + zahl) % zahl;
  bar.innerHTML = `<div class="as-stapel"><button type="button" id="ansichtStapel" class="as-taste" aria-haspopup="true" aria-expanded="false" aria-controls="ansichtListe" aria-label="Ansicht ${esc(ansichtName(benutzer, jetzt))} – wechseln">
      ${liste.map((v) => `<span class="as-karte" data-karte="${v}" aria-hidden="true"><b>${esc(ansichtName(benutzer, v))}</b><span class="st-punkte">${liste.map((x) => `<i${x === v ? ' class="an"' : ''}></i>`).join('')}</span></span>`).join('')}</button></div>
    <div class="as-liste" id="ansichtListe" role="group" aria-label="Ansicht wählen" hidden>
      ${liste.map((v, i) => `<button type="button" data-ansicht="${v}" class="${v === jetzt ? 'aktiv' : ''}" aria-pressed="${v === jetzt}" style="--i:${i}">${esc(ansichtName(benutzer, v))}</button>`).join('')}</div>`;
  // 0.9.64 (Basti 23.12.): Pfeile links und rechts zeigen, dass man seitlich wischt
  bar.querySelectorAll('.as-karte').forEach((k) => ['M15 5l-7 7 7 7', 'M9 5l7 7-7 7'].forEach((d, i) => k.insertAdjacentHTML('beforeend', `<svg class="as-pfeil ${i ? 'rechts' : 'links'}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`)));
  const taste = $('ansichtStapel'), auswahl = $('ansichtListe'), karten = Array.from(taste.querySelectorAll('.as-karte'));
  const ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stelle = liste.indexOf(jetzt), zug = null, bild = 0, uhr = 0, gezogen = 0;

  /** Lage aller Knöpfe; stelle = welcher vorne liegt (auch Zwischenwerte, ohne Ende). Knöpfe sind deckend, die Ebene wechselt nur ganz neben dem Stapel. */
  const zeichnen = () => {
    const unten = Math.floor(stelle + 1e-6), roh = Math.max(0, stelle - unten), f = roh * roh * (3 - 2 * roh), aus = Math.sin(Math.PI * f), breite = taste.clientWidth || 170, vorn = mod(Math.round(stelle));
    const tiefe = (d) => ({ x: 7 * d, y: -4 * d, s: 1 - 0.05 * d, dunkel: 0.16 * d });
    karten.forEach((el, i) => {
      const platz = mod(i - unten), reist = platz === 0 && f > 0;
      let p = tiefe(Math.min(3, reist ? 0 : Math.max(0, platz - f)));
      if (reist) { const h = tiefe(Math.min(3, zahl - 1)); p = { x: h.x * f - breite * 1.04 * aus, y: h.y * f, s: 1 + (h.s - 1) * f, dunkel: h.dunkel * f }; } else p.x += 6 * aus;
      el.style.zIndex = String(reist ? (f < 0.5 ? 20 : 1) : 10 - platz);
      el.style.visibility = reist || platz <= 4 ? '' : 'hidden';
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${p.s.toFixed(3)})`;
      el.style.setProperty('--dunkel', p.dunkel.toFixed(2));
      el.classList.toggle('vorne', i === vorn);
    });
  };
  const planen = () => { if (!bild) bild = requestAnimationFrame(() => { bild = 0; zeichnen(); }); };
  const anhalten = () => { cancelAnimationFrame(bild); bild = 0; clearTimeout(uhr); };
  /** Weich auf eine ganze Stelle rollen, dann die Ansicht wechseln. */
  const rollen = (ziel) => {
    anhalten();
    const von = stelle, start = performance.now(), dauer = ruhig ? 1 : 120 + 180 * Math.min(1, Math.abs(ziel - von));
    const fertig = () => {
      stelle = ziel; zeichnen();
      const v = liste[mod(ziel)];
      taste.setAttribute('aria-label', `Ansicht ${ansichtName(benutzer, v)} – wechseln`);
      if (v !== jetzt) uhr = setTimeout(() => { if (taste.isConnected && benutzer) { const fokus = document.activeElement === taste; ansichtWaehlen(v); if (fokus && $('ansichtStapel')) $('ansichtStapel').focus(); } }, 220);
    };
    const schritt = (z) => {
      if (!taste.isConnected) return;
      const t = Math.min(1, Math.max(0, (z - start) / dauer));
      stelle = von + (ziel - von) * (1 - (1 - t) * (1 - t));
      if (t < 1) { zeichnen(); bild = requestAnimationFrame(schritt); } else { bild = 0; fertig(); }
    };
    bild = requestAnimationFrame(schritt);
  };
  const klappen = (auf) => {
    auswahl.hidden = !auf; taste.setAttribute('aria-expanded', String(auf));
    document[auf ? 'addEventListener' : 'removeEventListener']('pointerdown', daneben, true);
    document[auf ? 'addEventListener' : 'removeEventListener']('keydown', taste2, true);
  };
  const daneben = (e) => { if (!auswahl.isConnected || !(e.target.closest && e.target.closest('#ansichtLeiste, #tourBlase'))) klappen(false); };
  const taste2 = (e) => { if (e.key === 'Escape') { klappen(false); taste.focus(); } };

  taste.addEventListener('pointerdown', (e) => {
    if (zug || (e.pointerType === 'mouse' && e.button !== 0)) return;
    anhalten();
    zug = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, von: stelle, an: false, dx: 0 };
  });
  taste.addEventListener('pointermove', (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    zug.dx = e.clientX - zug.x;
    if (!zug.an) {
      if (Math.abs(zug.dx) < 8 || Math.abs(zug.dx) < Math.abs(e.clientY - zug.y)) return;
      zug.an = true; klappen(false);
      try { taste.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    }
    const alt = Math.round(stelle);
    stelle = zug.von - zug.dx / 120;   // 120 px = ein Knopf weiter; der vorderste geht mit dem Finger nach links
    if (Math.round(stelle) !== alt && navigator.vibrate) { try { navigator.vibrate(6); } catch (x) { /* egal */ } }
    planen();
  });
  const los = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const z = zug; zug = null;
    if (!z.an) { if (stelle !== Math.round(stelle) || mod(stelle) !== liste.indexOf(jetzt)) rollen(Math.round(stelle)); return; }
    gezogen = Date.now();
    if (e.type === 'pointercancel') { rollen(Math.round(z.von)); return; }
    const flott = Math.abs(z.dx) > 24 && Math.abs(z.dx) / Math.max(1, e.timeStamp - z.t) > 0.3, weg = stelle - Math.round(z.von);
    let ziel = Math.round(stelle);
    if (ziel === Math.round(z.von) && (flott || Math.abs(weg) > 0.28)) ziel += weg > 0 ? 1 : -1;   // kurzer Wisch = ein Knopf
    rollen(ziel);
  };
  taste.addEventListener('pointerup', los);
  taste.addEventListener('pointercancel', los);
  taste.addEventListener('click', (e) => { if (Date.now() - gezogen < 400 && e.detail) return; klappen(auswahl.hidden); });
  taste.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); klappen(false); rollen(Math.round(stelle) + (e.key === 'ArrowRight' ? 1 : -1)); } });
  ['contextmenu', 'dragstart', 'selectstart'].forEach((x) => taste.addEventListener(x, (e) => e.preventDefault()));
  auswahl.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => { klappen(false); ansichtWaehlen(k.dataset.ansicht); }));
  zeichnen();
}

/** Link auf einen Reiter, den es in der Startansicht nicht gibt (z. B. Nachricht an den Kassier): in die passende Ansicht wechseln. */
function ansichtZumLink(b) {
  const roh = (location.hash || '').slice(1).split('/')[0], name = (FRUEHERE_REITER[roh] || roh).split('/')[0];
  if (!name || !SEITEN[name] || istGast(b) || b.gesperrt || SEITEN[name].sichtbar(b)) return;
  if (ansicht(b) === 'obmann' && seiteSichtbarIn(b, name, 'obmann')) return;   // 0.9.123: nur der andere Bereich, das macht seiteZeichnen
  const v = ANSICHTEN.find((x) => x !== 'fan' && ansichtMoeglich(b, x) && seiteSichtbarIn(b, name, x));
  if (v) schreiben('usce.ansicht', v);
}

/** Admin (App-Betreuung) hat jede Rolle; Obmann darf zusätzlich in die Kassier-Ansicht (lesen, Buchung/Camp). */
function hatRolle(b, r) {
  const rl = (b && b.rollen) || [];
  return rl.indexOf(r) >= 0 || (r !== 'gast' && r !== 'fan' && rl.indexOf('admin') >= 0);
}
/** Schnupperer (Gast per Kader-QR): eigene, schlanke App ohne Navigation. */
function istGast(b) { const rl = (b && b.rollen) || []; return rl.length === 1 && rl[0] === 'gast'; }
function ansichtMoeglich(b, r) {
  if (r === 'fan') return istFanKonto(b) || !!(b && b.fanFrei) || ((b && b.rollen) || []).includes('admin');   // 0.9.63: für Nicht-Mitglieder; zum Mitschauen die App-Betreuung und (0.9.77) einzeln Freigeschaltete
  return hatRolle(b, r) || (r === 'kassier' && hatRolle(b, 'obmann')) || (r === 'obmann' && hatRolle(b, 'vorstand'));
}
/** 0.9.6: Vorstand (z. B. Rechte Hand) sieht die Obmann-Ansicht nur. */
function nurLesendObmann(b) { return ansicht(b) === 'obmann' && !hatRolle(b, 'obmann') && hatRolle(b, 'vorstand'); }

function appZeigen(b) {
  benutzer = b;
  $('ansichtLogin').hidden = true;
  $('ansichtApp').hidden = false;
  const navi = $('navi');
  if (b.gesperrt) {   // 0.9.13: inaktiv – nur Startseite mit „Reaktivieren“
    navi.innerHTML = ''; navi.hidden = true;
    document.body.classList.remove('mit-navi');
    $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht');
    menueBenutzer(b);
    inaktivZeigen(b);
    reiterLeiste();
    return;
  }
  if (istGast(b)) {
    navi.innerHTML = ''; navi.hidden = true;
    document.body.classList.remove('mit-navi');
    $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht');
    menueBenutzer(b);
    seiteZeichnen();
    reiterLeiste();
    return;
  }
  const eintraege = naviEintraege(b);
  navi.innerHTML = eintraege.map(naviTasteHtml).join('');
  navi.style.setProperty('--reiter', eintraege.length);
  navi.hidden = false;
  if (typeof updatePunkteZeigen === 'function') updatePunkteZeigen(b);   // 0.9.46: Punkte = Anzahl der Neuheiten
  naviZiehbar(navi);
  naviStapel(navi);
  seitenWischen();   // 0.9.32
  menueBenutzer(b);
  document.body.classList.add('mit-navi');
  ansichtLeiste(b);
  profilKnopf(b);   // 0.9.66
  kindLeiste(b);
  bereichLeiste(b);   // 0.9.123
  seiteZeichnen();
  if (hatRolle(b, 'trainer')) setTimeout(regelPflichtPruefen, 1200);   // 0.9.14
  setTimeout(uebergabeVorbereiten, 2500);   // 0.9.32
  vorladenStand = { zeit: 0, stapel: '' }; vorladenLauf++;
  setTimeout(() => vorladenStarten(b), 2000);   // 0.9.35: alle Reiter (Obmann: aktueller Stapel) vorab laden
  setTimeout(() => { if (typeof einstiegZeigen === 'function') einstiegZeigen(benutzer); }, 1200);   // 0.9.91: Einführung beim ersten Start (einstieg.js lädt nach app.js)
}

// ── 0.9.18/0.9.19: Reiter-Stapel – kurz tippen öffnet den zuletzt genutzten Reiter ──
// Je Ansicht: [Schlüssel, Übertitel, Reiter]. Nur sichtbare Reiter zählen; bleibt nur einer übrig, ist es eine normale Taste.
// 0.9.46 (Basti 19.–22.12.): Kassa als eigener Stapel, „Updates“ als eigene Taste, Buffet bei den Spieltagen statt im Team. Seit 0.9.86 ist auch der Fanshop eine einzelne Taste.
const VEREIN_STAPEL = ['verein', 'Verein', ['start', 'events', 'live', 'instagram']];
const STAPEL = {
  spieler: [VEREIN_STAPEL, ['kalender', 'Kalender', ['termine', 'spieltage']]],
  trainer: [VEREIN_STAPEL, ['kalender', 'Kalender', ['termine', 'spieltage', 'anwesenheit']],
    ['team', 'Team', ['kader', 'trikot']], ['abrechnung', 'Abrechnung', ['prae', 'eingaben']]],
  obmann: [['verein', 'Verein', ['start', 'events', 'instagram']], ['kalender', 'Kalender', ['termine', 'spieltage', 'hallen', 'saison']],
    ['mitglieder', 'Mitglieder', ['mitglieder', 'anwesenheit', 'trikot']], ['finanzen', 'Finanzen', ['finanzen', 'obmann', 'fin-beitrag']]],
  kassier: [VEREIN_STAPEL, ['kassa', 'Kassa', ['kassa', 'kassa-budget', 'kassa-belege', 'kassa-camp']]],
  fan: [VEREIN_STAPEL]
};

// 0.9.46 (Basti 22.12.): Symbol je Stapel bzw. Einzeltaste – Lucide-Icons 1.95.0 (ISC-Lizenz, https://lucide.dev)
const STAPEL_IKON = {
  verein: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  kalender: '<path d="M8 2v3M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/>',
  abrechnung: '<path d="M3 11h3.75a2 2 0 0 1 1.6.8l.45.6a4 4 0 0 0 6.4 0l.45-.6a2 2 0 0 1 1.6-.8H21M3 7h18"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
  team: '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
  fanshop: '<path d="M16 10a4 4 0 0 1-8 0M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  updates: '<path d="M15 18h-5M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>',
  finanzen: '<path d="M12 16v5M16 14.639V21M20 10.656V21M4 18.463V21M8 14.656V21"/><path d="m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"/>',
  kassa: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  buffet: '<path d="M10 2v2M14 2v2M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  profil: '<path d="M17.925 20.056a6 6 0 0 0-11.851.001"/><circle cx="12" cy="11" r="4"/><circle cx="12" cy="12" r="10"/>'
};
STAPEL_IKON.mitglieder = STAPEL_IKON.team;
// 0.9.36 (Basti 19.12.): Knöpfe im Stil des Profilbild-Knopfs, schlanke Linien-Symbole statt Emojis
const IKON = {   // steht vor starten(), weil Seiten aus dem Gerätespeicher sofort gezeichnet werden
  euro: '<circle cx="12" cy="12" r="9"/><path d="M15.5 9.2a4 4 0 1 0 0 5.6M7 11h5.5M7 13.4h5"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7.5 8.5 6 8.5-6"/>',
  blase: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  stern: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>',
  tasse: STAPEL_IKON.buffet, gruppe: STAPEL_IKON.team, schild: STAPEL_IKON.verein,
  haus: '<path d="M3 11 12 4l9 7M5 9.5V20h14V9.5M10 20v-5h4v5"/>',
  pokal: '<path d="M8 4h8v6a4 4 0 0 1-8 0ZM8 5H4v2a3 3 0 0 0 4 2.8M16 5h4v2a3 3 0 0 1-4 2.8M12 14v4M8 20h8M10 18h4"/>',
  bus: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M3 11h18M12 5v6"/><circle cx="7.5" cy="18" r="1.8"/><circle cx="16.5" cy="18" r="1.8"/>',
  hut: '<path d="m12 5 10 4.5L12 14 2 9.5ZM6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9.5V15"/>',
  herz: '<path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11-8.5 11Z"/>',
  tresor: '<rect x="3" y="4" width="18" height="15" rx="2"/><circle cx="12" cy="11.5" r="3.5"/><path d="M12 8v2M6 19v2M18 19v2"/>',
  zelt: '<path d="M12 4 2.5 20h19ZM12 12l-4 8M12 12l4 8"/>',
  diagramm: '<path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  oeffnen: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  hemd: '<path d="M20.4 5.5 16 3a4 4 0 0 1-8 0L3.6 5.5a1 1 0 0 0-.5 1.2l1 3.3H7v10a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V10h2.9l1-3.3a1 1 0 0 0-.5-1.2Z"/>',
  raute: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  pfeil: '<path d="m9 6 6 6-6 6"/>',
  kopie: '<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 5.5v-.2A1.8 1.8 0 0 0 13.7 3.5H5.3a1.8 1.8 0 0 0-1.8 1.8v8.4a1.8 1.8 0 0 0 1.8 1.8h.2"/>',
  haken: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/>',
  datei: '<path d="M21 11.5 12.6 19.9a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>',
  bild: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  stift: '<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8.5 19 4 20ZM14 6.5l3.5 3.5"/>',
  weg: '<path d="M5 7h14M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  telefon: '<path d="M21 16.4v2.8a1.8 1.8 0 0 1-2 1.8A17.6 17.6 0 0 1 3 5a1.8 1.8 0 0 1 1.8-2h2.8a1.5 1.5 0 0 1 1.5 1.3c.1.9.4 1.8.7 2.6a1.5 1.5 0 0 1-.4 1.6L8.2 9.7a14 14 0 0 0 6.1 6.1l1.2-1.2a1.5 1.5 0 0 1 1.6-.4c.8.3 1.7.6 2.6.7a1.5 1.5 0 0 1 1.3 1.5Z"/>',
  kontakt: '<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6"/>',
  uhr: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  kalender: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  glocke: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  feedback: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/><path d="M8 9.5h8M8 12.5h5"/>',
  teilen: '<path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M7 11H5.5v9h13v-9H17"/>',
  senden: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z"/>',
  punkte: '<path d="M10 6h10M10 12h10M10 18h10"/><circle cx="5" cy="6" r="1.2" fill="currentColor"/><circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="5" cy="18" r="1.2" fill="currentColor"/>',
  nummern: '<path d="M10 6h10M10 12h10M10 18h10M4 4.5h1.5V8M4 8h3M4 10.5h2.5a.8.8 0 0 1 .5 1.4L4 14h3M4 16.5h2.7a.9.9 0 0 1 0 1.8H5.2h1.5a.9.9 0 0 1 0 1.8H4"/>',
  einruecken: '<path d="M11 6h10M11 12h10M11 18h10M3 8l4 4-4 4"/>',
  ausruecken: '<path d="M11 6h10M11 12h10M11 18h10M7 8l-4 4 4 4"/>',
  zitat: '<path d="M5 8h5v5H7l-1 4M14 8h5v5h-3l-1 4"/>',
  linie: '<path d="M3 12h18M7 7h10M7 17h10" opacity=".9"/>',
  radieren: '<path d="M4 7V5h12v2M10 5 7 19M5 19h6M15 13l6 6M21 13l-6 6"/>',
  drehen: '<path d="M20 11a8 8 0 0 0-14.3-4L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4l1.7-2"/><path d="M20 20v-5h-5"/>',   // 0.9.131
  rueck: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  vor: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'
};
const REITER_IKON = { termine: 'kalender', spieltage: 'kalender', start: 'verein', events: 'verein', live: 'verein', instagram: 'verein', obmann: 'finanzen', 'fin-beitrag': 'finanzen', prae: 'abrechnung', kader: 'team' };   // falls ein Stapel auf einen Reiter schrumpft
function stapelIkon(k) {
  return `<svg class="st-ikon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${STAPEL_IKON[k] || STAPEL_IKON[REITER_IKON[k]] || STAPEL_IKON.verein}</svg>`;
}

// 0.9.52: ein Symbol je Reiter für das Karussell der oberen Leiste – Lucide-Icons 1.95.0 (ISC-Lizenz); Fanshop-Editionen zeigen ihr Emblem
const REITER_BILD = {
  'badge-check': '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76"/><path d="m16 9-5.5 5.5L8 12"/>',
  'calendar-days': '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
  'camera': '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  'chart-column': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  'chart-pie': '<path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"/><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>',
  'coffee': '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
  'credit-card': '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/><path d="M6 14h2"/>',
  'download': '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
  'file-text': '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  'house': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  'id-card': '<path d="M13 19a4 4 0 0 0-8 0"/><path d="M16 10h2"/><path d="M16 14h2"/><circle cx="9" cy="12" r="3"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
  'inbox': '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>',
  'notebook-pen': '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
  'party-popper': '<path d="M10 2.015a3 3 0 0 1 .836 3.216"/><path d="M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2"/><path d="M15 2h.01"/><path d="M21 16h.01"/><path d="M22 11.764a3 3 0 0 0-4.246.247"/><path d="M22 7h.01"/><path d="M3.828 15.828 8.13 20.13"/><path d="m5.46 11.462 7.001 7"/><path d="M6 3h.01"/><path d="M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z"/>',
  'radio': '<path d="M16.247 7.761a6 6 0 0 1 0 8.478"/><path d="M19.075 4.933a10 10 0 0 1 0 14.134"/><path d="M4.925 19.067a10 10 0 0 1 0-14.134"/><path d="M7.753 16.239a6 6 0 0 1 0-8.478"/><circle cx="12" cy="12" r="2"/>',
  'receipt': '<path d="M12 17V7"/><path d="M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8"/><path d="M4 3a1 1 0 0 1 1-1 1.3 1.3 0 0 1 .7.2l.933.6a1.3 1.3 0 0 0 1.4 0l.934-.6a1.3 1.3 0 0 1 1.4 0l.933.6a1.3 1.3 0 0 0 1.4 0l.933-.6a1.3 1.3 0 0 1 1.4 0l.934.6a1.3 1.3 0 0 0 1.4 0l.933-.6A1.3 1.3 0 0 1 19 2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1 1.3 1.3 0 0 1-.7-.2l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.934.6a1.3 1.3 0 0 1-1.4 0l-.933-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-1.4 0l-.934-.6a1.3 1.3 0 0 0-1.4 0l-.933.6a1.3 1.3 0 0 1-.7.2 1 1 0 0 1-1-1z"/>',
  'shirt': '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23"/>',
  'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  'tent': '<path d="M3.5 21 14 3"/><path d="M20.5 21 10 3"/><path d="M15.5 21 12 15l-3.5 6"/><path d="M2 21h20"/>',
  'user-check': '<path d="m16 11 2 2 4-4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
  'users-round': '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
  'volleyball': '<path d="M11 7a16 16 20 0 1 10.98 4.362"/><path d="M12 12a13 13 0 0 1-8.66 5"/><path d="M16.83 13.634a16 16 0 0 1-9.267 7.328"/><path d="M20.66 17A13 13 0 0 0 12 12a13 13 0 0 1 0-10"/><path d="M8.17 15.366a16 16 0 0 1-1.713-11.69"/><circle cx="12" cy="12" r="10"/>',
  'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  'warehouse': '<path d="M18 21V10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v11"/><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 1.132-1.803l7.95-3.974a2 2 0 0 1 1.837 0l7.948 3.974A2 2 0 0 1 22 8z"/><path d="M6 13h12"/><path d="M6 17h12"/>'
};
const REITER_BILD_VON = {'start': 'house', 'events': 'party-popper', 'live': 'radio', 'instagram': 'camera', 'termine': 'calendar-days', 'spieltage': 'volleyball', 'buffet': 'coffee', 'eingaben': 'notebook-pen', 'anwesenheit': 'user-check', 'hallen': 'warehouse', 'ferien': 'sun', 'saison': 'calendar-days', 'prae': 'file-text', 'beleg': 'receipt', 'kader': 'users-round', 'trikot': 'shirt', 'mitglieder': 'id-card', 'finanzen': 'chart-pie', 'obmann': 'badge-check', 'fin-beitrag': 'id-card', 'kassa': 'wallet', 'kassa-antraege': 'inbox', 'kassa-budget': 'chart-column', 'kassa-belege': 'receipt', 'kassa-bank': 'credit-card', 'kassa-export': 'download', 'kassa-camp': 'tent'};
function reiterBild(k) {
  const e = SHOP_EDITIONEN.find((x) => x[3] === k);
  if (e) return `<img src="${SHOP_BILD}embleme/${e[2]}" alt="" width="64" height="64">`;
  return REITER_BILD_VON[k] ? `<svg viewBox="0 0 24 24" width="54" height="54" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${REITER_BILD[REITER_BILD_VON[k]]}</svg>` : stapelIkon(k);
}

// Kurze Namen für die Taste unten (dort ist nur Platz für zwei Zeilen); oben in der Reiterleiste steht der volle Name
const REITER_KURZ = { eingaben: 'Zusatz & Beleg', obmann: 'PRAE & Gehalt', hallen: 'Hallen & Ferien', 'fin-beitrag': 'Beiträge & Camp' };
function reiterName(k) { if (k === 'spieltage' && benutzer && istFan(benutzer)) return 'Kalender';   // 0.9.63
  if (k === 'fin-beitrag' && bereichAktiv(benutzer) === 'mixed') return SEITEN[k].titel;   // „Beiträge“, ohne Camp
  return REITER_KURZ[k] || SEITEN[k].titel.replace('Anwesenheit', 'Anwesen\u00adheit'); }

/** Tasten der unteren Leiste: zuerst die Stapel (in ihrer Reihenfolge), dann die übrigen Reiter. */
function naviEintraege(b) {
  const reiter = Object.keys(SEITEN).filter((k) => !SEITEN[k].versteckt && SEITEN[k].sichtbar(b) && reiterVon(b, k) === k);
  const a = ansicht(b), genutzt = new Set(), liste = [];
  (STAPEL[a] || []).forEach(([id, titel, seiten]) => {
    const da = seiten.filter((k) => reiter.includes(k) && !genutzt.has(k));
    if (da.length === 1 && bereichAktiv(b) === 'mixed') { genutzt.add(da[0]); liste.push({ seite: da[0] }); }   // 0.9.123: einzelne Tasten behalten den Platz ihres Stapels
    if (da.length < 2) return;
    da.forEach((k) => genutzt.add(k));
    const zuletzt = lesen(`usce.stapel.${a}.${id}`);
    liste.push({ stapel: id, titel, seiten: da, seite: da.includes(zuletzt) ? zuletzt : da[0] });
  });
  const rest = reiter.filter((k) => !genutzt.has(k));
  // 0.9.53 (Basti 22.12.): Updates ganz links, der Fanshop ganz rechts
  liste.push(...rest.filter((k) => k !== 'updates' && k !== 'fanshop').concat(rest.filter((k) => k === 'fanshop')).map((k) => ({ seite: k })));
  if (rest.includes('updates')) liste.unshift({ seite: 'updates' });
  return liste;
}

function stapelPunkte(seiten, seite) {
  return `<span class="st-punkte" aria-hidden="true">${seiten.map((k) => `<i class="${k === seite ? 'an' : ''}"></i>`).join('')}</span>`;
}

/** 0.9.46 (Basti 22.12.): Symbol als Überschrift, darunter der Name der Karte, darunter die Punkte (Anzahl Karten im Stapel). */
function naviTasteHtml(e) {
  if (!e.stapel) {
    const punkte = e.seite === 'updates' ? '<span class="st-punkte" id="updatesPunkte" aria-hidden="true"></span>' : '';
    return `<a href="#${e.seite}" data-seite="${e.seite}" data-reiter="${e.seite}" class="einzel"><span class="st-titel">${stapelIkon(e.seite)}</span><span class="st-sub">${reiterName(e.seite)}</span>${punkte}</a>`;
  }
  return `<a href="#${e.seite}" data-seite="${e.seite}" data-stapel="${e.stapel}" data-mitglieder="${e.seiten.join(',')}" data-reiter="${e.seiten.join(' ')}" class="stapel"
      title="${esc(e.titel)}: ${esc(e.seiten.map((k) => SEITEN[k].titel).join(', '))}"><span class="st-titel">${stapelIkon(e.stapel)}<span class="nur-vorlesen">${esc(e.titel)}</span></span><span class="st-sub">${reiterName(e.seite)}</span>${stapelPunkte(e.seiten, e.seite)}</a>`;
}

/** Stapel-Taste auf einen Reiter stellen (Beschriftung, Ziel, Punkte). */
function stapelSetzen(a, name) {
  a.dataset.seite = name; a.setAttribute('href', '#' + name);
  a.querySelector('.st-sub').textContent = reiterName(name);
  const seiten = a.dataset.mitglieder.split(',');
  a.querySelectorAll('.st-punkte i').forEach((i, n) => i.classList.toggle('an', seiten[n] === name));
}

/** Aktive Taste markieren; bei Stapeln den gerade offenen Reiter merken und auf der Taste zeigen. */
function naviAktiv(seite) {
  const name = reiterVon(benutzer, seite);   // 0.9.86: z. B. Ferienplan liegt im Reiter „Hallen & Ferien“
  $('navi').querySelectorAll('a').forEach((a) => {
    const im = a.dataset.mitglieder ? a.dataset.mitglieder.split(',').includes(name) : a.dataset.seite === name;
    if (im && a.dataset.stapel && a.dataset.seite !== name) stapelSetzen(a, name);
    if (im && a.dataset.stapel && benutzer) schreiben(`usce.stapel.${ansicht(benutzer)}.${a.dataset.stapel}`, name);
    a.classList.toggle('aktiv', im);
    if (im) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

/** Nachbar im Stapel (rundherum): richtung +1 = nächster (nach links wischen), -1 = voriger. */
function stapelNachbar(a, richtung) {
  const seiten = a.dataset.mitglieder.split(','), i = Math.max(0, seiten.indexOf(a.dataset.seite));
  return seiten[(i + richtung + seiten.length) % seiten.length];
}

function stapelWuerfelFlaeche(a, seite, extra) {
  return `<span class="st-flaeche${a.classList.contains('aktiv') ? ' aktiv' : ''}" style="${extra}"><span class="st-titel">${a.querySelector('.st-titel').innerHTML}</span>`
    + `<span class="st-sub">${reiterName(seite)}</span>${stapelPunkte(a.dataset.mitglieder.split(','), seite)}</span>`;
}

/** Würfel in die Taste legen: Vorderseite = jetzt, links/rechts = voriger/nächster Reiter. */
function stapelWuerfel(a) {
  const r = a.offsetWidth / 2;
  const w = document.createElement('span');
  w.className = 'st-wuerfel'; w.style.setProperty('--r', r + 'px');
  w.innerHTML = stapelWuerfelFlaeche(a, a.dataset.seite, `transform: translateZ(${r}px)`)
    + stapelWuerfelFlaeche(a, stapelNachbar(a, 1), `transform: rotateY(90deg) translateZ(${r}px)`)
    + stapelWuerfelFlaeche(a, stapelNachbar(a, -1), `transform: rotateY(-90deg) translateZ(${r}px)`);
  a.append(w); a.classList.add('dreht');
  return w;
}

function stapelDrehen(w, grad, weich) {
  w.style.transition = weich ? 'transform .24s cubic-bezier(.3, .7, .3, 1)' : 'none';
  w.style.transform = `translateZ(calc(-1 * var(--r))) rotateY(${grad}deg)`;
}

/** Zum Nachbarn weiterdrehen und den Reiter öffnen. */
function stapelWeiter(a, richtung, w) {
  const ziel = stapelNachbar(a, richtung);
  const fertig = () => {
    if (w) w.remove();
    a.classList.remove('dreht');
    stapelSetzen(a, ziel);
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (x) { /* egal */ } }
    if (location.hash !== '#' + ziel) location.hash = '#' + ziel;
  };
  const ruhig = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (ruhig) { fertig(); return; }
  if (!w) { w = stapelWuerfel(a); stapelDrehen(w, 0, false); w.getBoundingClientRect(); }
  stapelDrehen(w, richtung > 0 ? -90 : 90, true);
  setTimeout(fertig, 250);
}

/**
 * 0.9.32 (Basti 18.12.): Die Stapel-Taste unten wählt den Stapel (kurz tippen = zuletzt genutzter Reiter).
 * 0.9.46 (Basti 21.12.): Gedrückt halten und ziehen schiebt die Glas-Linse über die Stapel (glasSchieben).
 * Die Reiter im Stapel wischt man in der Bildschirmmitte (seitenWischen). Pfeiltasten am PC drehen weiter.
 */
function naviStapel(n) {
  if (n.dataset.stapelBereit) return;
  n.dataset.stapelBereit = '1';
  glasSchieben(n, { karussell: true });   // 0.9.46
  n.addEventListener('contextmenu', (e) => e.preventDefault());
  n.addEventListener('selectstart', (e) => e.preventDefault());
  n.addEventListener('keydown', (e) => {
    const a = e.target.closest && e.target.closest('a.stapel');
    if (!a || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault(); stapelWeiter(a, e.key === 'ArrowRight' ? 1 : -1);
  });
}

// ── 0.9.32: Reiter in der Bildschirmmitte wischen (Basti 18.12.) ──
// Waagrecht wischen auf der Seite = nächster/voriger Reiter im aktiven Stapel. Was selbst seitlich wischt, hat Vorrang:
// Update-Karten, Wochenraster, Bildergalerien, Filterleisten, Eingabefelder, alles mit eigener waagrechter Scrollleiste.
// Senkrecht scrollt die Seite wie gewohnt (Richtung wird nach den ersten Pixeln festgelegt).
const EIGENES_WISCHEN = '.bo-schalter, [data-eigenes-wischen], .um-kopf, .neu-bahn, .wr-wisch, .fs-galerie, .fs-filter, .reiter-leiste, input, textarea, select, canvas, dialog, .zeichenfeld, .tabelle-scroll';

function aktiverStapel() {
  return Array.from($('navi').querySelectorAll('a.stapel')).find((a) => a.classList.contains('aktiv')) || null;
}

function scrolltSeitlich(el, bis) {
  for (let x = el; x && x !== bis; x = x.parentElement) {
    if (x.scrollWidth > x.clientWidth + 2) { const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll') return true; }
  }
  return false;
}

/** Leiste oben mit den Reitern des aktiven Stapels – zeigt, wo man ist, und dass man wischen kann. */
function reiterLeiste() {
  let bar = $('reiterLeiste');
  if (!bar) { bar = document.createElement('div'); bar.id = 'reiterLeiste'; bar.className = 'reiter-leiste'; bar.setAttribute('role', 'tablist'); $('offlineHinweis').before(bar); }
  const a = benutzer && !benutzer.gesperrt && !istGast(benutzer) ? aktiverStapel() : null;
  if (!a) { bar.hidden = true; document.body.classList.remove('mit-reiterleiste'); return; }
  const seiten = a.dataset.mitglieder.split(','), akt = a.dataset.seite;
  bar.innerHTML = seiten.map((k) => `<a href="#${k}" role="tab" data-reiter-sprung="${k}" class="${k === akt ? 'aktiv' : ''}" aria-selected="${k === akt}">${(REITER_KURZ[k] ? SEITEN[k].titel : reiterName(k))}</a>`).join('');
  bar.hidden = false; document.body.classList.add('mit-reiterleiste');
  glasSchieben(bar, { karussell: true, innen: true });   // 0.9.46; 0.9.52 mit Karussell
  const aktiv = bar.querySelector('a.aktiv');
  if (aktiv && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = aktiv.offsetLeft - (bar.clientWidth - aktiv.offsetWidth) / 2;
}

function seitenWischen() {
  const main = document.querySelector('main'), flaeche = document.body;   // ganze Breite (am PC auch neben der Inhaltsspalte)
  if (!main || main.dataset.wischen) return;
  main.dataset.wischen = '1';
  let zug = null;
  const seite = () => $('seite');
  const ruhig = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hinweis = (text, richtung) => {
    let h = $('wischHinweis');
    if (!h) { h = document.createElement('div'); h.id = 'wischHinweis'; h.className = 'wisch-hinweis'; document.body.appendChild(h); }
    h.textContent = (richtung > 0 ? '' : '‹ ') + text + (richtung > 0 ? ' ›' : '');
    h.classList.toggle('links', richtung < 0); h.classList.toggle('rechts', richtung > 0);
    return h;
  };
  const zuruecksetzen = (weich) => {
    const s = seite(); s.style.transition = weich ? 'transform .22s ease, opacity .22s ease' : ''; s.style.transform = ''; s.style.opacity = '';
    const h = $('wischHinweis'); if (h) h.classList.remove('an');
    setTimeout(() => { s.style.transition = ''; }, 240);
  };
  const abbrechen = () => { if (!zug) return; const w = zug.waag; zug = null; document.body.classList.remove('navi-druck'); if (w) zuruecksetzen(true); };
  document.addEventListener('visibilitychange', abbrechen);
  flaeche.addEventListener('pointerdown', (e) => {
    abbrechen();   // 0.9.57: zweiter Finger mitten im Wischen – sonst bliebe die Seite verschoben stehen
    // Überall im Inhaltsbereich – auch unter kurzem Inhalt –, nur nicht auf Elementen, die selbst seitlich wischen
    if ((e.pointerType === 'mouse' && e.button !== 0) || !benutzer || $('seite').hidden || !$('menue').hidden || e.target.closest('#navi, header, .kopf, .menue, #menue, .ansicht-leiste, #tourBlase, .tour-blase')) return;
    if (e.target.closest(EIGENES_WISCHEN) || scrolltSeitlich(e.target, seite())) return;
    const a = aktiverStapel();
    if (!a) return;
    // 0.9.58: Auf Knöpfen erst ab 24 px als Wischen werten – ein leicht verrutschter Tipp ging sonst verloren
    const ab = e.target.closest('button, a, label, summary, [role=button]') ? 24 : 10;
    zug = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, a, ab, waag: null, dx: 0 };
  });
  flaeche.addEventListener('pointermove', (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const dx = e.clientX - zug.x, dy = e.clientY - zug.y;
    if (zug.waag === null) {
      if (Math.abs(dx) < zug.ab && Math.abs(dy) < zug.ab) return;
      zug.waag = Math.abs(dx) > Math.abs(dy) * 1.4;
      if (!zug.waag) { zug = null; return; }
      document.body.classList.add('navi-druck'); const sel = getSelection(); if (sel) sel.removeAllRanges();   // auf den ersten Pixeln schon Markiertes lösen
      try { flaeche.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    }
    zug.dx = dx;
    const r = dx < 0 ? 1 : -1, s = seite();
    s.style.transform = `translateX(${dx * 0.85}px)`; s.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / (main.clientWidth * 1.4)));
    const h = hinweis(reiterName(stapelNachbar(zug.a, r)).replace(/\u00ad/g, ''), r);
    h.classList.toggle('an', Math.abs(dx) > 30);
  });
  const los = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    const { dx, t, waag, a } = zug; zug = null;
    document.body.classList.remove('navi-druck');
    if (!waag) return;
    main.dataset.gewischt = '1'; setTimeout(() => { delete main.dataset.gewischt; }, 400);
    const tempo = Math.abs(dx) / Math.max(1, e.timeStamp - t);
    const weit = Math.abs(dx) > main.clientWidth * 0.28 || (tempo > 0.4 && Math.abs(dx) > 40);
    if (e.type === 'pointercancel' || !weit) { zuruecksetzen(true); return; }
    const r = dx < 0 ? 1 : -1, ziel = stapelNachbar(a, r), s = seite();
    if (ruhig()) { zuruecksetzen(false); location.hash = '#' + ziel; return; }
    s.style.transition = 'transform .18s ease-in, opacity .18s ease-in';
    s.style.transform = `translateX(${r > 0 ? -60 : 60}%)`; s.style.opacity = '0';
    setTimeout(() => {
      const h = $('wischHinweis'); if (h) h.classList.remove('an');
      s.style.transition = 'none'; s.style.transform = `translateX(${r > 0 ? 40 : -40}%)`;
      location.hash = '#' + ziel;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        s.style.transition = 'transform .26s cubic-bezier(.2, .8, .3, 1), opacity .26s ease'; s.style.transform = ''; s.style.opacity = '';
        setTimeout(() => { s.style.transition = ''; }, 280);
      }));
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (x) { /* egal */ } }
    }, 170);
  };
  flaeche.addEventListener('pointerup', los);
  flaeche.addEventListener('pointercancel', los);
  // Nach einem Wisch keinen Klick auf einen Link/Knopf auslösen
  flaeche.addEventListener('click', (e) => { if (main.dataset.gewischt) { e.preventDefault(); e.stopPropagation(); delete main.dataset.gewischt; } }, true);
}

// ── 0.9.46 (Basti 21./22.12., Vorbild Tableiste iOS 26): Glas-Linse über Fußleiste und Pillen-Unterreiter schieben ──
// Gedrückt halten (oder in der Fußleiste gleich seitlich ziehen): Die Linse wächst, folgt dem Finger und hebt hervor, was darunter liegt.
// Loslassen öffnet das Ziel, weit nach oben/unten wegziehen bricht ab. In der Fußleiste zeigt darüber ein 3D-Karussell die Stapel,
// bei den Reitern oben darunter eines die Reiter des Stapels (0.9.52).
// Passt eine Pillenleiste nicht auf den Schirm, scrollt kurzes Wischen sie weiterhin normal; erst nach dem Halten schiebt man die Linse.

/** Karussell der Stapel (Fußleiste) bzw. 0.9.52 (Basti 22.12.) der Reiter innerhalb eines Stapels (unter der oberen Leiste). */
function karussellZeigen(tasten, leiste) {
  const k = document.createElement('div');
  const innen = !!leiste;
  k.className = 'stapel-karussell' + (innen ? ' sk-innen' : ''); k.setAttribute('aria-hidden', 'true');
  if (innen) k.style.top = Math.round(leiste.getBoundingClientRect().bottom + 24) + 'px';
  k.innerHTML = `<div class="sk-ring">${tasten.map((a, nr) => {
    if (innen) return `<div class="sk-karte"><span class="sk-ikon">${reiterBild(a.dataset.reiterSprung)}</span><strong>${reiterName(a.dataset.reiterSprung)}</strong><span class="sk-nr">${nr + 1} von ${tasten.length}</span></div>`;
    const seiten = (a.dataset.mitglieder || a.dataset.seite).split(','), titel = a.querySelector('.nur-vorlesen');
    return `<div class="sk-karte"><span class="sk-ikon">${a.querySelector('.st-ikon').outerHTML}</span><strong>${titel ? titel.innerHTML : reiterName(a.dataset.seite)}</strong>
      <span class="sk-liste">${seiten.length > 1 ? seiten.slice(0, 5).map((s) => `<i${s === a.dataset.seite ? ' class="an"' : ''}>${reiterName(s).replace(/\u00ad/g, '')}</i>`).join('') + (seiten.length > 5 ? `<i>+ ${seiten.length - 5}</i>` : '') : ''}</span></div>`;
  }).join('')}</div>`;
  document.body.appendChild(k);
  const karten = Array.from(k.querySelectorAll('.sk-karte')).map((el) => ({ el, da: true, ebene: null, vorne: false }));
  /** stelle = Position des Fingers in Tasten (0 … n-1, auch Zwischenwerte).
      0.9.61 (Basti 23.12.): ein Kartenstapel. Beim Weiterschieben wird die vorderste Karte seitlich herausgezogen und hinten
      wieder eingeordnet, beim Zurückschieben kommt die hinterste seitlich nach vorne. Die Ebene wechselt nur, während die Karte
      ganz neben dem Stapel liegt; alle Karten sind deckend und liegen flach (kein preserve-3d) – so schneiden sie sich nie.
      Nur schreiben, was sich ändert, damit schnelles Schieben nicht ruckelt. */
  const zahl = karten.length, TIEF = 3, tiefe = (d) => { const e = Math.min(d, TIEF); return { x: 12 * e, y: -9 * e, s: 1 - 0.06 * e, dunkel: 0.17 * e }; };
  const drehen = (stelle) => {
    const erste = Math.min(zahl - 1, Math.floor(stelle + 1e-6)), roh = Math.max(0, stelle - erste), f = roh * roh * (3 - 2 * roh), aus = Math.sin(Math.PI * f), vorn = Math.round(stelle);
    karten.forEach((t, i) => {
      const platz = (i - erste + zahl) % zahl, reist = platz === 0 && f > 0, st = t.el.style, vorne = i === vorn;
      let p = tiefe(reist ? 0 : Math.max(0, platz - f)), dreh = 0;
      if (reist) {   // unterwegs von ganz vorne (f = 0) über die Seite nach ganz hinten (f = 1)
        const h = tiefe(zahl - 1);
        p = { x: h.x * f - 140 * aus, y: h.y * f, s: 1 + (h.s - 1) * f, dunkel: h.dunkel * f }; dreh = 16 * aus;
      } else p.x += 34 * aus;   // der Stapel macht der Karte Platz
      const ebene = reist ? (f < 0.5 ? 200 : 1) : 100 - platz, da = reist || platz <= TIEF + 1;
      if (da !== t.da) { t.da = da; st.visibility = da ? '' : 'hidden'; }
      if (ebene !== t.ebene) { t.ebene = ebene; st.zIndex = String(ebene); }
      if (vorne !== t.vorne) { t.vorne = vorne; t.el.classList.toggle('vorne', vorne); }
      if (!da) return;
      st.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) perspective(760px) rotateY(${dreh.toFixed(1)}deg) scale(${p.s.toFixed(3)})`;
      st.setProperty('--dunkel', p.dunkel.toFixed(2));
    });
  };
  requestAnimationFrame(() => k.classList.add('an'));
  return { drehen, weg: () => { k.classList.remove('an'); setTimeout(() => k.remove(), 240); } };
}

function glasSchieben(leiste, opt = {}) {
  if (leiste.dataset.glas) return;
  leiste.dataset.glas = '1';
  const HALTEN = 260;
  let zug = null, gezogen = 0;
  const tasten = () => Array.from(leiste.querySelectorAll('a[href]'));
  const passt = () => leiste.scrollWidth <= leiste.clientWidth + 2;
  const lage = (a) => ({ l: a.offsetLeft, b: a.offsetWidth, o: a.offsetTop, h: a.offsetHeight });
  // 0.9.53 (Basti 22.12. „hängt hinterher“): Tastenlagen nur einmal messen, höchstens einmal je Bild zeichnen, keine Übergangszeit beim Folgen.
  const messen = () => {
    const r = leiste.getBoundingClientRect();
    zug.links = r.left + leiste.clientLeft; zug.rechts = r.right; zug.mitteY = r.top + r.height / 2; zug.lang = !passt();
    zug.lagen = zug.liste.map(lage); zug.mitten = zug.lagen.map((p) => p.l + p.b / 2);
  };
  const linseBreite = (breite) => { const g = zug.linse.firstElementChild.style; g.width = breite + 'px'; g.marginLeft = -breite / 2 + 'px'; };
  const start = () => {
    if (!zug || zug.an) return;
    clearTimeout(zug.uhr);
    const liste = tasten();
    if (liste.length < 2) { zug = null; lauschen(false); document.body.classList.remove('navi-druck'); return; }
    zug.an = true; zug.liste = liste; messen();
    const l = document.createElement('span'); l.className = 'glas-linse'; l.setAttribute('aria-hidden', 'true'); l.innerHTML = '<span></span>';
    const i = Math.max(0, liste.findIndex((a) => a.classList.contains('aktiv'))), erste = zug.lagen[i];
    l.style.top = erste.o + 'px'; l.style.height = erste.h + 'px'; l.style.transform = `translate3d(${zug.mitten[i]}px, 0, 0)`;
    zug.linse = l; linseBreite(erste.b); leiste.appendChild(l);
    zug.von = zug.mitten[i]; zug.seit = performance.now();
    leiste.classList.add('schiebt'); document.body.classList.add('navi-druck');
    if (navigator.vibrate) { try { navigator.vibrate(10); } catch (x) { /* egal */ } }
    const z = zug;
    // Das Karussell erst im nächsten Bild aufbauen, damit die Linse sofort loslegt
    if (opt.karussell) requestAnimationFrame(() => { if (zug === z) { z.karussell = karussellZeigen(liste, opt.innen ? leiste : null); planen(); } });
    planen();
  };
  const planen = () => { if (zug && zug.an && !zug.bild) { const z = zug; z.bild = requestAnimationFrame(() => { z.bild = 0; if (zug === z) zeichnen(); }); } };
  const zeichnen = () => {
    // Am Rand einer langen Pillenleiste weiterrollen
    const rand = !zug.lang ? 0 : zug.x < zug.links + 44 ? -1 : zug.x > zug.rechts - 44 ? 1 : 0;
    if (rand) leiste.scrollLeft += rand * 7;
    const mitten = zug.mitten, x = zug.x - zug.links + (zug.lang ? leiste.scrollLeft : 0);
    const m = Math.max(mitten[0], Math.min(mitten[mitten.length - 1], x));
    let i = 0; mitten.forEach((y, n) => { if (Math.abs(y - m) < Math.abs(mitten[i] - m)) i = n; });
    const abbruch = Math.abs(zug.y - zug.mitteY) > 170;
    if (abbruch !== zug.abbruch) { zug.abbruch = abbruch; leiste.classList.toggle('abbruch', abbruch); }
    if (zug.ziel !== i) {
      if (zug.ziel !== undefined) zug.liste[zug.ziel].classList.remove('unter-linse');
      zug.ziel = i; zug.liste[i].classList.add('unter-linse');
      linseBreite(zug.lagen[i].b);
      if (zug.bewegt && navigator.vibrate) { try { navigator.vibrate(5); } catch (e) { /* egal */ } }
    }
    // Nur zu Beginn holt die Linse den Finger weich ein (0,12 s), danach klebt sie an ihm
    const t = Math.min(1, (performance.now() - zug.seit) / 120), rest = (1 - t) * (1 - t);
    zug.linse.style.transform = `translate3d(${(m + (zug.von - m) * rest).toFixed(1)}px, 0, 0)`;
    if (zug.karussell) {   // Zwischenwert für ein weiches Drehen
      let k = mitten.findIndex((y) => y >= m); if (k <= 0) k = k < 0 ? mitten.length - 1 : 0;
      zug.karussell.drehen(k ? k - 1 + (m - mitten[k - 1]) / (mitten[k] - mitten[k - 1]) : 0);
    }
    if (t < 1 || rand) planen();
  };
  const ende = (abbrechen) => {
    if (!zug) return;
    lauschen(false);
    clearTimeout(zug.uhr);
    if (zug.an) { cancelAnimationFrame(zug.bild); zug.bild = 0; zeichnen(); cancelAnimationFrame(zug.bild); }   // letzter Stand des Fingers zählt
    const z = zug; zug = null;
    document.body.classList.remove('navi-druck');
    if (!z.an) return;
    gezogen = Date.now();
    if (z.karussell) z.karussell.weg();
    const a = z.liste[z.ziel];
    leiste.classList.add('rastet');
    if (a && !z.abbruch) z.linse.style.transform = `translate3d(${z.mitten[z.ziel]}px, 0, 0)`;
    setTimeout(() => {
      z.linse.remove(); z.liste.forEach((x) => x.classList.remove('unter-linse')); leiste.classList.remove('schiebt', 'rastet', 'abbruch');
      if (!abbrechen && !z.abbruch && a && location.hash !== a.getAttribute('href')) location.hash = a.getAttribute('href');
    }, 170);
  };
  leiste.addEventListener('pointerdown', (e) => {
    if (zug || (e.pointerType === 'mouse' && e.button !== 0) || !e.target.closest('a[href]')) return;
    zug = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, uhr: setTimeout(start, HALTEN) };
    document.body.classList.add('navi-druck');   // iOS: langes Drücken soll nichts markieren
    lauschen(true);
  });
  const beiZug = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    zug.x = e.clientX; zug.y = e.clientY;
    const dx = Math.abs(e.clientX - zug.x0), dy = Math.abs(e.clientY - zug.y0);
    if (dx > 6) zug.bewegt = true;
    if (zug.an) { planen(); return; }
    if (passt()) { if (dx > 10 && dx > dy) start(); else if (dy > 14) ende(true); }
    else if (e.pointerType !== 'mouse' && dx + dy > 10) ende(true);   // lange Leiste: normal weiterscrollen
    else if (e.pointerType === 'mouse' && dx > 10) start();
  };
  const beiEnde = (e) => { if (zug && e.pointerId === zug.id) ende(e.type === 'pointercancel'); };
  // Nur während eines Drucks am Fenster lauschen – die Pillenleiste entsteht bei jedem Reiter neu.
  const lauschen = (an) => { const f = an ? 'addEventListener' : 'removeEventListener'; window[f]('pointermove', beiZug); window[f]('pointerup', beiEnde); window[f]('pointercancel', beiEnde); };
  leiste.addEventListener('touchmove', (e) => { if (zug && zug.an && e.cancelable) e.preventDefault(); }, { passive: false });   // während des Schiebens nicht scrollen
  leiste.addEventListener('click', (e) => { if (Date.now() - gezogen < 400 && e.detail) { e.preventDefault(); e.stopPropagation(); } }, true);
  leiste.addEventListener('contextmenu', (e) => e.preventDefault());
  leiste.addEventListener('dragstart', (e) => e.preventDefault());
}

// ── 0.9.9: Tab-Leiste unten ──

function naviRaender() {
  const n = $('navi');
  if (!n) return;
  const rest = n.scrollWidth - n.clientWidth;
  n.classList.toggle('mehr-links', n.scrollLeft > 4);
  n.classList.toggle('mehr-rechts', rest - n.scrollLeft > 4);
}

function naviZiehbar(n) {
  if (n.dataset.ziehbar) return;
  n.dataset.ziehbar = '1';
  n.addEventListener('scroll', naviRaender, { passive: true });
  window.addEventListener('resize', naviRaender);
  n.addEventListener('dragstart', (e) => e.preventDefault());
}

// ── 0.9.8: Geschwister im Eltern-Zugang – Umschalter je Kind (nur Ansicht Mitglied) ──

function kindAktiv(b) {
  const k = (b && b.kinder) || [];
  if (k.length < 2 || ansicht(b) !== 'spieler') return '';
  const g = lesen('usce.kind');
  return k.some((x) => x.id === g) ? g : k[0].id;
}

function kindLeiste(b) {
  let bar = $('kindLeiste');
  if (!bar) { bar = document.createElement('div'); bar.id = 'kindLeiste'; bar.className = 'ansicht-leiste kind-leiste'; $('offlineHinweis').before(bar); }
  const aktiv = kindAktiv(b);
  if (!aktiv) { bar.hidden = true; return; }
  bar.innerHTML = `<span>Für</span><div class="umschalter" role="group" aria-label="Für welches Kind">
      ${b.kinder.map((k) => `<button type="button" data-kind="${esc(k.id)}" class="${k.id === aktiv ? 'aktiv' : ''}" aria-pressed="${k.id === aktiv}">${esc(k.vorname)}</button>`).join('')}</div>`;
  bar.hidden = false;
  bar.querySelectorAll('button').forEach((k) => k.addEventListener('click', () => {
    if (k.dataset.kind === kindAktiv(benutzer)) return;
    schreiben('usce.kind', k.dataset.kind);
    // gespeicherte Daten gehören zum anderen Kind
    Object.keys(localStorage).filter((x) => x.indexOf(DATEN_PREFIX) === 0).forEach((x) => localStorage.removeItem(x));
    appZeigen(benutzer);
  }));
}

function kindVorname(b) {
  const id = kindAktiv(b);
  const k = id && b.kinder.find((x) => x.id === id);
  return k ? k.vorname : '';
}

let seitenZusatz = '';   // z. B. Termin-ID bei #termine/<id>

function seiteZeichnen() {
  if (!benutzer) return;
  if (benutzer.gesperrt) { inaktivZeigen(benutzer); return; }
  if (istGast(benutzer)) { gastSeite(); return; }
  let name = location.hash ? location.hash.slice(1) : (lesen('usce.startseite') || 'start');
  if (FRUEHERE_REITER[name.split('/')[0]]) {   // 0.9.86
    name = FRUEHERE_REITER[name.split('/')[0]];
    history.replaceState(null, '', '#' + name);
  }
  const schraeg = name.indexOf('/');
  seitenZusatz = schraeg >= 0 ? decodeURIComponent(name.slice(schraeg + 1)) : '';
  if (schraeg >= 0) name = name.slice(0, schraeg);
  if (name === 'kassa' && seitenZusatz) {   // Links aus älteren Benachrichtigungen: #kassa/antraege → Reiter „Anträge“
    name = seitenZusatz !== 'prae' && KASSA_TABS[seitenZusatz] ? 'kassa-' + seitenZusatz : 'kassa'; seitenZusatz = '';
    history.replaceState(null, '', '#' + name);
  }
  // 0.9.91: Mama/Papa ist gerade Fan und tippt auf einen Link zum Kind (z. B. Nachricht zu einem Training) → Ansicht des Kindes
  if (location.hash && benutzer.eltern && SEITEN[name] && ansicht(benutzer) === 'fan' && !SEITEN[name].sichtbar(benutzer) && seiteSichtbarIn(benutzer, name, 'spieler')) {
    schreiben('usce.ansicht', 'spieler'); appZeigen(benutzer); return;
  }
  if (bereichZumLink(name)) return;   // 0.9.123 (bereich.js)
  if (!SEITEN[name] || !SEITEN[name].sichtbar(benutzer)) name = 'start';
  naviAktiv(name);   // 0.9.18: Stapel
  if ($('profilKnopf')) { $('profilKnopf').classList.toggle('aktiv', name === 'profil'); if (name === 'profil') $('profilKnopf').setAttribute('aria-current', 'page'); else $('profilKnopf').removeAttribute('aria-current'); }
  reiterLeiste();   // 0.9.32
  if (ansicht(benutzer) === 'obmann') setTimeout(() => obmannStapelVorladen(name), 1500);   // 0.9.35: Stapelwechsel → neuen Stapel vorladen
  $('navi').querySelectorAll('a').forEach((a) => {
    const aktiv = a.classList.contains('aktiv');
    // aktive Taste in den sichtbaren Bereich der Leiste holen
    if (aktiv && $('navi').scrollWidth > $('navi').clientWidth) {
      const n = $('navi'), ziel = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
      n.scrollTo({ left: Math.max(0, ziel), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  });
  naviRaender();
  $('seite').innerHTML = (nurLesendObmann(benutzer) && name !== 'start' && name !== 'termine' && name !== 'profil'
    ? '<section class="karte karte-hinweis"><p class="hinweis">Nur ansehen – Änderungen in der Obmann-Ansicht macht der Obmann.</p></section>' : '')
    + unterLeisteHtml(benutzer, name) + SEITEN[name].zeichnen(benutzer);
  unterLeisteBinden();
  $('seite').dataset.seite = name;
  window.scrollTo(0, 0);
  if (SEITEN[name].laden) SEITEN[name].laden(benutzer);
  storysLaden();   // 0.9.82 (fans.js)
}

window.addEventListener('hashchange', seiteZeichnen);

const ROLLEN_NAME = { spieler: 'Mitglied', trainer: 'Trainer:in', obmann: 'Obmann / Vorstand', vorstand: 'Vorstand (lesen)', kassier: 'Kassier', buffet: 'Buffet-Orga' };

function seiteStart(b) {
  if (istFan(b)) return fanStart(b);   // 0.9.49
  const rollen = ['spieler', 'trainer', 'obmann', 'kassier'].filter((r) => hatRolle(b, r)).concat(!hatRolle(b, 'obmann') && hatRolle(b, 'vorstand') ? ['vorstand'] : [])
    .concat((b.rollen || []).indexOf('buffet') >= 0 ? ['buffet'] : []).map((r) => `<span class="marke">${esc(ROLLEN_NAME[r])}</span>`).join(' ');
  // Trainer:innen/Obmann ohne Mitgliederansicht werden einmal gefragt; nach „Nein“ oder dem Einschalten verschwindet die Karte
  const frage = !hatRolle(b, 'spieler') && (hatRolle(b, 'trainer') || hatRolle(b, 'obmann')) && lesen('usce.mitgliedFrage') !== 'nein';
  const mitErstem = ansicht(b) === 'spieler' && TERMIN_ROLLEN.some((r) => hatRolle(b, r));   // 0.9.85: nächstes Training ganz oben
  return `${STORY_PLATZ}<section class="karte"${mitErstem ? ' id="startErstes"' : ''}>
      <h2 class="hallo">Hallo ${esc(kindVorname(b) || b.vorname || b.name)}</h2>
      ${rollen ? '' : '<p class="hinweis">Keine Rolle hinterlegt</p>'}
      ${mitErstem ? '<div id="startErstesInhalt"><p class="hinweis">Wird geladen …</p></div>' : ''}
    </section>
    <div id="startAufgaben"></div>
    <div id="startVertretung"></div>
    <div id="startNews"></div>
    <div id="startCamp"></div>
    <div id="startLaeuft"></div>
    ${ansicht(b) === 'kassier' ? '<section class="karte" id="startKassa"><h2>Kassa</h2><p class="hinweis">Wird geladen …</p></section>' : '<section class="karte" id="startNaechste"><h2>Nächste Trainings</h2><p class="hinweis">Wird geladen …</p></section>'}
    ${(ansicht(b) === 'trainer' && hatRolle(b, 'trainer')) || ansicht(b) === 'obmann' ? `<section class="karte" id="schnupperKarte"><h2>Schnupperer</h2>
      <p class="hinweis klein">Ein QR-Code je Kader: Wer ihn scannt, ist mit Vor- und Nachnamen als Gast in der App, sieht die nächsten Trainings und sagt zu oder ab. Nach 4 Trainings füllt man die Anmeldung direkt in der App aus.</p>
      <button type="button" class="knopf" id="knopfSchnupper">Anmeldung Schnupperer</button><div id="schnupperInhalt"></div></section>` : ''}
    ${frage ? `<section class="karte karte-hinweis" id="mitgliedFrage"><h2>Mitgliederansicht dazunehmen?</h2>
      <p class="hinweis klein">Damit siehst du die App auch so wie die Mitglieder: Vereins-News, Zu-/Absagen, Mitgliedskarte, Team. Selbst mitspielen (z. B. Hobby Kraiwiesen) geht auch.</p>
      <form id="formSpielerRolle" class="formular knopf-reihe" data-wert="1">
        <button type="submit" class="knopf knopf-klein">Ja, Mitgliederansicht dazunehmen</button>
        <button type="button" class="knopf knopf-leise knopf-klein" id="knopfMitgliedNein">Nein, danke</button>
        <p class="meldung" role="status" aria-live="polite"></p></form></section>` : ''}
    ${ansicht(b) === 'spieler' ? '' : fanKarteHtml(b)}`;   // 0.9.50: Mitglieder haben ihre Fans im Profil
}

// ── News auf der Startseite (Vereins-Veranstaltungen, Infos, Hallensperren, Ferien) ──

const NEWS_ICON = { veranstaltung: '🎉', info: '📣', sperre: '🚫', ferien: '🏖️', prae: '💶', absage: '⚠️', pflicht: '📝', buffet: '🥨', zahlung: '💶', beitrag: '💶', reaktiv: '🔄', live: '🔴', anmeldung: '🆕', inaktiv: '💤', kaderneu: '👋' };
const ABSAGE_GRUENDE = { krank: 'Krank', verletzt: 'Verletzt', schule: 'Schule / Arbeit', urlaub: 'Urlaub / Familie', sonstiges: 'Sonstiges' };

function newsZeit(n) {
  if (n.art === 'ferien') return `${kurzDatum(n.datum)}–${kurzDatum(n.datumBis)}`;
  if (n.art === 'prae') return n.datum ? 'am ' + datumText(n.datum) : '';
  const tag = n.datum ? datumText(n.datum) : '';
  return [tag, n.von ? (n.bis ? `${n.von} – ${n.bis}` : `ab ${n.von}`) : (n.art === 'sperre' ? 'ganzer Tag' : '')].filter(Boolean).join(' · ');
}

function newsEintrag(n, darf) {
  if (n.art === 'insta') return instaHinweis(newsZeit(n));   // 0.9.82
  const ort = [n.ort, n.adresse].filter(Boolean).join(', ');
  const titel = n.termin && SEITEN.termine.sichtbar(benutzer) ? `<a href="#termine/${encodeURIComponent(n.termin)}">${esc(n.titel)}</a>` : n.art === 'prae' ? `<a href="#prae">${esc(n.titel)}</a>`
    : n.art === 'buffet' ? `<a href="#buffet/${encodeURIComponent(n.buffet)}">${esc(n.titel)}</a>` : n.link ? `<a href="${esc(n.link)}">${esc(n.titel)}</a>` : esc(n.titel);
  return `<li class="news-eintrag news-${esc(n.art)}"${n.art === 'pflicht' && n.termin ? ` data-antwort="${esc(n.termin)}"` : ''}>
      <span class="news-icon" aria-hidden="true">${NEWS_ICON[n.art] || '📣'}</span>
      <div><strong>${titel}</strong>
        <span class="news-zeit">${esc(newsZeit(n))}</span>
        ${ort ? `<span class="hinweis klein">📍 ${esc(ort)}</span>` : ''}
        ${n.text ? `<span class="news-text">${n.url ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.text)} ↗</a>` : esc(n.text)}</span>` : ''}
        ${darf && n.fuer && n.fuer !== 'Alle' ? `<span class="hinweis klein">Für: ${esc(n.fuer)}</span>` : ''}
        ${darf && !n.team && (n.art === 'veranstaltung' || n.art === 'info') ? `<span class="knopf-reihe"><button type="button" class="knopf knopf-leise knopf-klein" data-news-bearbeiten="${esc(n.id)}">Bearbeiten</button><button type="button" class="knopf knopf-leise knopf-klein" data-news-loeschen="${esc(n.id)}">Löschen</button></span>` : ''}
      </div></li>`;
}

function newsFormular(n, kaderListe) {
  n = n || { art: 'veranstaltung' };
  const k = (n.fuer && n.fuer !== 'Alle') ? n.fuer.split(',').map((x) => x.trim()) : [];
  return `<form id="formNews" class="formular" data-id="${esc(n.id || '')}">
      <h3>${n.id ? 'Eintrag ändern' : 'Neue News / Veranstaltung'}</h3>
      <label>Art <select name="art"><option value="veranstaltung"${n.art !== 'info' ? ' selected' : ''}>Veranstaltung (kommt in den Kalender)</option><option value="info"${n.art === 'info' ? ' selected' : ''}>Info (nur News)</option></select></label>
      <label>Titel <input name="titel" maxlength="80" required value="${esc(n.titel || '')}"></label>
      <div class="feld-reihe"><label>Datum <input type="date" name="datum" value="${esc(n.datum || '')}"></label>
        <label>Von <input type="time" name="von" value="${esc(n.von || '')}"></label>
        <label>Bis <input type="time" name="bis" value="${esc(n.bis || '')}"></label></div>
      ${n.id ? '' : `<div class="news-serie">${serieFelder('', saisonTage().bis)}</div>`}
      <label>Ort <input name="ort" maxlength="80" value="${esc(n.ort || '')}" placeholder="z. B. Volksschule Eugendorf"></label>
      <label>Adresse <input name="adresse" maxlength="120" value="${esc(n.adresse || '')}" placeholder="z. B. Dorf 5, 5301 Eugendorf"></label>
      <label>Beschreibung <textarea name="text" rows="3" maxlength="600">${esc(n.text || '')}</textarea></label>
      <label class="auswahl"><input type="checkbox" name="alle"${k.length ? '' : ' checked'}> Für alle Mitglieder</label>
      <details class="news-kader"${k.length ? ' open' : ''}><summary>Nur bestimmte Kader</summary>
        <div class="auswahl-gitter">${(kaderListe || []).map((x) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(x)}"${k.indexOf(x) >= 0 ? ' checked' : ''}> ${esc(x)}</label>`).join('')}</div></details>
      <label>Info anzeigen bis <input type="date" name="anzeigenBis" value="${esc(n.anzeigenBis || '')}"></label>
      <p class="hinweis klein">Veranstaltungen erscheinen bei allen (bzw. den gewählten Kadern) in Terminen und Kalender-Abo, Mitglieder können zu- oder absagen. Infos stehen bis „anzeigen bis“ (sonst bis zum Datum) auf der Startseite.</p>
      <div class="knopf-reihe"><button type="submit" class="knopf knopf-klein">Speichern</button><button type="button" class="knopf knopf-leise knopf-klein" id="knopfNewsAbbrechen">Abbrechen</button></div>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
}

let newsDaten = null;

/** 0.9.84: Der Obmann bekommt mit den News die Liste „Zu erledigen“ (aufgaben). Muss zum Vorladen passen. */
function newsAnfrage(a) { return a === 'obmann' ? { ansicht: a, aufgaben: true } : { ansicht: a }; }

const AUFGABEN_ICON = { anfrage: '📅', vertretung: '🙋', leitung: '❓', sperre: '🚫', mailsperre: '📩', prae: '💶', zahlung: '💳', reaktiv: '🔄', trikot: '👕', eltern: '👪', shop: '🛍️' };

/** 0.9.84 (Basti 24.12.): „Zu erledigen“ ganz oben für den Obmann, jede Zeile führt direkt zur Aktion. */
function aufgabenZeichnen(liste) {
  const ziel = $('startAufgaben');
  if (!ziel) return;
  if (!liste) { ziel.innerHTML = ''; return; }
  ziel.innerHTML = `<section class="karte karte-aufgaben"><h2>Zu erledigen</h2>
      ${liste.length ? `<ul class="aufgaben">${liste.map((x) => `<li><a class="aufgabe" href="${esc(x.link)}"><span class="news-icon" aria-hidden="true">${AUFGABEN_ICON[x.art] || '•'}</span>
        <span class="aufgabe-text"><strong>${esc(x.titel)}</strong><span class="hinweis klein">${esc(x.text)}</span></span><span class="aufgabe-pfeil" aria-hidden="true">›</span></a></li>`).join('')}</ul>`
    : '<p class="hinweis">Gerade ist nichts offen.</p>'}</section>`;
}

/** 0.9.84: Anfragen „Vertretung gesucht“ für Trainer:innen, die zu dieser Zeit frei sind. Die erste Zusage gilt. */
function vertretungZeichnen(liste, b) {
  const ziel = $('startVertretung');
  if (!ziel || ziel.querySelector('button:disabled')) return;   // gerade wird gespeichert
  if (!liste || !liste.length) { ziel.innerHTML = ''; return; }
  ziel.innerHTML = `<section class="karte karte-hinweis karte-vertretung"><h2>Vertretung gesucht</h2>${liste.map((t) => `<form class="vt-anfrage" data-id="${esc(t.id)}">
      <strong>${esc(t.training)}</strong><span>${esc(datumText(t.datum))} · ${esc(t.beginn)}–${esc(t.ende)}</span>
      <span class="hinweis klein">${[t.ort, t.haupt ? 'für ' + t.haupt : ''].filter(Boolean).map(esc).join(' · ')}</span>
      ${t.text ? `<span class="vt-text">„${esc(t.text)}“</span>` : ''}
      <button type="submit" class="pb-knopf"><span>Ich übernehme</span></button><p class="meldung" role="status" aria-live="polite"></p></form>`).join('')}
      <p class="hinweis klein">Wer zuerst zusagt, ist eingetragen. Die Stunden kommen in deine Trainerdatei.</p></section>`;
  ziel.querySelectorAll('.vt-anfrage').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await schreibAnfrage(f, 'vertretungZusagen', { id: f.dataset.id });
    if (r.fehler === 'SITZUNG') return;
    if (r.ok || r.fehler === 'STATUS') {   // eingetragen, oder jemand war schneller: Anfrage weg
      kurzMeldung(r.text, !r.ok);
      cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'prae', 'eingaben', 'news-trainer');
      if ($('startVertretung') && benutzer === b) { startLaden.nurDaten = true; startLaden(b); startLaden.nurDaten = false; }
    }
  }));
}

async function newsLaden(b) {
  const ziel = $('startNews');
  if (!ziel) return;
  const a = ansicht(b), darf = a === 'obmann';
  const zeichne = (r) => {
    if (!$('startNews')) return;
    newsDaten = r;
    const w = bereichAktiv(b);
    aufgabenZeichnen(darf && r ? (w && r.aufgabenJe && r.aufgabenJe[w]) || r.aufgaben : null);   // 0.9.123: je Bereich, ältere Server schicken nur alles
    vertretungZeichnen(a === 'trainer' && r ? r.vertretung : null, b);
    const liste = instaNurHinweis((r && r.news) || []).filter((n) => !n.fuer || n.fuer === 'Alle' || nurMixed(n.fuer));
    if (!liste.length && !darf) { ziel.innerHTML = ''; return; }
    ziel.innerHTML = `<section class="karte karte-news"><h2>News</h2>
        ${liste.length ? `<ul class="news-liste">${liste.map((n) => newsEintrag(n, darf)).join('')}</ul>` : '<p class="hinweis">Gerade keine News.</p>'}
        ${darf ? '<div id="newsBearbeiten"><button type="button" class="knopf knopf-klein" id="knopfNewsNeu">+ News / Veranstaltung</button></div>' : ''}
        ${darf ? '<p class="meldung" id="newsMeldung" role="status" aria-live="polite"></p>' : ''}</section>`;
    newsDoppelteAus();        // 0.9.85
    if (!darf) return;
    const kaderListe = (r && r.kaderListe) || (lesenJson(DATEN_PREFIX + 'termine-alle') || {}).kaderListe || [];
    const formOeffnen = (n) => {
      $('newsBearbeiten').innerHTML = newsFormular(n, kaderListe);
      const f = $('formNews');
      $('knopfNewsAbbrechen').addEventListener('click', () => zeichne(newsDaten));
      const reihe = n ? null : serieBinden(f, { tag: () => f.datum.value, max: saisonTage().bis, knopf: f.querySelector('button[type=submit]'), wort: 'Termine', neu: () => reihe.zeigen(), grund: () => '' });   // 0.9.110: nur neue Veranstaltungen, Infos sind keine Termine
      if (reihe) f.addEventListener('change', () => {
        const info = f.art.value === 'info';
        f.querySelector('.news-serie').hidden = info; if (info) f.serie.value = '';
        reihe.zeigen();
      });
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const kader = [...f.querySelectorAll('input[name=kader]:checked')].map((x) => x.value);
        const d = { id: f.dataset.id || undefined, art: f.art.value, titel: f.titel.value.trim(), datum: f.datum.value, von: f.von.value, bis: f.bis.value,
          ort: f.ort.value.trim(), adresse: f.adresse.value.trim(), text: f.text.value.trim(), alle: f.alle.checked || !kader.length, kader, anzeigenBis: f.anzeigenBis.value };
        const s = reihe && reihe.tage();
        if (s) {
          const m = f.querySelector('.meldung'), fehler = s.fehler || (!d.von ? 'Eine Veranstaltung braucht Datum und Beginn.' : '');
          if (fehler) { m.textContent = fehler; m.classList.add('fehler'); return; }
          delete d.id; delete d.datum;
          serieSpeichern(f, 'veranstaltung', d, s.frei, () => setTimeout(() => newsLaden(b), 600)); return;
        }
        schreibAnfrage(f, 'newsSpeichern', d, () => { cacheVerwerfen('termine', 'termine-alle', 'termine-spieler'); setTimeout(() => newsLaden(b), 600); });
      });
    };
    $('knopfNewsNeu').addEventListener('click', () => formOeffnen(null));
    ziel.querySelectorAll('[data-news-bearbeiten]').forEach((k) => k.addEventListener('click', () => {
      formOeffnen(liste.find((n) => n.id === k.dataset.newsBearbeiten));
    }));
    ziel.querySelectorAll('[data-news-loeschen]').forEach((k) => k.addEventListener('click', async () => {
      const n = liste.find((x) => x.id === k.dataset.newsLoeschen);
      if (!n || !window.confirm(`„${n.titel}“ löschen?`)) return;
      k.disabled = true;
      const r = await api('newsLoeschen', { token: lesen(SPEICHER.token), id: n.id });
      if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
      if ($('newsMeldung')) { $('newsMeldung').textContent = r.text || (r.ok ? 'Gelöscht.' : 'Das hat nicht geklappt.'); $('newsMeldung').classList.toggle('fehler', !r.ok); }
      if (r.ok) { cacheVerwerfen('termine', 'termine-alle', 'termine-spieler'); newsLaden(b); } else k.disabled = false;
    }));
  };
  const alt = lesenJson(DATEN_PREFIX + 'news-' + a);
  if (alt) zeichne(alt);
  const r = await api('news', Object.assign({ token: lesen(SPEICHER.token) }, newsAnfrage(a)));
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { if (!alt && darf) zeichne({ news: [] }); return; }
  schreiben(DATEN_PREFIX + 'news-' + a, JSON.stringify(r));
  if ($('newsBearbeiten') && $('formNews')) { newsDaten = r; return; }   // Formular offen: nicht überschreiben
  if (!ziel.isConnected) return;   // 0.9.66: inzwischen eine andere Seite geöffnet
  zeichne(r);
}

// ── Daten laden: zuerst aus dem Gerät, dann frisch vom Server ──

const DATEN_PREFIX = 'usce.daten.';

async function datenLaden(schluessel, aktion, extra, zeichne) {
  const seite = $('seite').dataset.seite;
  const alt = lesen(DATEN_PREFIX + schluessel);
  if (alt) { try { zeichne(JSON.parse(alt), true); } catch (e) { /* kaputt */ } }
  const r = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, extra || {}), 60000);   // 0.9.55: 60 statt 25 s
  if ($('seite').dataset.seite !== seite) return;        // inzwischen weitergeblättert
  if (r.ok) {
    const alter = r.vorratAlter;
    delete r.vorratAlter;
    schreiben(DATEN_PREFIX + schluessel, JSON.stringify(r));
    zeichne(r, false);
    if (alter) {   // 0.9.35: aus dem Vorrat, aber schon etwas älter – die frische Antwort ist unterwegs, danach neu zeichnen
      const neu = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, extra || {}));
      if ($('seite').dataset.seite !== seite || !neu.ok) return;
      delete neu.vorratAlter;
      schreiben(DATEN_PREFIX + schluessel, JSON.stringify(neu));
      zeichne(neu, false);
    }
  } else if (r.fehler === 'SITZUNG') {
    sitzungBeenden(r.text);
  } else if (r.fehler === 'NETZ') {
    offlineAnzeigen(true);
    if (!alt) zeichne(null, false, r.text);
  } else {
    zeichne(null, false, r.text || 'Daten konnten nicht geladen werden.');
  }
}

function fehlerKarte(text) {
  const nochmal = /nochmals versuchen/.test(text) ? `<button type="button" class="pb-knopf" data-nochmal><span>Nochmal versuchen</span></button>` : '';   // 0.9.57
  return `<section class="karte"><p class="meldung fehler">${esc(text)}</p>${nochmal}</section>`;
}

/** Steht gerade eine Fehlerkarte mit „Nochmal versuchen“ da, die Seite neu laden (Knopf, Internet wieder da, App wieder im Vordergrund). */
function nochmalLaden() { if (document.querySelector('#seite [data-nochmal]')) seiteZeichnen(); }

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
const GRUND_MARKE = { kader: 'gewählter Kader', ersatz: 'Vertretung', assistenz: 'Assistenz', verantwortlich: 'Verantwortlich' };

/** Trainer:innen eines Termins: Vertretung hervorgehoben (Haupttrainer:in durchgestrichen), Assistenz hervorgehoben. */
function trainerZeilen(t) {
  const liste = (t.trainer || [{ funktion: 'Haupttrainer:in', name: t.haupt }]).filter((x) => x.name);
  const ist = !!t.gefuehrtVon || (t.assistenz || []).length > 0;
  const teile = liste.map((x) => {
    const vertreten = t.gefuehrtVon && x.name === t.haupt && x.funktion === 'Haupttrainer:in';
    const leitet = !t.gefuehrtVon && x.name === t.haupt && x.funktion === 'Haupttrainer:in' && ist;
    const klasse = vertreten ? 'trainer-vertreten' : leitet ? 'trainer-ist' : ist ? 'trainer-plan' : '';
    const name = vertreten ? `<s>${esc(x.name)}</s>` : esc(x.name);
    return `<span class="leise trainer-zeile ${klasse}"><em>${esc(/verantwortlich/i.test(x.funktion) ? '🔑' : x.funktion)}</em> ${name}</span>`;
  });
  if (t.gefuehrtVon) teile.unshift(`<span class="trainer-zeile trainer-ist"><em>Vertretung</em> ${esc(t.gefuehrtVon)}</span>`);
  if ((t.assistenz || []).length) teile.push(`<span class="trainer-zeile trainer-ist"><em>Assistenz</em> ${t.assistenz.map(esc).join(', ')}</span>`);
  return teile.join('');
}

/** Kurze Funktionsbezeichnung unter dem Kopf (alle Trainer:innen haben einen Schlüssel – nur bei Kraiwiesen-Verantwortlichen 🔑). */
function funktionKurz(f) {
  f = String(f || '');
  return /verantwortlich/i.test(f) ? '🔑' : /^haupt/i.test(f) ? 'Haupt' : /ersatz/i.test(f) ? 'Ersatz' : /^co|2\. trainer/i.test(f) ? 'Co' : f;
}

/** 0.9.18: Trainer:innen im Termin als runde Köpfe mit Spitzname/Vorname und kurzer Funktion, antippbar ins Profil. */
function trainerKoepfeZeile(t) {
  const kp = t.trainerKoepfe || {};
  const kopf = (name, funktion, extra) => {
    const p = kp[name] || { n: (String(name).trim().split(/\s+/).pop() || '?') };
    const init = esc((p.n || '?').charAt(0).toUpperCase());
    const fig = `<figure class="pkopf tkopf${extra ? ' ' + extra : ''}"><span class="ava"${p.k ? ` data-pk="${esc(p.k)}"` : ''}>${p.k && bildSpeicher[p.k] ? `<img src="${esc(bildSpeicher[p.k])}" alt="">` : init}</span>
      <figcaption>${esc(p.n)}${funktion ? `<small class="tk-funktion">${esc(funktion)}</small>` : ''}</figcaption></figure>`;
    return p.k ? `<a class="pkopf-link" href="#person/${esc(p.k)}" aria-label="Profil von ${esc(p.n)}">${fig}</a>` : fig;
  };
  const liste = (t.trainer || [{ funktion: 'Haupttrainer:in', name: t.haupt }]).filter((x) => x.name);
  const teile = [];
  if (t.gefuehrtVon) teile.push(kopf(t.gefuehrtVon, 'Vertretung', 'tkopf-ist'));
  liste.forEach((x) => {
    const vertreten = t.gefuehrtVon && x.name === t.haupt && x.funktion === 'Haupttrainer:in';
    teile.push(kopf(x.name, funktionKurz(x.funktion), vertreten ? 'tkopf-vertreten' : ''));
  });
  (t.assistenz || []).forEach((n) => teile.push(kopf(n, 'Assistenz', 'tkopf-ist')));
  return `<div class="td-zeile td-koepfe"><span class="td-icon" aria-hidden="true">🏐</span><div><strong>Trainer:innen</strong><div class="koepfe">${teile.join('')}</div></div></div>`;
}

// ── 0.9.53 (Basti 22.12.): Wer leitet das Training? Haupttrainer mit „Ersatz“, 2. Trainer, Assistenz zum Hineinziehen ──

let assistentenListe = [], ohneTraining = [];   // 0.9.54: Trainer-Rolle „Assistent“ bzw. keine Trainer-Rolle (z. B. Kassier)
let trainerBilder = {};   // Name → { k, n } für die Auswahl, kommt mit den Terminen

function istTeamTermin(t) {
  const l = t.trainer || [];
  return !t.spielerTraining && !t.typ && !l.some((x) => /verantwortlich/i.test(x.funktion)) && !!(t.haupt || t.gefuehrtVon || l.length);
}

/** Mit wem ist der Termin besetzt? geplant… = laut Trainingsplan, sonst an diesem Tag wirklich. */
function teamStand(t) {
  const von = (re) => (t.trainer || []).filter((x) => x.name && re.test(x.funktion)).map((x) => x.name);
  // 0.9.54 (Basti): 2. Trainer nie voreingestellt – der Plan ist nur ein Hinweis
  return { leitung: t.gefuehrtVon || t.haupt, zweit: t.zweit || '', planZweit: t.zweitGeplant !== undefined ? t.zweitGeplant : von(/^2\. trainer/i)[0] || '', planZweitAlle: t.zweit ? [] : von(/^2\. trainer/i), assistenz: t.assistenz || [], planErsatz: von(/^ersatz/i).flatMap((n) => n.split(/\s*,\s*/)), planAssistenz: von(/^(co|assist)/i) };
}

function trainerKopf(t, name, zusatz, klasse, link) {
  const p = (t.trainerKoepfe || {})[name] || trainerBilder[name] || { n: String(name).trim().split(/\s+/).pop() || '?' };
  const init = esc((p.n || '?').charAt(0).toUpperCase());
  const fig = `<figure class="pkopf tkopf${klasse ? ' ' + klasse : ''}" title="${esc(name)}"><span class="ava"${p.k ? ` data-pk="${esc(p.k)}"` : ''}>${p.k && bildSpeicher[p.k] ? `<img src="${esc(bildSpeicher[p.k])}" alt="">` : init}</span>
      <figcaption>${esc(p.n)}${zusatz ? `<small class="tk-funktion">${esc(zusatz)}</small>` : ''}</figcaption></figure>`;
  return p.k && link !== false ? `<a class="pkopf-link" href="#person/${esc(p.k)}" aria-label="Profil von ${esc(p.n)}">${fig}</a>` : fig;
}

/** Aufklappliste mit Bildern für den Ersatz: antippen wählt aus, der Knopf darunter trägt ein. */
function trainerWahlHtml(t) {
  const s = teamStand(t), belegt = t.belegt || {};
  const rang = (n) => (s.planErsatz.includes(n) ? 0 : n === s.zweit || n === s.planZweit || s.planAssistenz.includes(n) ? 1 : 2);
  const liste = trainerListe.filter((n) => n !== t.haupt && n !== s.leitung).sort((a, b) => rang(a) - rang(b) || a.localeCompare(b, 'de'));
  const info = (n) => (belegt[n] ? `leitet gleichzeitig ${belegt[n]}` : s.planErsatz.includes(n) ? 'als Ersatz eingeplant' : n === s.zweit || n === s.planZweit ? '2. Trainer' : s.planAssistenz.includes(n) ? 'Assistenz' : '');
  return `<form class="tw-liste" data-rolle="ersatz" data-id="${esc(t.id)}" hidden>
      <div class="tw-personen" role="radiogroup" aria-label="Ersatz wählen">${liste.map((n) => `<label class="tw-person"><input type="radio" name="person" value="${esc(n)}">${trainerKopf(t, n, '', '', false)}<span><strong>${esc(n)}</strong>${info(n) ? `<small>${esc(info(n))}</small>` : ''}</span></label>`).join('') || '<p class="hinweis klein">Gerade ist niemand frei.</p>'}</div>
      <p class="hinweis klein">Die Stunden kommen in die Trainerdatei der Vertretung. Bei ${benutzer && t.haupt === benutzer.name ? 'dir' : esc(t.haupt)} fällt nur dieses Training weg (nicht in einem schon übermittelten Monat).</p>
      <button type="submit" class="pb-knopf" disabled>${ikon('haken', 16)}<span>Eintragen</span></button>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
}

// ── 0.9.57 (Basti 22.12.): 2. Trainer und Assistenz wie bei den Zu-/Absagen – antippen oder ziehen, das Bild wandert zwischen Feld (oben) und Auswahl (unten) ──
const ASSISTENZ_MAX = 3;
let kopfWahl = {};   // „Termin|Rolle“ → gewählte Namen, solange noch nicht gespeichert

/** Wer steht für die Rolle zur Wahl? Assistenz: nur die Assistent:innen. 2. Trainer: alle Trainer:innen (Geplante zuerst, Assistent:innen zuletzt). */
function wahlNamen(t, rolle) {
  const s = teamStand(t), alle = trainerListe.filter((n) => n !== s.leitung), abc = (a, b) => a.localeCompare(b, 'de');
  if (rolle === 'zweit') {
    const rang = (n) => (n === s.planZweit ? 0 : assistentenListe.includes(n) ? 2 : 1);
    return alle.filter((n) => !s.assistenz.includes(n) && !(ohneTraining.includes(n) && n !== s.zweit)).sort((a, b) => rang(a) - rang(b) || abc(a, b));
  }
  const rang = (n) => (s.planAssistenz.includes(n) ? 0 : 1), nur = assistentenListe.length ? assistentenListe : trainerListe;
  return s.assistenz.filter((n) => !nur.includes(n)).concat(alle.filter((n) => nur.includes(n) && n !== s.zweit).sort((a, b) => rang(a) - rang(b) || abc(a, b)));
}

function wahlHtml(t, rolle) {
  const s = teamStand(t), zweit = rolle === 'zweit', belegt = t.belegt || {}, plan = zweit ? [s.planZweit] : s.planAssistenz;
  return `<div class="kw" data-rolle="${rolle}">
      <div class="tt-zone kw-drin" data-zone="drin" role="group" aria-label="${zweit ? '2. Trainer' : 'Assistenz'}: ausgewählt"></div>
      <div class="tt-zone kw-frei" data-zone="frei" role="group" aria-label="${zweit ? '2. Trainer wählen' : 'Assistenz wählen'}">${wahlNamen(t, rolle).map((n) => `<button type="button" class="tt-person" data-name="${esc(n)}" aria-pressed="false" aria-label="${esc(n)}">${trainerKopf(t, n, belegt[n] ? 'zeitgleich' : plan.includes(n) ? 'geplant' : '', '', false)}</button>`).join('')}</div>
      <p class="hinweis klein kw-achtung" hidden></p>
      <button type="button" class="pb-knopf kw-speichern" hidden>${ikon('haken', 16)}<span></span></button>
      <p class="hinweis klein">Bild antippen oder gedrückt halten und ins Feld ziehen, zurück genauso.${zweit ? '' : ' Mehrere sind möglich.'} Die Stunden kommen in die jeweilige Trainerdatei.</p></div>`;
}

function trainerTeamHtml(t, mitAktionen) {
  const s = teamStand(t), darf = mitAktionen && trainerListe.length > 0, ersatz = darf && t.kannErsatz, zweit = darf && t.kannZweit, ass = darf && t.kannAssistenz;
  const zeile = (klasse, kopf, inhalt, zu) => `<div class="tt-zeile ${klasse}"${zu ? ' hidden' : ''}><div class="tt-titel">${kopf}</div>${inhalt}</div>`;
  const leitung = (t.gefuehrtVon ? trainerKopf(t, t.gefuehrtVon, 'Ersatz', 'tkopf-ist') + (t.haupt && t.haupt !== t.gefuehrtVon ? trainerKopf(t, t.haupt, '', 'tkopf-vertreten') : '') : t.haupt ? trainerKopf(t, t.haupt) : '<span>–</span>')
    + (t.trainer || []).filter((x) => x.funktion === 'Haupttrainer:in' && x.name && x.name !== t.haupt && x.name !== t.gefuehrtVon).map((x) => trainerKopf(t, x.name)).join('');   // 0.9.125: bei Mixed auch mehrere
  const auf = zweit && zweitOffen === t.id, geplant = !s.assistenz.length ? s.planAssistenz : [];
  const zweitZeile = zweit ? zeile('tt-zweit', '<strong>2. Trainer</strong>', `<div class="tt-frage" hidden><p>${esc(s.zweit)} als 2. Trainer entfernen?</p><div class="knopf-reihe"><button type="button" class="pb-knopf" data-zweit-weg><span>Entfernen</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-zweit-bleibt><span>Behalten</span></button></div></div>${wahlHtml(t, 'zweit')}`, !s.zweit && !auf)
    : s.zweit || s.planZweit ? zeile('tt-zweit', '<strong>2. Trainer</strong>', `<div class="koepfe">${s.zweit ? trainerKopf(t, s.zweit) : (s.planZweitAlle.length ? s.planZweitAlle : [s.planZweit]).map((n) => trainerKopf(t, n, 'geplant')).join('')}</div>`) : '';
  return `<div class="td-zeile td-koepfe tt"><span class="td-icon" aria-hidden="true">🏐</span><div>
    ${zeile('tt-haupt', `<strong>Haupttrainer</strong>${zweit ? `<label class="tt-haken"><input type="checkbox" data-zweit${s.zweit || auf ? ' checked' : ''}> 2. Trainer</label>` : ''}`,
    `<div class="tt-reihe"><div class="koepfe">${leitung}</div>${ersatz ? `<div class="tt-knoepfe"><button type="button" class="pb-knopf pb-knopf-umriss" data-tw="ersatz" aria-expanded="false">Ersatz</button>${t.kannErsatzEntfernen ? '<button type="button" class="pb-knopf pb-knopf-umriss" data-ersatz-weg>Ersatz entfernen</button>' : ''}</div>`
      : darf && t.kannErsatzEntfernen ? '<div class="tt-knoepfe"><button type="button" class="pb-knopf pb-knopf-umriss" data-ersatz-weg>Ersatz entfernen</button></div>' : ''}</div>${ersatz ? trainerWahlHtml(t) : ''}`)}
    ${zweitZeile}
    ${ass ? zeile('tt-assistenz', '<strong>Assistenz</strong>', wahlHtml(t, 'assistenz'))
    : s.assistenz.length || geplant.length || zweit ? zeile('tt-assistenz', '<strong>Assistenz</strong>', `<div class="koepfe">${s.assistenz.map((n) => trainerKopf(t, n)).join('') || geplant.map((n) => trainerKopf(t, n, t.vergangen ? 'geplant' : '')).join('') || '<span>–</span>'}</div>
      ${zweit && !t.vergangen ? '<p class="hinweis klein">Ab Trainingsbeginn trägt hier ein, wer das Training leitet, wer wirklich assistiert hat.</p>' : ''}`) : ''}
    <p class="meldung tt-meldung" role="status" aria-live="polite"></p></div></div>`;
}
let zweitOffen = '';   // Termin, bei dem der Haken „2. Trainer“ gesetzt, aber noch niemand gewählt ist

function trainerTeamBinden(ziel, t) {
  const tt = ziel.querySelector('.tt');
  if (!tt) return;
  const s = teamStand(t), m = tt.querySelector('.tt-meldung');
  // 0.9.55: sofort anzeigen, dahinter speichern (terminSpeichern)
  const ANWENDEN = {
    zweitTrainer: (d) => { t.zweit = d.name; t.trainer = (t.trainer || []).filter((x) => x.funktion !== '2. Trainer:in').concat(d.name ? [{ funktion: '2. Trainer:in', name: d.name }] : []); },
    assistenz: (d) => { t.assistenz = d.namen.slice(); },
    terminErsatz: (d) => { t.gefuehrtVon = t.leitung = d.ersatz; t.assistenz = (t.assistenz || []).filter((n) => n !== d.ersatz); if (t.zweit === d.ersatz) t.zweit = ''; t.kannErsatzEntfernen = true; t.kannAssistenz = false; t.kannVertretung = false; t.vertretungGesucht = null; },
    ersatzEntfernen: () => { t.gefuehrtVon = ''; t.leitung = t.haupt; t.kannErsatzEntfernen = false; t.kannAssistenz = false; }
  };
  const senden = (aktion, daten) => {
    zweitOffen = '';
    if (aktion === 'terminErsatz') kopfWahl = {}; else delete kopfWahl[t.id + '|' + (aktion === 'assistenz' ? 'assistenz' : 'zweit')];
    terminSpeichern(t, 'tt', () => ANWENDEN[aktion](daten), aktion, daten);
  };
  const liste = (rolle, auf) => {
    const f = tt.querySelector(`.tw-liste[data-rolle="${rolle}"]`), k = tt.querySelector(`[data-tw="${rolle}"]`);
    if (f) { f.hidden = !auf; k.setAttribute('aria-expanded', String(auf)); }
  };
  tt.querySelectorAll('[data-tw]').forEach((k) => k.addEventListener('click', () => liste(k.dataset.tw, k.getAttribute('aria-expanded') !== 'true')));
  tt.querySelectorAll('.tw-liste').forEach((f) => {
    const knopf = f.querySelector('button[type=submit]');
    f.addEventListener('change', () => { knopf.disabled = !f.elements.person || !f.elements.person.value; knopf.querySelector('span').textContent = `${f.elements.person.value} eintragen`; });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = f.elements.person.value;
      if (name) senden('terminErsatz', { ersatz: name });
    });
  });
  const weg = tt.querySelector('[data-ersatz-weg]');
  if (weg) weg.addEventListener('click', () => senden('ersatzEntfernen', {}));
  const haken = tt.querySelector('[data-zweit]');
  if (haken) {
    const zeile = tt.querySelector('.tt-zweit'), frage = zeile.querySelector('.tt-frage');
    haken.addEventListener('change', () => {
      if (s.zweit) { frage.hidden = haken.checked; return; }
      zeile.hidden = !haken.checked; zweitOffen = haken.checked ? t.id : ''; delete kopfWahl[t.id + '|zweit']; zeile.querySelector('.kw').dispatchEvent(new Event('neu'));
    });
    frage.querySelector('[data-zweit-weg]').addEventListener('click', () => senden('zweitTrainer', { name: '' }));
    frage.querySelector('[data-zweit-bleibt]').addEventListener('click', () => { haken.checked = true; frage.hidden = true; });
  }
  tt.querySelectorAll('.kw').forEach((kw) => {
    const rolle = kw.dataset.rolle, zweit = rolle === 'zweit', key = t.id + '|' + rolle, max = zweit ? 1 : ASSISTENZ_MAX;
    const ist = zweit ? [s.zweit].filter(Boolean) : s.assistenz, wahl = () => kopfWahl[key] || ist;
    const drin = kw.querySelector('.kw-drin'), frei = kw.querySelector('.kw-frei'), knopf = kw.querySelector('.kw-speichern'), achtung = kw.querySelector('.kw-achtung');
    const personen = [...frei.children];   // feste Reihenfolge der Auswahl
    const vorname = (n) => ((t.trainerKoepfe || {})[n] || trainerBilder[n] || { n: String(n).trim().split(/\s+/).pop() }).n;
    const malen = () => {
      const w = wahl(), neu = w.filter((n) => !ist.includes(n)), weg = ist.filter((n) => !w.includes(n)), belegt = neu.filter((n) => (t.belegt || {})[n]);
      drin.append(...w.map((n) => personen.find((p) => p.dataset.name === n)).filter(Boolean));
      frei.append(...personen.filter((p) => !w.includes(p.dataset.name)));
      personen.forEach((p) => { const n = p.dataset.name; p.setAttribute('aria-pressed', String(w.includes(n))); p.classList.toggle('tt-neu', neu.includes(n)); });
      knopf.hidden = !neu.length && !weg.length;
      knopf.querySelector('span').textContent = neu.length ? `${w.map(vorname).join(' + ')} eintragen` : `${weg.map(vorname).join(' + ')} entfernen`;
      achtung.hidden = !belegt.length;
      achtung.textContent = belegt.map((n) => `Achtung: ${vorname(n)} leitet zur selben Zeit ${t.belegt[n]}.`).join(' ');
    };
    const wechseln = (el) => {
      const n = el.dataset.name, w = wahl(), rest = w.filter((x) => x !== n);
      kopfWahl[key] = w.includes(n) ? rest : zweit ? [n] : rest.concat(n).slice(-max);
      m.textContent = ''; wandern(personen, malen);
    };
    kw.addEventListener('neu', malen);
    knopf.addEventListener('click', () => (zweit ? senden('zweitTrainer', { name: wahl()[0] || '' }) : senden('assistenz', { namen: wahl() })));
    personen.forEach((p) => p.addEventListener('click', () => wechseln(p)));
    koepfeZiehen([drin, frei], personen.map((el) => ({ el, von: () => el.parentNode.dataset.zone })), wechseln);
    malen();
  });
}

/** Bilder, die durch aendern() ihren Platz wechseln, sichtbar dorthin gleiten lassen. */
function wandern(els, aendern) {
  const vorher = els.map((e) => e.getBoundingClientRect());
  aendern();
  if (!els[0] || !els[0].animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  els.forEach((e, i) => {
    const r = e.getBoundingClientRect(), dx = vorher[i].left - r.left, dy = vorher[i].top - r.top;
    if (dx || dy) e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  });
}

function zusagenZeile(t) {
  const z = t.zusagen;
  if (!z || (!z.zu.length && !z.ab.length)) return '';
  return `<details class="zusagen"><summary><span class="zu">✓ ${z.zu.length}</span> <span class="ab">✗ ${z.ab.length}</span></summary>
      ${z.zu.length ? `<p class="klein"><strong>Zugesagt:</strong> ${z.zu.map(esc).join(', ')}</p>` : ''}
      ${z.ab.length ? `<p class="klein"><strong>Abgesagt:</strong> ${(z.abText || z.ab).map(esc).join(', ')}</p>` : ''}</details>`;
}

function terminZeile(t, mitAktionen) {
  const aus = t.status === 'entfällt' || t.status === 'abgesagt';
  const markeText = t.grundAnzeige === 'co' ? t.meineFunktion : GRUND_MARKE[t.grundAnzeige];
  const marke = markeText && t.grundAnzeige !== 'haupt' ? `<span class="marke marke-klein">${esc(markeText)}</span>` : '';
  const erledigt = t.typ === 'turnier' && t.absolviert ? '<span class="marke marke-klein antwort-zu">absolviert</span>' : '';
  const antwort = t.meineAntwort ? `<span class="marke marke-klein antwort-${t.meineAntwort}">${t.meineAntwort === 'zu' ? 'zugesagt' : 'abgesagt'}</span>` : '';
  return `<li class="termin${aus ? ' termin-aus' : ''}${t.meins === false ? ' termin-fremd' : ''}">
      <div class="termin-zeit">${t.beginn ? `${esc(t.beginn)}${ohneEnde(t) ? '' : `<span>${esc(t.ende)}</span>`}` : '🏐<span>ganzer Tag</span>'}</div>
      <div class="termin-text">
        <strong>${esc(t.training)}</strong>${marke}${antwort}${erledigt}
        <span>${[t.ort, t.kader && t.kader !== t.training ? t.kader : '']   /* Halle steckt schon im Ort (Basti 14.12.) */.filter(Boolean).map(esc).join(' · ')}</span>
        ${trainerZeilen(t)}
        ${t.grund ? `<span class="${aus ? 'grund' : 'hinweis-text'}">${esc(t.grund)}</span>` : ''}
        ${t.hinweis ? `<span class="hinweis-text">${esc(t.hinweis)}</span>` : ''}
        ${zusagenZeile(t)}
      </div>
      ${t.status !== 'geplant' ? `<span class="status status-${STATUS_KLASSE[t.status] || 'warn'}">${esc(t.status)}</span>` : ''}
      ${mitAktionen && zusageMoeglich(t) ? zusageLeiste(t) : ''}${mitAktionen ? terminAktionen(t) : ''}
    </li>`;
}

function termineListe(r, mitAktionen, liste, leer) {
  liste = liste || r.termine;
  if (!liste.length) return `<p class="hinweis">${leer || 'Keine Trainings in diesem Zeitraum.'}</p>`;
  const tage = {};
  liste.forEach((t) => { (tage[t.datum] = tage[t.datum] || []).push(t); });
  return Object.keys(tage).map((d) => `<h3 class="tag">${esc(datumText(d))}</h3>
      <ul class="termine">${tage[d].map((t) => terminZeile(t, mitAktionen)).join('')}</ul>`).join('');
}

/** Liste aller aktiven Trainer:innen (für Vertretung und Assistenz), kommt mit den Terminen. */
let trainerListe = [];

/** 0.9.14: Frist, Ampel (Spätmeldungen) und Teilnehmergrenzen über den Zu-/Absage-Knöpfen. */
function regelZeile(t) {
  const teile = [];
  if (t.fristText) teile.push(t.nachFrist ? `Anmeldefrist vorbei (${esc(t.fristText)})` : `Anmelden bis ${esc(t.fristText)}`);
  if (t.regel) teile.push(`${t.regel.zu} zugesagt · mind. ${t.regel.min}${t.regel.max ? ` · höchstens ${t.regel.max}` : ''}`);
  if (!teile.length) return '';
  const a = t.ampel;
  const punkte = a && a.limit ? `<span class="ampel ampel-${a.farbe}" title="Spätmeldungen in diesem Semester: ${a.benutzt} von ${a.limit}">${Array.from({ length: a.limit }, (_, i) => `<i class="${i < a.benutzt ? 'voll' : ''}"></i>`).join('')}</span>` : '';
  let hinweis = '';
  if (t.spaetGesperrt) hinweis = '<p class="hinweis klein warn-text">Deine Spätmeldungen für dieses Semester sind aufgebraucht – nach der Frist ist keine Zusage mehr möglich. Absagen geht immer.</p>';
  else if (t.nachFrist && t.meineAntwort !== 'zu' && a) hinweis = `<p class="hinweis klein">Eine Zusage jetzt zählt als Spätmeldung (${a.benutzt} von ${a.limit} genutzt).</p>`;
  else if (t.voll && t.meineAntwort !== 'zu') hinweis = '<p class="hinweis klein warn-text">Das Training ist voll.</p>';
  return `<p class="regel-zeile hinweis klein">${teile.join(' · ')} ${punkte}</p>${hinweis}`;
}

/** Späte Absage (Basti 24.12.): Wer angemeldet war, braucht ab t.grundAb (12 h vor dem Training) einen Grund. Auch der Server prüft das. */
function spaeteAbsage(t) { return !!t.grundAb && Date.now() >= t.grundAb && (t.meineAntwort === 'zu' || (t.meineAntwort === 'ab' && !!t.meinGrund)); }

/** Aktionen je Termin (die eigene Zu-/Absage steht in zusage.js): Training trotzdem, Absagen, Vertretung, Assistenz, Zurücknehmen. */
function terminAktionen(t) {
  const teile = [];
  if (t.kannTrotzdem || t.trotzdemGesetzt) {
    teile.push(`<form class="trotzdem" data-id="${esc(t.id)}" data-wert="${t.kannTrotzdem ? '1' : ''}">
        <button type="submit" class="knopf ${t.kannTrotzdem ? '' : 'knopf-leise '}knopf-klein">${t.kannTrotzdem ? 'Findet trotzdem statt' : 'Doch nicht – fällt aus'}</button>
        <p class="hinweis klein">Deine Entscheidung: setzt bzw. entfernt den Haken „Training trotzdem“ in deiner Trainerdatei.</p>
        <p class="meldung" role="status" aria-live="polite"></p></form>`);
  }
  const team = istTeamTermin(t);   // 0.9.53: Ersatz, 2. Trainer und Assistenz stehen dann oben beim Haupttrainer
  if (!team && t.kannErsatz && trainerListe.length) {
    const optionen = trainerListe.filter((n) => n !== t.haupt)
      .map((n) => `<option${n === t.gefuehrtVon ? ' selected' : ''}>${esc(n)}</option>`).join('');
    const selbst = benutzer && t.haupt === benutzer.name;
    teile.push(`<details class="aktion aktion-neutral"><summary>${t.gefuehrtVon ? 'Haupttrainer:in an diesem Tag ändern' : 'Haupttrainer:in an diesem Tag ändern (Vertretung)'}</summary>
        <form class="ersatz" data-id="${esc(t.id)}">
          <label>${t.vergangen ? 'Wer hat das Training geleitet?' : 'Wer übernimmt?'}<select name="ersatz" required><option value="">– bitte wählen –</option>${optionen}</select></label>
          <p class="hinweis klein">${selbst ? 'Du wirst' : esc(t.haupt) + ' wird'} durchgestrichen, die Vertretung hervorgehoben. Die Stunden kommen in deren Trainerdatei, bei ${selbst ? 'dir' : esc(t.haupt)} fällt nur dieses Training weg (nicht in einem schon übermittelten Monat).</p>
          <button type="submit" class="knopf knopf-klein">Vertretung eintragen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form></details>`);
  }
  if (!team && t.kannErsatzEntfernen) {
    teile.push(`<form class="ersatz-weg" data-id="${esc(t.id)}"><button type="submit" class="knopf knopf-leise knopf-klein">Vertretung entfernen</button>
        <p class="meldung" role="status" aria-live="polite"></p></form>`);
  }
  if (t.vertretungGesucht || t.kannVertretung) {   // 0.9.84
    const selbst = benutzer && t.haupt === benutzer.name;
    teile.push(t.vertretungGesucht ? `<form class="vertretung-aus vt-laeuft" data-id="${esc(t.id)}"><p><strong>🙋 Vertretung gesucht</strong>${t.vertretungGesucht.text ? ` · „${esc(t.vertretungGesucht.text)}“` : ''}</p>
        <p class="hinweis klein">Wer zuerst zusagt, wird automatisch eingetragen. Bis dahin bleibt das Training bei ${selbst ? 'dir' : esc(t.haupt || 'niemandem')}.</p>
        ${t.kannVertretung ? '<button type="submit" class="knopf knopf-leise knopf-klein">Suche beenden</button>' : ''}<p class="meldung" role="status" aria-live="polite"></p></form>`
      : `<details class="aktion aktion-neutral"><summary>${selbst ? 'Ich kann nicht: Vertretung suchen' : 'Vertretung suchen'}</summary>
        <form class="vertretung" data-id="${esc(t.id)}">
          <label>Nachricht (optional)<input type="text" name="text" maxlength="160" placeholder="z. B. Trainingsplan schicke ich dir"></label>
          <p class="hinweis klein">Alle Trainer:innen, die zu dieser Zeit frei sind, bekommen eine Benachrichtigung. Die erste Zusage wird eingetragen, samt Stunden.</p>
          <button type="submit" class="knopf knopf-klein">Trainer:innen fragen</button>
          <p class="meldung" role="status" aria-live="polite"></p></form></details>`);
  }
  if (t.kannAbsagen) {
    const mitStunden = !t.spielerTraining;
    // 0.9.8: nicht mit der eigenen Absage (Zu-/Absage) verwechseln – hier fällt das Training für alle aus
    teile.push(`<details class="aktion"><summary>${t.spielerTraining ? 'Training für alle absagen (Schlüssel)' : t.kannZusagen ? 'Training für alle absagen' : 'Training absagen'}</summary>
        <form class="absage" data-id="${esc(t.id)}">
          <label>Grund<input type="text" name="grund" maxlength="120" required placeholder="z. B. krank, Halle belegt"></label>
          ${mitStunden ? `<p class="hinweis klein">Das Training fällt auch in den Trainerdateien aus. Andere Gruppen an diesem Tag zählen weiter.</p>` : ''}
          <button type="submit" class="knopf knopf-warn">Training absagen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form></details>`);
  }
  if (!team && t.kannAssistenz && trainerListe.length) {
    const boxen = trainerListe.filter((n) => n !== (t.gefuehrtVon || t.haupt))
      .map((n) => `<label class="auswahl"><input type="checkbox" name="assistenz" value="${esc(n)}"${(t.assistenz || []).indexOf(n) >= 0 ? ' checked' : ''}> ${esc(n)}</label>`).join('');
    teile.push(`<details class="aktion aktion-neutral"${(t.assistenz || []).length ? '' : ' open'}><summary>Wer hat assistiert? ${(t.assistenz || []).length ? '(' + t.assistenz.length + ')' : ''}</summary>
        <form class="assistenz assistenz-grenze" data-id="${esc(t.id)}">
          <div class="auswahl-gitter">${boxen}</div>
          <p class="hinweis klein">Höchstens 2. Damit wird die Einheit für deren PRAE freigeschaltet (Stunden in ihrer Trainerdatei).</p>
          <button type="submit" class="knopf knopf-klein">Speichern</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form></details>`);
  }
  if (t.kannAbsolviert) {
    const boxen = trainerListe.filter((n) => n !== benutzer.name)
      .map((n) => `<label class="auswahl"><input type="checkbox" name="assistenz" value="${esc(n)}"${(t.assistenz || []).indexOf(n) >= 0 ? ' checked' : ''}> ${esc(n)}</label>`).join('');
    teile.push(`<details class="aktion aktion-neutral"${t.absolviert ? '' : ' open'}><summary>${t.absolviert ? 'Turnier bestätigt – ändern' : 'Turnier absolviert?'}</summary>
        <form class="turnier assistenz-grenze" data-id="${esc(t.id)}">
          <label class="auswahl auswahl-gross"><input type="checkbox" name="absolviert"${t.absolviert ? ' checked' : ''}> Ich habe das Turnier betreut (Turniertag in meine PRAE)</label>
          <p class="hinweis klein">Assistenz (höchstens 2) bekommt den Turniertag ebenfalls:</p>
          <div class="auswahl-gitter">${boxen}</div>
          <button type="submit" class="knopf knopf-klein">Speichern</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form></details>`);
  }
  if (t.kannDurchfuehren) {   // 0.9.32
    teile.push(`<form class="durchgefuehrt" data-id="${esc(t.id)}"><button type="submit" class="knopf knopf-klein">✓ Hat doch stattgefunden</button>
        <p class="hinweis klein">Stellt den Termin rückwirkend auf durchgeführt – auch ohne Anmeldungen. ${t.spielerTraining ? '' : 'Ein Ausfall-Vermerk in der Stundenliste der Haupttrainer:in wird entfernt (nicht in übermittelten Monaten).'}</p>
        <p class="meldung" role="status" aria-live="polite"></p></form>`);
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

// ── 0.9.55 (Basti 22.12.): Änderungen sofort zeigen, im Hintergrund speichern ──

/** Kurze Meldung unten am Bildschirm – für Antworten, die erst kommen, wenn man schon weitergeblättert hat. Antippen schließt sie. */
function kurzMeldung(text, fehler) {
  document.querySelectorAll('.kurz-meldung').forEach((x) => x.remove());
  const m = document.createElement('button');
  m.type = 'button'; m.className = 'kurz-meldung' + (fehler ? ' fehler' : ''); m.setAttribute('role', fehler ? 'alert' : 'status'); m.textContent = text;
  m.addEventListener('click', () => m.remove());
  document.body.appendChild(m);
  setTimeout(() => m.remove(), fehler || text.length > 90 ? 12000 : 5000);
}

/** 0.9.90: Meldung mit „Rückgängig“ (8 Sekunden). */
function meldungRueckgaengig(text, tun) {
  document.querySelectorAll('.kurz-meldung').forEach((x) => x.remove());
  const m = document.createElement('div');
  m.className = 'kurz-meldung kurz-mit-knopf'; m.setAttribute('role', 'status');
  m.innerHTML = `<span>${esc(text)}</span><button type="button">Rückgängig</button>`;
  m.querySelector('button').addEventListener('click', () => { m.remove(); tun(); });
  document.body.appendChild(m);
  setTimeout(() => m.remove(), 8000);
}

function cacheVerwerfen(...schluessel) { schluessel.forEach((k) => ['', '-voll'].forEach((z) => schreiben(DATEN_PREFIX + k + z, null))); }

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

/** Auswahl für die Spieler-Ansicht: in welchen Gruppen ich spiele. Gespeichert im Tab App-Benutzer (Spalte „Spielt in“). */
function spielerAuswahlKarte(r) {
  const gewaehlt = (r.auswahl && r.auswahl.spielt) || [];
  const boxen = (r.kaderListe || []).map((k) => `<label class="auswahl"><input type="checkbox" name="spielt" value="${esc(k)}"${gewaehlt.indexOf(k) >= 0 ? ' checked' : ''}> ${esc(k)}</label>`).join('');
  return `<section class="karte"><details id="auswahlDetails"${gewaehlt.length ? '' : ' open'}>
      <summary>Wo ich spiele${gewaehlt.length ? ' · ' + gewaehlt.map(esc).join(', ') : ''}</summary>
      <div class="auswahl-gitter">${boxen || '<span class="hinweis">Keine Gruppen gefunden.</span>'}</div>
      <button type="button" class="knopf" id="auswahlSpeichern">Speichern</button>
      <p class="meldung" id="auswahlMeldung" role="status" aria-live="polite"></p>
    </details></section>`;
}

/** Abfrage-Parameter der Termine je Ansicht. */
/**
 * 0.9.70/0.9.71 (Basti 23.12.): Zeitstrahl über der Terminliste. „Heute“ ist ein Regler: Ziehen schiebt die Liste mit, ganz oben steht der Termin,
 * der dem Regler am nächsten ist; umgekehrt läuft der Regler beim Rollen mit. Geladen sind zuerst 14 Tage zurück und 70 voraus, die ganze
 * Saison kommt beim ersten Ziehen oder über die Knöpfe an den Enden. Alles gilt nur, bis die App neu startet.
 */
let terminVoll = false;       // ganze Saison laden (1.9.–31.8.)
let vergangenesDa = false;    // Termine vor heute in der Liste zeigen
let reglerZug = '';           // Tag unter dem Finger, solange gezogen wird
let reglerZiel = '';          // dorthin springen, sobald die ganze Saison da ist
let reglerHalt = null;        // Rollposition nach einem Sprung: Der Regler bleibt stehen, bis jemand selbst rollt
try { localStorage.removeItem('usce.termineSaison'); Object.keys(localStorage).filter((k) => /^usce\.daten\.termine.*-(saison|ende|voll)$/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* privat */ }   // große Listen vom letzten Mal
const saisonTage = () => { const h = new Date(), j = h.getMonth() >= 8 ? h.getFullYear() : h.getFullYear() - 1; return { von: j + '-09-01', bis: (j + 1) + '-08-31' }; };
const saisonTagKurz = (iso) => `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}.${iso.slice(2, 4)}`;
const tagZahl = (iso) => Math.round(new Date(iso + 'T12:00:00').getTime() / 864e5);
const saisonStelle = (iso) => { const { von, bis } = saisonTage(); return Math.min(100, Math.max(0, (tagZahl(iso) - tagZahl(von)) / (tagZahl(bis) - tagZahl(von)) * 100)); };

function zeitstrahl() {
  const { von, bis } = saisonTage(), j = Number(von.slice(0, 4)), hier = saisonStelle(isoVon(new Date())).toFixed(2);
  const monate = Array.from({ length: 12 }, (_, i) => { const m = (8 + i) % 12; return { n: 'SONDJFMAMJJA'[i], p: saisonStelle(`${m >= 8 ? j : j + 1}-${String(m + 1).padStart(2, '0')}-01`) }; });
  return `<div class="zeitstrahl" id="zeitstrahl" role="group" aria-label="Zeitstrahl der Saison" data-eigenes-wischen>
      <button type="button" class="knopf-mini zs-ende" data-anfang aria-label="Zum Anfang der Saison: ${saisonTagKurz(von)}">${saisonTagKurz(von)}</button>
      <div class="zs-mitte" style="--heute:${hier}%;--regler:${hier}%">
        <button type="button" class="heute-knopf zs-regler" data-heute role="slider" aria-label="Zeitpunkt in der Liste, antippen für heute" aria-valuemin="0" aria-valuemax="364" aria-valuenow="0" aria-valuetext="Heute">Heute</button><i class="zs-pfeil" aria-hidden="true"></i>
        <div class="zs-linie" aria-hidden="true">${monate.map((m) => `<span style="left:${m.p.toFixed(2)}%"><b>${m.n}</b></span>`).join('')}<i class="zs-jetzt"></i></div>
      </div>
      <button type="button" class="knopf-mini zs-ende" data-ende aria-label="Zum Ende der Saison: ${saisonTagKurz(bis)}">${saisonTagKurz(bis)}</button>
    </div>`;
}

/** Unterkante der festen Kopfzeile samt Ansichts-Knöpfen; dort bleibt der Zeitstrahl beim Rollen stehen. */
function kopfUnten() {
  return Math.max(...Array.from(document.querySelectorAll('.kopf, .kopf > .ansicht-leiste:not([hidden])')).map((x) => x.getBoundingClientRect().bottom), 0);
}
/**
 * 0.9.105 (Ladezeiten): Beim Öffnen legt der Browser nur die sichtbaren Tage aus, den Rest kurz danach (Klasse „rasch“, style.css).
 * Nur wenn die Liste oben beginnt; vor jedem Sprung wird erst alles ausgelegt, damit die Höhen stimmen.
 */
function listeFertig() { const l = $('termineListe'); if (l && l.classList.contains('rasch')) l.classList.remove('rasch'); }
const listenTage = () => Array.from(document.querySelectorAll('#termineListe .tk-tag'));
/** Tag in der Liste, der iso am nächsten liegt (bei Gleichstand der spätere). Heute = der nächste Termin ab heute. */
function naechsterTag(iso) {
  listeFertig();
  if (iso === isoVon(new Date()) && $('heuteAnker')) return $('heuteAnker');
  const z = tagZahl(iso);
  return listenTage().reduce((x, el) => (!x || Math.abs(tagZahl(el.dataset.tag) - z) <= Math.abs(tagZahl(x.dataset.tag) - z) ? el : x), null);
}
function reglerStellen(iso, stelle) {
  const m = document.querySelector('.zs-mitte'), k = m && m.querySelector('.zs-regler');
  if (!m) return;
  const heute = iso === isoVon(new Date()), { von } = saisonTage(), text = heute ? 'Heute' : `${Number(iso.slice(8))}.${Number(iso.slice(5, 7))}.`;
  m.style.setProperty('--regler', (stelle == null ? saisonStelle(iso) : stelle).toFixed(2) + '%');
  if (k.textContent !== text) k.textContent = text;
  k.classList.toggle('laedt', !!vollLaden.laeuft);
  k.setAttribute('aria-valuenow', Math.max(0, tagZahl(iso) - tagZahl(von))); k.setAttribute('aria-valuetext', heute ? 'Heute' : datumText(iso));
}
/** Liste so rollen, dass der nächste Termin zu iso direkt unter dem Zeitstrahl steht. → dieser Tag */
function zumTag(iso, sanft) {
  const el = naechsterTag(iso), zs = $('zeitstrahl');
  if (!el || !zs) return '';
  const oben = Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - kopfUnten() - zs.offsetHeight - 8));
  window.scrollTo({ top: oben, behavior: sanft ? 'smooth' : 'auto' });
  reglerHalt = sanft ? null : window.scrollY;
  return el.id === 'heuteAnker' && iso === isoVon(new Date()) ? iso : el.dataset.tag;
}
/**
 * 0.9.72: Beim Ziehen bleibt die Seite stehen. Dutzende große Sprünge je Sekunde zeichnet das iPhone nicht sauber, die Liste flackerte dann über
 * die Kopfzeile. Stattdessen liegt unter dem Zeitstrahl ein Ausschnitt mit Kopien der Termine, genau so, wie die Seite nach dem Sprung aussieht.
 * Erst beim Loslassen springt die Seite einmal. → oberster Tag
 */
function schauZeigen(iso) {
  const zs = $('zeitstrahl'), liste = $('termineListe'), el = naechsterTag(iso);
  if (!zs || !liste || !el) return '';
  let s = zs.querySelector('.zs-schau');
  if (!s) {
    s = document.createElement('div'); s.className = 'zs-schau'; s.inert = true; s.setAttribute('aria-hidden', 'true'); zs.append(s);
    s.style.height = Math.max(0, Math.round($('navi').getBoundingClientRect().top - zs.getBoundingClientRect().bottom)) + 'px';
  }
  if (!s.teile || s.erstes !== liste.firstElementChild) {   // nur neu messen, wenn die Liste neu gezeichnet wurde
    const y = window.scrollY, links = s.getBoundingClientRect().left;
    s.erstes = liste.firstElementChild;
    s.ende = document.documentElement.scrollHeight - window.innerHeight;   // weiter unten kann die Seite nicht stehen
    s.teile = Array.from(liste.querySelectorAll(':scope > :not(#vergangenes), #vergangenes > :not(.vergangen-leiste)')).map((x) => { const r = x.getBoundingClientRect(); return { x, oben: r.top + y, unten: r.bottom + y, links: r.left - links, breit: r.width }; });
  }
  const rand = kopfUnten() + zs.offsetHeight, tag = s.teile.find((t) => t.x === el);
  const oben = Math.min(Math.max(0, Math.round(tag.oben - rand - 8)), Math.max(0, s.ende)) + rand, unten = oben + s.offsetHeight;
  if (s.oben !== oben || s.von !== el) {
    s.oben = oben; s.von = el;
    s.replaceChildren(...s.teile.filter((t) => t.unten > oben && t.oben < unten).map((t) => {
      const k = t.x.cloneNode(true); k.removeAttribute('id');
      k.style.cssText = `position:absolute;margin:0;top:${t.oben - oben}px;left:${t.links}px;width:${t.breit}px`;
      return k;
    }));
  }
  return el.id === 'heuteAnker' && iso === isoVon(new Date()) ? iso : el.dataset.tag;
}
/** Nach dem Loslassen: Der Ausschnitt deckt den einen Sprung der Seite noch kurz ab. */
function schauWeg() { const s = document.querySelector('.zs-schau'); if (s) setTimeout(() => s.remove(), 120); }

/** Beim Rollen: Regler auf den obersten sichtbaren Termin. */
function reglerNachRollen() {
  const zs = $('zeitstrahl');
  if (!zs || reglerZug || (reglerHalt != null && Math.abs(window.scrollY - reglerHalt) < 3)) return;
  reglerHalt = null;
  const unten = zs.getBoundingClientRect().bottom + 2, el = listenTage().find((x) => x.getBoundingClientRect().bottom > unten);
  if (el) reglerStellen(el.id === 'heuteAnker' ? isoVon(new Date()) : el.dataset.tag);
}
window.addEventListener('scroll', () => { if (!reglerNachRollen.uhr) reglerNachRollen.uhr = requestAnimationFrame(() => { reglerNachRollen.uhr = 0; reglerNachRollen(); }); }, { passive: true });
['touchmove', 'wheel'].forEach((e) => window.addEventListener(e, () => { if (!reglerZug) reglerZiel = ''; }, { passive: true }));   // wer selbst rollt, wird nicht mehr versetzt

function listeNeu() { if ($('termineListe') && letzteTermine && letzteTermine.listeHtml) $('termineListe').innerHTML = letzteTermine.listeHtml(); }
function vergangenesZeigen() { if (!vergangenesDa) { vergangenesDa = true; listeNeu(); } }

/** Ganze Saison leise nachladen; danach steht die Liste beim gewünschten Tag. */
async function vollLaden() {
  if (terminVoll) return;
  terminVoll = true; vollLaden.laeuft = true;
  const b = benutzer, { schluessel, daten } = termineAnfrage(b);
  const r = await api('termine', Object.assign({ token: lesen(SPEICHER.token) }, daten), 60000);
  vollLaden.laeuft = false;
  if (benutzer !== b || termineAnfrage(b).schluessel !== schluessel) { terminVoll = false; return; }
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { terminVoll = false; reglerZiel = ''; kurzMeldung(r.text || 'Die ganze Saison konnte nicht geladen werden.', true); reglerNachRollen(); return; }
  delete r.vorratAlter;
  schreiben(DATEN_PREFIX + schluessel, JSON.stringify(r));
  if (termineUnterwegs || !letzteTermine) return;   // danach lädt termineStill die Saison ohnehin frisch
  letzteTermine.r = r; letzteTermine.ausGeraet = false; letzteTermine.schluessel = schluessel;
  if ($('seite').dataset.seite !== 'termine') return;
  if (reglerZug) { listeNeu(); reglerStellen(schauZeigen(reglerZug) || reglerZug, saisonStelle(reglerZug)); return; }
  const ziel = reglerZiel; reglerZiel = '';
  termineZeichnenWennFrei();
  if (ziel && !seitenZusatz && terminSicht() === 'liste') reglerStellen(zumTag(ziel) || ziel, saisonStelle(ziel));
}
function springeZu(iso) {
  if (iso < isoVon(new Date())) vergangenesZeigen();
  if (!terminVoll || vollLaden.laeuft) { reglerZiel = iso; vollLaden(); }
  reglerStellen(zumTag(iso) || iso, saisonStelle(iso));
}

// Kein Text markieren, auch nicht durch langes Halten oder „Alles auswählen“ (Regel oben in style.css); Eingabefelder bleiben frei
document.addEventListener('selectstart', (e) => { const z = e.target && (e.target.nodeType === 1 ? e.target : e.target.parentElement); if (!z || !z.closest('input, textarea, [contenteditable="true"]')) e.preventDefault(); });
['dragstart', 'selectstart', 'contextmenu'].forEach((t) => document.addEventListener(t, (e) => { if (document.querySelector('.zs-mitte.zieht')) e.preventDefault(); }));   // sonst greift der Browser den Termin unter dem Zeiger
function reglerBinden(zs) {
  const m = zs.querySelector('.zs-mitte'), k = zs.querySelector('.zs-regler'), heute = isoVon(new Date()), { von, bis } = saisonTage();
  let start = null, gezogen = false, bild = 0;
  const tagBei = (x) => {
    const l = m.querySelector('.zs-linie').getBoundingClientRect(), p = Math.min(1, Math.max(0, (x - l.left) / l.width));
    if (Math.abs(p * l.width - saisonStelle(heute) / 100 * l.width) <= 5) return heute;   // rastet bei heute ein
    const d = new Date(von + 'T12:00:00'); d.setDate(d.getDate() + Math.round(p * (tagZahl(bis) - tagZahl(von)))); return isoVon(d);
  };
  const folgen = () => {
    bild = 0; if (!reglerZug) return;
    if (reglerZug < heute) vergangenesZeigen();
    const da = schauZeigen(reglerZug), r = letzteTermine.r, geladen = reglerZug >= (r.rueckblickAb || r.von) && reglerZug <= r.bis;
    reglerStellen(geladen && da ? da : reglerZug, saisonStelle(reglerZug));
  };
  zs.addEventListener('selectstart', (e) => e.preventDefault());
  zs.addEventListener('contextmenu', (e) => e.preventDefault());
  m.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  m.addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary) return; document.body.classList.add('navi-druck'); start = { x: e.clientX, id: e.pointerId, dx: e.target === k ? e.clientX - (k.getBoundingClientRect().left + k.offsetWidth / 2) : 0 }; gezogen = false; });
  m.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    if (!gezogen) {
      if (Math.abs(e.clientX - start.x) < 4) return;
      gezogen = true; reglerZiel = ''; m.classList.add('zieht'); const sel = getSelection(); if (sel) sel.removeAllRanges();
      const alt = zs.querySelector('.zs-schau'); if (alt) alt.remove();
      if (zs.getBoundingClientRect().top > kopfUnten() + 2) zumTag(heute);   // einmal: Zeitstrahl unter die Kopfzeile
      try { m.setPointerCapture(start.id); } catch (x) { /* egal */ }
      vollLaden();
    }
    reglerZug = tagBei(e.clientX - start.dx);
    if (!bild) bild = requestAnimationFrame(folgen);
  });
  const ende = (e) => {
    if (!start || e.pointerId !== start.id) return;
    start = null; document.body.classList.remove('navi-druck'); if (!gezogen) return;
    if (bild) { cancelAnimationFrame(bild); folgen(); }
    const iso = reglerZug; zumTag(iso); schauWeg(); reglerZug = ''; m.classList.remove('zieht');
    if (vollLaden.laeuft) reglerZiel = iso;
    setTimeout(() => { gezogen = false; }, 0);   // der Klick nach dem Loslassen zählt nicht
  };
  m.addEventListener('pointerup', ende); m.addEventListener('pointercancel', ende);
  m.addEventListener('click', (e) => { if (gezogen) { e.stopPropagation(); e.preventDefault(); return; } if (!e.target.closest('.zs-regler')) springeZu(tagBei(e.clientX)); }, true);
  k.addEventListener('keydown', (e) => {
    const um = { ArrowLeft: -7, ArrowDown: -7, ArrowRight: 7, ArrowUp: 7, PageDown: -30, PageUp: 30 }[e.key];
    if (!um && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const d = new Date(von + 'T12:00:00'); d.setDate(d.getDate() + Number(k.getAttribute('aria-valuenow')) + (um || 0));
    const iso = e.key === 'Home' ? von : e.key === 'End' ? bis : isoVon(d); springeZu(iso < von ? von : iso > bis ? bis : iso);
  });
}

/** kurz = immer nur der normale Zeitraum (Startseite, Vorladen). */
function termineAnfrage(b, kurz) {
  const a = ansicht(b), voll = terminVoll && !kurz, zusatz = voll ? '-voll' : '', mehr = voll ? { saison: true, bisEnde: true } : { saison: false };
  if (a === 'obmann') return { schluessel: 'termine-alle' + zusatz, daten: { alle: true, tage: 70, ...mehr } };
  if (a === 'spieler') return { schluessel: 'termine-spieler' + zusatz, daten: { spieler: true, tage: 70, ...mehr } };
  return { schluessel: 'termine' + zusatz, daten: { tage: 70, ...mehr } };
}

// ── Terminansicht: Liste, Woche, Monat (Wahl bleibt am Gerät) ──

let letzteTermine = null;
const kalenderVersatz = { woche: 0, monat: 0 };
let kalenderTag = '';
const SICHTEN = { liste: 'Liste', tag: 'Tag', woche: 'Woche', monat: 'Monat' };   // 0.9.32: Tagesansicht
let listenScroll = null;   // Scrollposition der Liste, wenn man in einen Termin springt

function terminSicht() { const s = lesen('usce.terminsicht'); return SICHTEN[s] ? s : 'liste'; }

function sichtUmschalter(sicht) {
  return `<div class="sicht-zeile"><div class="umschalter umschalter-klein sicht-umschalter" role="group" aria-label="Terminansicht">
      ${Object.keys(SICHTEN).map((k) => `<button type="button" data-sicht="${k}" class="${k === sicht ? 'aktiv' : ''}" aria-pressed="${k === sicht}">${SICHTEN[k]}</button>`).join('')}
    </div>${sicht === 'liste' ? '' : '<button type="button" class="heute-knopf" data-heute aria-label="Zu heute springen">Heute</button>'}</div>`;   // Liste: steht am Zeitstrahl
}

/** Neu zeichnen aus den zuletzt geladenen Daten (Blättern, Ansicht wechseln) – ohne Server. */
let termineUnterwegs = 0, termineLauf = 0, terminMeldung = null;   // Änderungen, die gerade gespeichert werden; { id, art, text, fehler }

/** Zieht, tippt oder wählt die Person gerade etwas? Dann nicht dazwischen neu zeichnen. */
function terminBeschaeftigt() {
  const f = document.activeElement;
  return !!document.querySelector('.um-geist, .glas-linse, .zs-mitte.zieht, dialog[open]:not(.link-frage), #seite .tw-liste:not([hidden]), #seite .tt-frage:not([hidden])')
    || !!(f && f.closest && f.closest('#termineInhalt') && f.matches('textarea, select, input:not([type=checkbox]):not([type=radio])'));
}
function termineZeichnenWennFrei() {
  if ($('seite').dataset.seite !== 'termine') return;
  if (terminBeschaeftigt()) { clearTimeout(termineZeichnenWennFrei.uhr); termineZeichnenWennFrei.uhr = setTimeout(termineZeichnenWennFrei, 400); return; }
  termineNeuZeichnen();
}

/** Termine leise nachladen: Die Seite bleibt stehen und wird erst ersetzt, wenn der neue Stand da ist. */
async function termineStill(frueh = 0) {   // frueh = Zeitpunkt, bis zu dem die Meldung im Formular stehen bleibt
  const b = benutzer, { schluessel, daten } = termineAnfrage(b), lauf = ++termineLauf;
  const r = await api('termine', Object.assign({ token: lesen(SPEICHER.token) }, daten), 60000);
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (frueh > Date.now()) await new Promise((w) => setTimeout(w, frueh - Date.now()));
  if (!r.ok || lauf !== termineLauf || termineUnterwegs || benutzer !== b || termineAnfrage(b).schluessel !== schluessel) return;
  const neu = Object.assign({}, r); delete neu.vorratAlter;
  schreiben(DATEN_PREFIX + schluessel, JSON.stringify(neu));
  if (letzteTermine) { letzteTermine.r = neu; letzteTermine.ausGeraet = false; }
  termineZeichnenWennFrei();
}

/**
 * Änderung an einem Termin: anwenden(t) zeigt sie sofort, gespeichert wird dahinter. Mehrere Änderungen laufen nacheinander.
 * Klappt es nicht, kommt der vorherige Stand zurück. art = Stelle der Meldung ('tt' Trainer, 'um' Zu-/Absagen).
 */
let terminKette = Promise.resolve();
function terminSpeichern(t, art, anwenden, aktion, daten) {
  const id = t.id, vorher = JSON.stringify(t), b = benutzer;
  const suchen = () => letzteTermine && alleTermine(letzteTermine.r).find((x) => x.id === id);
  const merken = () => {
    cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'prae', 'eingaben');
    if (letzteTermine && benutzer) schreiben(DATEN_PREFIX + termineAnfrage(benutzer).schluessel, JSON.stringify(letzteTermine.r));
  };
  termineUnterwegs++;
  anwenden(t); merken();
  terminMeldung = { id, art, text: 'Wird gespeichert …' };
  termineNeuZeichnen();
  terminKette = terminKette.then(async () => {
    const a = await api(aktion, Object.assign({ token: lesen(SPEICHER.token), id }, daten), 60000);
    termineUnterwegs--;
    if (benutzer !== b) return;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    const text = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.');
    if (!a.ok) {
      const jetzt = suchen();
      if (jetzt) { Object.keys(jetzt).forEach((k) => delete jetzt[k]); Object.assign(jetzt, JSON.parse(vorher)); }
      merken();
    }
    terminMeldung = { id, art, text, fehler: !a.ok };
    if ($('seite').dataset.seite !== 'termine' || seitenZusatz !== id) { terminMeldung = null; kurzMeldung(text, !a.ok); }
    termineZeichnenWennFrei();
    if (!termineUnterwegs) termineStill();
  });
}

function termineNeuZeichnen() {
  if ($('seite').dataset.seite === 'termine' && letzteTermine) letzteTermine.zeichne(letzteTermine.r, letzteTermine.ausGeraet);
}

function isoVon(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

function alleTermine(r) { return (r.rueckblick || []).concat(r.termine || []); }

/** 0.9.73 (Basti 23.12.): Standardtrainings, die nur wegen der Ferien entfallen, werden nirgends angezeigt. Feiertage, Hallensperren und Absagen von Hand bleiben sichtbar.
 *  0.9.123: Im Bereich Mixed des Obmanns stehen nur die Termine von Mixed und Hobby. */
const ohneFerienAusfall = (liste) => (liste || []).filter((t) => !(t.status === 'entfällt' && /^Ferien: /.test(t.grund || '')));

function termineNachTag(r) {
  const m = {};
  ohneFerienAusfall(alleTermine(r)).forEach((t) => { (m[t.datum] = m[t.datum] || []).push(t); });
  Object.keys(m).forEach((k) => m[k].sort((x, y) => (x.beginn || '').localeCompare(y.beginn || '')));
  return m;
}

function kw(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const tag = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - tag);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

function blaetterLeiste(text, links, rechts) {
  return `<div class="blaettern"><button type="button" class="knopf-mini" data-blaettern="-1" aria-label="zurück"${links ? '' : ' disabled'}>‹</button>
      <strong>${text}</strong><button type="button" class="knopf-mini" data-blaettern="1" aria-label="weiter"${rechts ? '' : ' disabled'}>›</button></div>`;
}

// ── 0.9.0: Termine wie Klubraum – kompakte Karten mit Kaderfarben, Stundenraster, Monatsbalken, Detailseite ──

/** Farbe je Kader/Training (angelehnt an das Trainingswochen-Blatt). Unbekannte Namen bekommen eine feste Farbe aus der Palette. */
const KADER_FARBEN = [
  [/kraiwies/i, '#1aa7c4'], [/hobby\s*kids/i, '#9b59d6'], [/hobby\s*mixed|1\s*ll\s*mixed/i, '#1f74c9'], [/mixed/i, '#d33a3a'],
  [/hobby/i, '#1aa7c4'], [/minivolley/i, '#a650d8'], [/anfänger/i, '#4f92e3'], [/kf\s*\+/i, '#16a085'], [/kleinfeld/i, '#2e9a4c'],
  [/leistung|u1[45]\s*lk/i, '#d9446a'], [/2\s*ll/i, '#e0701c'], [/3\s*ll/i, '#cc8a12'], [/u1[68]|u20/i, '#7b45cf'], [/zusatz|spezial/i, '#2196f3'],
  [/turnier/i, '#b8901a']
];
const FARB_PALETTE = ['#2e9a4c', '#1f74c9', '#d9446a', '#7b45cf', '#e0701c', '#1aa7c4', '#cc8a12', '#a650d8', '#16a085', '#c0392b'];

function kaderFarbe(t) {
  if (t.typ === 'verein') return '#c0392b';
  if (t.typ === 'buffet') return '#b8901a';
  if (t.ferientraining && /^#[0-9a-f]{6}$/i.test(t.farbe || '')) return t.farbe;   // 0.9.59: Farbe aus dem Tab Trainings
  const name = [t.training, t.kader].filter(Boolean).join(' ');
  for (const [re, f] of KADER_FARBEN) if (re.test(name)) return f;
  if (t.typ === 'turnier') return '#b8901a';
  let h = 0;
  for (const ch of String(t.kader || t.training)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FARB_PALETTE[h % FARB_PALETTE.length];
}

const terminAus = (t) => t.status === 'entfällt' || t.status === 'abgesagt';
const terminWartet = (t) => t.status === 'angefragt';   // 0.9.113: Der Obmann muss noch bestätigen
const terminStand = (t) => (terminAus(t) ? ' tk-aus' : terminWartet(t) ? ' tk-wartet' : '');
const SIEGEL = '<span class="tk-siegel">Nicht freigegeben</span>';
const terminLink = (t) => '#termine/' + encodeURIComponent(t.id);
const ohneEnde = (t) => (t.typ === 'verein' || t.typ === 'turnier') && t.ende === t.beginn;   // 0.9.78: Ende nicht angegeben, 0.9.120 auch Spieltage
const endeMinuten = (t) => (t.typ === 'turnier' && ohneEnde(t) ? minuten(t.beginn) + 90 : minuten(t.ende));   // Höhe im Stundenraster
const treffText = (x) => String(x || '').replace(/^(\d{1,2}:\d{2})(?:, )?/, (_, z) => `${z} Uhr${/, /.test(x) ? ', ' : ''}`);
const zeitText = (t) => (!t.beginn ? 'ganztägig' : ohneEnde(t) ? `ab ${t.beginn}` : `${t.beginn} – ${t.ende}`);

/** Kompakte Karte (Liste, Rückblick). */
function terminKarte(t, mitLeiste) {
  const aus = terminAus(t);
  const unter = aus ? (t.grund || t.status) : t.ort || '';
  const marken = [
    t.meineAntwort && !mitLeiste ? `<span class="tk-marke">${t.meineAntwort === 'zu' ? '✓ zugesagt' : '✗ abgesagt'}</span>` : '',
    t.zusagen && t.zusagen.zu.length ? `<span class="tk-marke">✓ ${t.zusagen.zu.length}</span>` : '',
    t.kannAssistenz && !(t.assistenz || []).length ? '<span class="tk-marke">Assistenz eintragen</span>' : '',
    t.kannAbsolviert && !t.absolviert ? '<span class="tk-marke">bestätigen</span>' : '',
    t.gefuehrtVon ? `<span class="tk-marke">Vertretung ${esc(t.gefuehrtVon)}</span>` : ''
  ].join('');
  return `<a class="tk${terminStand(t)}${t.meins === false ? ' tk-fremd' : ''}${t.vergangen ? ' tk-alt' : ''}" href="${terminLink(t)}" style="--farbe:${kaderFarbe(t)}" data-termin="${esc(t.id)}"${mitLeiste ? '' : hallenAttr(t)}>
      <strong>${esc(t.training)}</strong><span class="tk-zeit">${esc(zeitText(t))}</span>
      ${unter ? `<span class="tk-unter">${esc(unter)}</span>` : ''}${marken ? `<span class="tk-marken">${marken}</span>` : ''}${terminWartet(t) ? SIEGEL : ''}</a>`;
}

/** 0.9.85: Karte mit „Dabei“/„Nicht dabei“ darunter, solange man antworten kann. */
function terminKarteMitAntwort(t) {
  return zusageMoeglich(t) ? `<div class="tk-mit"${hallenAttr(t)} style="--farbe:${kaderFarbe(t)}">${terminKarte(t, true)}${zusageLeiste(t)}</div>` : terminKarte(t);
}

/** Liste: Tag links (Wochentag + Zahl), rechts die farbigen Karten. antworten = mit Zu-/Absage-Knöpfen. */
function termineKompakt(liste, leer, antworten) {
  if (!liste.length) return `<p class="hinweis">${leer || 'Keine Trainings in diesem Zeitraum.'}</p>`;
  const tage = {}, heute = isoVon(new Date());
  liste.forEach((t) => { (tage[t.datum] = tage[t.datum] || []).push(t); });
  let monat = '', anker = false;
  return Object.keys(tage).sort().map((d) => {
    const dt = new Date(d + 'T12:00:00'), m = d.slice(0, 7);
    const kopf = m !== monat ? `<h3 class="tk-monat">${['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][dt.getMonth()]} ${dt.getFullYear()}</h3>` : '';
    monat = m;
    const hier = !anker && d >= heute ? (anker = true, ' id="heuteAnker"') : '';
    tage[d].sort((x, y) => (x.beginn || '').localeCompare(y.beginn || ''));
    return `${kopf}<div class="tk-tag${d === heute ? ' heute' : ''}" data-tag="${d}"${hier}><div class="tk-datum"><span>${WT[dt.getDay()]}</span><strong>${dt.getDate()}</strong></div>
      <div class="tk-liste">${tage[d].map((t) => (antworten ? terminKarteMitAntwort(t) : terminKarte(t))).join('')}</div></div>`;
  }).join('');
}

const minuten = (z) => { const m = /^(\d{1,2}):(\d{2})/.exec(z || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/** 0.9.39 (Basti 19.12.): Zu- und Absagen als Gesamtzahl direkt im Block (Tag + Woche), statt Liste unter dem Raster. */
function blockZahlen(t) {
  const z = t.zusagen;
  if (!z || (!(z.zu || []).length && !(z.ab || []).length)) return '';
  return `<span class="wr-zahlen"><b class="wr-zu" aria-label="${(z.zu || []).length} Zusagen">✓ ${(z.zu || []).length}</b><b class="wr-ab" aria-label="${(z.ab || []).length} Absagen">✗ ${(z.ab || []).length}</b></span>`;
}

/** Stundenraster für eine Reihe von Tagen (Woche oder einzelner Tag). */
function stundenRaster(tage, tagKnopf) {
  const heuteIso = isoVon(new Date());
  let von = 16 * 60, bisMin = 20 * 60;
  tage.forEach((w) => w.liste.forEach((t) => { const b = minuten(t.beginn), e = endeMinuten(t); if (b != null) von = Math.min(von, b); if (e != null) bisMin = Math.max(bisMin, e); }));
  von = Math.floor(von / 60) * 60; bisMin = Math.ceil(bisMin / 60) * 60;
  const PX = 1.1;   // Pixel je Minute
  const hoehe = (bisMin - von) * PX;
  const stunden = [];
  for (let m = von; m < bisMin; m += 60) stunden.push(`<div class="wr-stunde" style="top:${(m - von) * PX}px">${m / 60}:00</div>`);
  const spalten = tage.map((w) => {
    const zeit = w.liste.filter((t) => minuten(t.beginn) != null).sort((x, y) => minuten(x.beginn) - minuten(y.beginn));
    const ganz = w.liste.filter((t) => minuten(t.beginn) == null);
    // Überlappungen nebeneinander (Bahnen)
    const bahnEnde = [];
    zeit.forEach((t) => { const b = minuten(t.beginn); let i = bahnEnde.findIndex((e) => e <= b); if (i < 0) { i = bahnEnde.length; bahnEnde.push(0); } bahnEnde[i] = endeMinuten(t) || b + 90; t._bahn = i; });
    const bloecke = zeit.map((t) => {
      const b = minuten(t.beginn), e = endeMinuten(t) || b + 90;
      return `<a class="wr-block${terminStand(t)}" href="${terminLink(t)}" data-termin="${esc(t.id)}"${hallenAttr(t)} style="--farbe:${kaderFarbe(t)};top:${(b - von) * PX}px;height:${Math.max(28, (e - b) * PX - 2)}px;left:${t._bahn * 22}%;width:${100 - t._bahn * 22}%;z-index:${t._bahn + 1}">
        <strong>${esc(t.training)}</strong><span>${ohneEnde(t) ? 'ab ' + esc(t.beginn) : `${esc(t.beginn)}–<wbr>${esc(t.ende)}`}</span>${t.ort ? `<span>${esc(t.ort)}</span>` : ''}${blockZahlen(t)}${terminWartet(t) ? SIEGEL : ''}</a>`;
    }).join('');
    const kopfText = `${WT[w.d.getDay()]} ${w.d.getDate()}.`;
    return `<div class="wr-spalte${w.iso === heuteIso ? ' heute' : ''}" data-iso="${w.iso}">
      ${tagKnopf ? `<button type="button" class="wr-kopf wr-kopf-knopf" data-tag-oeffnen="${w.iso}" aria-label="Tagesansicht ${esc(datumText(w.iso))}">${kopfText}</button>` : `<div class="wr-kopf">${kopfText}</div>`}
      <div class="wr-ganz">${ganz.map((t) => `<a class="wr-ganztag"${hallenAttr(t)} href="${terminLink(t)}" style="--farbe:${kaderFarbe(t)}">${esc(t.training)}</a>`).join('')}</div>
      <div class="wr-flaeche" style="height:${hoehe}px">${bloecke}</div></div>`;
  }).join('');
  return `<div class="wr-zeiten"><div class="wr-kopf"></div><div class="wr-ganz"></div><div class="wr-flaeche" style="height:${hoehe}px">${stunden.join('')}</div></div>${spalten}`;
}

/** Woche als Stundenraster wie im Trainingswochen-Blatt. 0.9.32: am Handy 3 Tage sichtbar, die übrigen seitlich wischen; Tipp auf den Tag → Tagesansicht. */
function wochenAnsicht(r) {
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const mo = new Date(heute); mo.setDate(mo.getDate() - ((mo.getDay() + 6) % 7) + 7 * (kalenderVersatz.woche || 0));
  const tage = termineNachTag(r), bis = new Date(mo); bis.setDate(bis.getDate() + 6);
  const titel = `KW ${kw(mo)} · ${mo.getDate()}. ${MON[mo.getMonth()]} – ${bis.getDate()}. ${MON[bis.getMonth()]}`;
  const alle = alleTermine(r), erstes = alle.length ? alle.reduce((x, t) => (t.datum < x ? t.datum : x), r.von) : r.von;
  const woche = [];
  for (let i = 0; i < 7; i++) { const d = new Date(mo); d.setDate(d.getDate() + i); woche.push({ d, iso: isoVon(d), liste: tage[isoVon(d)] || [] }); }
  return `${blaetterLeiste(titel, isoVon(mo) > (erstes || ''), isoVon(bis) < (r.bis || ''))}
    <div class="wr-scroll wr-wisch" data-eigenes-wischen><div class="wr-raster">${stundenRaster(woche, true)}</div></div>
    <p class="hinweis klein wr-tipp">Seitlich wischen für weitere Tage · Tag antippen für die Tagesansicht · Training gedrückt halten zum Vergrößern</p>`;
}

/** 0.9.32: Tagesansicht – Stundenraster eines Tages. 0.9.39: ohne Kartenliste darunter (dafür gibt es die Liste). */
function tagesAnsicht(r) {
  const iso = kalenderTag || isoVon(new Date());
  const d = new Date(iso + 'T12:00:00'), liste = termineNachTag(r)[iso] || [];
  const alle = alleTermine(r), erstes = alle.length ? alle.reduce((x, t) => (t.datum < x ? t.datum : x), r.von) : r.von;
  const vorher = lesen('usce.terminsicht.vorher');
  const zurueck = vorher === 'woche' || vorher === 'monat'
    ? `<button type="button" class="knopf knopf-leise knopf-klein tag-zurueck" data-sicht-zurueck="${vorher}">‹ ${SICHTEN[vorher]}</button>` : '';
  return `${zurueck}${blaetterLeiste(esc(datumText(iso)), iso > (erstes || ''), iso < (r.bis || ''))}
    ${liste.length ? `<div class="wr-scroll wr-tag"><div class="wr-raster wr-raster-tag">${stundenRaster([{ d, iso, liste }], false)}</div></div>`
    : '<p class="hinweis">Keine Termine an diesem Tag.</p>'}`;
}

/** Monat wie Klubraum: je Tag farbige Balken mit dem Trainingsnamen. */
function monatsAnsicht(r) {
  const heute = new Date(); heute.setHours(0, 0, 0, 0);
  const erster = new Date(heute.getFullYear(), heute.getMonth() + (kalenderVersatz.monat || 0), 1);
  const letzter = new Date(erster.getFullYear(), erster.getMonth() + 1, 0);
  const tage = termineNachTag(r);
  const start = new Date(erster); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const zellen = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<div class="monat-kopfzelle">${t}</div>`);
  for (let d = new Date(start); d <= letzter || (d.getDay() + 6) % 7 !== 0; d.setDate(d.getDate() + 1)) {
    const iso = isoVon(d), liste = tage[iso] || [], fremd = d.getMonth() !== erster.getMonth();
    // 0.9.32: ganzer Tag antippbar → Tagesansicht (Basti 18.12.)
    zellen.push(`<button type="button" class="mb-zelle${fremd ? ' fremd' : ''}${iso === isoVon(heute) ? ' heute' : ''}" data-tag-oeffnen="${iso}" aria-label="Tagesansicht ${esc(datumText(iso))}"><span class="zahl">${d.getDate()}</span>
      ${liste.map((t) => `<span class="mb-balken${terminStand(t)}" data-termin="${esc(t.id)}"${hallenAttr(t)} style="--farbe:${kaderFarbe(t)}" title="${esc(t.training + ' ' + zeitText(t) + (terminWartet(t) ? ' (nicht freigegeben)' : ''))}">${esc(t.training)}</span>`).join('')}</button>`);
  }
  const name = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][erster.getMonth()];
  const alle = alleTermine(r), erstes = alle.length ? alle.reduce((x, t) => (t.datum < x ? t.datum : x), r.von) : r.von;
  return `${blaetterLeiste(name + ' ' + erster.getFullYear(), isoVon(erster) > (erstes || r.von || ''), isoVon(letzter) < (r.bis || ''))}
    <div class="monat-gitter mb-gitter">${zellen.join('')}</div>
    <p class="hinweis klein">Tag antippen für die Tagesansicht, gedrückt halten zum Vergrößern${terminVoll ? '' : ' · ältere Termine: Liste → Knopf am Anfang des Zeitstrahls'}. Daten bis ${esc(kurzDatum(r.bis || isoVon(heute)))}</p>`;
}

// ── 0.9.46 (Basti 21.12.): langer Druck vergrößert ein Training (Woche/Tag) bzw. einen Tag (Monat) ──

function zoomKarte(t) {
  const z = t.zusagen || {}, zu = (z.zu || []).length, ab = (z.ab || []).length;
  const trainer = trainerZeilen(t);
  return `<article class="kz-karte${terminStand(t)}" style="--farbe:${kaderFarbe(t)}">
      ${terminWartet(t) ? SIEGEL : ''}<h3>${esc(t.training)}</h3>${t.kader && t.kader !== t.training ? `<p class="kz-kader">${esc(t.kader)}</p>` : ''}
      <p class="kz-zeit">${esc(zeitText(t))}</p>
      ${t.ort ? `<p>📍 ${esc([t.ort, t.adresse].filter(Boolean).join(', '))}</p>` : ''}${t.treffpunkt ? `<p>🚩 Treffpunkt ${esc(treffText(t.treffpunkt))}</p>` : ''}
      ${trainer ? `<div class="kz-trainer">🏐 <span>${trainer}</span></div>` : ''}
      ${zu || ab ? `<p class="kz-zahlen"><b>✓ ${zu}</b> <b>✗ ${ab}</b></p>` : ''}
      ${t.meineAntwort ? `<p>${t.meineAntwort === 'zu' ? '✓ Du hast zugesagt' : '✗ Du hast abgesagt'}</p>` : ''}
      ${terminAus(t) || t.grund ? `<p><strong>${esc(t.status !== 'geplant' ? t.status : 'Hinweis')}</strong>${t.grund ? ': ' + esc(t.grund) : ''}</p>` : ''}
      <a class="pb-knopf kz-oeffnen" href="${terminLink(t)}">Öffnen</a></article>`;
}

function zoomZeigen(titel, liste, von) {
  const alt = document.querySelector('.kz-dialog'); if (alt) alt.remove();
  const d = document.createElement('dialog');
  d.className = 'kz-dialog'; d.setAttribute('aria-label', titel);
  d.innerHTML = `<div class="kz-kopf"><h2>${esc(titel)}</h2><button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
    <div class="kz-liste">${liste.map(zoomKarte).join('') || '<p class="hinweis">Keine Termine an diesem Tag.</p>'}</div>`;
  document.body.appendChild(d);
  const zu = () => { if (d.open) d.close(); d.remove(); };
  d.querySelector('.fb-zu').addEventListener('click', zu);
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('a')) zu(); });
  d.addEventListener('cancel', () => d.remove());
  window.addEventListener('hashchange', zu, { once: true });
  d.showModal();
  if (von && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && d.animate) {   // wächst aus dem gedrückten Feld heraus
    const r = d.getBoundingClientRect();
    d.animate([{ transform: `translate(${von.left + von.width / 2 - r.left - r.width / 2}px, ${von.top + von.height / 2 - r.top - r.height / 2}px) scale(${Math.max(0.15, von.width / r.width)}, ${Math.max(0.1, von.height / r.height)})`, opacity: 0.4 },
      { transform: 'none', opacity: 1 }], { duration: 230, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  }
  if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) { /* egal */ } }
}

function langerDruck(el, fn) {
  let uhr = null, x = 0, y = 0, ausgeloest = 0;
  const weg = () => { clearTimeout(uhr); uhr = null; el.classList.remove('kz-druck'); };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    x = e.clientX; y = e.clientY; el.classList.add('kz-druck');
    uhr = setTimeout(() => { weg(); ausgeloest = Date.now(); fn(); }, 480);
  });
  el.addEventListener('pointermove', (e) => { if (uhr && Math.hypot(e.clientX - x, e.clientY - y) > 10) weg(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, weg));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('dragstart', (e) => e.preventDefault());
  el.addEventListener('click', (e) => { if (ausgeloest && Date.now() - ausgeloest < 1500) { e.preventDefault(); e.stopImmediatePropagation(); ausgeloest = 0; } }, true);
}

function kalenderZoomBinden(ziel, r) {
  const alle = alleTermine(r);
  ziel.querySelectorAll('a.wr-block, a.wr-ganztag').forEach((el) => langerDruck(el, () => {
    const t = alle.find((x) => terminLink(x) === el.getAttribute('href'));
    if (t) zoomZeigen(datumText(t.datum), [t], el.getBoundingClientRect());
  }));
  ziel.querySelectorAll('.mb-zelle[data-tag-oeffnen]').forEach((el) => langerDruck(el, () => {
    const iso = el.dataset.tagOeffnen;
    zoomZeigen(datumText(iso), termineNachTag(r)[iso] || [], el.getBoundingClientRect());
  }));
}

// 0.9.81 (Basti 24.12.): jeder kommende Termin lässt sich teilen, auch Trainings und Ausfälle
const kannTeilen = (t) => !t.vergangen && !terminWartet(t) && t.datum >= heuteIso() && t.typ !== 'buffet' && !(benutzer && istGast(benutzer));

/** Eigene Ansicht je Termin: alle Infos, Zu-/Absage und (für Trainer:innen) die Aktionen. */
function terminDetail(t, mitAktionen) {
  const aus = terminAus(t);
  const zeile = (icon, titel, text) => (text ? `<div class="td-zeile"><span class="td-icon" aria-hidden="true">${icon}</span><div><strong>${titel}</strong><span>${text}</span></div></div>` : '');
  const umtragen = mitAktionen && t.kannUmtragen;
  const z = t.zusagen || Object.assign({ zu: [], ab: [] }, umtragen ? { koepfe: [] } : {});
  const kaderText = t.kader && t.kader !== t.training ? t.kader : '';
  return `<section class="karte td">
      <div class="td-oben"><button type="button" class="knopf knopf-leise knopf-klein td-zurueck" data-zurueck>‹ Zurück</button><span class="td-rechts">
        ${kannTeilen(t) ? `<button type="button" class="knopf knopf-leise knopf-klein td-teilen" data-event-teilen>${ikon('teilen', 18)} Teilen</button>` : ''}
        ${darfTerminBearbeiten(t) || ((t.kannMixed || t.kannBearbeiten || t.kannTeamevent || t.spieltag) && mitAktionen) ? `<button type="button" class="knopf knopf-leise knopf-klein td-stift" data-bearbeiten="${esc(t.id)}" aria-label="Termin bearbeiten" title="Termin bearbeiten">✏️</button>` : ''}</span></div>
      <div class="td-kopf${terminStand(t)}" style="--farbe:${kaderFarbe(t)}"><h2>${esc(t.training)}</h2>${kaderText ? `<span>${esc(kaderText)}</span>` : ''}${terminWartet(t) ? SIEGEL : ''}</div>
      ${terminWartet(t) ? zeile('⏳', 'Noch nicht freigegeben', 'Der Obmann muss diesen Termin erst bestätigen. Danach kannst du zu- oder absagen.') : ''}
      <div class="td-zeile"><span class="td-icon" aria-hidden="true">📅</span><div><strong>${esc(datumText(t.datum))} · ${esc(zeitText(t))}</strong>${t.status !== 'geplant' && !terminWartet(t) ? `<span class="status status-${STATUS_KLASSE[t.status] || 'warn'}">${esc(t.status)}</span>` : ''}</div></div>
      ${aus || t.grund ? zeile('ℹ️', aus ? 'Entfällt' : 'Hinweis', esc(t.grund || '')) : ''}
      ${zeile('📍', 'Ort', esc([t.ort, t.adresse].filter(Boolean).join(', ')))}
      ${zeile('🚩', 'Treffpunkt', esc(treffText(t.treffpunkt)))}
      ${zusageMoeglich(t) ? zusageLeiste(t, true) : ''}
      ${t.hinweis ? zeile('📝', 'Beschreibung', esc(t.hinweis)) : ''}
      ${istTeamTermin(t) ? trainerTeamHtml(t, mitAktionen) : t.trainerKoepfe ? trainerKoepfeZeile(t) : zeile('🏐', 'Trainer:innen', trainerZeilen(t))}
      ${t.meineAntwort && !zusageMoeglich(t) ? zeile(t.meineAntwort === 'zu' ? '✅' : '❌', 'Meine Antwort', (t.meineAntwort === 'zu' ? 'zugesagt' : 'abgesagt') + (t.meineAuto ? ' (automatisch)' : '') + (t.meinGrund ? ' · ' + esc(ABSAGE_GRUENDE[t.meinGrund] || '') : '')) : ''}
      ${t.standard && !t.kannZusagen && !t.vergangen ? zeile('🔁', 'Ohne eigene Antwort', t.standard === 'zu' ? 'gilt automatisch als zugesagt' : 'bleibt uneingetragen') : ''}
      ${t.pflicht && t.kannZusagen && !t.meineAntwort ? zeile('📝', 'An-/Abmeldepflicht', 'Bitte zu- oder absagen, bei einer Absage mit Grund.') : ''}
      ${terminWartet(t) ? '' : z.koepfe ? koepfeZeilen(z, umtragen, umtragen && poolZeigen(t) ? poolKoepfe(t) : null) : `${zeile('👥', `${z.zu.length} Zusagen`, z.zu.length ? z.zu.map(esc).join(', ') : '–')}
      ${z.ab.length ? zeile('🚫', `${z.ab.length} Absagen`, (z.abText || z.ab).map(esc).join(', ')) : ''}`}
      ${t.typ === 'buffet' ? zeile('🥨', 'Schichtplan', `<a href="#buffet/${encodeURIComponent(t.buffet)}">Dienste ansehen und eintragen</a>`) : ''}
      ${mitAktionen ? `<div class="td-aktionen termin">${terminAktionen(t)}</div>${t.kannReihe ? `<div class="fe-unten mx-unten"><button type="button" class="pb-knopf pb-knopf-umriss" data-reihe-weg>${ikon('weg', 18)} Serie löschen</button><p class="meldung reihe-meldung" role="status" aria-live="polite"></p></div>` : ''}` : ''}
    </section>
    ${t.typ === 'buffet' || terminWartet(t) || (benutzer && istGast(benutzer)) ? '' : `<section class="karte" id="terminExtras" data-id="${esc(t.id)}"><p class="hinweis klein">Fahrgemeinschaft und Chat werden geladen …</p></section>`}`;
}

function termineLaden(b) {
  const a = ansicht(b);
  const { schluessel, daten } = termineAnfrage(b);
  let gestellt = false;   // Liste nur beim ersten Zeichnen an die richtige Stelle rollen, nicht bei jedem leisen Nachladen
  const zeichne = (r, ausGeraet, fehler) => {
    const ziel = $('termineInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    trainerListe = r.trainerListe || []; assistentenListe = r.assistentenListe || []; ohneTraining = r.ohneTraining || []; trainerBilder = r.trainerKoepfe || {};
    if (terminVoll && !r.saison && letzteTermine && letzteTermine.b === b && letzteTermine.r.saison) return;   // verspätete kurze Antwort: die ganze Saison ist schon da
    letzteTermine = { r, ausGeraet, zeichne, b, schluessel, listeHtml: letzteTermine && letzteTermine.listeHtml };
    const offen = !!($('auswahlDetails') && $('auswahlDetails').open);
    const mitAktionen = !ausGeraet;   // 0.9.7: auch Obmann (Vertretung ändern); welche Aktion, entscheidet das Backend
    const sicht = terminSicht();
    const titel = a === 'obmann' ? 'Alle Trainings' : a === 'spieler' ? 'Meine Termine' : 'Meine Trainings';
    const detailId = seitenZusatz;
    if (detailId) {
      const t = alleTermine(r).find((x) => x.id === detailId);
      if (terminMeldung && terminMeldung.id !== detailId) terminMeldung = null;
      // 0.9.81: Über einen geteilten Link kommt man auch zu Terminen hinter dem geladenen Zeitraum: einmal die ganze Saison holen
      const sucht = !t && (ausGeraet || vollLaden.laeuft || (!terminVoll && termineLaden.gesucht !== detailId));
      if (sucht && !ausGeraet && !terminVoll) { termineLaden.gesucht = detailId; vollLaden().then(() => { if (seitenZusatz === detailId) termineZeichnenWennFrei(); }); }
      const extrasAlt = $('terminExtras');   // 0.9.55: Chat und Fahrten beim Neuzeichnen behalten (samt angefangener Nachricht)
      setTimeout(() => {
        const e = $('terminExtras');
        bilderLaden(ziel); if (e && e !== extrasAlt) extrasLaden(e.dataset.id);
      }, 0);
      ziel.innerHTML = t ? (terminWartet(t) && mitAktionen ? anfragenKarte({ anfragen: (r.anfragen || []).filter((x) => x.id === t.anfrage) }, a === 'obmann') : '') + terminDetail(t, mitAktionen) : `<section class="karte"><button type="button" class="knopf knopf-leise knopf-klein td-zurueck" data-zurueck>‹ Zurück</button><p class="hinweis">${sucht ? 'Termin wird geladen …' : 'Dieser Termin ist nicht (mehr) in der Liste. Vielleicht betrifft er einen anderen Kader.'}</p></section>`;
      if (t && mitAktionen && t.kannUmtragen && (!t.zusagen || t.zusagen.koepfe)) umtragenBinden(ziel, t, (p, antwort, grund) => terminSpeichern(t, 'um', () => antwortSetzen(t, p, antwort),
        'zusageSetzen', { k: p.k, antwort, grund }));
      if (extrasAlt && $('terminExtras') && extrasAlt.dataset.id === detailId && extrasAlt.querySelector('#formChat')) $('terminExtras').replaceWith(extrasAlt);
    } else {
      const auswahl = (a === 'spieler' ? '' : regelnKarte()) + (a === 'obmann' ? '' : a === 'spieler' ? spielerAuswahlKarte(r) : auswahlKarte(r));
      const leer = a === 'spieler' && !(r.auswahl && (r.auswahl.spielt || []).length) ? 'Wähle oben, wo du spielst.' : '';
      letzteTermine.listeHtml = () => {
        const q = letzteTermine.r, heuteTag = isoVon(new Date()), liste = ohneFerienAusfall((q.rueckblick || []).slice().reverse().concat(q.termine || [])), alt = liste.filter((t) => t.datum < heuteTag), neu = liste.filter((t) => t.datum >= heuteTag);
        const ab14 = new Date(); ab14.setDate(ab14.getDate() - 14);
        const offenAlt = a !== 'spieler' && !vergangenesDa && alt.some((t) => t.datum >= isoVon(ab14) && ((t.kannAssistenz && !(t.assistenz || []).length) || (t.kannAbsolviert && !t.absolviert)));
        return `${vergangenesDa && alt.length ? `<div class="vergangen" id="vergangenes">${termineKompakt(alt)}<div class="vergangen-leiste"><button type="button" class="knopf knopf-leise knopf-klein" id="vergangenesAus">Vergangenes ausblenden</button></div></div>` : ''}
          ${offenAlt ? '<button type="button" class="knopf knopf-leise knopf-klein" id="letzteTage">Letzte 14 Tage: Assistenz oder Turnier nachtragen</button>' : ''}
          ${termineKompakt(neu, leer, true)}${neu.length && q.bis >= saisonTage().bis ? `<p class="hinweis klein" id="saisonEnde">Das sind alle Termine bis ${saisonTagKurz(saisonTage().bis)}.</p>` : ''}`;
      };
      const inhalt = sicht === 'woche' ? wochenAnsicht(r) : sicht === 'monat' ? monatsAnsicht(r) : sicht === 'tag' ? tagesAnsicht(r)
        : `<h2>${titel}</h2>`;
      const rasch = sicht === 'liste' && listenScroll == null && !vergangenesDa && !reglerZiel && window.scrollY < 2;
      if (rasch) setTimeout(listeFertig, 600);
      ziel.innerHTML = `${mitAktionen ? anfragenKarte({ anfragen: (r.anfragen || []).filter((x) => nurMixed(x.kader)) }, a === 'obmann') : ''}${auswahl}${hinweiseSperrenFerien(r)}
        <section class="karte">
          ${sichtUmschalter(sicht)}${hallenLeiste()}
          ${r.teamevent && mitAktionen && (r.kaderListe || []).length ? `<button type="button" class="pb-knopf mx-plus" id="teameventPlus">${ikon('plus', 20)} Teamevent</button>` : ''}
          ${r.mixed && mitAktionen && r.mixed.vorlagen.length ? `<button type="button" class="pb-knopf mx-plus" id="mixedPlus">${ikon('plus', 20)} Termin</button>` : ''}
          ${inhalt}
          ${sicht === 'liste' ? `${zeitstrahl()}<div id="termineListe"${rasch ? ' class="rasch"' : ''}>${letzteTermine.listeHtml()}</div>` : ''}
          ${standZeile(r, ausGeraet)}
        </section>`;
      if (sicht !== 'liste') ziel.querySelectorAll('a[data-termin]').forEach((k) => k.addEventListener('click', () => { listenScroll = window.scrollY; }));
      else {
        $('termineListe').addEventListener('click', (e) => {
          if (e.target.closest('a[data-termin]')) listenScroll = window.scrollY;
          else if (e.target.closest('#vergangenesAus')) { vergangenesDa = false; reglerZiel = ''; listeNeu(); reglerStellen(zumTag(isoVon(new Date())) || isoVon(new Date())); }
          else if (e.target.closest('#letzteTage')) { const d = new Date(); d.setDate(d.getDate() - 14); vergangenesZeigen(); reglerStellen(zumTag(isoVon(d)) || isoVon(d)); }
        });
        const zs = $('zeitstrahl'), navi = $('navi');
        zs.style.setProperty('--zs-oben', Math.floor(kopfUnten()) + 'px');
        $('termineListe').style.setProperty('--navi-hoehe', Math.max(0, Math.round(window.innerHeight - navi.getBoundingClientRect().top)) + 'px');
        reglerBinden(zs);
      }
      if (listenScroll != null) { const y = listenScroll; listenScroll = null; requestAnimationFrame(() => { listeFertig(); window.scrollTo(0, y); }); }
      else if (sicht === 'liste' && vergangenesDa && !gestellt) requestAnimationFrame(() => zumTag(isoVon(new Date())));
      gestellt = true;
      if (sicht === 'liste') requestAnimationFrame(reglerNachRollen);
    }
    anfragenBinden(ziel);   // 0.9.113 (ferien.js)
    hallenBinden(ziel);   // 0.9.131 (saisonplan.js)
    if ($('mixedPlus')) $('mixedPlus').addEventListener('click', () => terminArtDialog(r, sicht === 'tag' ? kalenderTag : ''));   // 0.9.60, seit 0.9.120 zuerst „Training“ oder „Spieltag“ (ferien.js)
    if ($('teameventPlus')) $('teameventPlus').addEventListener('click', () => teameventDialog(null, r, sicht === 'tag' ? kalenderTag : ''));   // 0.9.78 (ferien.js)
    ziel.querySelectorAll('[data-sicht]').forEach((k) => k.addEventListener('click', () => { if (k.dataset.sicht === 'tag') schreiben('usce.terminsicht.vorher', null); schreiben('usce.terminsicht', k.dataset.sicht); termineNeuZeichnen(); }));
    // 0.9.34: „Heute“ (Basti 18.12.) – Woche/Monat/Tag auf heute stellen, Liste an den heutigen Tag scrollen
    ziel.querySelectorAll('[data-heute]').forEach((k) => k.addEventListener('click', () => {
      kalenderVersatz.woche = 0; kalenderVersatz.monat = 0; kalenderTag = sicht === 'tag' ? isoVon(new Date()) : '';
      if (sicht !== 'liste') { termineNeuZeichnen(); return; }
      reglerZiel = '';
      if (!zumTag(isoVon(new Date()), true)) window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
    ziel.querySelectorAll('[data-anfang]').forEach((k) => k.addEventListener('click', () => springeZu(saisonTage().von)));
    ziel.querySelectorAll('[data-ende]').forEach((k) => k.addEventListener('click', () => springeZu(saisonTage().bis)));
    ziel.querySelectorAll('[data-blaettern]').forEach((k) => k.addEventListener('click', () => {
      if (sicht === 'tag') {   // 0.9.32: Tagesansicht blättert tageweise
        const d = new Date((kalenderTag || isoVon(new Date())) + 'T12:00:00'); d.setDate(d.getDate() + Number(k.dataset.blaettern));
        kalenderTag = isoVon(d); termineNeuZeichnen(); return;
      }
      kalenderVersatz[sicht] = (kalenderVersatz[sicht] || 0) + Number(k.dataset.blaettern); kalenderTag = ''; termineNeuZeichnen();
    }));
    // 0.9.32: Tag in Monat/Woche antippen → Tagesansicht; „‹ Woche/Monat“ führt zurück
    ziel.querySelectorAll('[data-tag-oeffnen]').forEach((k) => k.addEventListener('click', (e) => {
      if (e.target.closest('a.wr-block, a.wr-ganztag')) return;
      schreiben('usce.terminsicht.vorher', sicht); kalenderTag = k.dataset.tagOeffnen; schreiben('usce.terminsicht', 'tag'); termineNeuZeichnen();
    }));
    ziel.querySelectorAll('[data-sicht-zurueck]').forEach((k) => k.addEventListener('click', () => {
      const z = k.dataset.sichtZurueck, d = new Date((kalenderTag || isoVon(new Date())) + 'T12:00:00'), h = new Date(); h.setHours(12, 0, 0, 0);
      if (z === 'monat') kalenderVersatz.monat = (d.getFullYear() - h.getFullYear()) * 12 + d.getMonth() - h.getMonth();
      if (z === 'woche') { const mo = (x) => { const y = new Date(x); y.setDate(y.getDate() - ((y.getDay() + 6) % 7)); return y; }; kalenderVersatz.woche = Math.round((mo(d) - mo(h)) / 6048e5); }
      schreiben('usce.terminsicht', z); termineNeuZeichnen();
    }));
    kalenderZoomBinden(ziel, r);   // 0.9.46: langer Druck
    // 0.9.32: Wochenraster an den heutigen (bzw. gewählten) Tag scrollen
    const wisch = ziel.querySelector('.wr-wisch');
    if (wisch) {
      const zielTag = wisch.querySelector(`.wr-spalte[data-iso="${kalenderTag}"]`) || wisch.querySelector('.wr-spalte.heute');
      if (zielTag) requestAnimationFrame(() => { wisch.scrollLeft += zielTag.getBoundingClientRect().left - wisch.getBoundingClientRect().left - wisch.querySelector('.wr-zeiten').offsetWidth; });
    }
    if (offen && $('auswahlDetails')) $('auswahlDetails').open = true;
    if ($('regelnDetails')) $('regelnDetails').addEventListener('toggle', () => { if ($('regelnDetails').open) regelnLaden(); });
    const neuLaden = (antwort) => {
      cacheVerwerfen('termine', 'termine-alle', 'termine-spieler', 'prae', 'eingaben');
      termineStill(Date.now() + 1200);   // 0.9.55: Seite bleibt stehen, bis der neue Stand da ist
      return antwort;
    };
    if (detailId && mitAktionen) { const t = alleTermine(r).find((x) => x.id === detailId); if (t && istTeamTermin(t)) trainerTeamBinden(ziel, t); if (t && t.kannReihe) reiheLoeschenBinden(ziel, t); }
    if (terminMeldung) { const m = ziel.querySelector({ um: '.um-meldung', tt: '.tt-meldung' }[terminMeldung.art]); if (m) { m.textContent = terminMeldung.text; m.classList.toggle('fehler', !!terminMeldung.fehler); } }
    const binden = (klasse, fn) => ziel.querySelectorAll('form.' + klasse).forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); fn(f, e); }));
    ziel.querySelectorAll('[data-event-teilen]').forEach((k) => k.addEventListener('click', () => {   // 0.9.80
      const t = alleTermine(r).find((x) => x.id === detailId);
      if (t) eventTeilen(Object.assign({}, t, { titel: t.training, text: t.hinweis, termin: t.id, faelltAus: terminAus(t) }));
    }));
    ziel.querySelectorAll('[data-bearbeiten]').forEach((k) => k.addEventListener('click', () => {
      const t = alleTermine(r).find((x) => x.id === k.dataset.bearbeiten);
      if (t && t.ferientraining && t.datum >= heuteIso() && darfTerminBearbeiten(t)) { location.hash = '#ferien/' + encodeURIComponent(t.id); return; }   // 0.9.59: Ferientrainings ändert der Obmann im Ferienplan
      if (t && t.kannMixed && r.mixed) { mixedDialog(t, r); return; }   // 0.9.60
      if (t && t.kannTeamevent && r.teamevent) { teameventDialog(t, r); return; }   // 0.9.78
      if (t && t.spieltag && r.spieltag) { spieltagDialog(t.spieltag, r.spieltag, '', spieltagFertig(r, t.id)); return; }   // 0.9.120
      if (t) terminBearbeitenDialog(t, alleTermine(r), () => neuLaden());
    }));
    binden('absage', (f) => {
      const grund = f.grund.value.trim();
      if (!grund) return;
      schreibAnfrage(f, 'terminAbsagen', { id: f.dataset.id, grund, ausfall: true }, neuLaden);
    });
    binden('trotzdem', (f) => schreibAnfrage(f, 'trotzdem', { id: f.dataset.id, wert: f.dataset.wert === '1' }, neuLaden));
    binden('zuruecknehmen', (f) => schreibAnfrage(f, 'terminZuruecknehmen', { id: f.dataset.id }, neuLaden));
    binden('durchgefuehrt', (f) => schreibAnfrage(f, 'terminDurchgefuehrt', { id: f.dataset.id }, neuLaden));   // 0.9.32
    binden('ersatz', (f) => { if (f.ersatz.value) schreibAnfrage(f, 'terminErsatz', { id: f.dataset.id, ersatz: f.ersatz.value }, neuLaden); });
    binden('vertretung', (f) => schreibAnfrage(f, 'vertretungSuchen', { id: f.dataset.id, text: f.text.value.trim() }, (r2) => { kurzMeldung(r2.text); neuLaden(r2); }));   // 0.9.84
    binden('vertretung-aus', (f) => schreibAnfrage(f, 'vertretungSuchen', { id: f.dataset.id, aus: true }, (r2) => { kurzMeldung(r2.text); neuLaden(r2); }));
    binden('ersatz-weg', (f) => schreibAnfrage(f, 'ersatzEntfernen', { id: f.dataset.id }, neuLaden));
    binden('assistenz', (f) => {
      const namen = Array.from(f.querySelectorAll('input[name=assistenz]:checked')).map((x) => x.value);
      if (namen.length > 2) { const m = f.querySelector('.meldung'); m.textContent = 'Höchstens 2 Personen.'; m.classList.add('fehler'); return; }
      schreibAnfrage(f, 'assistenz', { id: f.dataset.id, namen }, neuLaden);
    });
    // Assistenz: mehr als 2 Haken gar nicht erst zulassen
    binden('turnier', (f) => {
      const namen = Array.from(f.querySelectorAll('input[name=assistenz]:checked')).map((x) => x.value);
      const absolviert = f.absolviert.checked;
      if (!absolviert && namen.length) { const m = f.querySelector('.meldung'); m.textContent = 'Assistenz nur zusammen mit „betreut“.'; m.classList.add('fehler'); return; }
      schreibAnfrage(f, 'turnierAbsolviert', { id: f.dataset.id, absolviert, namen }, neuLaden);
    });
    ziel.querySelectorAll('form.assistenz-grenze').forEach((f) => f.addEventListener('change', () => {
      const boxen = Array.from(f.querySelectorAll('input[name=assistenz]'));
      const voll = boxen.filter((x) => x.checked).length >= 2;
      boxen.forEach((x) => { x.disabled = voll && !x.checked; });
    }));
    ziel.querySelectorAll('form.assistenz-grenze').forEach((f) => f.dispatchEvent(new Event('change')));
    if ($('auswahlSpeichern')) $('auswahlSpeichern').addEventListener('click', async () => {
      const knopf = $('auswahlSpeichern');
      const daten = a === 'spieler'
        ? { spielt: Array.from(ziel.querySelectorAll('input[name=spielt]:checked')).map((x) => x.value) }
        : { kader: Array.from(ziel.querySelectorAll('input[name=kader]:checked')).map((x) => x.value), coTrainings: $('auswahlCo').checked };
      knopf.disabled = true;
      $('auswahlMeldung').textContent = 'Wird gespeichert …';
      const antwort = await api('einstellungen', Object.assign({ token: lesen(SPEICHER.token) }, daten));
      knopf.disabled = false;
      if (!antwort.ok) {
        $('auswahlMeldung').textContent = antwort.text || 'Speichern hat nicht geklappt.';
        $('auswahlMeldung').classList.add('fehler');
        return;
      }
      schreiben(DATEN_PREFIX + schluessel, null);
      benutzer = Object.assign({}, benutzer, antwort.auswahl);
      schreiben(SPEICHER.benutzer, JSON.stringify(benutzer));
      seiteZeichnen();
    });
  };
  if (letzteTermine && letzteTermine.b === b && letzteTermine.schluessel === schluessel && !lesen(DATEN_PREFIX + schluessel)) zeichne(letzteTermine.r, true);   // Liste zu groß für den Gerätespeicher
  datenLaden(schluessel, 'termine', daten, zeichne);
}

// Camp-Hinweis auf der Startseite: für Mitglieder der ausgeschriebenen Kader und (0.9.88) für Trainer:innen, die das Camp betreuen
async function campHinweisLaden() {
  const r = await api('campHinweis', { token: lesen(SPEICHER.token) });
  const ziel = $('startCamp');
  if (!ziel || !r.ok || !r.camp) return;
  const c = r.camp;
  const offen = c.karten.filter((k) => !k.angemeldet).map((k) => k.vorname);
  const dabei = c.karten.filter((k) => k.angemeldet).map((k) => k.vorname);
  ziel.innerHTML = `<section class="karte karte-hinweis camp-start"><h2>${esc(c.titel || 'Camp 2027')} – ${c.betreut ? 'du bist als Trainer:in dabei' : 'Anmeldung offen'}</h2>
    ${c.info ? `<p>${esc(c.info)}</p>` : ''}
    ${c.text ? `<p class="camp-text">${esc(c.text)}</p>` : ''}
    <p><strong>${c.frei === null ? c.plaetze : c.frei} von ${c.plaetze} Plätzen frei</strong> · Anmeldung bis ${esc(kurzDatum(c.bis))}${c.vorbei ? ' (vorbei)' : ''}</p>
    ${(c.trainer || []).length ? `<p class="hinweis klein">Trainer:innen: ${c.trainer.map(esc).join(', ')}</p>` : ''}
    ${dabei.length ? `<p class="hinweis klein">Angemeldet: ${dabei.map(esc).join(', ')}</p>` : ''}
    ${offen.length && !c.vorbei && c.frei !== 0 ? `<p><a class="knopf knopf-klein" href="#profil">${offen.length === 1 ? esc(offen[0]) + ' anmelden' : 'Jetzt anmelden'}</a></p>` : ''}</section>`;
}

/** Knöpfe der Startseite, einmal je Aufbau. */
function startKnoepfe() {
  if ($('knopfSchnupper')) $('knopfSchnupper').addEventListener('click', schnupperKarte);
  const fs = $('formSpielerRolle');
  if (fs) fs.addEventListener('submit', (e) => {
    e.preventDefault();
    const an = fs.dataset.wert === '1';
    schreibAnfrage(fs, 'spielerRolle', { wert: an }, (r) => {
      schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
      if (an) { schreiben('usce.ansicht', 'spieler'); location.hash = '#termine'; }
      cacheVerwerfen('termine', 'termine-alle', 'termine-spieler');
      setTimeout(() => appZeigen(r.benutzer), 600);
    });
  });
  if ($('knopfMitgliedNein')) $('knopfMitgliedNein').addEventListener('click', () => {
    schreiben('usce.mitgliedFrage', 'nein');
    if ($('mitgliedFrage')) $('mitgliedFrage').remove();
  });
  fanKarteLaden();   // 0.9.49
}

function startLaden(b) {
  if (istFan(b)) { fanStartLaden(b); return; }   // 0.9.49
  if (!startLaden.nurDaten) startKnoepfe();
  newsLaden(b);
  if (['spieler', 'trainer'].includes(ansicht(b))) campHinweisLaden();
  if (ansicht(b) === 'kassier') { kassaStartLaden(); return; }
  startTermineLaden(b);
}

/** Nächste Termine auf Start; nach einer Zu-/Absage nochmals (zusage.js). */
function startTermineLaden(b) {
  if (!TERMIN_ROLLEN.some((r) => hatRolle(b, r))) return;
  const { schluessel, daten } = termineAnfrage(b, true);
  datenLaden(schluessel, 'termine', daten, (r, ausGeraet, fehler) => {
    const ziel = $('startNaechste');
    if (!ziel) return;
    const titel = ansicht(b) === 'spieler' ? 'Nächste Termine' : 'Nächste Trainings';
    if (!r) {
      if ($('startErstesInhalt')) $('startErstesInhalt').innerHTML = '';
      ziel.innerHTML = `<h2>${titel}</h2><p class="meldung fehler">${esc(fehler)}</p>`; return;
    }
    laufendZeigen(r.termine);
    const alle = ohneFerienAusfall(r.termine).filter((t) => nurMixed(t.kader || t.training)), erste = $('startErstes') ? naechsterTermin(alle) : [];   // 0.9.85
    startErstesZeichnen(erste);
    const naechste = alle.filter((t) => !erste.includes(t)).slice(0, 3);
    ziel.innerHTML = `<h2>${titel}</h2>
      ${naechste.length ? termineKompakt(naechste, '', true) : `<p class="hinweis">${erste.length ? 'Keine weiteren Termine' : 'Keine Termine'} in den nächsten Wochen.</p>`}
      <p><a href="#termine">Alle Termine</a></p>`;
    newsDoppelteAus();
  });
}

// ── Stunden und PRAE ──

const PRAE_KLASSE = { übermittelt: 'warn', freigegeben: 'ok', überwiesen: 'ok', zurückgewiesen: 'aus' };

function seitePrae() {
  return '<div id="praeInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';   // 0.9.65: Unterschrift steht im Profil
}

/** Zahl aus Texten wie „1.234,50 €“ oder „12,5“. */
/** Stunden kommen aus dem Sheet als „38:30“ (Trainerdatei) oder als Zahl. */
function stundenAus(t) { const m = String(t == null ? '' : t).trim().match(/^(\d+):(\d{2})/); return m ? Number(m[1]) + Number(m[2]) / 60 : zahlAus(t); }
function stundenText(h) { const min = Math.round(h * 60); return Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0'); }
function zahlAus(t) { return typeof t === 'number' ? t : Number(String(t == null ? '' : t).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0; }

/** 0.9.46 (Basti 19.12.): bisher geleistete Stunden und Ertrag. Genau bis heute, sobald das Backend „bisher“ mitschickt, sonst alle abgeschlossenen Monate. */
function praeStandKarte(r, jetzt) {
  const fertig = r.monate.filter((m) => jetzt >= new Date(m.jahr, m.nr, 1));
  const b = r.bisher || { stunden: fertig.reduce((s, m) => s + stundenAus(m.stunden), 0), lohn: fertig.reduce((s, m) => s + zahlAus(m.lohn), 0) };
  const letzter = fertig[fertig.length - 1];
  const bis = r.bisher ? 'Alle gehaltenen Trainings und Turniertage bis gestern.' : letzter ? `Alle abgeschlossenen Monate bis Ende ${esc(letzter.name)} – der laufende Monat kommt nach Monatsende dazu.` : 'Noch kein Monat abgeschlossen.';
  return `<section class="karte" id="praeStand"><h2>Bisher geleistet</h2>
        <div class="kennzahlen"><div><span>Stunden</span><strong>${stundenText(stundenAus(b.stunden))}</strong></div><div><span>Ertrag</span><strong>${euro(zahlAus(b.lohn))}</strong></div></div>
        <p class="hinweis">${bis}</p></section>`;
}

function praeLaden() {
  datenLaden('prae', 'prae', {}, (r, ausGeraet, fehler) => {
    const ziel = $('praeInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const jetzt = new Date();
    const zukunft = (m) => m.jahr > jetzt.getFullYear() || (m.jahr === jetzt.getFullYear() && m.nr > jetzt.getMonth() + 1);
    const monat = (m) => {
      const vorschau = zukunft(m);
      const abgelaufen = jetzt >= new Date(m.jahr, m.nr, 1);
      const offen = !m.status || m.status === 'zurückgewiesen';
      // 0.9.47 (Basti 21.12.): Vorschau immer, Übermitteln erst ab dem 1. des Folgemonats
      const ab = new Date(m.jahr, m.nr, 1);
      const knopf = offen && !ausGeraet ? `<form class="uebermitteln" data-jahr="${m.jahr}" data-monat="${m.nr}">
          <div class="prae-tage" hidden></div><div class="vorschau" hidden></div>
          <div class="knopf-reihe"><button type="button" class="pb-knopf pb-knopf-umriss" data-prae-tage aria-expanded="false">${ikon('kalender', 16)}<span>Vorschau</span></button>
          <button type="submit" class="pb-knopf"${abgelaufen ? '' : ' disabled data-gesperrt'}>${ikon('senden', 16)}<span>${m.status === 'zurückgewiesen' ? 'Erneut übermitteln' : 'Übermitteln'}</span></button></div>
          ${abgelaufen ? '' : `<p class="hinweis klein">Übermitteln ab ${ab.getDate()}.${ab.getMonth() + 1}.${ab.getFullYear()}</p>`}
          <p class="meldung" role="status" aria-live="polite"></p></form>` : '';
      const status = m.status || (vorschau ? 'Vorschau' : 'offen');
      const klasse = PRAE_KLASSE[m.status] || (vorschau ? 'leise' : 'offen');
      const kader = m.kader.length ? `<details><summary>${m.kader.length} Kader</summary><ul class="liste">${m.kader.map((k) => `<li>${esc(k.name)}: ${esc(k.trainings)} Trainings, ${esc(k.stunden)} h</li>`).join('')}</ul></details>` : '';
      const ansehen = m.status && m.status !== 'zurückgewiesen' && !ausGeraet ? `<form class="prae-eigen" data-jahr="${m.jahr}" data-monat="${m.nr}">
          <button type="submit" class="knopf-mini">Formular ansehen</button><p class="meldung" role="status"></p><div class="pdf-ziel"></div></form>` : '';
      return `<li class="monat${vorschau ? ' monat-vorschau' : ''}">
          <div class="monat-kopf"><strong>${esc(m.name)} ${m.jahr}</strong><span class="status status-${klasse}">${esc(status)}</span></div>
          <div class="monat-werte"><span>${esc(m.stunden)} h</span><span>${esc(m.einheiten)} Einheiten</span>${Number(m.turniertage) ? `<span>${esc(m.turniertage)} Turniertage</span>` : ''}<strong>${esc(m.lohn)}</strong></div>
          ${kader}
          ${knopf}${ansehen}
        </li>`;
    };
    const zeilen = r.monate.map(monat).join(''), alt = r.vorsaison;   // 0.9.131: nach dem 1.9. steht der August der alten Saison hier, bis er erledigt ist
    ziel.innerHTML = `${alt ? `<section class="karte" id="praeVorsaison"><h2>Saison ${esc(alt.saison)} abschließen</h2>
        <p class="hinweis">Aus der alten Saison noch nicht erledigt. Übermitteln geht wie gewohnt.</p><ul class="monate">${alt.monate.map(monat).join('')}</ul></section>` : ''}<section class="karte">
        <h2>Saison-Vorausschau ${esc(r.saison)}</h2>
        <div class="kennzahlen"><div><span>Stunden</span><strong>${esc(r.summe.stunden)}</strong></div><div><span>Summe lt. Kalender</span><strong>${esc(r.summe.lohn)}</strong></div></div>
        <p class="hinweis">Ganze Saison inklusive der künftigen Monate aus dem Trainingsplan.</p>
      </section>
      ${praeStandKarte(r, jetzt)}
      <section class="karte"><h2>Monate</h2><ul class="monate">${zeilen}</ul>${standZeile(r, ausGeraet)}</section>`;
    ziel.querySelectorAll('form.uebermitteln').forEach(praeFormular);
    ziel.querySelectorAll('form.prae-eigen').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const a = await schreibAnfrage(f, 'praePdf', { jahr: Number(f.dataset.jahr), monat: Number(f.dataset.monat) }, null, 90000);
      if (a.ok) { f.querySelector('.meldung').textContent = ''; pdfZeigen(f.querySelector('.pdf-ziel'), a.pdf, a.name); }
    }));
  });
}

/** 0.9.47: alle Tage des Monats – gehaltene normal, kommende ausgegraut. */
function praeTageHtml(r) {
  const tage = r.tage || [];
  const zeile = (t) => `<li class="${t.fertig ? 'pt-fertig' : 'pt-kommt'}"><span class="pt-datum">${esc(kurzDatum(t.datum))}</span><span class="pt-was">${esc((t.gruppen || []).concat(t.turnier ? [/^turnier/i.test(t.turnier) ? t.turnier : 'Turnier ' + t.turnier] : []).join(' · '))}</span><span class="pt-betrag">${euro(t.betrag)}</span></li>`;
  const kommt = tage.some((t) => !t.fertig);
  return `${tage.length ? `<ul class="pt-liste">${tage.map(zeile).join('')}</ul>` : '<p class="hinweis">In diesem Monat sind noch keine Trainings eingetragen.</p>'}
    ${(r.belege || []).map((b) => `<p class="pt-beleg"><span>Beleg ${esc(b.datum)}${b.text ? ' · ' + esc(b.text) : ''}</span><span>${euro(b.betrag)}</span></p>`).join('')}
    <p class="pt-summe">${kommt ? `<span>Bisher gehalten <strong>${euro(r.bisher)}</strong></span>` : ''}<span>Monat gesamt <strong>${euro(r.summe)}</strong></span></p>
    ${kommt ? '<p class="hinweis klein">Ausgegraut = kommt noch. Der Betrag ändert sich, wenn Trainings ausfallen oder dazukommen.</p>' : ''}
    ${(r.warnungen || []).map((w) => `<p class="meldung fehler">⚠ ${esc(w)}</p>`).join('')}`;
}

/** Erst Vorschau holen (Summe, Warnungen), dann mit zweitem Tippen übermitteln. */
function praeFormular(f) {
  const daten = { jahr: Number(f.dataset.jahr), monat: Number(f.dataset.monat) };
  const sende = f.querySelector('button[type=submit]'), kv = f.querySelector('[data-prae-tage]'), tage = f.querySelector('.prae-tage');
  const nachher = () => { if ('gesperrt' in sende.dataset) sende.disabled = true; };   // schreibAnfrage gibt nach der Antwort alle Knöpfe frei
  const knopfText = (k, t) => { k.querySelector('span').textContent = t; };
  kv.addEventListener('click', async () => {
    if (!tage.hidden) { tage.hidden = true; kv.setAttribute('aria-expanded', 'false'); knopfText(kv, 'Vorschau'); return; }
    if (!tage.innerHTML) {
      const r = await schreibAnfrage(f, 'praeVorschau', daten, null, 90000);
      nachher();
      if (!r.ok) return;
      f.querySelector('.meldung').textContent = '';
      tage.innerHTML = praeTageHtml(r);
    }
    tage.hidden = false; kv.setAttribute('aria-expanded', 'true'); knopfText(kv, 'Vorschau schließen');
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = f.querySelector('.vorschau');
    if (f.dataset.bereit !== '1') {
      const r = await schreibAnfrage(f, 'praeVorschau', daten, null, 90000);
      if (!r.ok) return;
      f.querySelector('.meldung').textContent = '';
      v.innerHTML = `<p><strong>${euro(r.summe)}</strong> · ${r.einsatztage} Einsatztage${r.rechnungen ? ' · ' + r.rechnungen + ' Rechnung(en)' : ''}</p>
        ${(r.warnungen || []).map((w) => `<p class="meldung fehler">⚠ ${esc(w)}</p>`).join('')}
        ${benutzer.hatUnterschrift ? '' : `<p class="meldung fehler">⚠ Noch keine Unterschrift hinterlegt – das Formular wird unsigniert erstellt (${unterschriftWeg()}).</p>`}
        <p class="hinweis klein">Nach dem Übermitteln ist der Monat gesperrt, bis der Obmann ihn freigibt oder zurückweist. Der Obmann bekommt eine E-Mail.</p>`;
      v.hidden = false;
      f.dataset.bereit = '1';
      knopfText(sende, 'Jetzt übermitteln');
      return;
    }
    await schreibAnfrage(f, 'praeUebermitteln', daten, () => {
      v.hidden = true;
      sende.hidden = true;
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
    const nurBeleg = $('seite').dataset.seite === 'beleg';   // 0.9.18: Reiter „Beleg“ = nur Beleg hochladen, „Sondertrainings“ = der Rest
    const gruppen = (r.gruppen || []).map((g) => `<option>${esc(g)}</option>`).join('');
    const heute = heuteIso();
    const kommend = (r.sondertage || []).filter((s) => s.datum >= heute);
    const vergangen = (r.sondertage || []).filter((s) => s.datum < heute);
    const sonderZeile = (s) => `<li><span class="eintrag-datum">${esc(datumText(s.datum))}</span>
        <span class="eintrag-text"><em>${esc(SONDER_NAME[s.art])}</em> ${esc(s.text)}</span>
        ${!ausGeraet && s.art !== 'turnier' && !monatGesperrt(r, s.datum) ? `<form class="entfernen" data-datum="${esc(s.datum)}" data-art="${esc(s.art)}"><button type="submit" class="knopf-mini" aria-label="Eintrag entfernen">Entfernen</button><p class="meldung" role="status"></p></form>` : ''}</li>`;
    ziel.innerHTML = nurBeleg ? belegKarte(r, ausGeraet, heute) : `<section class="karte">
        <h2>Sondertraining eintragen</h2>
        <form id="formSonder" class="formular">
          <label>Art<select name="art">
            <option value="zusatz">Zusatztraining</option><option value="ausfall">Urlaub / Ausfall</option>
          </select></label>
          <label>Datum<input type="date" name="datum" required value="${heute}"></label>
          ${serieFelder('', saisonTage().bis)}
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
      <section class="karte">${standZeile(r, ausGeraet)}</section>`;
    if (ausGeraet) {
      ziel.querySelectorAll('form button').forEach((k) => { k.disabled = true; });
      return;
    }
    eingabenFormulare(ziel, r);
    if (nurBeleg) belegStatusLaden(r);
  });
}

/** 0.9.18: Reiter „Beleg“ – Rechnung hochladen (eigene Seite, gleiche Daten wie Sondertrainings). */
function belegKarte(r, ausGeraet, heute) {
  return `<section class="karte">
        <h2>Beleg hochladen</h2>
        <form id="formBeleg" class="formular">
          <div><span class="label-text">Rechnung (PDF oder Foto)</span>${einfuegenHtml()}</div>
          <div class="zeile-2">
            <label>Datum<input type="date" name="datum" required value="${heute}"></label>
            <label>Betrag in €<input type="text" name="betrag" inputmode="decimal" required placeholder="0,00"></label>
          </div>
          <label>Beschreibung<input type="text" name="text" maxlength="120" placeholder="z. B. Bälle, Tape, Fahrtkosten"></label>
          <p class="hinweis klein">Der Beleg kommt mit der PRAE dieses Monats und wird auf freie Tage verteilt (höchstens 120 € je Tag).</p>
          <button type="submit" class="knopf">Hochladen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form>
        ${standZeile(r, ausGeraet)}
      </section>
      <div id="belegListen">${belegListen(r, null)}</div>`;
}

/** 0.9.46 (Basti 19.12.): unter dem Hochladen die eingereichten Belege, darunter das Archiv (PRAE des Monats überwiesen). */
function belegListen(r, status) {
  const alle = (r.belege || []).slice().sort((x, y) => String(y.datum).localeCompare(String(x.datum)));
  const st = (b) => (status && status[String(b.datum).slice(0, 7)]) || (monatGesperrt(r, b.datum) ? 'eingereicht' : '');
  const zeile = (b) => { const s = st(b); return `<li><span class="eintrag-datum">${esc(kurzDatum(b.datum))}</span><span class="eintrag-text">${esc(b.text || 'Beleg')} <span class="status status-${PRAE_KLASSE[s] || (s ? 'warn' : 'leise')}">${esc(s || 'kommt mit der nächsten PRAE')}</span></span><strong>${euro(b.betrag)}</strong></li>`; };
  const archiv = alle.filter((b) => st(b) === 'überwiesen'), aktuell = alle.filter((b) => st(b) !== 'überwiesen');
  return `<section class="karte" id="belegeAktuell"><h2>Aktuell eingereichte Belege</h2>
      ${aktuell.length ? `<ul class="eintraege">${aktuell.map(zeile).join('')}</ul>` : '<p class="hinweis">Keine offenen Belege.</p>'}</section>
    <section class="karte" id="belegeArchiv"><h2>Archiv</h2>
      ${archiv.length ? `<details><summary>Erledigte Belege (${archiv.length})</summary><ul class="eintraege">${archiv.map(zeile).join('')}</ul></details>` : '<p class="hinweis">Noch nichts erledigt. Belege landen hier, sobald die PRAE des Monats überwiesen ist.</p>'}</section>`;
}

/** Status je Monat kommt aus der PRAE-Übersicht (steht meist schon im Vorrat). */
async function belegStatusLaden(r) {
  if (!(r.belege || []).length) return;
  const p = await api('prae', { token: lesen(SPEICHER.token) }, 60000), ziel = $('belegListen');
  if (!ziel || !p.ok || !p.monate) return;
  const status = {};
  p.monate.forEach((m) => { if (m.status) status[m.jahr + '-' + String(m.nr).padStart(2, '0')] = m.status; });
  ziel.innerHTML = belegListen(r, status);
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
  const neu = () => { cacheVerwerfen('eingaben', 'prae'); setTimeout(() => { if (['eingaben', 'beleg'].includes($('seite').dataset.seite)) seiteZeichnen(); }, 1500); };
  const fs = $('formSonder');
  if (fs) sonderFormular(ziel, r, fs, neu);
  const fb = $('formBeleg');
  if (fb) belegFormular(r, fb, neu);
}

function sonderFormular(ziel, r, fs, neu) {
  const artWechsel = () => {
    const art = fs.art.value;
    $('sonderZusatz').hidden = art !== 'zusatz';
    fs.text.required = art !== 'zusatz';
    $('sonderHinweis').textContent = (art === 'zusatz' ? 'Die Zeiten kommen ins Gruppenblatt und zählen als Training.'
      : 'Gilt in der Trainerdatei für alle deine Gruppen an diesem Tag (keine Stunden).')
      + ' Turniertage trägt der Obmann ein – du bestätigst sie unter Termine.';
  };
  const reihe = serieBinden(fs, { tag: () => fs.datum.value, max: saisonTage().bis, knopf: fs.querySelector('button[type=submit]'), wort: 'Tage', neu: () => reihe.zeigen(), grund: (iso) => (monatGesperrt(r, iso) ? 'Monat schon übermittelt' : '') });   // 0.9.110
  fs.addEventListener('change', () => { if (!fs.datum.disabled) reihe.zeigen(); });
  fs.art.addEventListener('change', artWechsel);
  artWechsel();
  fs.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = { art: fs.art.value, text: fs.text.value.trim(), gruppe: fs.gruppe.value, beginn: fs.beginn.value, ende: fs.ende.value }, s = reihe.tage(), m = fs.querySelector('.meldung');
    if (s) {
      if (s.fehler) { m.textContent = s.fehler; m.classList.add('fehler'); return; }
      serieSpeichern(fs, 'sondertag', d, s.frei, neu); return;
    }
    if (monatGesperrt(r, fs.datum.value)) { m.textContent = 'Dieser Monat ist bereits übermittelt und gesperrt.'; return; }
    schreibAnfrage(fs, 'sondertag', Object.assign({ datum: fs.datum.value }, d), neu);
  });
  ziel.querySelectorAll('form.entfernen').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'sondertagEntfernen', { datum: f.dataset.datum, art: f.dataset.art }, neu);
  }));
}

function belegFormular(r, fb, neu) {
  fb.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datei = einfuegenDatei(fb);
    const m = fb.querySelector('.meldung');
    if (!datei) { m.textContent = 'Bitte eine Rechnung einfügen (Datei, Bild oder Scan).'; m.classList.add('fehler'); return; }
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

// ── Hallensperren (Obmann) ──

function seiteHallen() {
  return '<div id="sperrFolgen"></div><section class="karte"><h2>Hallen sperren (Jahreskalender)</h2><div id="jkInhalt"><p class="hinweis">Wird geladen …</p></div></section>'
    + '<div id="hallenInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

// ── 0.9.84 (Basti 24.12.): Folgen einer Hallensperre – verlegen oder entfallen lassen, alle Betroffenen auf einmal benachrichtigen ──

/** Karte oben im Reiter Hallen, solange Betroffene noch nichts wissen. */
function sperrFolgenKarte(folgen) {
  const ziel = $('sperrFolgen');
  if (!ziel) return;
  if (!folgen || !folgen.length || nurLesendObmann(benutzer)) { ziel.innerHTML = ''; return; }
  const aus = folgen.filter((t) => t.art === 'aus').length, an = folgen.length - aus;
  ziel.innerHTML = `<section class="karte karte-hinweis"><h2>Betroffene noch nicht benachrichtigt</h2>
      <p>${[aus ? `${aus} ${aus === 1 ? 'Training entfällt' : 'Trainings entfallen'} wegen einer Hallensperre` : '', an ? `${an} ${an === 1 ? 'Training findet' : 'Trainings finden'} doch statt` : ''].filter(Boolean).join(', ')}.</p>
      <button type="button" class="pb-knopf"><span>Ansehen und benachrichtigen</span></button></section>`;
  ziel.querySelector('button').addEventListener('click', () => sperrFolgenDialog(folgen));
}

function sperrFolgenDialog(folgen) {
  if (!folgen || !folgen.length || document.querySelector('.sf-dialog')) return;
  const d = finDialog(folgen.length === 1 ? '1 Training betroffen' : `${folgen.length} Trainings betroffen`);
  d.classList.add('sf-dialog');
  d.querySelector('.fin-dialog-inhalt').innerHTML = `<form class="formular">
      <ul class="sf-liste">${folgen.map((t, i) => `<li><label class="auswahl"><input type="checkbox" name="dabei" value="${i}" checked> <span><strong>${esc(t.training)}</strong>
          <span class="hinweis klein">${esc(datumText(t.datum))} · ${esc(t.beginn)}–${esc(t.ende)} · ${esc(t.ort || t.halle)}</span></span></label>
        ${t.art === 'an' ? '<p class="sf-an">Findet doch statt</p>'
    : t.frei.length ? `<select name="halle${i}" aria-label="Was passiert mit ${esc(t.training)}?"><option value="">Entfällt</option>${t.frei.map((h) => `<option value="${esc(h)}">Verlegen: ${esc(HALLEN_NAMEN[h] || h)}</option>`).join('')}</select>`
      : '<p class="hinweis klein">Entfällt, keine andere Halle ist frei.</p>'}</li>`).join('')}</ul>
      <p class="hinweis klein">Benachrichtigt werden Spieler:innen, Eltern und Trainer:innen dieser Trainings. Jede Person bekommt nur eine Nachricht.</p>
      <button type="submit" class="pb-knopf" value="melden">${ikon('haken', 16)}<span>Betroffene benachrichtigen</span></button>
      <button type="submit" class="pb-knopf pb-knopf-umriss" value="still"><span>Übernehmen ohne Nachricht</span></button>
      <p class="hinweis klein">Schließt du das Fenster, bleibt es unter „Zu erledigen“ stehen.</p>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
  const f = d.querySelector('form');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const termine = [...f.querySelectorAll('input[name=dabei]:checked')].map((c) => { const t = folgen[c.value], h = f.elements['halle' + c.value]; return { id: t.id, art: t.art, halle: h ? h.value : '' }; });
    const m = f.querySelector('.meldung');
    if (!termine.length) { m.textContent = 'Bitte mindestens ein Training anhaken.'; m.classList.add('fehler'); return; }
    schreibAnfrage(f, 'sperrMelden', { termine, still: !!e.submitter && e.submitter.value === 'still' }, (r) => {
      d.zu(); kurzMeldung(r.text);
      cacheVerwerfen('sperren', 'termine', 'termine-alle', 'termine-spieler', 'news-obmann');
      if ($('seite').dataset.seite === 'hallen') seiteZeichnen();
    }, 120000);
  });
}

function hallenLaden() {
  datenLaden('sperren', 'sperren', {}, (r, ausGeraet, fehler) => {
    const ziel = $('hallenInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    sperrFolgenKarte(ausGeraet ? [] : r.folgen);   // 0.9.84
    const tage = {};
    r.sperren.forEach((s) => { (tage[s.datum] = tage[s.datum] || []).push(s); });
    const zeile = (s) => `<li class="sperre${s.geprueft ? '' : ' sperre-offen'}">
        <div class="sperre-kopf"><strong>${esc(s.halle)}</strong> <span>${s.von || s.bis ? esc((s.von || '00:00') + '–' + (s.bis || '23:59')) : 'ganzer Tag'}</span>
          ${s.geprueft ? '<span class="marke marke-klein antwort-zu">geprüft</span>' : `<span class="marke marke-klein">${s.ausMail ? 'aus E-Mail · prüfen' : 'prüfen'}</span>`}</div>
        ${s.grund ? `<span class="hinweis-text">${esc(s.grund)}</span>` : ''}
        ${s.quelle ? `<span class="leise klein">${esc(s.quelle)}</span>` : ''}
        ${ausGeraet ? '' : `<div class="sperre-knoepfe">
          <form class="sperre-pruefen" data-zeile="${s.zeile}" data-datum="${s.datum}" data-halle="${esc(s.halle)}" data-wert="${s.geprueft ? '' : '1'}">
            <button type="submit" class="knopf knopf-klein ${s.geprueft ? 'knopf-leise' : ''}">${s.geprueft ? 'Wieder offen' : '✓ Abhaken'}</button><p class="meldung" role="status"></p></form>
          <details class="aktion aktion-neutral"><summary>Zeit begrenzen / ändern</summary>
            <form class="sperre-aendern formular" data-zeile="${s.zeile}" data-datum="${s.datum}" data-halle="${esc(s.halle)}">
              <label class="auswahl ganztag"><input type="checkbox" name="ganz"${s.von || s.bis ? '' : ' checked'}> ganztägig</label>
              <div class="zeile-2 zeiten"${s.von || s.bis ? '' : ' hidden'}><label>Von<input type="time" name="von" value="${esc(s.von)}"></label><label>Bis<input type="time" name="bis" value="${esc(s.bis)}"></label></div>
              <label>Grund<input type="text" name="grund" maxlength="150" value="${esc(s.grund)}"></label>
              <p class="hinweis klein">Betroffene Trainings werden sofort angepasst.</p>
              <button type="submit" class="knopf knopf-klein">Speichern</button><p class="meldung" role="status"></p></form></details>
          <form class="sperre-loeschen" data-zeile="${s.zeile}" data-datum="${s.datum}" data-halle="${esc(s.halle)}">
            <button type="submit" class="knopf-mini">Entfernen</button><p class="meldung" role="status"></p></form>
        </div>`}
      </li>`;
    const liste = Object.keys(tage).sort().map((d) => `<h3 class="tag">${esc(datumText(d))}</h3><ul class="sperren">${tage[d].map(zeile).join('')}</ul>`).join('');
    const offen = r.sperren.filter((s) => !s.geprueft).length;
    ziel.innerHTML = `<section class="karte">
        <h2>Hallensperre eintragen</h2>
        <form id="formSperre" class="formular">
          <label>Datum<input type="date" name="datum" required value="${heuteIso()}"></label>
          <fieldset class="hallen-wahl"><legend>Halle</legend>${r.hallen.map((h) => `<label class="auswahl"><input type="checkbox" name="halle" value="${h}"> ${h}</label>`).join('')}</fieldset>
          <label class="auswahl auswahl-gross ganztag"><input type="checkbox" name="ganz"> ganztägig</label>
          <div class="zeile-2 zeiten"><label>Von<input type="time" name="von"></label><label>Bis<input type="time" name="bis"></label></div>
          <label>Grund<input type="text" name="grund" maxlength="150" placeholder="z. B. Veranstaltung Gemeinde"></label>
          <p class="hinweis klein">Trainings in dieser Halle und Zeit entfallen sofort. Ohne Zeit gilt die Sperre für den ganzen Tag.</p>
          <button type="submit" class="knopf">Sperre eintragen</button>
          <p class="meldung" role="status" aria-live="polite"></p>
        </form>
      </section>
      <section class="karte">
        <h2>Kommende Sperren${offen ? ` · <span class="rot">${offen} zu prüfen</span>` : ''}</h2>
        ${liste || '<p class="hinweis">Keine Sperren eingetragen.</p>'}
        ${(r.jahreskalender || []).length ? `<h3 class="tag">Ganztägig im Jahreskalender</h3><ul class="liste">${r.jahreskalender.map((j) => `<li>${esc(datumText(j.datum))}: ${j.hallen.map(esc).join(', ')}</li>`).join('')}</ul>
          <p class="hinweis klein">Ändern oben im Kalender (wie die Kästchen im Jahreskalender).</p>` : ''}
        ${standZeile(r, ausGeraet)}
      </section>`;
    if (ausGeraet) return;
    const neu = (antwort) => { sperrFolgenDialog(antwort && antwort.folgen); cacheVerwerfen('sperren', 'termine', 'termine-alle', 'termine-spieler', 'news-obmann'); setTimeout(() => { if ($('seite').dataset.seite === 'hallen') seiteZeichnen(); }, 1200); };
    ziel.querySelectorAll('input[name=ganz]').forEach((c) => {
      const f = c.form, z = f.querySelector('.zeiten');
      const setzen = () => { z.hidden = c.checked; if (c.checked) { f.von.value = ''; f.bis.value = ''; } };
      c.addEventListener('change', setzen);
      setzen();
    });
    const fs = $('formSperre');
    fs.addEventListener('submit', (e) => {
      e.preventDefault();
      const hallen = Array.from(fs.querySelectorAll('input[name=halle]:checked')).map((x) => x.value);
      if (!hallen.length) { const m = fs.querySelector('.meldung'); m.textContent = 'Bitte mindestens eine Halle wählen.'; m.classList.add('fehler'); return; }
      const ganz = fs.ganz.checked;
      schreibAnfrage(fs, 'sperreSpeichern', { datum: fs.datum.value, hallen, von: ganz ? '' : fs.von.value, bis: ganz ? '' : fs.bis.value, grund: fs.grund.value.trim() }, neu);
    });
    const d = (f) => ({ zeile: Number(f.dataset.zeile), datum: f.dataset.datum, halle: f.dataset.halle });
    ziel.querySelectorAll('form.sperre-pruefen').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault(); schreibAnfrage(f, 'sperrePruefen', Object.assign(d(f), { wert: f.dataset.wert === '1' }), neu);
    }));
    ziel.querySelectorAll('form.sperre-aendern').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      schreibAnfrage(f, 'sperreSpeichern', { zeile: d(f).zeile, altDatum: d(f).datum, altHalle: d(f).halle, datum: d(f).datum, hallen: [d(f).halle],
        von: f.ganz.checked ? '' : f.von.value, bis: f.ganz.checked ? '' : f.bis.value, grund: f.grund.value.trim() }, neu);
    }));
    ziel.querySelectorAll('form.sperre-loeschen').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      const k = f.querySelector('button');
      if (f.dataset.sicher !== '1') { f.dataset.sicher = '1'; k.textContent = 'Wirklich entfernen?'; k.classList.add('knopf-warn'); return; }
      schreibAnfrage(f, 'sperreLoeschen', d(f), neu);
    }));
  });
}

// ── Mitglieder / Kader (Obmann: alles; Trainer:in: eigene Kader, Name, Geburtsdatum, Telefon) ──
// Mitgliederdaten werden bewusst NICHT am Gerät zwischengespeichert.

let mitgliederKader = '', mitgliederAnfrage = 0, offeneVonSelbst = false, mgOeffnen = '';   // mgOeffnen: gerade bestätigtes Mitglied, Menü öffnet sich nach dem Laden
let anwAnfrage = 0;

function seiteMitglieder() {
  return '<div id="mitgliederInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>' + probeKarteHtml() + '<div id="kartenAnlegen"></div><div id="anmeldungImport"></div>';
}

// Obmann: welche Bezahlt-Haken ein Mitglied hat (nach Tarif; ohne Karte wie bisher 1./2. Semester)
function bezahltFelder(m) {
  if (m.karte && m.karte.sonder) return [];
  if (m.karte && m.karte.zeilen.length) {
    return m.karte.zeilen.filter((z) => z.feld).map((z) => [z.feld, z.feld === 'sem1' && m.karte.art === 'saison' ? m.karte.tarif + ' (1. Semester-Spalte)' : z.feld.startsWith('sem') ? z.text : z.feld === 'liga' ? z.text : m.karte.tarif, z.bezahlt, z.gemeldet]);
  }
  return [['sem1', '1. Semester (Sep–Feb)', m.sem1], ['sem2', '2. Semester (Mär–Aug)', m.sem2]];
}

/** Obmann-Liste (0.9.18): eine Spalte je Zahlung – Semesterkarte 2 Spalten (1. S · 15.9. / 2. S · 15.3.), Saisonkarte 1 Spalte.
 *  Nur ✓ oder ✗, keine Fälligkeit (die steht erst in der aufgeklappten Karte). */
function mitgliedZahlMarke(m) {
  const k = m.karte;
  if (!k || k.sonder || !k.zeilen.length) return '';
  const kopf = (z) => k.art === 'saison' && z === k.zeilen[0] ? ['Saison', '15.9.'] : z.feld === 'sem1' ? ['1. S', '15.9.'] : z.feld === 'sem2' ? ['2. S', '15.3.'] : z.feld === 'liga' ? ['Liga', ''] : ['Beitrag', ''];
  const zellen = k.zeilen.filter((z) => z.bezahlt === true || z.bezahlt === false).map((z) => {
    const [t, d] = kopf(z);
    return `<span class="bz-spalte"><span class="bz-kopf">${t}${d ? `<br>${d}` : ''}</span><span class="bz-status ${z.bezahlt ? 'bz-ok' : 'bz-x'}" title="${esc(z.text || t)}: ${z.bezahlt ? 'bezahlt' : 'offen'}">${z.bezahlt ? '✓' : '✗'}</span></span>`;
  }).join('');
  const gem = k.zeilen.some((z) => z.bezahlt === false && z.gemeldet);
  return zellen ? `<span class="bz-spalten">${zellen}${gem ? '<span class="marke marke-klein marke-gemeldet">gemeldet</span>' : ''}</span>` : '';
}

/** Aufgeklappte Obmann-Karte: Fälligkeit der offenen Zahlungen. */
function mitgliedFaelligHtml(m) {
  const k = m.karte;
  if (!k || k.sonder) return '';
  const offen = k.zeilen.filter((z) => z.bezahlt === false && z.faellig);
  return offen.length ? `<p class="hinweis klein bz-faellig-info">${offen.map((z) => `${esc(z.text || '')}: fällig ${esc(deDatum(z.faellig))}`).join(' · ')}</p>` : '';
}

// 0.9.10: Obmann bearbeitet ein Mitglied (Stammdaten, Kader, Status) – schreibt direkt in die Mitgliederliste
function isoAusDe(t) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(t || '').trim());
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

function bearbeitenHtml(m, r) {
  if (!r.obmann || nurLesendObmann(benutzer) || !m.zeile) return '';
  return `<div class="bearbeiten-box">
      <button type="button" class="knopf knopf-leise knopf-klein bearbeiten-auf">Stammdaten bearbeiten</button>
      <form class="mitglied-bearbeiten formular" hidden data-zeile="${m.zeile}" data-id="${esc(m.id || '')}" data-vorname="${esc(m.vorname)}" data-nachname="${esc(m.nachname)}">
        <div class="zeile-2"><label>Vorname<input name="vorname" maxlength="60" required value="${esc(m.vorname)}"></label>
          <label>Nachname<input name="nachname" maxlength="60" required value="${esc(m.nachname)}"></label></div>
        <label>Geburtsdatum<input type="date" name="geburtsdatum" value="${esc(isoAusDe(m.geburtsdatum))}"></label>
        <label>Telefon<input type="tel" name="mobil" inputmode="tel" maxlength="30" value="${esc(m.mobil || '')}"></label>
        <label>E-Mail<input type="email" name="email" inputmode="email" maxlength="100" autocapitalize="off" value="${esc(m.email || '')}"></label>
        <label>Straße / Hausnummer<input name="strasse" maxlength="80" value="${esc(m.strasse || '')}"></label>
        <div class="zeile-2 plz-ort"><label>PLZ<input name="plz" inputmode="numeric" maxlength="5" value="${esc(m.plz || '')}"></label>
          <label>Ort<input name="ort" maxlength="60" value="${esc(m.ort || '')}"></label></div>
        <label>Status<select name="status"><option${m.status !== 'Inaktiv' ? ' selected' : ''}>Aktiv</option><option${m.status === 'Inaktiv' ? ' selected' : ''}>Inaktiv</option></select></label>
        <div class="knopf-reihe"><button type="submit" class="knopf knopf-klein">Speichern</button><button type="button" class="knopf knopf-klein knopf-leise bearbeiten-zu">Abbrechen</button></div>
        <p class="hinweis klein">Ändert die Zeile in der Mitgliederliste, auch die Auswahl der Kader oben. Eine neue E-Mail-Adresse wird beim App-Zugang nachgezogen.</p>
        <p class="meldung" role="status" aria-live="polite"></p>
      </form></div>`;
}

function mitgliedBearbeitenVerbinden(f, b, kader) {
  const box = f.closest('.bearbeiten-box'), auf = box.querySelector('.bearbeiten-auf');
  auf.addEventListener('click', () => { f.hidden = false; auf.hidden = true; });
  f.querySelector('.bearbeiten-zu').addEventListener('click', () => { f.reset(); f.hidden = true; auf.hidden = false; });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = f.querySelector('.meldung'), knopf = f.querySelector('button[type=submit]');
    knopf.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
    const a = await api('mitgliedSpeichern', { token: lesen(SPEICHER.token), zeile: Number(f.dataset.zeile), id: f.dataset.id,
      vornameAlt: f.dataset.vorname, nachnameAlt: f.dataset.nachname,
      vorname: f.vorname.value.trim(), nachname: f.nachname.value.trim(), geburtsdatum: f.geburtsdatum.value, mobil: f.mobil.value.trim(),
      email: f.email.value.trim(), strasse: f.strasse.value.trim(), plz: f.plz.value.trim(), ort: f.ort.value.trim(), status: f.status.value,
      kader: kader() });
    knopf.disabled = false;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
    if (a.ok && a.geaendert && a.geaendert.length) setTimeout(() => { const d = f.closest('dialog'); if (d) d.zu(); if ($('seite').dataset.seite === 'mitglieder') mitgliederLaden(b); }, 1200);
  });
}

// Knopf „Eigener QR-Zugang für …“ (Mitglieder-Seite und ab 0.9.11 Profil im Eltern-Zugang)
function kindQrHtml(id, vorname) {
  return `<div class="kind-qr"><button type="button" class="knopf knopf-leise knopf-klein" data-kind-qr="${esc(id)}">Eigener QR-Zugang für ${esc(vorname)}</button>
        <div class="kind-qr-ziel"></div></div>`;
}

function kindQrVerbinden(ziel) {
  ziel.querySelectorAll('[data-kind-qr]').forEach((k) => k.addEventListener('click', async () => {
    const box = k.parentElement.querySelector('.kind-qr-ziel');
    k.disabled = true; box.innerHTML = '<p class="hinweis klein">QR-Code wird erstellt …</p>';
    const a = await api('kindQr', { token: lesen(SPEICHER.token), id: k.dataset.kindQr });
    k.disabled = false;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) { box.innerHTML = `<p class="meldung fehler">${esc(a.text || 'Das hat nicht geklappt.')}</p>`; return; }
    qrBoxZeigen(box, a, a.text);
  }));
}

// ── 0.9.114 (Basti 27.12.): Obmann – Kader untereinander wie bei Trikot, Person antippen öffnet ein Menü zum Umstellen des Kaders ──

/** Zeile in der Liste: Kopf (führt zum Profil) und Knopf über die ganze Breite. x = { m, reakt }, nr = Stelle in der Liste „personen“. */
function mgZeile(x, nr) {
  const m = x.m, reakt = x.reakt;
  const marken = (reakt ? `<span class="marke marke-klein marke-gemeldet">${reakt.wartet ? 'möchte wieder mitmachen' : 'reaktiviert'}</span>` : '')
    + (reakt && reakt.wartet ? '' : mitgliedZahlMarke(m) + (m.kopf && m.kopf.k ? '' : '<span class="marke marke-klein marke-ohne-zugang">kein App-Zugang</span>'));
  return `<li class="mit-kopf">${mitgliedKopf(m.kopf, m.vorname)}<button type="button" class="mg-person" data-person="${nr}" aria-haspopup="dialog"><strong>${esc(m.nachname)} ${esc(m.vorname)}</strong> <span class="leise">${esc(m.jahrgang || '')}</span>${marken}<span class="tr-pfeil">${ikon('pfeil', 18)}</span></button></li>`;
}

/** „Nicht zugewiesen“ (neu oder reaktiviert, ohne Kader) ganz oben, darunter je Kader eine Karte. Füllt personen für mgMenue. */
function mgListen(r, personen) {
  const alle = r.mitglieder || [], reakt = r.reaktiviert || [], drin = new Set(reakt.map((x) => x.id));
  const liste = (l) => `<ul class="mitglieder">${l.map((x) => mgZeile(x, personen.push(x) - 1)).join('')}</ul>`;
  const offen = reakt.map((x) => ({ m: alle.find((m) => m.id === x.id) || x, reakt: x }))
    .concat(alle.filter((m) => !(m.kader || []).length && !drin.has(m.id)).map((m) => ({ m })));
  if (offen.length && !offeneVonSelbst) { offeneVonSelbst = true; finOffen.add('m:–'); }   // beim ersten Öffnen gleich aufgeklappt
  const zahl = (n) => `${n} Mitglied${n === 1 ? '' : 'er'}`;
  return {
    offen: offen.length ? finKlapp('m:–', 'person', 'Nicht zugewiesen', `${zahl(offen.length)} · Kader wählen`, liste(offen), { id: 'nichtZugewiesen', gold: true }) : '',
    kader: mgBereicheHtml(r, (k) => finKlapp('m:' + k.name, 'gruppe', esc(k.name), zahl(k.anzahl),   // 0.9.118: Damen, Herren, Mixed (mitglieder.js)
      r.mitglieder ? mgKaderListe(k.name, alle.filter((m) => (m.kader || []).includes(k.name)), (l) => liste(l.map((m) => ({ m })))) : '<p class="hinweis">Der Server hat noch die alte Version. Bitte App.gs einspielen.</p>', { klasse: 'mg-kader' }))
  };
}

/** Menü einer Person: oben die Kader zum Ein- und Ausschalten, darunter wie bisher Daten, Beitrag und Zugang. inhalt = HTML, binden = Handler dafür. */
function mgMenue(x, r, b, inhalt, binden) {
  const m = x.m, wartet = !!(x.reakt && x.reakt.wartet), vorher = (m.kader || []).slice();
  const start = !vorher.length && x.reakt ? (x.reakt.kaderAlt || []).filter((k) => !/^kein\s+aktiver\s+kader$/i.test(k)) : !vorher.length && m.kaderVorschlag ? m.kaderVorschlag.slice() : vorher, wahl = new Set(start);
  const sortiert = (l) => [...new Set(l)].sort((p, q) => p.localeCompare(q, 'de', { numeric: true }));
  const haupt = sortiert(r.kaderListe.map((k) => k.name).concat(start));
  const weitere = sortiert(r.kaderAlle || []).filter((k) => !haupt.includes(k) && !/^kein\s+aktiver\s+kader$/i.test(k));
  const knopf = (k) => `<button type="button" class="kader-knopf${wahl.has(k) ? ' aktiv' : ''}" data-wahl="${esc(k)}" aria-pressed="${wahl.has(k)}">${esc(k)}</button>`;
  const d = finDialog(`${m.vorname} ${m.nachname}`);
  d.classList.add('mg-dialog');
  d.querySelector('.fin-dialog-inhalt').innerHTML = (nurLesendObmann(b) ? '' : `<form class="mg-form">
      <p class="hinweis klein">${wartet ? `Möchte seit ${esc(deDatum(x.reakt.am))} wieder mitmachen. Kader prüfen und bestätigen.` : 'Kader antippen zum Ein- oder Ausschalten, mehrere sind möglich.'}${x.reakt && start !== vorher && start.length ? ` Vorher: ${esc(start.join(', '))}.` : ''}${!x.reakt && start !== vorher ? ` Neues Mitglied, vorgeschlagen ist der Kader vom Schnuppern oder aus der Einladung: ${esc(start.join(', '))}.` : ''}</p>
      <div class="kader-liste">${haupt.map(knopf).join('')}</div>
      ${weitere.length ? `<details class="mg-weitere"><summary><span>Weitere Trainingsgruppen</span><span class="tr-pfeil">${ikon('pfeil', 18)}</span></summary><div class="kader-liste">${weitere.map(knopf).join('')}</div></details>` : ''}
      <div class="knopf-reihe"><button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>${wartet ? 'Bestätigen' : 'Kader speichern'}</span></button>${wartet ? '<button type="button" class="pb-knopf pb-knopf-umriss" data-ablehnen><span>Ablehnen</span></button>' : ''}</div>
      <p class="meldung" role="status" aria-live="polite"></p></form>`)
    + (inhalt ? finUnter('mp:daten', 'person', 'Daten, Beitrag und Zugang', 'Telefon, Zahlungen, Familie, QR-Code', inhalt) : '');
  // bisherige Reihenfolge aus der Mitgliederliste behalten, Neues hinten anhängen
  const gewaehlt = () => start.filter((k) => wahl.has(k)).concat(haupt.concat(weitere).filter((k) => wahl.has(k) && !start.includes(k)));
  binden(d, gewaehlt);
  d.addEventListener('close', () => { if (d.dataset.neu && $('seite').dataset.seite === 'mitglieder') mitgliederLaden(b); });   // Beitrag abgehakt → Liste nachziehen
  const f = d.querySelector('.mg-form');
  if (!f) return;
  const ab = f.querySelector('[type=submit]'), nein = f.querySelector('[data-ablehnen]');
  const pruefen = () => { ab.disabled = wartet ? !wahl.size : !x.reakt && gewaehlt().join('|') === vorher.join('|'); };
  pruefen();
  f.querySelectorAll('[data-wahl]').forEach((k) => k.addEventListener('click', () => {
    const an = !wahl.has(k.dataset.wahl); wahl[an ? 'add' : 'delete'](k.dataset.wahl);
    k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); pruefen();
  }));
  const senden = async (aktion, daten) => {
    const a = await schreibAnfrage(f, aktion, Object.assign({ id: m.id, ansicht: 'obmann' }, daten));
    const veraltet = a.fehler === 'STAND';   // Mitgliederliste inzwischen im Sheet geändert: Menü zu, Liste neu, Hinweis zeigen
    if (a.ok || veraltet) { delete d.dataset.neu; d.zu(); kurzMeldung(a.text || 'Gespeichert.', veraltet); } else pruefen();
    if ((a.ok || veraltet) && $('seite').dataset.seite === 'mitglieder') mitgliederLaden(b);
  };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (wartet) senden('reaktivZuweisen', { kader: gewaehlt() });
    else senden('kaderSetzen', { kader: gewaehlt(), vorher, zeile: m.zeile, vorname: m.vorname, nachname: m.nachname });
  });
  if (nein) nein.addEventListener('click', () => {   // 0.9.47: zweimal tippen, damit es nicht versehentlich passiert
    if (nein.dataset.sicher) { senden('reaktivZuweisen', { ablehnen: true, kader: [] }); return; }
    nein.dataset.sicher = '1'; nein.querySelector('span').textContent = 'Wirklich ablehnen?';
  });
}

async function mitgliederLaden(b) {
  const trainer = ansicht(b) !== 'obmann';
  const seite = $('seite').dataset.seite;
  const nr = ++mitgliederAnfrage;
  const voll = await api('mitglieder', Object.assign({ token: lesen(SPEICHER.token) }, trainer ? { kader: mitgliederKader, ansicht: 'trainer' } : { alle: true, ansicht: 'obmann' })), r = voll.ok ? bereichMitglieder(voll) : voll, nurMx = !trainer && bereichAktiv(b) === 'mixed';   // 0.9.123: r = nur der offene Bereich
  if ($('seite').dataset.seite !== seite || nr !== mitgliederAnfrage) return;   // inzwischen weitergeblättert / neuere Anfrage
  const ziel = $('mitgliederInhalt');
  if (!ziel) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) {
    if (mitgliederKader && r.fehler === 'ROLLE') { mitgliederKader = ''; mitgliederLaden(b); return; }
    ziel.innerHTML = fehlerKarte(r.text || (r.fehler === 'NETZ' ? 'Offline – Mitgliederdaten werden nicht am Gerät gespeichert.' : 'Daten konnten nicht geladen werden.'));
    return;
  }
  const knoepfe = r.kaderListe.map((k) => `<button type="button" class="kader-knopf${k.name === mitgliederKader ? ' aktiv' : ''}" data-kader="${esc(k.name)}">${esc(k.name)} <span>${k.anzahl}</span></button>`).join('');
  /** Alles zu einer Person: Trainer:in in der aufgeklappten Zeile, Obmann im Menü (mgMenue). */
  const inhalt = (m) => {
    const zeilen = [
      ['Geburtsdatum', m.geburtsdatum || m.jahrgang], ['Kader', (m.kader || []).join(', ')],
      ['Telefon', m.mobil ? `<span class="tel-wert">${esc(m.mobil)}${telKnopf(m.mobil, m.vorname)}</span>` : '', true],
      ['E-Mail', m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : '', true],
      ['Adresse', [m.strasse, [m.plz, m.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
      ['Sonderregelung', m.sonder === true ? 'ja · kein Beitrag' : ''], ['Tarif', m.karte && m.karte.tarif], ['Mitglieds-ID', m.id]
    ].filter((z) => z[1]).map((z) => `<div class="karte-zeile"><span>${z[0]}</span><span>${z[2] ? z[1] : esc(z[1])}</span></div>`).join('');
    const bezahlt = r.obmann ? `<div class="bezahlt">${mitgliedFaelligHtml(m)}
        ${bezahltFelder(m).map(([f, t, wert, gem]) => `<label class="auswahl"><input type="checkbox" class="bezahlt-haken" data-feld="${f}" data-zeile="${m.zeile}" data-id="${esc(m.id)}" data-vorname="${esc(m.vorname)}" data-nachname="${esc(m.nachname)}"${wert ? ' checked' : ''}> ${esc(t)} bezahlt${gem ? ` <span class="marke marke-klein marke-gemeldet">Mitglied meldet bezahlt${typeof gem === 'string' ? ' · ' + esc(deDatum(gem)) : ''}</span>` : ''}</label>`).join('')}
        ${m.camp ? `<p class="hinweis klein">Camp angemeldet</p>${[['campAnz', 'Camp-Anzahlung'], ['campRest', 'Camp-Restbetrag']].map(([f, t]) => `<label class="auswahl"><input type="checkbox" class="bezahlt-haken" data-feld="${f}" data-zeile="${m.zeile}" data-id="${esc(m.id)}" data-vorname="${esc(m.vorname)}" data-nachname="${esc(m.nachname)}"${m[f] ? ' checked' : ''}> ${t} bezahlt</label>`).join('')}` : ''}
        <p class="meldung" role="status"></p></div>
        ${m.id ? `<form class="familie-form formular" data-id="${esc(m.id)}"><label>Familie verknüpfen mit Mitglieds-ID<input name="id2" placeholder="z. B. M0012" maxlength="8" autocapitalize="characters"></label>
          <div class="knopf-reihe"><button type="submit" class="knopf knopf-klein">Verknüpfen</button><button type="button" class="knopf knopf-klein knopf-leise familie-trennen">Trennen</button></div>
          <p class="meldung" role="status"></p></form>` : ''}` : '';
    const kindQr = m.id && !nurLesendObmann(benutzer) ? kindQrHtml(m.id, m.vorname) : '';
    return `<div class="mitglied-karte">${m.kopf && m.kopf.k ? '' : ohneZugangHtml(m, r.obmann, !!kindQr)}${zeilen}${beitrittHtml(m, r.obmann, !r.obmann || nurLesendObmann(benutzer))}${m.mobil || m.email ? `<div class="person-knoepfe" data-kontakt="${r.mitglieder.indexOf(m)}">${kontaktKnopf()}</div>` : ''}${bearbeitenHtml(m, r)}${bezahlt}${kindQr}</div>`;
  };
  const karte = (m) => `<li class="mit-kopf">${mitgliedKopf(m.kopf, m.vorname)}<details class="mitglied"><summary><strong>${esc(m.nachname)} ${esc(m.vorname)}</strong> <span class="leise">${esc(m.jahrgang || '')}</span>${m.kopf && m.kopf.k ? '' : '<span class="marke marke-klein marke-ohne-zugang">kein App-Zugang</span>'}</summary>
        ${inhalt(m)}</details></li>`;
  const personen = [], mg = r.obmann ? mgListen(r, personen) : null;
  const liste = !r.obmann && r.mitglieder ? `<section class="karte"><h2>${esc(r.kader)} · ${r.mitglieder.length} Mitglieder</h2>
      <ul class="mitglieder">${r.mitglieder.map(karte).join('')}</ul>
      <p class="hinweis klein">Als Trainer:in siehst du Name, Geburtsdatum und Telefon der Mitglieder deiner Kader.</p></section>` : '';
  const gemeldet = r.obmann && (r.zahlungenOffen || []).length ? `<section class="karte karte-hinweis" id="zahlungenOffen"><h2>Gemeldete Zahlungen · ${r.zahlungenOffen.length}</h2>
      <p class="hinweis klein">Diese Mitglieder haben „Ich habe bezahlt“ angehakt. Erst mit deinem Haken ist die Zahlung bestätigt.</p>
      <ul class="zahlungen-offen">${r.zahlungenOffen.map((x) => `<li><label class="auswahl"><input type="checkbox" class="bezahlt-haken" data-feld="${esc(x.feld)}" data-zeile="${x.zeile}" data-id="${esc(x.id)}" data-vorname="${esc(x.vorname)}" data-nachname="${esc(x.nachname)}">
        <span><strong>${esc(x.nachname)} ${esc(x.vorname)}</strong> · ${esc(x.text)} · ${euro(x.betrag)}<br><span class="hinweis klein">${esc((x.kader || []).join(', '))}${x.am ? ' · gemeldet am ' + esc(deDatum(x.am)) : ''}</span></span></label></li>`).join('')}</ul>
      <div class="bezahlt"><p class="meldung" role="status"></p></div></section>` : '';
  // 0.9.115 (Basti 27.12.): Anmeldungen aus der App gelten erst nach der Bestätigung
  const nurLesen = r.obmann && nurLesendObmann(benutzer);
  const anmeldungen = r.obmann && (r.anmeldungen || []).length ? `<section class="karte karte-hinweis" id="anmeldungenOffen"><h2>Anmeldung bestätigen</h2>
      <p class="hinweis klein">Erst mit deiner Bestätigung kommt die Person in die Mitgliederliste und bekommt den Mitgliederzugang. Nach dem Formular weist du gleich den Kader zu, Erwachsene bei Mixed und Hobby kommen direkt in ihren Schnupperkader.</p>
      ${r.anmeldungen.map((x) => `<form class="anmeldung-form formular" data-id="${esc(x.id)}"><p><strong>${esc(x.nachname)} ${esc(x.vorname)}</strong><br><span class="hinweis klein">${esc([x.geburtsdatum ? 'geb. ' + x.geburtsdatum : '', x.am ? 'eingereicht am ' + deDatum(x.am) : '', x.kader.length ? 'geschnuppert in ' + x.kader.join(', ') : '', x.eingeladenVon ? 'eingeladen von ' + x.eingeladenVon : ''].filter(Boolean).join(' · '))}</span></p>
        ${x.frage ? `<p>Erwachsen, möchte Mitglied werden.${x.kader.length ? ` Mit „Bestätigen“ gleich in <strong>${esc(x.kader.join(', '))}</strong>.` : ''}</p>` : ''}
        ${x.doppelt ? `<p class="anm-warnung">Steht schon in der Mitgliederliste (${esc(x.doppelt)}).</p>` : ''}
        ${x.familie.length || x.konto ? `<p class="anm-familie">${x.familie.length ? `Gleiche E-Mail-Adresse wie <strong>${esc(x.familie.join(', '))}</strong>.` : ''}${x.konto ? ` Wird mit dem Zugang von <strong>${esc(x.konto)}</strong> verknüpft.` : ''}</p>` : ''}
        <details><summary>Angaben ansehen</summary><div class="mitglied-karte">${[['Telefon', x.mobil], ['E-Mail', x.email], ['Adresse', x.adresse]].filter((z) => z[1]).map((z) => `<div class="karte-zeile"><span>${z[0]}</span><span>${esc(z[1])}</span></div>`).join('')}
          ${x.notiz ? `<p class="hinweis klein">${esc(x.notiz).replace(/\n/g, '<br>')}</p>` : ''}</div></details>
        ${x.pdf && !nurLesen ? '<button type="button" class="knopf-mini" data-anm-pdf>📄 Formular herunterladen</button><div class="pdf-ziel"></div>' : ''}
        ${nurLesen ? '' : `<div class="knopf-reihe"><button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>Bestätigen</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-ablehnen><span>Ablehnen</span></button></div>`}<p class="meldung" role="status"></p></form>`).join('')}</section>` : '';
  // 0.9.91: Mama/Papa hat ein Kind genannt, das nicht unter ihrer E-Mail-Adresse steht
  const eltern = r.obmann && (r.elternAnfragen || []).length ? `<section class="karte karte-hinweis" id="elternAnfragen"><h2>Elternteil bestätigen</h2>
      <p class="hinweis klein">Diese Kinder stehen nicht unter der E-Mail-Adresse des Zugangs. Bestätige nur, wenn du die Person kennst: Sie sieht danach das ganze Profil des Kindes und kann zu- und absagen.</p>
      ${r.elternAnfragen.map((x) => `<form class="eltern-form formular" data-id="${esc(x.id)}"><p><strong>${esc(x.wer)} von „${esc(x.kind)}“?</strong><br><span class="hinweis klein">${esc(x.mail)} · Zugang ${esc(x.konto)}${x.am ? ' · ' + esc(deDatum(x.am)) : ''}</span></p>
        ${x.vorschlaege.length ? x.vorschlaege.map((v, i) => `<label class="auswahl"><input type="radio" name="mitglied" value="${esc(v.id)}"${i === 0 && x.vorschlaege.length === 1 ? ' checked' : ''}> <span>${esc(v.name)} <span class="hinweis klein">${esc([v.id].concat(v.kader).join(' · '))}</span></span></label>`).join('')
    : '<label>Kein Mitglied mit diesem Namen gefunden. Mitglieds-ID eingeben:<input name="mitglied" maxlength="8" placeholder="z. B. M0012" autocomplete="off"></label>'}
        <div class="knopf-reihe"><button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>Bestätigen</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-ablehnen><span>Ablehnen</span></button></div><p class="meldung" role="status"></p></form>`).join('')}</section>` : '';
  // 0.9.102: Elternteil will zum ersten Mal im Fanshop einkaufen – der Obmann gibt einmal frei
  const einkauf = r.obmann && (r.shopAnfragen || []).length ? `<section class="karte karte-hinweis" id="shopAnfragen"><h2>Einkauf freigeben</h2>
      <p class="hinweis klein">Gehört die E-Mail-Adresse wirklich Mama oder Papa und nicht dem Kind? Dann darf die Person im Fanshop einkaufen. Du entscheidest nur einmal.</p>
      ${r.shopAnfragen.map((x) => `<form class="shop-form formular" data-id="${esc(x.id)}"><p><strong>${esc(x.wer)} von ${esc(x.kinder.map((k) => k.name + (k.alter === null ? '' : ' (' + k.alter + ')')).join(', '))}</strong><br><span class="hinweis klein">${esc(x.mail)}${x.am ? ' · ' + esc(deDatum(x.am)) : ''}</span></p>
        <div class="knopf-reihe"><button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>Ja, darf einkaufen</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-ablehnen><span>Nein</span></button></div><p class="meldung" role="status"></p></form>`).join('')}</section>` : '';
  /** Knöpfe und Felder aus inhalt(m) verbinden, auf der Seite oder im Menü. kader = Auswahl der Kader im Menü. */
  const inhaltBinden = (wurzel, kader) => {
    wurzel.querySelectorAll('[data-kontakt]').forEach((x) => kontaktBinden(x, () => r.mitglieder[x.dataset.kontakt]));   // 0.9.74
    wurzel.querySelectorAll('.mitglied-bearbeiten').forEach((f) => mitgliedBearbeitenVerbinden(f, b, kader));
    kindQrVerbinden(wurzel);
    beitrittBinden(wurzel, (id) => r.mitglieder.find((x) => x.id === id), true);   // 0.9.118
    wurzel.querySelectorAll('.bezahlt-haken').forEach((h) => h.addEventListener('change', async () => {
      const m = (h.closest('.bezahlt') || h.closest('section').querySelector('.bezahlt')).querySelector('.meldung');
      h.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
      const a = await api('mitgliedBezahlt', { token: lesen(SPEICHER.token), zeile: Number(h.dataset.zeile), id: h.dataset.id,
        vorname: h.dataset.vorname, nachname: h.dataset.nachname, feld: h.dataset.feld, wert: h.checked });
      h.disabled = false;
      if (!a.ok) h.checked = !h.checked;
      else { beitragWeg.delete(h.dataset.id + '|' + h.dataset.feld); const d = h.closest('dialog'); if (d) d.dataset.neu = '1'; }   // 0.9.90
      m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
    }));
    wurzel.querySelectorAll('.familie-form').forEach((f) => {
      const los = async (trennen) => {
        const m = f.querySelector('.meldung'), id2 = f.id2.value.trim().toUpperCase();
        if (!id2) { m.textContent = 'Bitte die Mitglieds-ID der anderen Person eingeben.'; m.classList.add('fehler'); return; }
        f.querySelectorAll('button').forEach((k) => { k.disabled = true; });
        m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
        const a = await api('familieVerknuepfen', { token: lesen(SPEICHER.token), id1: f.dataset.id, id2, trennen });
        f.querySelectorAll('button').forEach((k) => { k.disabled = false; });
        m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
      };
      f.addEventListener('submit', (e) => { e.preventDefault(); los(false); });
      f.querySelector('.familie-trennen').addEventListener('click', () => los(true));
    });
  };
  ziel.innerHTML = `${bereichRestHtml(r)}${mg ? mg.offen : ''}${anmeldungen}${eltern}${einkauf}${gemeldet}${mg ? mg.kader : `<section class="karte"><h2>Meine Kader</h2>
      <div class="kader-liste">${knoepfe || '<p class="hinweis">Keine Kader gefunden.</p>'}</div></section>${liste}`}
      ${r.obmann && !nurMx ? `<section class="karte" id="zugaengeKarte"><h2>Zugänge prüfen</h2>
        <p class="hinweis klein">Vergleicht App-Benutzer mit der Mitgliederliste (nur lesen, ändert nichts).</p>
        <button type="button" class="knopf knopf-leise knopf-klein" id="knopfZugaenge">Jetzt prüfen</button><div id="zugaengeErgebnis"></div></section>` : ''}
      ${r.obmann && !nurMx && !nurLesendObmann(benutzer) ? abgleichKarteHtml() : ''}
      ${r.obmann && !nurMx ? '<div id="verteilerInhalt"></div>' : ''}`;
  const andere = ziel.querySelector('[data-anderer-bereich]');
  if (andere) andere.addEventListener('click', () => bereichOeffnen(andere.dataset.andererBereich));
  const kz = $('knopfZugaenge');
  if (kz) kz.addEventListener('click', async () => {
    const z = $('zugaengeErgebnis');
    z.innerHTML = '<p class="hinweis">Wird geprüft …</p>';
    const a = await api('zugaengePruefen', { token: lesen(SPEICHER.token), ansicht: 'obmann' }, 60000);
    if (!a.ok) { z.innerHTML = `<p class="meldung fehler">${esc(a.text || 'Prüfung fehlgeschlagen.')}</p>`; return; }
    const teile = [['ohneZugang', 'Mitglieder mit E-Mail, aber ohne App-Zugang', '„Mitgliederkarten anlegen“ legt sie an.'],
      ['ohneId', 'Mitglieder ohne Mitglieds-ID', '„Mitgliederkarten anlegen“ vergibt IDs.'],
      ['hakenAus', 'Zugänge mit ausgeschaltetem Aktiv-Haken', 'Können sich nicht anmelden – auch nicht zum Reaktivieren.'],
      ['mehrfach', 'Mitglieds-ID in mehreren Zugängen', 'Gewollt bei Eltern + eigenem Kind-Zugang, sonst zusammenführen.'],
      ['gleicheMail', 'Gleiche E-Mail in mehreren Zugängen', ''],
      ['unbekannteId', 'Zugänge mit ID, die es in der Mitgliederliste nicht gibt', ''],
      ['kindZugang', 'Eigene Kind-QR-Zugänge', 'Zur Info.']];
    z.innerHTML = a.summe ? teile.filter(([k]) => a[k].length).map(([k, t, h]) => `<details class="pruef-gruppe"><summary>${esc(t)} <span class="marke marke-klein">${a[k].length}</span></summary>
        ${h ? `<p class="hinweis klein">${esc(h)}</p>` : ''}<ul class="liste">${a[k].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')
      : '<p class="bz-ok">✓ Alles stimmig.</p>';
  });
  const ad = $('abgleichDatei');
  if (ad) ad.addEventListener('change', () => { if (ad.files[0]) abgleichStarten(ad.files[0], b); ad.value = ''; });
  if (mg) {   // Bilder erst laden, wenn eine Karte offen ist
    ziel.querySelectorAll('.fin-klapp').forEach((k) => { if (k.open) bilderLaden(k); k.addEventListener('toggle', () => { if (k.open) bilderLaden(k); }); });
    const oeffnen = (x) => mgMenue(x, voll, b, x.reakt && x.reakt.wartet ? '' : inhalt(x.m), inhaltBinden);
    ziel.querySelectorAll('[data-person]').forEach((k) => k.addEventListener('click', () => oeffnen(personen[k.dataset.person])));
    mgBereicheBinden(ziel, r, oeffnen);   // 0.9.118
    const neu = mgOeffnen ? personen.findIndex((x) => x.m.id === mgOeffnen) : -1;   // 0.9.115
    mgOeffnen = '';
    if (neu >= 0) ziel.querySelector(`[data-person="${neu}"]`).click();
  } else bilderLaden(ziel);   // 0.9.34
  ziel.querySelectorAll('.shop-form').forEach((f) => {   // 0.9.102
    const senden = async (ja) => {
      const a = await schreibAnfrage(f, 'shopEntscheiden', { id: f.dataset.id, ja, ansicht: 'obmann' });
      if (a && a.ok) f.querySelectorAll('button').forEach((k) => { k.disabled = true; });
    };
    f.addEventListener('submit', (e) => { e.preventDefault(); senden(true); });
    const nein = f.querySelector('[data-ablehnen]');
    nein.addEventListener('click', () => {
      if (nein.dataset.sicher) { senden(false); return; }
      nein.dataset.sicher = '1'; nein.querySelector('span').textContent = 'Wirklich nicht?';
    });
  });
  ziel.querySelectorAll('.anmeldung-form').forEach((f) => {   // 0.9.115
    const senden = async (daten) => {
      const a = await schreibAnfrage(f, 'anmeldungEntscheiden', Object.assign({ id: f.dataset.id, ansicht: 'obmann' }, daten));
      if (!a || !a.ok) return;
      kurzMeldung(a.text);
      if (a.id && !(a.kader || []).length) { mgOeffnen = a.id; finOffen.add('m:–'); }   // gleich weiter mit dem Kader
      if ($('seite').dataset.seite === 'mitglieder') mitgliederLaden(b);
    };
    f.addEventListener('submit', (e) => { e.preventDefault(); senden({}); });
    const nein = f.querySelector('[data-ablehnen]'), pdf = f.querySelector('[data-anm-pdf]');
    if (nein) nein.addEventListener('click', () => {
      if (nein.dataset.sicher) { senden({ ablehnen: true }); return; }
      nein.dataset.sicher = '1'; nein.querySelector('span').textContent = 'Wirklich ablehnen?';
    });
    if (pdf) pdf.addEventListener('click', async () => {
      const z = f.querySelector('.pdf-ziel');
      pdf.disabled = true; z.innerHTML = '<p class="hinweis klein">Wird geladen …</p>';
      const a = await api('anmeldungPdf', { token: lesen(SPEICHER.token), id: f.dataset.id, ansicht: 'obmann' }, 60000);
      pdf.disabled = false;
      if (a.ok) pdfZeigen(z, a.pdf, a.name); else z.innerHTML = `<p class="meldung fehler">${esc(a.text || 'Nicht geladen.')}</p>`;
    });
  });
  ziel.querySelectorAll('.eltern-form').forEach((f) => {   // 0.9.91
    const senden = async (daten) => {
      const a = await schreibAnfrage(f, 'einstiegEntscheiden', Object.assign({ id: f.dataset.id, ansicht: 'obmann' }, daten));
      if (a && a.ok) f.querySelectorAll('button, input').forEach((k) => { k.disabled = true; });
    };
    f.addEventListener('submit', (e) => { e.preventDefault(); const w = new FormData(f).get('mitglied'); if (!w) { f.querySelector('.meldung').textContent = 'Bitte das Kind auswählen.'; return; } senden({ mitglied: w }); });
    const nein = f.querySelector('[data-ablehnen]');
    nein.addEventListener('click', () => {
      if (nein.dataset.sicher) { senden({ ablehnen: true }); return; }
      nein.dataset.sicher = '1'; nein.querySelector('span').textContent = 'Wirklich ablehnen?';
    });
  });
  ziel.querySelectorAll('.kader-knopf').forEach((k) => k.addEventListener('click', () => {
    mitgliederKader = k.dataset.kader;
    ziel.querySelectorAll('.kader-knopf').forEach((x) => x.classList.toggle('aktiv', x === k));   // 0.9.58: Tipp sofort sichtbar, die Liste folgt
    mitgliederLaden(b);
  }));
  inhaltBinden(ziel);
  if (r.obmann && !nurMx) {   // Werkzeuge für den ganzen Verein stehen nur im ersten Bereich
    verteilerLaden();
    if ($('anmeldungImport') && !$('anmImportDatei')) anmeldungImportKarte(voll.kaderListe.map((k) => k.name));
    if ($('kartenAnlegen') && !$('formKarten')) kartenAnlegenKarte();
  }
}

async function verteilerLaden() {
  const r = await api('verteiler', { token: lesen(SPEICHER.token) });
  const ziel = $('verteilerInhalt');
  if (!ziel || !r.ok) return;
  ziel.innerHTML = `<section class="karte"><h2>E-Mail-Verteiler</h2>
      <form id="formVerteiler" class="formular">
        <label>Verteiler<select name="kader">${r.verteiler.map((v) => `<option value="${esc(v.kader)}">${esc(v.kader)} · ${v.mitMail} Adressen${v.mitglieder > v.mitMail ? ` (${v.mitglieder - v.mitMail} ohne Mail)` : ''}</option>`).join('')}</select></label>
        <label>Betreff<input type="text" name="betreff" maxlength="150" required></label>
        <label>Text<textarea name="text" rows="5"></textarea></label>
        <p class="hinweis klein">Erstellt einen Entwurf im Vereins-Gmail (An: Vereinsadresse, Mitglieder in BCC, je 49). Es wird nichts automatisch gesendet.</p>
        <button type="submit" class="knopf">Entwurf erstellen</button>
        <p class="meldung" role="status" aria-live="polite"></p>
      </form></section>`;
  const f = $('formVerteiler');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'verteilerEntwurf', { kader: f.kader.value, betreff: f.betreff.value.trim(), text: f.text.value });
  });
}

// ── Obmann ──

const PRAE_KURZ = { übermittelt: 'eingereicht', freigegeben: 'frei', überwiesen: 'bezahlt', zurückgewiesen: 'zurück' };

/** 0.9.87 (Basti 25.12.): „PRAE & Gehalt“ = zwei aufklappbare Karten im Layout der Trikots: PRAE und Trainergehalt. */
function seiteObmann() {
  const saetze = seitenZusatz === 'saetze';   // über den Link „Sätze“: aufgeklappt und ganz oben
  if (saetze) finOffen.add('s:gehalt').add('u:rollen').add('u:bonus');
  const prae = finKlapp('s:prae', 'pdf', 'PRAE', '<span id="praeInfo">Freigeben, Monate, Archiv</span>',
    '<div id="praeFreigaben"><p class="hinweis">Wird geladen …</p></div><div id="obmannInhalt"><p class="hinweis">Wird geladen …</p></div>', { id: 'praeKlapp', gold: saetze });
  const gehalt = finKlapp('s:gehalt', 'euro', 'Trainergehalt', 'Sätze und Kader-Bonus', '<div id="gehaltInhalt"><p class="hinweis">Wird geladen …</p></div>', { id: 'gehaltKlapp', gold: !saetze });
  return `<div class="fin-gruppen">${saetze ? gehalt + prae : prae + gehalt}</div>`;
}

function obmannLaden() {
  datenLaden('obmann', 'obmann', {}, (r, ausGeraet, fehler) => {
    const ziel = $('obmannInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const kopf = r.monate.map((m) => `<th scope="col">${MON[m.monat - 1]}${m.vor ? ' ' + String(m.jahr).slice(-2) : ''}</th>`).join('');
    const zeilen = r.trainer.map((t) => `<tr><th scope="row">${esc(t.name)}</th>${r.monate.map((m) => {
      const z = t.zellen[m.key];
      if (!z) return '<td class="zelle-leer">–</td>';
      const titel = [z.status, z.summe ? z.summe + ' €' : '', z.begruendung].filter(Boolean).join(' · ');
      return `<td class="zelle-${PRAE_KLASSE[z.status] || 'warn'}" data-info="${esc(t.name + ', ' + MON[m.monat - 1] + ' ' + m.jahr + ': ' + titel)}" tabindex="0">${esc(PRAE_KURZ[z.status] || z.status)}</td>`;
    }).join('')}</tr>`).join('');
    ziel.innerHTML = finUnter('u:matrix', 'kalender', 'PRAE je Monat', `${r.trainer.length} Trainer:innen`, `
        <div class="tabelle-scroll"><table class="tabelle matrix"><thead><tr><th>Trainer:in</th>${kopf}</tr></thead><tbody>${zeilen}</tbody></table></div>
        <p class="hinweis" id="matrixInfo" aria-live="polite">Feld antippen zeigt Summe und Begründung. – = noch nicht eingereicht.</p>
        ${standZeile(r, ausGeraet)}`) + `${finPraeArchiv(r.trainer.flatMap((t) => r.monate.filter((m) => t.zellen[m.key]).map((m) => ({ name: t.name, jahr: m.jahr, monat: m.monat, status: t.zellen[m.key].status, summe: t.zellen[m.key].summe }))))}`;
    ziel.querySelectorAll('td[data-info]').forEach((td) => {
      const zeigen = () => { $('matrixInfo').textContent = td.dataset.info; };
      td.addEventListener('click', zeigen);
      td.addEventListener('keydown', (e) => { if (e.key === 'Enter') zeigen(); });
    });
  });
}

// ═════════════════════════════ 0.8.0 ═════════════════════════════
// Einladung per QR-Code, Probetrainings, Mitgliedskarte, Anmeldung, JK-Hallensperren, Unterschrift, PRAE-Freigabe

/** Bibliothek aus vendor/ bei Bedarf nachladen (klassisches Skript, setzt eine globale Variable). */
const bibliotheken = {};
function bibliothek(pfad, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  if (!bibliotheken[pfad]) {
    bibliotheken[pfad] = new Promise((ok, fehler) => {
      const s = document.createElement('script');
      s.src = pfad; s.async = true;
      s.onload = () => (window[globalName] ? ok(window[globalName]) : fehler(new Error('Bibliothek fehlt')));
      s.onerror = () => { delete bibliotheken[pfad]; fehler(new Error('Laden fehlgeschlagen – Internet prüfen.')); };
      document.head.appendChild(s);
    });
  }
  return bibliotheken[pfad];
}
const qrLaden = () => bibliothek('./vendor/qrcode/qrcode.js', 'qrcode');
const pdfLibLaden = () => bibliothek('./vendor/pdf-lib/pdf-lib.min.js', 'PDFLib');

function b64AusBytes(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function bytesAusB64(b64) {
  const s = atob(b64), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

/** PDF (Base64) anzeigen: neuer Tab bzw. Vorschau unter dem Knopf. */
function pdfZeigen(ziel, b64, name) {
  const url = URL.createObjectURL(new Blob([bytesAusB64(b64)], { type: 'application/pdf' }));
  ziel.innerHTML = `<p><a class="knopf knopf-klein" href="${url}" target="_blank" rel="noopener">📄 ${esc(name || 'PDF')} öffnen</a>
      <a class="knopf-mini" href="${url}" download="${esc(name || 'formular.pdf')}">Herunterladen</a></p>`;
  try { window.open(url, '_blank', 'noopener'); } catch (e) { /* Popup gesperrt → Link */ }
}

// ── Unterschrift (Zeichenfeld) ──

function zeichenfeld(canvas) {
  const ctx = canvas.getContext('2d');
  let malt = false, leer = true, letzte = null;
  const groesse = () => {
    const r = canvas.getBoundingClientRect(), f = window.devicePixelRatio || 1;
    canvas.width = Math.round(r.width * f); canvas.height = Math.round(r.height * f);
    ctx.setTransform(f, 0, 0, f, 0, 0);
    ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1f4a';
    leer = true;
  };
  groesse();
  const punkt = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); malt = true; letzte = punkt(e);
    ctx.beginPath(); ctx.arc(letzte.x, letzte.y, 1.2, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); leer = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!malt) return;
    e.preventDefault();
    const p = punkt(e);
    ctx.beginPath(); ctx.moveTo(letzte.x, letzte.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    letzte = p; leer = false;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => canvas.addEventListener(t, () => { malt = false; }));
  return {
    leer: () => leer,
    loeschen: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); leer = true; },
    /** PNG, auf den gezeichneten Bereich zugeschnitten, transparent */
    png() {
      const w = canvas.width, h = canvas.height, d = ctx.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 <= x0 || y1 <= y0) return '';
      const rand = 8, c = document.createElement('canvas');
      c.width = x1 - x0 + 2 * rand; c.height = y1 - y0 + 2 * rand;
      c.getContext('2d').drawImage(canvas, x0 - rand, y0 - rand, c.width, c.height, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    }
  };
}

/** 0.9.65 (Basti 23.12.): Unterschrift ganz unten im Profil – für alle, deren Unterschrift auf ein PRAE-Formular kommt. */
function mitUnterschrift(b) { return !istGast(b) && !istFan(b) && (hatRolle(b, 'trainer') || hatRolle(b, 'obmann')); }
function unterschriftWeg() { return `${ansichtMoeglich(benutzer, 'spieler') ? 'Ansicht Mitglied' : 'Trainer-Ansicht'} → Profil → ganz unten „Meine Unterschrift“`; }

// ── 0.9.65 (Basti 23.12.): Bankdaten im Profil – nur Trainer:innen; lesen kann sie nur der Kassier. Nie am Gerät speichern. ──

function bankKarteHtml() {
  return `<section class="karte" id="bankKarte"><h2>Bankdaten</h2>
    <p class="hinweis klein">🔒 Deine Bankdaten erscheinen nur in der Kassier-Ansicht, nicht bei Mitgliedern, Trainer:innen oder Obmann. Sie werden ausschließlich zum Auszahlen deiner PRAE verwendet. Deine IBAN steht außerdem auf dem PRAE-Formular, das du beim Obmann einreichst.</p>
    <div class="bank-inhalt"><p class="hinweis">Wird geladen …</p></div></section>`;
}

/** Prüfziffer einer IBAN (Modulo 97); Österreich hat immer 20 Stellen. */
function ibanOk(iban) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (/^AT/.test(iban) && !/^AT\d{18}$/.test(iban))) return false;
  return [...(iban.slice(4) + iban.slice(0, 4))].map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))).join('').split('').reduce((rest, z) => (rest * 10 + Number(z)) % 97, 0) === 1;
}

async function bankKarteLaden() {
  const r = await api('bankdaten', { token: lesen(SPEICHER.token) });
  const inhalt = document.querySelector('#bankKarte .bank-inhalt');
  if (!inhalt) return;
  if (!r.ok) { inhalt.innerHTML = `<p class="meldung fehler">${esc(r.text || (r.fehler === 'NETZ' ? 'Offline – Bankdaten werden nicht am Gerät gespeichert.' : 'Nicht geladen.'))}</p>`; return; }
  inhalt.innerHTML = `<div class="karte-zeile"><span>Kontoinhaber:in</span><span>${esc(r.inhaber)}</span></div>
    <form class="formular" id="formBank" autocomplete="off" novalidate>
      <label>Name der Bank<input name="bank" maxlength="80" value="${esc(r.bank)}"></label>
      <label>IBAN<input name="iban" maxlength="42" autocapitalize="characters" spellcheck="false" value="${esc(ibanText(r.iban))}"></label>
      <label>BIC *<input name="bic" maxlength="14" autocapitalize="characters" spellcheck="false" value="${esc(r.bic)}"></label>
      <p class="hinweis klein">* Nur bei einem Auslandskonto nötig.</p>
      <button type="submit" class="knopf knopf-klein">Bankdaten speichern</button><p class="meldung" role="status" aria-live="polite"></p></form>`;
  const f = $('formBank');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const glatt = (x) => x.replace(/\s+/g, '').toUpperCase(), d = { bank: f.bank.value.trim(), iban: glatt(f.iban.value), bic: glatt(f.bic.value) };
    const leer = !d.bank && !d.iban && !d.bic;
    const falsch = leer ? '' : !d.bank ? ['bank', 'Bitte den Namen der Bank eintragen.'] : !ibanOk(d.iban) ? ['iban', 'Diese IBAN stimmt nicht. Bitte noch einmal prüfen.']
      : d.bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(d.bic) ? ['bic', 'Der BIC hat 8 oder 11 Zeichen. Bitte noch einmal prüfen oder leer lassen.'] : '';
    if (falsch) { const m = f.querySelector('.meldung'); m.textContent = falsch[1]; m.classList.add('fehler'); f[falsch[0]].focus(); return; }
    const a = await schreibAnfrage(f, 'bankdatenSpeichern', d);
    if (a.ok) { f.iban.value = ibanText(d.iban); f.bic.value = d.bic; }
  });
}

function unterschriftKarte() {
  return `<section class="karte" id="unterschriftKarte"><h2>Meine Unterschrift</h2><div class="unterschrift-inhalt"><p class="hinweis">Wird geladen …</p></div></section>`;
}

async function unterschriftLaden() {
  const karte = $('unterschriftKarte');
  if (!karte) return;
  const inhalt = karte.querySelector('.unterschrift-inhalt');
  const r = await api('unterschrift', { token: lesen(SPEICHER.token) });
  if (!$('unterschriftKarte')) return;
  if (!r.ok) { inhalt.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const zeichnen = (neu) => {
    inhalt.innerHTML = `${r.vorhanden && !neu ? `<img class="unterschrift-bild" alt="Deine Unterschrift" src="data:image/png;base64,${r.png}">
        <p class="hinweis klein">Wird beim Übermitteln automatisch aufs PRAE-Formular gesetzt${hatRolle(benutzer, 'obmann') ? ' – und beim Freigeben als Unterschrift des Vereins' : ''}.</p>
        <form class="formular" id="formUnterschriftWeg"><button type="button" class="knopf knopf-leise knopf-klein" id="knopfNeuZeichnen">Neu zeichnen</button>
        <button type="submit" class="knopf-mini">Löschen</button><p class="meldung" role="status"></p></form>`
      : `<p class="hinweis klein">Mit Finger oder Stift unterschreiben. ${r.vorhanden ? '' : 'Ohne Unterschrift wird das PRAE-Formular unsigniert erstellt.'}</p>
        <canvas class="unterschrift-feld" id="unterschriftFeld" aria-label="Unterschriftsfeld"></canvas>
        <form class="formular" id="formUnterschrift"><div class="zeile-2"><button type="button" class="knopf knopf-leise knopf-klein" id="knopfFeldLeeren">Leeren</button>
        <button type="submit" class="knopf knopf-klein">Unterschrift speichern</button></div><p class="meldung" role="status"></p></form>`}`;
    if (r.vorhanden && !neu) {
      $('knopfNeuZeichnen').addEventListener('click', () => zeichnen(true));
      const fw = $('formUnterschriftWeg');
      fw.addEventListener('submit', (e) => {
        e.preventDefault();
        const k = fw.querySelector('button[type=submit]');
        if (fw.dataset.sicher !== '1') { fw.dataset.sicher = '1'; k.textContent = 'Wirklich löschen?'; k.classList.add('knopf-warn'); return; }
        schreibAnfrage(fw, 'unterschriftSpeichern', { loeschen: true }, () => { benutzer.hatUnterschrift = false; schreiben(SPEICHER.benutzer, JSON.stringify(benutzer)); unterschriftLaden(); });
      });
      return;
    }
    const feld = zeichenfeld($('unterschriftFeld'));
    $('knopfFeldLeeren').addEventListener('click', () => feld.loeschen());
    const f = $('formUnterschrift');
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const png = feld.png();
      if (!png) { const m = f.querySelector('.meldung'); m.textContent = 'Bitte zuerst unterschreiben.'; m.classList.add('fehler'); return; }
      schreibAnfrage(f, 'unterschriftSpeichern', { png }, () => { benutzer.hatUnterschrift = true; schreiben(SPEICHER.benutzer, JSON.stringify(benutzer)); setTimeout(unterschriftLaden, 800); });
    });
  };
  zeichnen(false);
}

// ── Einladung per QR-Code (Trainer:in / Obmann) ──

/** 0.9.115 (Basti 27.12.): Trainer:innen laden nur zum Schnuppern ein, persönlich lädt der Obmann ein. */
function darfPersoenlich() { return ansicht(benutzer) === 'obmann' && !nurLesendObmann(benutzer); }

function probeKarteHtml() {
  return `<section class="karte" id="probeKarte"><h2>${darfPersoenlich() ? 'Spieler:in einladen' : 'Schnupperer'}</h2><div class="probe-inhalt"><p class="hinweis">Wird geladen …</p></div></section>`;
}

const PROBE_MARKE = { offen: 'Einladung offen', Probetraining: 'Probetraining', Zahlungsmail: 'Zahlungsmail-Entwurf', Mitglied: 'Mitglied', 'Anmeldung offen': 'Anmeldung offen' };

async function probeLaden() {
  const karte = $('probeKarte');
  if (!karte) return;
  const inhalt = karte.querySelector('.probe-inhalt');
  const r = await api('probeListe', { token: lesen(SPEICHER.token) });
  if (!$('probeKarte')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { inhalt.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const w = bereichAktiv(benutzer), kaderDa = r.kaderListe.filter((k) => bereichPasst([k], w)), leute = r.liste.filter((p) => bereichPasst(p.kader, w));   // 0.9.123
  const kaderWahl = (name, gewaehlt) => `<div class="auswahl-gitter">${[...new Set(kaderDa.concat(gewaehlt || []))].map((k) => `<label class="auswahl"><input type="checkbox" name="${name}" value="${esc(k)}"${(gewaehlt || []).indexOf(k) >= 0 ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div>`;
  const person = (p) => {
    if (p.status === 'offen' || p.status === 'Schnupper-QR') {
      const qr = p.status === 'Schnupper-QR';
      return `<li class="probe"><div class="probe-kopf"><strong>${qr ? 'Schnupper-QR' : 'Einladung'}</strong><span class="marke marke-klein">${qr ? 'gültig' : 'offen'} bis ${esc(new Date(p.gueltigBis).toLocaleDateString('de-AT'))}</span></div>
        ${p.kader.length ? `<span class="leise klein">${esc(p.kader.join(', '))}${!p.eigene ? ' · von ' + esc(p.von) : ''}</span>` : ''}
        <form class="probe-weg" data-erstellt="${esc(p.erstellt)}"><button type="submit" class="knopf-mini">${qr ? 'QR-Code löschen' : 'Einladung löschen'}</button><p class="meldung" role="status"></p></form></li>`;
    }
    const fortschritt = p.status === 'Mitglied' ? '' : `<span class="probe-zahl">${Math.min(p.probetrainings, r.anzahl)}/${r.anzahl} ${p.gast ? 'Schnuppertrainings' : 'Probetrainings'}</span>`;
    return `<li class="probe"><div class="probe-kopf"><strong>${esc(p.name)}${p.gast ? ` <span class="leise klein">Gast ${esc(p.gastId)}</span>` : ''}</strong><span class="marke marke-klein${p.status === 'Mitglied' ? ' antwort-zu' : ''}">${esc(PROBE_MARKE[p.status] || p.status)}</span></div>
      <div class="probe-werte">${fortschritt}${p.kader.length ? `<span>${esc(p.kader.join(', '))}</span>` : '<span class="rot">Kader fehlt</span>'}
        ${p.mobil ? `<a href="tel:${esc(p.mobil.replace(/[^+\d]/g, ''))}">${esc(p.mobil.replace(/^'/, ''))}</a>` : ''}${!p.eigene ? `<span class="leise">eingeladen von ${esc(p.von)}</span>` : ''}</div>
      ${p.status === 'Zahlungsmail' ? '<p class="hinweis klein">Die Zahlungsmail liegt als Entwurf im Vereins-Gmail – bitte dort prüfen und senden.</p>' : ''}
      ${p.status === 'Anmeldung offen' ? '<p class="hinweis klein">Fertig geschnuppert – die App zeigt ihr/ihm jetzt nur noch die Anmeldung.</p>' : ''}
      ${p.status !== 'Mitglied' ? `<details class="aktion aktion-neutral"${p.kader.length ? '' : ' open'}><summary>Kader zuordnen</summary>
        <form class="probe-kader formular" data-email="${esc(p.schluessel || p.email)}">${kaderWahl('kader', p.kader)}
          <button type="submit" class="knopf knopf-klein">Speichern</button><p class="meldung" role="status"></p></form></details>
        <form class="probe-weg" data-email="${esc(p.schluessel || p.email)}"><button type="submit" class="knopf-mini">Probetraining beenden</button><p class="meldung" role="status"></p></form>` : ''}
    </li>`;
  };
  const persoenlich = darfPersoenlich();
  inhalt.innerHTML = (persoenlich ? `<p class="hinweis klein">Erzeugt einen QR-Code. Wer ihn scannt, trägt Name, E-Mail und Telefon ein und ist sofort als Spieler:in in der App – ohne SMS, ohne Code. Ein QR-Code gilt für eine Person und ${'7'} Tage. Nach ${r.anzahl} Probetrainings liegt die Zahlungsmail als Entwurf im Vereins-Gmail.</p>
    <form id="formEinladung" class="formular">
      <details class="aktion aktion-neutral"><summary>Kader gleich mitgeben (optional)</summary>${kaderWahl('kader', [])}</details>
      <button type="submit" class="knopf">QR-Code erstellen</button><p class="meldung" role="status" aria-live="polite"></p>
    </form>
    <div id="qrAnzeige"></div>` : ansicht(benutzer) === 'trainer' ? `<p class="hinweis klein">QR-Code zum Schnuppern zeigen, gilt für beliebig viele. Nach ${r.anzahl} Trainings kommt die Anmeldung, der Obmann bestätigt sie.</p>
    <button type="button" class="knopf" id="knopfSchnupper">Anmeldung Schnupperer</button><div id="schnupperInhalt"></div>` : '') + `
    ${leute.length ? `<h3 class="tag">Eingeladen</h3><ul class="probe-liste">${leute.map(person).join('')}</ul>` : ''}`;
  if ($('knopfSchnupper')) $('knopfSchnupper').addEventListener('click', schnupperKarte);
  const fe = $('formEinladung');
  if (fe) fe.addEventListener('submit', async (e) => {
    e.preventDefault();
    const kader = Array.from(fe.querySelectorAll('input[name=kader]:checked')).map((x) => x.value);
    const a = await schreibAnfrage(fe, 'einladungErstellen', { kader });
    if (!a.ok) return;
    qrBoxZeigen($('qrAnzeige'), a, `Gilt einmal, bis ${new Date(a.gueltigBis).toLocaleDateString('de-AT')}${a.kader.length ? ', Kader: ' + a.kader.join(', ') : ''}.`);
  });
  inhalt.querySelectorAll('form.probe-kader').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const kader = Array.from(f.querySelectorAll('input[name=kader]:checked')).map((x) => x.value);
    schreibAnfrage(f, 'probeKader', { email: f.dataset.email, kader }, () => setTimeout(probeLaden, 1200));
  }));
  inhalt.querySelectorAll('form.probe-weg').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const k = f.querySelector('button');
    if (f.dataset.sicher !== '1') { f.dataset.sicher = '1'; k.textContent = 'Wirklich?'; k.classList.add('knopf-warn'); return; }
    schreibAnfrage(f, 'probeBeenden', f.dataset.email ? { email: f.dataset.email } : { erstellt: f.dataset.erstellt }, () => setTimeout(probeLaden, 800));
  }));
}


/** QR-Code + Teilen/Kopieren für einen Einladungs- oder Schnupper-Link. */
async function qrBoxZeigen(ziel, a, text) {
  let svg = '';
  try { const q = (await qrLaden())(0, 'M'); q.addData(a.link); q.make(); svg = q.createSvgTag({ cellSize: 6, margin: 3, scalable: true }); }
  catch (x) { svg = `<p class="meldung fehler">${esc(x.message)}</p>`; }
  ziel.innerHTML = `<div class="qr-box">${svg}</div>
    <p class="hinweis klein">Mit der Handy-Kamera scannen lassen. ${esc(text)}</p>
    <div class="zeile-2"><button type="button" class="knopf knopf-leise knopf-klein" data-qr="teilen">Link teilen</button>
    <button type="button" class="knopf knopf-leise knopf-klein" data-qr="kopieren">Link kopieren</button></div>`;
  const kopieren = ziel.querySelector('[data-qr=kopieren]');
  ziel.querySelector('[data-qr=teilen]').addEventListener('click', () => {
    if (navigator.share) navigator.share({ title: 'USC Eugendorf Volleyball', text: a.art === 'schnupper' ? 'Schnuppertraining beim USC Eugendorf:' : a.art === 'fan' ? 'Werde Fan des USC Eugendorf Volleyball:' : 'Deine Einladung in die Vereinsapp:', url: a.link }).catch(() => {});
    else kopieren.click();
  });
  kopieren.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(a.link); kopieren.textContent = 'Kopiert ✓'; } catch (x) { prompt('Link kopieren:', a.link); }
  });
}

// ── Schnupperer: Startseite (Trainer/Obmann) → Kader wählen → QR ──

async function schnupperKarte() {
  const ziel = $('schnupperInhalt');
  if (!ziel) return;
  $('knopfSchnupper').hidden = true;
  ziel.innerHTML = '<p class="hinweis">Kader werden geladen …</p>';
  const r = await api('probeListe', { token: lesen(SPEICHER.token) });
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const eigene = (benutzer.kader || []).filter((k) => r.kaderListe.indexOf(k) >= 0);
  ziel.innerHTML = `<form id="formSchnupper" class="formular">
      <label>Für welchen Kader?<select name="kader" required><option value="">– bitte wählen –</option>
        ${r.kaderListe.map((k) => `<option${eigene.length === 1 && eigene[0] === k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
      <button type="submit" class="knopf">QR-Code erstellen</button><p class="meldung" role="status" aria-live="polite"></p></form>
    <div id="schnupperQr"></div>`;
  const f = $('formSchnupper');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!f.kader.value) { const m = f.querySelector('.meldung'); m.textContent = 'Bitte einen Kader wählen.'; m.classList.add('fehler'); return; }
    const a = await schreibAnfrage(f, 'einladungErstellen', { art: 'schnupper', kader: [f.kader.value] });
    if (!a.ok) return;
    qrBoxZeigen($('schnupperQr'), a, `Gilt für beliebig viele Schnupperer im Kader ${a.kader[0]}, bis ${new Date(a.gueltigBis).toLocaleDateString('de-AT')}. Ausdrucken oder in der Halle herzeigen geht auch.`);
  });
}

function schnupperCode() {
  const m = /^#schnupper=([a-f0-9]{32,})$/i.exec(location.hash || '');
  return m ? m[1] : '';
}

/** Schnupper-QR einlösen: nur Vor- und Nachname, keine E-Mail, kein Konto. */
async function schnupperZeigen(code) {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht'); $('navi').hidden = true; $('ansichtLogin').hidden = true;
  const v = $('ansichtEinladung');
  v.hidden = false;
  v.innerHTML = '<h2>Willkommen!</h2><p class="hinweis">QR-Code wird geprüft …</p>';
  if (lesen(SPEICHER.token)) {
    v.innerHTML = `<h2>Schnuppertraining</h2><p>Auf diesem Gerät ist schon jemand in der App angemeldet. Bitte den QR-Code auf einem anderen Handy scannen – oder hier zuerst abmelden.</p>
      <button type="button" class="knopf knopf-leise" id="knopfSchnupperZurueck">Zur App</button>`;
    $('knopfSchnupperZurueck').addEventListener('click', () => { history.replaceState(null, '', location.pathname); v.hidden = true; starten(); });
    return;
  }
  const p = await api('schnupperPruefen', { code });
  if (!p.ok) { v.innerHTML = `<h2>Schnuppertraining</h2><p class="meldung fehler">${esc(p.text)}</p>`; return; }
  v.innerHTML = `<h2>Schnuppertraining beim USC Eugendorf</h2>
    <p>${esc(p.von)} lädt zum Schnuppern in <strong>${esc(p.kader.join(', '))}</strong> ein. Trag nur den Namen ein – E-Mail oder Konto brauchst du dafür nicht.</p>
    <form id="formSchnupperEin" class="formular" novalidate>
      <div class="zeile-2"><label>Vorname<input name="vorname" autocomplete="off" required maxlength="40"></label>
      <label>Nachname<input name="nachname" autocomplete="off" required maxlength="40"></label></div>
      <p class="hinweis klein">Bei Kindern bitte den Namen des Kindes. Du siehst dann die nächsten Trainings und sagst bei jedem zu oder ab – nur so zählen deine Schnuppertrainings. Nach ${p.anzahl} Trainings kannst du direkt in der App Mitglied werden.</p>
      <button type="submit" class="knopf">Los geht's</button><p class="meldung" role="status" aria-live="polite"></p>
    </form>`;
  const f = $('formSchnupperEin');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = f.querySelector('.meldung');
    const d = { code, vorname: f.vorname.value.trim(), nachname: f.nachname.value.trim(), geraet: geraetName() };
    if (!d.vorname || !d.nachname) { m.textContent = 'Bitte Vor- und Nachnamen eingeben.'; m.classList.add('fehler'); return; }
    beschaeftigt(f, true); m.textContent = 'Wird angelegt …'; m.classList.remove('fehler');
    const r = await api('schnupperEinloesen', d);
    beschaeftigt(f, false);
    if (!r.ok) { m.textContent = r.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    schreiben(SPEICHER.token, r.token);
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    history.replaceState(null, '', location.pathname);
    v.hidden = true;
    appZeigen(r.benutzer);
  });
}

const ANM_ABGELEHNT = '<p class="meldung fehler">Der Obmann hat die Anmeldung nicht bestätigt. Bitte melde dich kurz bei ihm. Danach kannst du sie hier noch einmal abschicken.</p>';
function anmeldungWartetHtml(x) {
  return `<p class="anm-wartet"><strong>Die Anmeldung ist beim Obmann${x.am ? ' (seit ' + esc(deDatum(x.am)) + ')' : ''}.</strong> Sobald er sie bestätigt, geht es hier weiter.</p>`;
}

/** Gast-Ansicht: Fortschritt, nächste 4 Trainings mit Zu-/Absage; nach 4 Trainings nur noch die Anmeldung. */
async function gastSeite() {
  const s = $('seite');
  s.dataset.seite = 'gast';
  const name = benutzer.vorname || benutzer.name;
  if (!s.querySelector('#gastInhalt')) s.innerHTML = `<section class="karte"><h2>Hallo ${esc(name)}!</h2><div id="gastInhalt"><p class="hinweis">Wird geladen …</p></div></section><div id="gastTermine"></div>`;
  const r = await api('gast', { token: lesen(SPEICHER.token) });
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (r.fehler === 'ROLLE') { benutzerNeuLaden(); return; }   // 0.9.115: inzwischen vom Obmann bestätigt, jetzt Mitglied
  const inhalt = $('gastInhalt');
  if (!inhalt) return;
  if (!r.ok) { inhalt.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const teile = String(benutzer.name || '').trim().split(/\s+/);
  const vor = teile.length > 1 ? teile[teile.length - 1] : teile[0], nach = teile.length > 1 ? teile.slice(0, -1).join(' ') : '';
  const wartet = r.anfrage && r.anfrage.status === 'offen';   // 0.9.115: Der Obmann muss die Anmeldung noch bestätigen
  if (r.anmeldung && !wartet) {
    inhalt.innerHTML = `${r.anfrage ? ANM_ABGELEHNT : ''}<p>Du warst ${r.besucht}× beim Schnuppertraining in ${esc(r.kader.join(', '))} – schön, dass du dabei bist!${r.frage ? '' : ' Damit es weitergeht, füll bitte die Anmeldung aus. Mit der E-Mail-Adresse meldest du dich danach in der App an.'}</p>`;
    $('gastTermine').innerHTML = '<section class="karte" id="gastAnmeldung"></section>';
    (r.frage ? mitgliedFrage : anmeldeFormular)($('gastAnmeldung'), { vorname: vor, nachname: nach, kader: r.kader }, true);
    return;
  }
  const rest = Math.max(r.anzahl - r.besucht, 0);
  inhalt.innerHTML = wartet ? `${anmeldungWartetHtml(r.anfrage)}<p class="hinweis klein">Bis dahin kannst du weiter mittrainieren und hier zu- oder absagen.</p>` : `<p class="gast-stand"><strong>Schnuppertraining ${r.besucht} von ${r.anzahl}</strong> · ${esc(r.kader.join(', '))} · Gast ${esc(r.gastId)}</p>
    <p class="hinweis klein">Bitte sag bei jedem Training zu oder ab. Gezählt wird ein Training, wenn du zugesagt hast und es stattgefunden hat. Noch ${rest} – danach kommt die Anmeldung.</p>
    ${r.offenAntwort ? `<p class="meldung fehler">${r.offenAntwort === 1 ? 'Bei einem Training' : 'Bei ' + r.offenAntwort + ' Trainings'} fehlt noch deine Antwort.</p>` : ''}`;
  $('gastTermine').innerHTML = `<section class="karte"><h2>Nächste Trainings</h2>${termineListe(r, true, ohneFerienAusfall(r.termine), 'Gerade sind keine Trainings geplant.')}</section>`;
}

// ── Einladung einlösen (neue Person, nicht angemeldet) ──

function einladungsCode() {
  const m = /^#einladung=([a-f0-9]{32,})$/i.exec(location.hash || '');
  return m ? m[1] : '';
}

async function einladungZeigen(code) {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht'); $('navi').hidden = true; $('ansichtLogin').hidden = true;
  const v = $('ansichtEinladung');
  v.hidden = false;
  v.innerHTML = '<h2>Willkommen!</h2><p class="hinweis">Einladung wird geprüft …</p>';
  if (lesen(SPEICHER.token)) {
    v.innerHTML = `<h2>Einladung</h2><p>Auf diesem Gerät ist schon jemand angemeldet. Die Einladung ist für eine neue Person gedacht – bitte auf deren Handy öffnen.</p>
      <button type="button" class="knopf knopf-leise" id="knopfEinladungZurueck">Zur App</button>`;
    $('knopfEinladungZurueck').addEventListener('click', () => { history.replaceState(null, '', location.pathname); v.hidden = true; starten(); });
    return;
  }
  const p = await api('einladungPruefen', { code });
  if (!p.ok) { v.innerHTML = `<h2>Einladung</h2><p class="meldung fehler">${esc(p.text)}</p>`; return; }
  v.innerHTML = `<h2>Willkommen beim USC Eugendorf!</h2>
    <p>${esc(p.von)} lädt dich ${p.kader.length ? 'zum Training (' + esc(p.kader.join(', ')) + ')' : 'zum Probetraining'} ein. Trag dich kurz ein – dann siehst du die Trainings und kannst zu- oder absagen.</p>
    <form id="formEinladen" class="formular" novalidate>
      <div class="zeile-2"><label>Vorname<input name="vorname" autocomplete="given-name" required maxlength="40"></label>
      <label>Nachname<input name="nachname" autocomplete="family-name" required maxlength="40"></label></div>
      <label>E-Mail<input name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" required></label>
      <label>Handynummer<input name="mobil" type="tel" inputmode="tel" autocomplete="tel" placeholder="0660 1234567"></label>
      <label>Geburtsdatum (optional)<input name="geburtsdatum" inputmode="numeric" placeholder="TT.MM.JJJJ" maxlength="10"></label>
      <p class="hinweis klein">Deine Daten sehen nur Trainer:innen und der Obmann. Mit der E-Mail-Adresse kannst du dich später auch auf einem anderen Gerät anmelden.</p>
      <button type="submit" class="knopf">Los geht's</button><p class="meldung" role="status" aria-live="polite"></p>
    </form>`;
  const f = $('formEinladen'), schritt = document.createElement('div');
  schritt.id = 'einladungSchritt'; schritt.hidden = true; v.append(schritt);
  einladungForm = { code, v, f, schritt };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = f.querySelector('.meldung');
    const d = { code, vorname: f.vorname.value.trim(), nachname: f.nachname.value.trim(), email: f.email.value.trim().toLowerCase(),
      mobil: f.mobil.value.trim(), geburtsdatum: f.geburtsdatum.value.trim(), geraet: geraetName() };
    if (!d.vorname || !d.nachname || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { m.textContent = 'Bitte Name und eine gültige E-Mail-Adresse eingeben.'; m.classList.add('fehler'); return; }
    einladungForm.d = d;
    einladungSenden({}, f, 'Wird geprüft …');
  });
  if (p.familie && p.familie.st !== 'nein') { einladungForm.d = { code, email: p.familie.email, geraet: geraetName() }; einladungWartet(p.familie.st === 'ja'); }
}

// ── 0.9.130 (Basti 28.12.): Einladung nur mit bestätigter E-Mail-Adresse. Ist sie schon vergeben, fragt die App nach der Familie. ──
let einladungForm = null;

/** Einen Schritt zum Server schicken; die Antwort bestimmt, was als Nächstes kommt. ort = Formular bzw. Kasten mit der Meldung. */
async function einladungSenden(mehr, ort, text) {
  const { v, d } = einladungForm, m = ort.querySelector('.meldung');
  beschaeftigt(ort, true); m.textContent = text || 'Einen Moment …'; m.classList.remove('fehler');
  const r = await api('einladungEinloesen', { ...d, ...mehr });
  if (!ort.isConnected) return;
  beschaeftigt(ort, false); m.textContent = '';
  if (r.ok && r.token) {
    schreiben(SPEICHER.token, r.token);
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    if (r.benutzer && !/\.invalid$/.test(r.benutzer.email || '') && !mehr.fertig) schreiben(SPEICHER.email, d.email);
    schreiben('usce.ansicht', 'spieler');
    history.replaceState(null, '', location.pathname + (mehr.fertig ? '#start' : '#termine'));
    v.hidden = true;
    appZeigen(r.benutzer);
  } else if (r.ok && r.familie) einladungWartet(false);
  else if (r.fehler === 'CODE_NOETIG') einladungCodeSchritt(r.text, mehr);
  else if (r.fehler === 'VERGEBEN') einladungVergeben();
  else if (r.fehler === 'VORHANDEN') {
    schreiben(SPEICHER.email, d.email);
    history.replaceState(null, '', location.pathname);
    v.hidden = true;
    loginZeigen();
    meldung('Du hast schon einen Zugang. Fordere hier deinen Code an.');
  } else {
    if (r.fehler === 'GESPERRT') { einladungZurueck(); einladungMelden(r.text); return; }
    m.textContent = r.text || 'Das hat nicht geklappt.'; m.classList.add('fehler');
  }
}

function einladungMelden(text) { const m = einladungForm.f.querySelector('.meldung'); m.textContent = text; m.classList.add('fehler'); }

/** Zurück zu den Angaben (bleiben ausgefüllt). */
function einladungZurueck() {
  const { f, schritt } = einladungForm;
  schritt.hidden = true; schritt.innerHTML = ''; f.hidden = false; f.previousElementSibling.hidden = false; f.querySelector('.meldung').textContent = '';
}
function einladungSchritt(html) {
  const { f, schritt } = einladungForm;
  f.hidden = true; f.previousElementSibling.hidden = true; schritt.hidden = false; schritt.innerHTML = html;
  schritt.querySelectorAll('[data-einl-zurueck]').forEach((k) => k.addEventListener('click', einladungZurueck));
  window.scrollTo(0, 0);
  return schritt;
}
const EINL_ANDERE = '<button type="button" class="knopf knopf-leise" data-einl-zurueck>Andere E-Mail-Adresse</button>';

function einladungCodeSchritt(text, mehr) {
  const s = einladungSchritt(`<form id="formEinlCode" class="formular" novalidate><h3>Code aus der E-Mail</h3><p class="hinweis">${esc(text)}</p>
    <label>Code<input name="mailCode" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>
    <button type="submit" class="knopf">Weiter</button><button type="button" class="knopf knopf-leise" id="einlCodeNeu">Neuen Code schicken</button>${EINL_ANDERE}
    <p class="meldung" role="status" aria-live="polite"></p></form>`);
  const f = s.querySelector('form');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const mailCode = f.mailCode.value.replace(/\D/g, '');
    if (mailCode.length !== 6) { const m = f.querySelector('.meldung'); m.textContent = 'Der Code hat 6 Ziffern.'; m.classList.add('fehler'); return; }
    einladungSenden({ ...mehr, mailCode }, f, 'Wird geprüft …');
  });
  $('einlCodeNeu').addEventListener('click', () => einladungSenden({ ...mehr, mailCode: '' }, f, 'Code wird angefordert …'));
  f.mailCode.focus({ preventScroll: true });
}

function einladungVergeben() {
  const s = einladungSchritt(`<div id="einlVergeben" class="formular"><h3>Diese E-Mail-Adresse ist bereits vergeben</h3>
    <p class="hinweis">${esc(einladungForm.d.email)}</p>
    <p>Gehört sie deinem Elternteil oder deinem Kind? Dann bekommt diese Person eine E-Mail und muss dich bestätigen.</p>
    <button type="button" class="knopf" data-einl="kind">Ja, ich bin das Kind</button>
    <button type="button" class="knopf" data-einl="eltern">Ja, ich bin Mama oder Papa</button>
    <button type="button" class="knopf knopf-leise" data-einl="eigene">Das ist meine eigene Adresse</button>
    <button type="button" class="knopf knopf-leise" data-einl="nein">Nein</button>${EINL_ANDERE}
    <p class="hinweis klein">Vertippt? Dann nimm „Andere E-Mail-Adresse“. Bei „Nein“ ist diese Adresse für deine Einladung 24 Stunden gesperrt.</p>
    <p class="meldung" role="status" aria-live="polite"></p></div>`);
  s.querySelectorAll('[data-einl]').forEach((k) => k.addEventListener('click', () => einladungSenden({ familie: k.dataset.einl }, $('einlVergeben'))));
}

function einladungWartet(fertig) {
  const s = einladungSchritt(`<div id="einlWartet" class="formular"><h3>Warten auf Bestätigung</h3>
    <p>Wir haben eine E-Mail an ${esc(einladungForm.d.email)} geschickt. Sobald die Person bestätigt, geht es hier weiter.</p>
    <p class="hinweis klein">Du kannst die Seite schließen und später den Einladungslink nochmals öffnen.</p>
    <button type="button" class="knopf" id="einlNachsehen">Schon bestätigt? Nachsehen</button>${EINL_ANDERE}
    <p class="meldung" role="status" aria-live="polite"></p></div>`);
  const kasten = $('einlWartet'), code = einladungForm.code;
  let laeuft = false, runden = 0;
  const nachsehen = async (still) => {
    if (laeuft || !kasten.isConnected) return;
    laeuft = true;
    const p = await api('einladungPruefen', { code }), m = kasten.querySelector('.meldung');
    laeuft = false;
    if (!kasten.isConnected) return;
    const st = p.ok && p.familie ? p.familie.st : '';
    if (st === 'ja') { einladungSenden({ fertig: true }, kasten, 'Bestätigt. Du wirst angemeldet …'); return; }
    if (st === 'nein') { einladungZurueck(); einladungMelden('Die Person hat nicht bestätigt. Diese Adresse ist für deine Einladung 24 Stunden gesperrt.'); return; }
    if (!still) { m.textContent = p.ok ? 'Noch nicht bestätigt.' : p.text || 'Das hat nicht geklappt.'; m.classList.toggle('fehler', !p.ok); }
  };
  $('einlNachsehen').addEventListener('click', () => nachsehen(false));
  if (fertig) { nachsehen(false); return; }
  const uhr = setInterval(() => { if (!kasten.isConnected || ++runden > 20) { clearInterval(uhr); return; } if (!document.hidden) nachsehen(true); }, 20000);   // etwa 7 Minuten, danach von Hand
}

// ── Link aus der Mail an die Person, der die E-Mail-Adresse gehört: bestätigen oder ablehnen (ohne Anmeldung) ──
function familieLink() {
  const m = /^#familie=([a-f0-9]{56,120})$/i.exec(location.hash || '');
  return m ? m[1].toLowerCase() : '';
}

async function familieZeigen(link) {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht'); $('navi').hidden = true; $('ansichtLogin').hidden = true;
  const v = $('ansichtEinladung');
  v.hidden = false;
  v.innerHTML = '<h2>Zugang bestätigen</h2><p class="hinweis">Wird geladen …</p>';
  const zurApp = () => {
    v.insertAdjacentHTML('beforeend', '<button type="button" class="knopf knopf-leise" id="famZurApp">Zur App</button>');
    $('famZurApp').addEventListener('click', () => { history.replaceState(null, '', location.pathname); v.hidden = true; starten(); });
  };
  const r = await api('familiePruefen', { link });
  if (!r.ok || r.st !== 'wartet') { v.innerHTML = `<h2>Zugang bestätigen</h2><p class="meldung">${esc(r.ok ? 'Das hast du schon bestätigt.' : r.text || 'Das hat nicht geklappt.')}</p>`; zurApp(); return; }
  v.innerHTML = `<h2>Zugang bestätigen</h2>
    <div id="famFrage" class="formular"><p><strong>${esc(r.name)}</strong> möchte in die Vereinsapp und sagt, ${r.wer === 'kind' ? 'dein Kind' : 'ein Elternteil von dir'} zu sein. Stimmt das?</p>
    <p class="hinweis klein">Die Person bekommt einen eigenen Zugang. Deinen Zugang sieht sie nicht.</p>
    <button type="button" class="knopf" data-fam="1">Ja, bestätigen</button><button type="button" class="knopf knopf-leise" data-fam="">Nein, ablehnen</button>
    <p class="meldung" role="status" aria-live="polite"></p></div>`;
  const kasten = $('famFrage');
  kasten.querySelectorAll('[data-fam]').forEach((k) => k.addEventListener('click', async () => {
    const m = kasten.querySelector('.meldung');
    beschaeftigt(kasten, true); m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
    const a = await api('familieAntwort', { link, ja: !!k.dataset.fam });
    beschaeftigt(kasten, false);
    if (!a.ok) { m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    v.innerHTML = `<h2>Zugang bestätigen</h2><p>${esc(a.text)}</p>`; zurApp();
  }));
}

// ── Spieler:in: Mitgliedskarte, Profil, Team, Anmeldung ──

// Camp-Zahlung: hinterlegter Zahlungs-QR-Code (camp/anzahlung.png bzw. camp/restbetrag.png im Web-Ordner)
function campQrZeigen(art) {
  const titel = art === 'anzahlung' ? 'Anzahlung Camp 2027' : 'Restbetrag Camp 2027';
  const d = document.createElement('dialog');
  d.className = 'qr-dialog';
  d.innerHTML = `<h2>${titel}</h2><img src="camp/${art}.png?v=${Date.now()}" alt="Zahlungs-QR-Code ${titel}">
    <p class="hinweis klein qr-fehlt" hidden>Der QR-Code ist noch nicht hinterlegt.</p>
    <p class="hinweis klein">Mit der Banking-App scannen (z. B. „Zahlen mit Code“). Bitte im Verwendungszweck den Namen des Kindes angeben.</p>
    <button type="button" class="knopf knopf-klein">Schließen</button>`;
  const img = d.querySelector('img');
  img.addEventListener('error', () => { img.hidden = true; d.querySelector('.qr-fehlt').hidden = false; });
  d.querySelector('button').addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  d.showModal();
}

function seiteProfil(b) {
  if (istFan(b)) return fanProfil();   // 0.9.63
  return '<div id="profilInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

async function profilLaden(b) {
  if (istFan(b)) { fanProfilLaden(); return; }   // 0.9.63
  const seite = $('seite').dataset.seite;
  const [r, t] = await Promise.all([api('profil', { token: lesen(SPEICHER.token) }), api('team', { token: lesen(SPEICHER.token) })]);
  if ($('seite').dataset.seite !== seite) return;
  const ziel = $('profilInhalt');
  if (!ziel) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || (r.fehler === 'NETZ' ? 'Offline – Profildaten werden nicht am Gerät gespeichert.' : 'Nicht geladen.')); return; }
  const zeile = (k, v) => (v ? `<div class="karte-zeile"><span>${k}</span><span>${esc(v)}</span></div>` : '');
  const ueberweisung = (vor, nach) => (r.konto && r.konto.iban ? `<p class="hinweis klein">Überweisung an ${esc(r.konto.inhaber)} · ${esc(r.konto.iban)} · Verwendungszweck: Mitgliedsbeitrag ${esc(vor)} ${esc(nach)}</p>` : '');
  // 0.9.2: nur der Beitrag, der diese Person betrifft (Semester- oder Saisontarif); Sonderregelung = beitragsfrei
  const beitragKarte = (k, vor, nach, id) => {
    if (!k) return '';
    if (k.sonder) return `<div class="beitrag"><h3 class="beitrag-titel">Mitgliedsbeitrag${k.tarif ? ` · <span class="bz-tarif">${esc(k.tarif)}</span>` : ''}</h3>
      <p class="sonderregelung"><strong>Sonderregelung:</strong> kein Mitgliedsbeitrag.</p></div>`;
    if (!k.zeilen.length) return '';
    return `<div class="beitrag"><h3 class="beitrag-titel">Mitgliedsbeitrag${k.tarif ? ` · <span class="bz-tarif">${esc(k.tarif)}</span>` : ''}</h3>
      ${k.zeilen.map((z) => `<div class="beitrag-zeile"><span class="bz-text">${esc(z.text)}</span><span class="bz-betrag">${euro(z.betrag)}</span>${zahlStatus(z)}</div>${zahlHaken(z, id, k, vor, nach)}`).join('')}
      ${k.offen > 0 ? '' : '<p class="hinweis klein">Alles bezahlt – danke!</p>'}</div>`;
  };
  // Camp 2027: nur Turnierkader; gesperrt bis der Obmann freigibt
  const campBlock = (c, id, vor) => {
    if (!c || !c.berechtigt || !id) return '';
    const frei = !!r.campFreigegeben;
    const zahl = (art, titel, bezahlt) => `<button type="button" class="knopf knopf-klein knopf-leise camp-qr" data-art="${art}"${frei && c.angemeldet && !bezahlt ? '' : ' disabled'}>${titel}${bezahlt ? ' ✓' : ''}</button>`;
    return `<div class="camp${frei ? '' : ' camp-gesperrt'}" data-id="${esc(id)}"><h3 class="beitrag-titel">${esc((frei && r.campDaten && r.campDaten.titel) || 'Camp 2027')}${frei ? '' : ' <span class="camp-schloss" aria-label="gesperrt">🔒</span>'}</h3>
      ${frei ? (r.campDaten ? `<p class="hinweis klein">${r.campDaten.info ? esc(r.campDaten.info) + ' · ' : ''}${r.campDaten.plaetze} Plätze · Anmeldung bis ${esc(kurzDatum(r.campDaten.bis))}</p>` : '') : '<p class="hinweis klein">Die Anmeldung ist noch nicht freigegeben.</p>'}
      <label class="auswahl"><input type="checkbox" class="camp-haken"${c.angemeldet ? ' checked' : ''}${frei ? '' : ' disabled'}> ${esc(vor)} zum Camp anmelden</label>
      <div class="knopf-reihe">${zahl('anzahlung', 'Anzahlung', c.anzahlung)}${zahl('restbetrag', 'Restbetrag', c.rest)}</div>
      <p class="meldung" role="status"></p></div>`;
  };
  zahlKonto = r.konto;
  // 0.9.32: Nummern bisheriger Mitglieder = vorhandenes Trikot (bezahlt); ab Stichtag eingetreten → neues Trikot nötig
  // 0.9.117 (Basti 27.12.): Wer in mehreren Teams mit eigenem Trikot spielt (Damen, Mixed), bekommt eines je Team – jedes mit eigenem Stand, eigener Meldung und Zahlung
  const trikotMehrere = (id, vor, nach, info) => `<div class="beitrag trikot"><h3 class="beitrag-titel">${info.liste.length} Trikots${r.trikot.betrag ? ` · <span class="bz-tarif">je ${euro(r.trikot.betrag)}</span>` : ''}</h3>
      <p class="hinweis klein">${esc(vor)} spielt in mehreren Teams und bekommt für jedes ein eigenes Trikot.</p>
      ${info.liste.map((t) => {
        const melden = !info.neu && !t.ohneNummern;
        const stand = t.bezahlt ? `<p class="tr-bezahlt">✓ ${t.bezahlt === 'bestand' ? 'Vorhandenes Trikot, gilt als bezahlt' : 'Bezahlt – danke!'}</p>`
          : t.antrag ? `<p class="tr-wartet">${ikon('uhr', 18)}<span>Nummer übermittelt. Der Obmann bestätigt dein Trikot.</span></p>`
            : `${t.abgelehnt ? '<p class="tr-nein">Der Obmann hat dieses Trikot nicht bestätigt. Prüf die Nummer oder melde dich bei ihm.</p>' : ''}
        ${info.neu ? '<p class="hinweis klein">Neu im Verein: du brauchst ein neues Trikot.</p>' : ''}
        ${melden ? `<form class="formular tr-melden" data-id="${esc(id)}"><p class="hinweis klein">Du hast es schon? Gib die Nummer ein und lass es dir bestätigen!</p><input type="hidden" name="gruppe" value="${esc(t.id)}">
        <div class="tr-melden-zeile"><input name="nummer" type="number" inputmode="numeric" min="1" max="99" required value="${t.nummer || ''}" placeholder="Nr." aria-label="Trikotnummer ${esc(t.name)} von ${esc(vor)}">
          <button type="submit" class="pb-knopf">${ikon('senden', 18)}<span>Übermitteln</span></button></div><p class="meldung" role="status" aria-live="polite"></p></form>` : ''}
        <button type="button" class="knopf knopf-klein knopf-leise zahl-knopf" data-betrag="${r.trikot.betrag || 0}" data-zweck="${esc(vor + ' ' + nach + ' ' + ZAHL_ZWECK.trikot + ' ' + t.name)}" data-titel="Trikot ${esc(t.name)} ${esc(vor)}">Trikot ${esc(t.name)} zahlen</button>`;
        return `<div class="tr-stueck" data-gruppe="${esc(t.id)}"><h4>${ikon('hemd', 20)}<span>${esc(t.name)}</span>${t.ohneNummern ? '' : `<small>${t.nummer ? 'Nr. ' + t.nummer + (t.ersatz ? ' (Ersatz)' : '') : 'noch keine Nummer'}</small>`}</h4>${stand}</div>`;
      }).join('')}</div>`;
  const trikot = (id, vor, nach, info) => {
    if (!id || !r.trikot) return '';
    info = info || {};
    if ((info.liste || []).length > 1) return trikotMehrere(id, vor, nach, info);
    const kopf = `<h3 class="beitrag-titel">Trikot${r.trikot.betrag ? ` · <span class="bz-tarif">${euro(r.trikot.betrag)}</span>` : ''}</h3>`;
    if (info.bezahlt) return `<div class="beitrag trikot">${kopf}<p class="tr-bezahlt">✓ ${info.bezahlt === 'bestand' ? `Vorhandenes Trikot${info.nummer ? ' (Nr. ' + info.nummer + ')' : ''} – gilt als bezahlt` : 'Bezahlt – danke!'}</p></div>`;
    if (info.antrag) return `<div class="beitrag trikot">${kopf}<p class="tr-wartet">${ikon('uhr', 18)}<span>Nummer ${info.nummer} übermittelt. Der Obmann bestätigt dein Trikot.</span></p></div>`;
    const wahl = info.gruppen || [];
    return `<div class="beitrag trikot">${kopf}
      ${info.neu ? '<p class="hinweis klein">Neu im Verein: du brauchst ein neues Trikot.</p>' : ''}
      ${!info.neu && wahl.length ? `${info.abgelehnt ? '<p class="tr-nein">Der Obmann hat dein Trikot nicht bestätigt. Prüf die Nummer oder melde dich bei ihm.</p>' : ''}
      <form class="formular tr-melden" data-id="${esc(id)}"><p class="hinweis klein">Du hast schon ein Trikot? Gib deine Nummer ein und lass es dir bestätigen!</p>
        ${wahl.length > 1 ? `<label>Welches Trikot?<select name="gruppe">${wahl.map((g) => `<option value="${esc(g.id)}"${g.id === info.gruppe ? ' selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>` : `<input type="hidden" name="gruppe" value="${esc(wahl[0].id)}">`}
        <div class="tr-melden-zeile"><input name="nummer" type="number" inputmode="numeric" min="1" max="99" required value="${info.nummer || ''}" placeholder="Nr." aria-label="Trikotnummer von ${esc(vor)}">
          <button type="submit" class="pb-knopf">${ikon('senden', 18)}<span>Übermitteln</span></button></div><p class="meldung" role="status" aria-live="polite"></p></form>` : ''}
      <button type="button" class="knopf knopf-klein knopf-leise zahl-knopf" data-betrag="${r.trikot.betrag || 0}" data-zweck="${esc(vor + ' ' + nach + ' ' + ZAHL_ZWECK.trikot)}" data-titel="Trikot ${esc(vor)}">Trikot zahlen</button></div>`;
  };
  const beitrag = r.karte ? beitragKarte(r.karte, r.vorname, r.nachname, r.id)
    : r.beitrag && r.beitrag.posten.length ? `<div class="beitrag">${r.beitrag.posten.map((p) => `<div class="karte-zeile"><span>${esc(p.text)}</span><span>${euro(p.betrag)}</span></div>`).join('')}
      ${r.beitrag.posten.length > 1 ? `<div class="karte-zeile summe"><span>Summe</span><span>${euro(r.beitrag.summe)}</span></div>` : ''}
      ${ueberweisung(r.vorname, r.nachname)}</div>` : '';
  const probe = r.probe && r.probe.status !== 'Mitglied' ? `<section class="karte karte-hinweis"><h2>Probetraining</h2>
      <div class="probe-balken" role="img" aria-label="${Math.min(r.probe.anzahl, r.probe.von)} von ${r.probe.von}">${Array.from({ length: r.probe.von }, (_, i) => `<span class="${i < r.probe.anzahl ? 'voll' : ''}"></span>`).join('')}</div>
      <p>${Math.min(r.probe.anzahl, r.probe.von)} von ${r.probe.von} Probetrainings${r.probe.anzahl >= r.probe.von ? ' – schön, dass du dabei bist! Wenn du bleiben möchtest: Anmeldung ausfüllen und Beitrag überweisen.' : '. Gezählt werden Trainings, zu denen du zugesagt hast.'}</p>
      ${r.probe.eingeladenVon ? `<p class="hinweis klein">Eingeladen von ${esc(r.probe.eingeladenVon)}</p>` : ''}</section>` : '';
  ziel.innerHTML = `${probe}
    <section class="karte mitgliedskarte">
      <div class="mk-kopf"><img src="${r.bild ? esc(r.bild) : 'icons/icon-192.png'}" alt=""${r.bild ? ' class="mk-bild"' : ''}><div><strong>${esc(r.vorname)} ${esc(r.nachname)}</strong><span>${r.mitglied ? 'Mitglied · ' + esc(r.id) : 'noch nicht angemeldet'}</span></div></div>
      ${zeile('Gruppe', (r.kader || []).join(', '))}${zeile('Geburtsdatum', r.geburtsdatum)}${zeile('E-Mail', r.email)}
      ${r.mobil ? `<div class="karte-zeile"><span>Telefon</span><span class="tel-wert">${esc(r.mobil)}${telKnopf(r.mobil, r.vorname)}</span></div>` : ''}
      ${zeile('Adresse', [r.strasse, [r.plz, r.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}
      ${beitrittHtml(r)}
      ${r.mobil || r.email ? `<div class="person-knoepfe">${kontaktKnopf()}</div>` : ''}
      ${beitrag}${trikot(r.id, r.vorname, r.nachname, r.trikotInfo)}
      ${campBlock(r.camp, r.id, r.vorname)}
      ${(r.kindQrIds || []).includes(r.id) ? kindQrHtml(r.id, r.vorname) : ''}
    </section>
    ${(r.weitere || []).length ? `<h2 class="familie-titel">Familie</h2>` : ''}
    ${(r.weitere || []).map((w) => `<section class="karte mitgliedskarte mk-familie">
      <div class="mk-kopf"><img src="icons/icon-192.png" alt=""><div><strong>${esc(w.vorname)} ${esc(w.nachname)}</strong><span>Mitglied · ${esc(w.id)}</span></div></div>
      ${zeile('Gruppe', (w.kader || []).join(', '))}${zeile('Geburtsdatum', w.geburtsdatum)}
      ${beitrittHtml(w)}
      ${w.karte ? beitragKarte(w.karte, w.vorname, w.nachname, w.id) : ''}${trikot(w.id, w.vorname, w.nachname, w.trikotInfo)}
      ${campBlock(w.camp, w.id, w.vorname)}
      ${(r.kindQrIds || []).includes(w.id) ? kindQrHtml(w.id, w.vorname) : ''}
    </section>`).join('')}
    ${r.anfrage && r.anfrage.status === 'offen' ? `<section class="karte" id="anmeldungWartet"><h2>Anmeldung</h2>${anmeldungWartetHtml(r.anfrage)}</section>` : ''}
    ${r.anmeldungOffen ? '<section class="karte" id="anmeldungKarte"><h2>Anmeldung</h2>' + (r.anfrage ? ANM_ABGELEHNT : '') + (r.mitgliedFrage ? '<p>Möchtest du Mitglied werden? Der Obmann bestätigt deine Anfrage.</p>' : '<p>Damit du offiziell Mitglied bist, füll bitte die Anmeldung aus. Der Obmann bestätigt sie.</p>') + '<button type="button" class="knopf" id="knopfAnmeldung">' + (r.mitgliedFrage ? 'Mitglied werden' : 'Anmeldung ausfüllen') + '</button></section>' : ''}
    ${r.mitglied ? '<div id="profilTrikot"></div>' : ''}
    <section class="karte" id="meineDaten"><h2>Meine Daten ändern</h2>
      <form id="formProfil" class="formular">
        <label>Handynummer<input name="mobil" type="tel" inputmode="tel" value="${esc(r.mobil || '')}"></label>
        ${r.mitglied ? `<label>Straße / Hausnummer<input name="strasse" maxlength="80" value="${esc(r.strasse || '')}"></label>
        <div class="zeile-2"><label>PLZ<input name="plz" inputmode="numeric" maxlength="5" value="${esc(r.plz || '')}"></label><label>Ort<input name="ort" maxlength="60" value="${esc(r.ort || '')}"></label></div>` : ''}
        <fieldset class="hallen-wahl"><legend>Wer sieht mich?</legend>
          <label class="auswahl"><input type="radio" name="sichtbar" value="vorstand"${r.sichtbar !== 'alle' ? ' checked' : ''}> Nur Trainer:innen und Obmann</label>
          <label class="auswahl"><input type="radio" name="sichtbar" value="alle"${r.sichtbar === 'alle' ? ' checked' : ''}> Auch andere Mitglieder meiner Gruppe (nur Name, Gruppe und Social Media)</label>
        </fieldset>
        <button type="submit" class="knopf knopf-klein">Speichern</button><p class="meldung" role="status"></p>
      </form></section>
    ${hatRolle(benutzer, 'trainer') ? bankKarteHtml() : ''}
    ${r.mitglied ? `<section class="karte" id="inaktivSetzenKarte"><h2>Pause vom Verein?</h2>
      <p class="hinweis klein">„Inaktiv setzen“ meldet ${esc(r.vorname)} in der Mitgliederliste als inaktiv. Danach zeigt die App nur noch die Startseite mit „Reaktivieren“. Zurückkommen geht jederzeit, der Obmann bestätigt es und teilt die Gruppe zu.</p>
      <button type="button" class="knopf knopf-leise knopf-klein" id="knopfInaktiv">Inaktiv setzen</button>
      <div class="inaktiv-frage" id="inaktivFrage" hidden><p><strong>Wirklich ${esc(r.vorname)} inaktiv setzen?</strong></p>
        <div class="knopf-reihe"><button type="button" class="knopf knopf-klein knopf-leise" id="inaktivAbbrechen">Abbrechen</button>
        <button type="button" class="knopf knopf-klein knopf-warn" id="inaktivJa">Ja, inaktiv setzen</button></div></div>
      <p class="meldung" role="status"></p></section>` : ''}
    ${ansicht(benutzer) !== 'trainer' && t.ok && t.gruppen.length ? `<section class="karte"><h2>Wer ist noch in meiner Gruppe?</h2>${t.gruppen.map((g) => `<h3 class="tag">${esc(g.kader)}</h3><ul class="liste">${g.namen.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`).join('')}
      <p class="hinweis klein">Hier stehen nur Mitglieder, die „Auch andere Mitglieder“ gewählt haben.</p></section>` : ''}
    ${mitUnterschrift(benutzer) ? unterschriftKarte() : ''}`;
  ziel.insertAdjacentHTML('afterbegin', profilBildKarte(r));   // 0.9.15
  profilBildBinden(r);
  if ($('bankKarte')) bankKarteLaden();   // 0.9.65
  unterschriftLaden();
  if (r.social && $('profilBildKarte')) { $('profilBildKarte').insertAdjacentHTML('afterend', '<section class="karte" id="socialKarte"></section>'); socialKarte(r.social); }   // 0.9.47
  if (!istGast(benutzer) && $('profilBildKarte')) { ($('socialKarte') || $('profilBildKarte')).insertAdjacentHTML('afterend', fanKarteHtml(benutzer)); fanKarteLaden(); }   // 0.9.50
  if ($('profilTrikot')) trikotProfilLaden();   // 0.9.20
  kindQrVerbinden(ziel);
  beitrittBinden(ziel, (id) => (r.id === id ? r : r.weitere.find((x) => x.id === id)));   // 0.9.118
  zahlungVerbinden(ziel);
  const ki = $('knopfInaktiv');
  if (ki) {
    // 0.9.32: Sicherheitsfrage mit „Abbrechen“ (Basti 18.12.: der Abbruch-Knopf fehlte)
    const frage = $('inaktivFrage'), m = $('inaktivSetzenKarte').querySelector('.meldung');
    ki.addEventListener('click', () => { ki.hidden = true; frage.hidden = false; m.textContent = ''; $('inaktivAbbrechen').focus(); });
    $('inaktivAbbrechen').addEventListener('click', () => { frage.hidden = true; ki.hidden = false; ki.focus(); });
    $('inaktivJa').addEventListener('click', async () => {
      const ja = $('inaktivJa'), nein = $('inaktivAbbrechen');
      ja.disabled = true; nein.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
      const a = await api('inaktivSetzen', { token: lesen(SPEICHER.token) });
      if (!a.ok) { ja.disabled = false; nein.disabled = false; m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
      m.textContent = a.text;
      benutzerNeuLaden();
    });
  }
  ziel.querySelectorAll('.camp').forEach((c) => {
    const m = c.querySelector('.meldung'), h = c.querySelector('.camp-haken');
    h.addEventListener('change', async () => {
      h.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
      const a = await api('campAnmelden', { token: lesen(SPEICHER.token), id: c.dataset.id, wert: h.checked });
      h.disabled = false;
      if (!a.ok) h.checked = !h.checked;
      m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
      c.querySelectorAll('.camp-qr').forEach((k) => { k.disabled = !a.ok ? k.disabled : !h.checked; });
    });
    c.querySelectorAll('.camp-qr').forEach((k) => k.addEventListener('click', () => campQrZeigen(k.dataset.art)));
  });
  const f = $('formProfil');
  // 0.9.74: Trikot übermitteln, Visitenkarte, Anruf
  ziel.querySelectorAll('form.tr-melden').forEach((x) => x.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(x, 'trikotMelden', { ansicht: 'spieler', id: x.dataset.id, gruppe: x.gruppe.value, nummer: x.nummer.value }, () => setTimeout(() => { if (x.isConnected) profilLaden(b); }, 1200));
  }));
  kontaktBinden(ziel.querySelector('.mitgliedskarte'), () => r);   // 0.9.76: auf der Mitgliedskarte statt bei „Meine Daten ändern“
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'profilSpeichern', { mobil: f.mobil.value.trim(), strasse: f.strasse ? f.strasse.value.trim() : '', plz: f.plz ? f.plz.value.trim() : '',
      ort: f.ort ? f.ort.value.trim() : '', sichtbar: f.querySelector('input[name=sichtbar]:checked').value });
  });
  if ($('knopfAnmeldung')) $('knopfAnmeldung').addEventListener('click', () => (r.mitgliedFrage ? mitgliedFrage : anmeldeFormular)($('anmeldungKarte'), r, true));
}

const ANM_MAIL = 'usce.anmeldungMail';   // 0.9.115: Adresse aus der eingereichten Anmeldung. Gibt es dafür schon einen Zugang, endet der Gast-Zugang mit der Bestätigung.
const ANM_GRUPPE = { 'Anfänger': 'group_beginner', 'Hobby Kids': 'group_hobbykids', 'Minivolleys': 'group_mini', 'Kleinfeld': 'group_small' };

function alterAus(geb) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(geb || '');
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]), h = new Date();
  return h.getFullYear() - d.getFullYear() - (h < new Date(h.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
}

/** 0.9.115 (Basti 27.12.): Erwachsene bei Mixed und Hobby Kraiwiesen füllen kein Formular aus, sie sagen nur, ob sie Mitglied werden wollen. */
function mitgliedFrage(ziel, r) {
  const gast = istGast(benutzer);
  ziel.innerHTML = `<h2>Möchtest du Mitglied werden?</h2>
    <form id="formMitglied" class="formular" novalidate>
      <p>Deine Gruppe: <strong>${esc((r.kader || []).join(', '))}</strong>. Sagst du Ja, bekommt der Obmann deine Anfrage und bestätigt sie.</p>
      ${gast ? '<label>E-Mail (damit meldest du dich künftig in der App an)<input name="email" type="email" autocomplete="email" required></label>' : ''}
      <label class="auswahl"><input type="checkbox" name="erwachsen" required> Ich bin 18 oder älter</label>
      <div class="knopf-reihe"><button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>Ja, gerne</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-nein><span>Noch nicht</span></button></div>
      <p class="meldung" role="status" aria-live="polite"></p>
      <button type="button" class="knopf-mini" data-kind>Ich bin unter 18</button></form>`;
  const f = $('formMitglied'), m = f.querySelector('.meldung');
  const sagen = (t, fehler) => { m.textContent = t; m.classList.toggle('fehler', !!fehler); };
  f.querySelector('[data-kind]').addEventListener('click', () => anmeldeFormular(ziel, r, true));
  f.querySelector('[data-nein]').addEventListener('click', () => sagen('Alles klar. Wenn du es dir anders überlegst, tippst du hier auf „Ja, gerne“.'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = gast ? f.email.value.trim() : '';
    if (gast && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { sagen('Bitte eine E-Mail-Adresse angeben.', true); return; }
    if (!f.erwachsen.checked) { sagen('Bitte bestätige, dass du 18 oder älter bist. Unter 18 tippst du unten auf „Ich bin unter 18“.', true); return; }
    beschaeftigt(f, true); sagen('Wird gesendet …');
    const a = await api('anmeldungAnlegen', { token: lesen(SPEICHER.token), selbst: true, frage: true, erwachsen: true, vorname: r.vorname, nachname: r.nachname, email }, 60000);
    beschaeftigt(f, false);
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) { sagen(a.text || 'Das hat nicht geklappt.', true); return; }
    if (gast && a.email) schreiben(ANM_MAIL, a.email);
    ziel.innerHTML = `<h2>Mitglied werden</h2><p class="meldung">✓ ${esc(a.text)}</p>`;
    setTimeout(() => { if (ziel.isConnected) seiteZeichnen(); }, 3500);
  });
}

/** Anmeldeformular (Spieler:in selbst): füllt das offizielle PDF im Browser aus, unterschreibt, schickt es mit. */
function anmeldeFormular(ziel, r, selbst) {
  ziel.innerHTML = `<h2>Anmeldung</h2>
    <form id="formAnmeldung" class="formular" novalidate>
      <div class="zeile-2"><label>Vorname<input name="vorname" required value="${esc(r.vorname || '')}"></label><label>Nachname<input name="nachname" required value="${esc(r.nachname || '')}"></label></div>
      <div class="zeile-2"><label>Geburtsdatum<input name="geburtsdatum" inputmode="numeric" placeholder="TT.MM.JJJJ" required value="${esc(r.geburtsdatum || '')}"></label>
        <label>Staatsbürgerschaft<input name="nation" maxlength="40" value="Österreich"></label></div>
      <label>Straße / Hausnummer<input name="strasse" required maxlength="80" value="${esc(r.strasse || '')}"></label>
      <div class="zeile-2"><label>PLZ<input name="plz" inputmode="numeric" maxlength="5" required value="${esc(r.plz || '')}"></label><label>Ort<input name="ort" required maxlength="60" value="${esc(r.ort || '')}"></label></div>
      <div class="zeile-2"><label>Handynummer<input name="mobil" type="tel" value="${esc(r.mobil || '')}"></label><label>E-Mail<input name="email" type="email" value="${esc(r.email || '')}"></label></div>
      <fieldset class="hallen-wahl" id="anmEltern" hidden><legend>Erziehungsberechtigte:r (unter 18)</legend>
        <label>Name<input name="eltern" maxlength="80"></label>
        <div class="zeile-2"><label>Telefon<input name="elternTel" type="tel"></label><label>E-Mail<input name="elternMail" type="email"></label></div>
        <label>Schule / Klasse<input name="schule" maxlength="60"></label>
        <fieldset class="hallen-wahl"><legend>Heimweg nach dem Training</legend>
          <label class="auswahl"><input type="radio" name="heimweg" value="pickup_self"> geht selbstständig heim</label>
          <label class="auswahl"><input type="radio" name="heimweg" value="pickup_parent" checked> wird abgeholt</label></fieldset>
      </fieldset>
      <label>Gruppe<input name="gruppe" readonly value="${esc((r.kader || []).join(', ') || 'wird vom Trainer zugeordnet')}"></label>
      <label>Bisheriger Verein / Erfahrung (optional)<input name="erfahrung" maxlength="120"></label>
      <fieldset class="hallen-wahl"><legend>Fotos</legend>
        <label class="auswahl"><input type="radio" name="foto" value="ja" checked> Fotos vom Training/Turnier dürfen veröffentlicht werden</label>
        <label class="auswahl"><input type="radio" name="foto" value="nein"> Keine Fotos veröffentlichen</label></fieldset>
      <label class="auswahl"><input type="checkbox" name="regeln" required> Trainingsregeln gelesen und akzeptiert</label>
      <label class="auswahl"><input type="checkbox" name="gesundheit" required> Hinweise zu Gesundheit und Aufsicht zur Kenntnis genommen</label>
      <label class="auswahl"><input type="checkbox" name="verbindlich" required> Ich melde mich verbindlich beim USC Eugendorf Volleyball an</label>
      <p class="label">Unterschrift <span class="leise klein" id="anmSigWer">(Mitglied)</span></p>
      <canvas class="unterschrift-feld" id="anmSig" aria-label="Unterschriftsfeld"></canvas>
      <button type="button" class="knopf-mini" id="anmSigLeeren">Unterschrift leeren</button>
      <button type="submit" class="knopf">Anmeldung absenden</button><p class="meldung" role="status" aria-live="polite"></p>
    </form>`;
  const f = $('formAnmeldung'), sig = zeichenfeld($('anmSig'));
  $('anmSigLeeren').addEventListener('click', () => sig.loeschen());
  const alterPruefen = () => { const a = alterAus(f.geburtsdatum.value.trim()); const kind = a !== null && a < 18; $('anmEltern').hidden = !kind; $('anmSigWer').textContent = kind ? '(Erziehungsberechtigte:r)' : '(Mitglied)'; };
  f.geburtsdatum.addEventListener('input', alterPruefen); alterPruefen();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = f.querySelector('.meldung');
    const fehler = (t) => { m.textContent = t; m.classList.add('fehler'); };
    const alter = alterAus(f.geburtsdatum.value.trim()), kind = alter !== null && alter < 18;
    if (!f.vorname.value.trim() || !f.nachname.value.trim()) return fehler('Bitte Vor- und Nachnamen eingeben.');
    if (alter === null) return fehler('Geburtsdatum bitte als TT.MM.JJJJ.');
    if (!f.strasse.value.trim() || !f.plz.value.trim() || !f.ort.value.trim()) return fehler('Bitte die Adresse vollständig eingeben.');
    if (kind && !f.eltern.value.trim()) return fehler('Bitte den Namen einer/eines Erziehungsberechtigten eingeben.');
    if (!f.regeln.checked || !f.gesundheit.checked || !f.verbindlich.checked) return fehler('Bitte die drei Bestätigungen ankreuzen.');
    if (istGast(benutzer) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kind ? (f.elternMail.value.trim() || f.email.value.trim()) : f.email.value.trim())) return fehler('Bitte eine E-Mail-Adresse angeben – damit meldest du dich künftig in der App an.');
    const png = sig.png();
    if (!png) return fehler('Bitte unterschreiben.');
    beschaeftigt(f, true); m.classList.remove('fehler'); m.textContent = 'Formular wird erstellt …';
    const d = {
      vorname: f.vorname.value.trim(), nachname: f.nachname.value.trim(), geburtsdatum: f.geburtsdatum.value.trim(), strasse: f.strasse.value.trim(),
      plz: f.plz.value.trim(), ort: f.ort.value.trim(), mobil: f.mobil.value.trim(), email: f.email.value.trim(), nation: f.nation.value.trim(),
      eltern: kind ? f.eltern.value.trim() : '', elternTel: kind ? f.elternTel.value.trim() : '', elternMail: kind ? f.elternMail.value.trim() : '',
      schule: kind ? f.schule.value.trim() : '', heimweg: kind ? (f.querySelector('input[name=heimweg]:checked') || {}).value : '',
      erfahrung: f.erfahrung.value.trim(), foto: f.querySelector('input[name=foto]:checked').value, kader: r.kader || []
    };
    let pdf = '';
    try { pdf = await anmeldePdf(d, png); } catch (x) { console.warn(x); }
    m.textContent = 'Wird gesendet …';
    const notiz = [kind ? `Erziehungsberechtigt: ${d.eltern}${d.elternTel ? ' · ' + d.elternTel : ''}${d.elternMail ? ' · ' + d.elternMail : ''}` : '',
      d.schule ? 'Schule/Klasse: ' + d.schule : '', d.nation ? 'Nationalität: ' + d.nation : '', d.erfahrung ? 'Bisheriger Verein/Erfahrung: ' + d.erfahrung : '',
      kind ? 'Heimweg: ' + (d.heimweg === 'pickup_self' ? 'geht selbstständig heim' : 'wird abgeholt') : '',
      'Foto-Veröffentlichung: ' + (d.foto === 'ja' ? 'JA' : 'NEIN'), 'Trainingsregeln: ja · Gesundheit/Aufsicht: ja · verbindlich angemeldet: ja · ' + new Date().toLocaleDateString('de-AT')]
      .filter(Boolean).join('\n');
    const a = await api('anmeldungAnlegen', { token: lesen(SPEICHER.token), selbst, vorname: d.vorname, nachname: d.nachname, geburtsdatum: d.geburtsdatum,
      strasse: d.strasse, plz: d.plz, ort: d.ort, mobil: kind && d.elternTel ? d.elternTel : d.mobil, email: kind && d.elternMail ? d.elternMail : d.email,
      kader: d.kader, notiz, pdf }, 90000);
    beschaeftigt(f, false);
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) return fehler(a.text || 'Das hat nicht geklappt.');
    ziel.innerHTML = `<h2>Anmeldung</h2><p class="meldung">✓ ${esc(a.text)}</p>`;
    if (a.wartet) {   // 0.9.115: Mitglied erst nach der Bestätigung durch den Obmann
      if (istGast(benutzer) && a.email) schreiben(ANM_MAIL, a.email);
      ziel.scrollIntoView({ block: 'center' });
      setTimeout(() => { if (ziel.isConnected) seiteZeichnen(); }, 3500);
      return;
    }
    if (a.neuAnmelden) {   // Schnupperer, E-Mail hat schon einen Zugang → dort mit Code anmelden
      schreiben(SPEICHER.email, a.email);
      ziel.innerHTML += '<button type="button" class="knopf" id="knopfZurAnmeldung">Weiter zur Anmeldung</button>';
      $('knopfZurAnmeldung').addEventListener('click', () => sitzungBeenden());
      return;
    }
    if (a.benutzer) {   // Schnupperer → jetzt Mitglied mit eigenem Zugang
      benutzer = a.benutzer; schreiben(SPEICHER.benutzer, JSON.stringify(benutzer)); schreiben('usce.ansicht', 'spieler');
      if (a.benutzer.email) schreiben(SPEICHER.email, a.benutzer.email);
      setTimeout(() => { location.hash = '#profil'; appZeigen(benutzer); }, 3500);
      return;
    }
    benutzer.mitgliedsId = a.id; schreiben(SPEICHER.benutzer, JSON.stringify(benutzer));
    setTimeout(() => { if ($('seite').dataset.seite === 'profil') seiteZeichnen(); }, 2500);
  });
}

/** Offizielles Anmelde-PDF ausfüllen (Vorlage vom Server). Ohne Vorlage: schlichtes PDF mit denselben Angaben. → Base64 */
async function anmeldePdf(d, sigPng) {
  const PDFLib = await pdfLibLaden();
  const v = await api('anmeldeVorlage', { token: lesen(SPEICHER.token) }, 60000);
  const sigBytes = bytesAusB64(sigPng.split(',')[1]);
  const heute = new Date().toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const adresse = `${d.strasse}, ${d.plz} ${d.ort}`;
  let doc;
  if (v.ok && v.vorlage) {
    doc = await PDFLib.PDFDocument.load(bytesAusB64(v.vorlage), { ignoreEncryption: true });
    const form = doc.getForm();
    const text = (n, w) => { try { if (w) form.getTextField(n).setText(String(w)); } catch (x) { /* Feld fehlt */ } };
    const haken = (n, an) => { try { const c = form.getCheckBox(n); an ? c.check() : c.uncheck(); } catch (x) { /* Feld fehlt */ } };
    text('kind_name', d.vorname + ' ' + d.nachname); text('kind_birth', d.geburtsdatum); text('kind_address', adresse);
    text('kind_school', d.schule); text('kind_nationality', d.nation);
    text('parent_name', d.eltern || d.vorname + ' ' + d.nachname); text('parent_phone', d.elternTel || d.mobil); text('parent_email', d.elternMail || d.email);
    const gruppen = (d.kader || []).map((k) => ANM_GRUPPE[k]).filter(Boolean);
    Object.values(ANM_GRUPPE).forEach((g) => haken(g, gruppen.indexOf(g) >= 0));
    haken('group_big', (d.kader || []).length > 0 && !gruppen.length);
    text('previous_club', d.erfahrung);
    haken('pickup_self', d.heimweg === 'pickup_self'); haken('pickup_parent', d.heimweg === 'pickup_parent');
    haken('photo_yes', d.foto === 'ja'); haken('photo_no', d.foto === 'nein');
    haken('rules_child', true); haken('ack_health', true); haken('register_consent', true);
    text('signature_date', 'Eugendorf, ' + heute);
    // Unterschrift über das Datumsfeld setzen (sonst unten rechts auf der letzten Seite)
    const bild = await doc.embedPng(sigBytes);
    let seite = doc.getPages()[doc.getPageCount() - 1], x = seite.getWidth() - 230, y = 60;
    try {
      const w = form.getTextField('signature_date').acroField.getWidgets()[0], r = w.getRectangle();
      const ref = w.P && w.P();
      const s = doc.getPages().find((p) => ref && p.ref === ref);
      if (s) seite = s;
      x = r.x + r.width + 12; y = r.y - 4;
      if (x + 180 > seite.getWidth()) { x = r.x; y = r.y + r.height + 4; }
    } catch (e) { /* Standardposition */ }
    const h = 42, b = Math.min(180, bild.width * (h / bild.height));
    seite.drawImage(bild, { x, y, width: b, height: h });
    try { form.flatten(); } catch (e) { /* bleibt ausfüllbar */ }
  } else {
    doc = await PDFLib.PDFDocument.create();
    const seite = doc.addPage([595, 842]), font = await doc.embedFont(PDFLib.StandardFonts.Helvetica), fett = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    const zeilen = [['Anmeldung USC Eugendorf Volleyball', fett, 16], ['', font, 11],
      ['Name: ' + d.vorname + ' ' + d.nachname], ['Geburtsdatum: ' + d.geburtsdatum], ['Adresse: ' + adresse], ['Telefon: ' + (d.mobil || '–')], ['E-Mail: ' + (d.email || '–')],
      ['Gruppe: ' + ((d.kader || []).join(', ') || '–')], d.eltern ? ['Erziehungsberechtigt: ' + d.eltern + ' · ' + d.elternTel + ' · ' + d.elternMail] : null,
      d.schule ? ['Schule/Klasse: ' + d.schule] : null, ['Staatsbürgerschaft: ' + (d.nation || '–')], d.erfahrung ? ['Erfahrung: ' + d.erfahrung] : null,
      ['Foto-Veröffentlichung: ' + (d.foto === 'ja' ? 'ja' : 'nein')], ['Trainingsregeln gelesen, Hinweise zu Gesundheit und Aufsicht zur Kenntnis genommen,'], ['verbindlich angemeldet.'],
      ['', font, 11], ['Eugendorf, ' + heute]].filter(Boolean);
    let y = 790;
    const sicher = (t) => String(t).replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
    zeilen.forEach(([t, f, g]) => { seite.drawText(sicher(t), { x: 56, y, size: g || 11, font: f || font }); y -= (g || 11) + 9; });
    const bild = await doc.embedPng(sigBytes), h = 46;
    seite.drawImage(bild, { x: 56, y: y - h, width: Math.min(200, bild.width * (h / bild.height)), height: h });
    seite.drawText('Unterschrift', { x: 56, y: y - h - 14, size: 9, font });
  }
  return b64AusBytes(await doc.save());
}

// ── Obmann: Anmeldung aus PDF übernehmen ──

async function anmeldungImportKarte(kaderAlle) {
  const ziel = $('anmeldungImport');
  if (!ziel) return;
  ziel.innerHTML = `<section class="karte"><h2>Anmeldung (PDF) übernehmen</h2>
    <p class="hinweis klein">PDF aus der Mail wählen – die Felder werden ausgelesen. Prüfen, Kader ankreuzen, eintragen: neue Zeile in der Mitgliederliste mit Mitglieds-ID, PDF privat im Vereins-Drive.</p>
    <label class="knopf knopf-leise datei-knopf">PDF wählen<input type="file" id="anmImportDatei" accept="application/pdf" hidden></label>
    <div id="anmImportForm"></div></section>`;
  $('anmImportDatei').addEventListener('change', async (e) => {
    const datei = e.target.files[0];
    if (!datei) return;
    const fz = $('anmImportForm');
    fz.innerHTML = '<p class="hinweis">Wird gelesen …</p>';
    let w = {}, b64 = '';
    try {
      const buf = new Uint8Array(await datei.arrayBuffer());
      if (buf.length > 5 * 1024 * 1024) { fz.innerHTML = '<p class="meldung fehler">Die PDF ist größer als 5 MB.</p>'; return; }
      b64 = b64AusBytes(buf);
      const PDFLib = await pdfLibLaden();
      const pdf = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
      pdf.getForm().getFields().forEach((f) => { try { const n = f.getName(); if (f.getText) w[n] = f.getText() || ''; else if (f.isChecked) w[n] = f.isChecked(); } catch (x) { /* egal */ } });
    } catch (x) { w = {}; }
    const t = (n) => String(w[n] || '').trim();
    const name = t('kind_name').split(/\s+/).filter(Boolean), nach = name.length > 1 ? name.pop() : '';
    const a = t('kind_address'), m = /^(.*?)[,\n]\s*(\d{4,5})\s+(.+)$/.exec(a) || /^(.*?)\s+(\d{4,5})\s+(.+)$/.exec(a);
    const vorKader = Object.keys(ANM_GRUPPE).filter((k) => w[ANM_GRUPPE[k]] === true);
    const ja = (n) => (w[n] === true ? 'ja' : 'nein'), notiz = [];
    if (t('parent_name')) notiz.push('Erziehungsberechtigt: ' + t('parent_name') + (t('parent_phone') ? ' · ' + t('parent_phone') : '') + (t('parent_email') ? ' · ' + t('parent_email') : ''));
    if (t('kind_school')) notiz.push('Schule/Klasse: ' + t('kind_school'));
    if (t('kind_nationality')) notiz.push('Nationalität: ' + t('kind_nationality'));
    if (t('previous_club')) notiz.push('Bisheriger Verein/Turniere: ' + t('previous_club'));
    if (t('training_wish')) notiz.push('Wunsch: ' + t('training_wish'));
    if (w.group_big === true) notiz.push('Wunsch-Kader: Großfeld (ab U16) – bitte Kader zuteilen');
    notiz.push('Foto-Veröffentlichung: ' + (w.photo_yes === true ? 'JA' : w.photo_no === true ? 'NEIN' : 'keine Angabe'));
    notiz.push('Trainingsregeln: ' + ja('rules_child') + ' · Gesundheit/Aufsicht: ' + ja('ack_health') + ' · verbindlich angemeldet: ' + ja('register_consent') + (t('signature_date') ? ' · ' + t('signature_date') : ''));
    fz.innerHTML = `<form id="formAnmImport" class="formular">
      ${Object.keys(w).length ? '' : '<p class="meldung fehler">Keine Formularfelder gefunden – bitte selbst ausfüllen.</p>'}
      <div class="zeile-2"><label>Vorname<input name="vorname" value="${esc(name.join(' '))}"></label><label>Nachname<input name="nachname" value="${esc(nach)}"></label></div>
      <label>Geburtsdatum<input name="geburtsdatum" placeholder="TT.MM.JJJJ" value="${esc(t('kind_birth'))}"></label>
      <div class="zeile-2"><label>Telefon<input name="mobil" value="${esc(t('parent_phone'))}"></label><label>E-Mail<input name="email" value="${esc(t('parent_email'))}"></label></div>
      <label>Straße / Hausnummer<input name="strasse" value="${esc(m ? m[1].trim() : a)}"></label>
      <div class="zeile-2"><label>PLZ<input name="plz" value="${esc(m ? m[2] : '')}"></label><label>Ort<input name="ort" value="${esc(m ? m[3].trim() : '')}"></label></div>
      <fieldset class="hallen-wahl"><legend>Kader</legend><div class="auswahl-gitter">${kaderAlle.map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${vorKader.indexOf(k) >= 0 ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</div></fieldset>
      <label>Weitere Angaben (Notiz in der Mitgliederliste)<textarea name="notiz" rows="5">${esc(notiz.join('\n'))}</textarea></label>
      <button type="submit" class="knopf">In Mitgliederliste eintragen</button><p class="meldung" role="status" aria-live="polite"></p></form>`;
    const f = $('formAnmImport');
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const kader = Array.from(f.querySelectorAll('input[name=kader]:checked')).map((x) => x.value);
      schreibAnfrage(f, 'anmeldungAnlegen', { vorname: f.vorname.value.trim(), nachname: f.nachname.value.trim(), geburtsdatum: f.geburtsdatum.value.trim(),
        mobil: f.mobil.value.trim(), email: f.email.value.trim(), strasse: f.strasse.value.trim(), plz: f.plz.value.trim(), ort: f.ort.value.trim(),
        kader, notiz: f.notiz.value, pdf: b64 }, () => { f.querySelector('button').hidden = true; }, 90000);
    });
  });
}

// ── Obmann: Mitgliederkarten aus der Mitgliederliste anlegen ──

function kartenAnlegenKarte() {
  const ziel = $('kartenAnlegen');
  ziel.innerHTML = `<section class="karte"><h2>Mitgliederkarten anlegen</h2>
    <p class="hinweis klein">Für alle aktiven Mitglieder der Mitgliederliste: fehlende Mitglieds-IDs vergeben und je E-Mail-Adresse einen App-Zugang als Spieler:in mit ihrem Kader anlegen. Geschwister mit derselben Adresse teilen sich einen Zugang und sehen alle ihre Karten. Es wird nichts gesendet – Mitglieder melden sich später selbst mit E-Mail-Code an.</p>
    <form id="formKarten" class="formular"><button type="submit" class="knopf knopf-leise">Vorschau</button><p class="meldung" role="status" aria-live="polite"></p></form></section>`;
  const f = $('formKarten');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const los = f.dataset.bereit === '1';
    const r = await schreibAnfrage(f, 'kartenAnlegen', { ausfuehren: los }, null, 120000);
    if (!r.ok) return;
    const k = f.querySelector('button');
    if (!los && (r.neu || r.idsNeu || r.verknuepft)) { f.dataset.bereit = '1'; k.textContent = 'Jetzt anlegen'; k.classList.remove('knopf-leise'); }
    else { k.hidden = true; }
    if (r.ohneMail) f.querySelector('.meldung').insertAdjacentHTML('afterend', `<details><summary>Ohne E-Mail (${r.ohneMail})</summary><p class="hinweis klein">${r.ohneMailNamen.map(esc).join(', ')}${r.ohneMail > r.ohneMailNamen.length ? ' …' : ''}</p></details>`);
  });
}

// ── Obmann: Hallen über den Jahreskalender ──

let jkMonat = '';

async function jkLaden() {
  const ziel = $('jkInhalt');
  if (!ziel) return;
  if (!jkMonat) { const h = new Date(); jkMonat = h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0'); }
  const r = await api('jkHallen', { token: lesen(SPEICHER.token), monat: jkMonat });
  if (!$('jkInhalt')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const [j, mo] = r.monat.split('-').map(Number), erster = new Date(j, mo - 1, 1);
  const heute = heuteIso();
  const zellen = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((t) => `<div class="monat-kopfzelle">${t}</div>`);
  for (let i = 0; i < (erster.getDay() + 6) % 7; i++) zellen.push('<div></div>');
  r.tage.forEach((t) => {
    const d = Number(t.datum.slice(8)), alt = t.datum < heute;
    zellen.push(`<div class="jk-tag${t.datum === heute ? ' heute' : ''}${alt ? ' fremd' : ''}"><span class="zahl">${d}</span>
      ${r.hallen.map((h) => `<button type="button" class="jk-halle${t.hallen.indexOf(h) >= 0 ? ' zu' : ''}" data-tag="${t.datum}" data-halle="${h}"
        aria-pressed="${t.hallen.indexOf(h) >= 0}" aria-label="${h} am ${d}. ${t.hallen.indexOf(h) >= 0 ? 'gesperrt' : 'frei'}"${alt || !t.imKalender ? ' disabled' : ''}>${h}</button>`).join('')}</div>`);
  });
  const name = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][mo - 1];
  const rolleText = { erster: 'erster Sperrtag', letzter: 'letzter Sperrtag', einziger: 'einziger Sperrtag' };
  const freigaben = r.freigaben.length ? r.freigaben.map((f) => `<li class="sperre"><div class="sperre-kopf"><strong>${esc(datumText(f.datum))}</strong> <span>${esc(f.halle)} · ${rolleText[f.rolle]}</span></div>
      ${f.termine.map((t) => `<form class="jk-frei" data-id="${esc(t.id)}" data-wert="${t.freigegeben ? '' : '1'}"><span>${esc(t.beginn)}–${esc(t.ende)} ${esc(t.training)}</span>
        <button type="submit" class="knopf knopf-klein ${t.freigegeben ? 'knopf-leise' : ''}">${t.freigegeben ? '✓ findet statt · zurücknehmen' : 'Training freigeben'}</button><p class="meldung" role="status"></p></form>`).join('')}</li>`).join('')
    : '<p class="hinweis">Keine Trainings am ersten oder letzten Tag einer Hallensperre.</p>';
  ziel.innerHTML = `<div class="blaettern"><button type="button" class="knopf-mini" data-jk="-1" aria-label="Monat zurück">‹</button><strong>${name} ${j}</strong>
      <button type="button" class="knopf-mini" data-jk="1" aria-label="Monat weiter">›</button></div>
    <div class="monat-gitter jk-gitter">${zellen.join('')}</div>
    <p class="hinweis klein">Antippen sperrt bzw. öffnet die Halle für den ganzen Tag – wie die 3 Kästchen im Jahreskalender. Trainings dort entfallen sofort.</p>
    <p class="meldung" id="jkMeldung" role="status" aria-live="polite"></p>
    <details class="aktion aktion-neutral"><summary>Zeitraum auf einmal</summary>
      <form id="formJkZeitraum" class="formular">
        <div class="zeile-2"><label>Von<input type="date" name="von" required value="${heute}"></label><label>Bis<input type="date" name="bis" required value="${heute}"></label></div>
        <fieldset class="hallen-wahl"><legend>Halle</legend>${r.hallen.map((h) => `<label class="auswahl"><input type="checkbox" name="halle" value="${h}"> ${h}</label>`).join('')}</fieldset>
        <div class="zeile-2"><button type="submit" class="knopf knopf-klein" data-wert="1">Sperren</button><button type="submit" class="knopf knopf-leise knopf-klein" data-wert="">Freigeben</button></div>
        <p class="meldung" role="status"></p></form></details>
    <h3 class="tag">Erster / letzter Sperrtag – Trainings freigeben</h3>
    <ul class="sperren">${freigaben}</ul>`;
  ziel.querySelectorAll('[data-jk]').forEach((k) => k.addEventListener('click', () => {
    const d = new Date(j, mo - 1 + Number(k.dataset.jk), 1);
    jkMonat = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    jkLaden();
  }));
  const neu = () => { cacheVerwerfen('sperren', 'termine', 'termine-alle', 'termine-spieler', 'news-obmann'); setTimeout(hallenLaden, 1500); };
  ziel.querySelectorAll('.jk-halle').forEach((k) => k.addEventListener('click', async () => {
    const zu = !k.classList.contains('zu'), meld = $('jkMeldung');
    k.disabled = true; meld.textContent = 'Wird gespeichert …'; meld.classList.remove('fehler');
    const a = await api('jkHalleSetzen', { token: lesen(SPEICHER.token), von: k.dataset.tag, bis: k.dataset.tag, hallen: [k.dataset.halle], wert: zu }, 60000);
    k.disabled = false;
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    meld.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); meld.classList.toggle('fehler', !a.ok);
    if (a.ok) { k.classList.toggle('zu', zu); k.setAttribute('aria-pressed', String(zu)); neu(); setTimeout(jkLaden, 1500);
      if ((a.folgen || []).length) meld.textContent += ' Oben kannst du die Betroffenen benachrichtigen.'; }
  }));
  const fz = $('formJkZeitraum');
  let wert = true;
  fz.querySelectorAll('button[type=submit]').forEach((k) => k.addEventListener('click', () => { wert = k.dataset.wert === '1'; }));
  fz.addEventListener('submit', (e) => {
    e.preventDefault();
    const hallen = Array.from(fz.querySelectorAll('input[name=halle]:checked')).map((x) => x.value);
    if (!hallen.length) { const m = fz.querySelector('.meldung'); m.textContent = 'Bitte mindestens eine Halle wählen.'; m.classList.add('fehler'); return; }
    schreibAnfrage(fz, 'jkHalleSetzen', { von: fz.von.value, bis: fz.bis.value, hallen, wert }, (a) => { neu(); sperrFolgenDialog(a.folgen); setTimeout(jkLaden, 1500); }, 120000);
  });
  ziel.querySelectorAll('form.jk-frei').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'terminFreigeben', { id: f.dataset.id, wert: f.dataset.wert === '1' }, () => { neu(); setTimeout(jkLaden, 1200); });
  }));
}

// ── Obmann: PRAE-Freigaben (Phase D) ──

let praeVonSelbst = false;
async function praeFreigabenLaden(neu) {
  const ziel = $('praeFreigaben');
  if (!ziel) return;
  const r = await api('praeFreigaben', { token: lesen(SPEICHER.token), neu: !!neu }, 90000);
  if (!$('praeFreigaben')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">PRAE-Freigaben: ${esc(r.text || 'Nicht geladen.')}</p>`; return; }
  const MONAT = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const offen = r.liste.filter((x) => x.status === 'übermittelt'), rest = r.liste.filter((x) => x.status !== 'übermittelt');
  const eintrag = (x) => `<li class="freigabe" data-name="${esc(x.name)}" data-jahr="${x.jahr}" data-monat="${x.monat}">
      <div class="monat-kopf"><strong>${esc(x.name)}</strong><span class="status status-${PRAE_KLASSE[x.status] || 'warn'}">${esc(x.status)}</span></div>
      <div class="monat-werte"><span>${MONAT[x.monat - 1]} ${x.jahr}</span><span>${x.einsatztage} Einsatztage</span>${x.rechnungen ? `<span>${x.rechnungen} Rechnung(en)</span>` : ''}<strong>${euro(x.summe)}</strong></div>
      ${x.zweck ? `<p class="hinweis klein">${esc(x.zweck).replace(/\n/g, ' · ')}</p>` : ''}
      ${x.begruendung ? `<p class="hinweis klein">Begründung: ${esc(x.begruendung)}</p>` : ''}
      ${x.kassierAm ? `<p class="hinweis klein">An Kassier ${esc(new Date(x.kassierAm).toLocaleDateString('de-AT'))}${x.ueberwiesenAm ? ' · überwiesen ' + esc(new Date(x.ueberwiesenAm).toLocaleDateString('de-AT')) : ''}</p>` : ''}
      <div class="freigabe-knoepfe">
        <form class="prae-ansehen"><button type="submit" class="knopf knopf-leise knopf-klein">Formular ansehen</button><p class="meldung" role="status"></p><div class="pdf-ziel"></div></form>
        ${x.status === 'übermittelt' ? `<form class="prae-frei"><button type="submit" class="knopf knopf-klein">Freigeben</button><p class="meldung" role="status"></p></form>
          <details class="aktion aktion-neutral"><summary>Zurückweisen</summary><form class="prae-zurueck formular">
            <label>Begründung für die Trainerin / den Trainer<textarea name="grund" rows="3" required maxlength="500"></textarea></label>
            <button type="submit" class="knopf knopf-warn knopf-klein">Zurückweisen</button><p class="meldung" role="status"></p></form></details>`
          : x.status === 'freigegeben' && !x.ueberwiesenAm ? `<details class="aktion aktion-neutral"><summary>Freigabe zurücknehmen</summary><form class="prae-zurueck formular">
            <label>Begründung<textarea name="grund" rows="2" required maxlength="500"></textarea></label>
            <button type="submit" class="knopf knopf-warn knopf-klein">Zurückweisen</button><p class="meldung" role="status"></p></form></details>` : ''}
      </div></li>`;
  // 0.9.87: Wartet etwas auf Freigabe, klappt die Stelle einmal je Sitzung von selbst auf
  if (offen.length && !praeVonSelbst && seitenZusatz !== 'saetze') { praeVonSelbst = true; finOffen.add('s:prae').add('u:frei'); if ($('praeKlapp')) $('praeKlapp').open = true; }
  if ($('praeInfo')) { $('praeInfo').textContent = offen.length ? `${offen.length} ${offen.length === 1 ? 'wartet' : 'warten'} auf Freigabe` : 'Nichts zu prüfen'; $('praeInfo').classList.toggle('rot', !!offen.length); }
  ziel.innerHTML = finUnter('u:frei', 'haken', 'PRAE-Freigaben', offen.length ? `<span class="rot">${offen.length} offen</span>` : 'nichts offen', `
    ${benutzer.hatUnterschrift ? '' : `<p class="meldung fehler">Du hast noch keine Unterschrift hinterlegt – sie kommt beim Freigeben als Unterschrift des Vereins aufs Formular. Anlegen: ${unterschriftWeg()}.</p>`}
    ${r.kassier ? '' : '<p class="meldung fehler">Im Tab „Trainer“ ist kein Kassier mit E-Mail eingetragen – freigegebene Formulare werden nur im Vereins-Drive abgelegt.</p>'}
    ${offen.length ? `<ul class="monate">${offen.map(eintrag).join('')}</ul>` : '<p class="hinweis">Nichts zu prüfen.</p>'}
    ${rest.length ? `<details><summary>Letzte 3 Monate (${rest.length})</summary><ul class="monate">${rest.map(eintrag).join('')}</ul></details>` : ''}
    ${r.fehler && r.fehler.length ? `<p class="hinweis klein">Nicht lesbar: ${esc(r.fehler.join(', '))}</p>` : ''}
    <p class="hinweis klein">Freigeben setzt deine Unterschrift aufs Formular und schickt es mit einem „erledigt“-Knopf an den Kassier. Trainer:in und du bekommen Bescheid, sobald überwiesen ist.</p>
    ${standZeile(r)}`);
  const daten = (f) => { const li = f.closest('li'); return { name: li.dataset.name, jahr: Number(li.dataset.jahr), monat: Number(li.dataset.monat) }; };
  const danach = () => { cacheVerwerfen('obmann'); setTimeout(() => praeFreigabenLaden(true), 1500); };
  ziel.querySelectorAll('form.prae-ansehen').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const a = await schreibAnfrage(f, 'praePdf', daten(f), null, 90000);
    if (a.ok) { f.querySelector('.meldung').textContent = ''; pdfZeigen(f.querySelector('.pdf-ziel'), a.pdf, a.name); }
  }));
  ziel.querySelectorAll('form.prae-frei').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const k = f.querySelector('button');
    if (f.dataset.sicher !== '1') { f.dataset.sicher = '1'; k.textContent = 'Wirklich freigeben?'; return; }
    schreibAnfrage(f, 'praeEntscheiden', Object.assign(daten(f), { neu: 'freigegeben' }), danach, 120000);
  }));
  ziel.querySelectorAll('form.prae-zurueck').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'praeEntscheiden', Object.assign(daten(f), { neu: 'zurückgewiesen', grund: f.grund.value.trim() }), danach, 90000);
  }));
}

// ═════════════════════════════ 0.9.4 Kassa (Kassier-Ansicht) ═════════════════════════════

const KASSA_TABS = { prae: 'PRAE', antraege: 'Anträge', budget: 'Budget', belege: 'Belege', bank: 'Bankdaten', export: 'Export', camp: 'Camp' };
const KASSA_KLASSE = { übermittelt: 'kz-ueb', freigegeben: 'kz-frei', überwiesen: 'kz-ueberw', zurückgewiesen: 'kz-zurueck' };
let kassaDaten = null;           // letzte Antwort „kassa“

function euro(x) { return (Number(x) || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }

/** Datei aus Base64 oder Text speichern (Download). */
function dateiSpeichern(name, inhalt, mime, istText) {
  const blob = new Blob([istText ? inhalt : bytesAusB64(inhalt)], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function seiteKassa() {
  return '<div id="kassaInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

/** 0.9.46: t = Bereich (KASSA_TABS), je Bereich ein eigener Reiter. */
function kassaLaden(t) {
  if (t === 'prae' || t === 'budget') kassaUebersichtLaden(t);
  else if (t === 'belege') kassaBelegeLaden();
  else if (t === 'bank') kassaBankLaden();
  else if (t === 'antraege') antraegeLaden($('kassaInhalt'), 'kassier');
  else if (t === 'export') kassaExportLaden();
  else if (t === 'camp') kassaCampLaden();
}

function kassaUebersichtLaden(tab) {
  datenLaden('kassa', 'kassa', {}, (r, ausGeraet, fehler) => {
    const ziel = $('kassaInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    kassaDaten = r;
    if (tab === 'budget') kassaBudgetZeichnen(ziel, r, ausGeraet);
    else kassaPraeZeichnen(ziel, r, ausGeraet);
  });
}

// ── PRAE-Raster ──

function kassaOffene(r) {
  const out = [];
  r.trainer.forEach((t) => r.monate.forEach((m) => { const z = t.zellen[m.key]; if (z && z.status === 'freigegeben') out.push({ name: t.name, jahr: m.jahr, monat: m.monat, summe: z.summe }); }));
  return out;
}

function kassaPraeZeichnen(ziel, r, ausGeraet) {
  const kann = !!r.kannUeberweisen;
  const kopf = r.monate.map((m) => `<th scope="col">${MON[m.monat - 1]}${m.vor ? ' ' + String(m.jahr).slice(-2) : ''}</th>`).join('');
  const zeilen = r.trainer.map((t) => `<tr><th scope="row">${esc(t.name)}</th>${r.monate.map((m) => {
    const z = t.zellen[m.key];
    if (!z) return '<td class="kz-leer"></td>';
    const inhalt = `<span>${esc(z.status)}</span><span>${esc(euro(z.summe))}</span>`;
    if (kann && z.status === 'freigegeben') {
      return `<td class="kz-frei"><button type="button" class="kassa-zelle" data-name="${esc(t.name)}" data-jahr="${m.jahr}" data-monat="${m.monat}" aria-label="${esc(t.name + ' ' + MON[m.monat - 1] + ' ' + euro(z.summe))} als überwiesen markieren">${inhalt}</button></td>`;
    }
    return `<td class="${KASSA_KLASSE[z.status] || 'kz-ueb'}"><div class="kassa-feld">${inhalt}</div></td>`;
  }).join('')}</tr>`).join('');
  const fuss1 = r.monate.map((m) => {
    const st = r.trainer.map((t) => (t.zellen[m.key] || {}).status).filter(Boolean);
    if (kann && st.indexOf('freigegeben') >= 0) return `<td><button type="button" class="knopf-mini kassa-alle" data-jahr="${m.jahr}" data-monat="${m.monat}">Alle überweisen</button></td>`;
    if (st.indexOf('überwiesen') >= 0 && st.indexOf('freigegeben') < 0) return '<td><span class="kassa-erledigt">✓ erledigt</span></td>';
    return '<td></td>';
  }).join('');
  const fuss2 = r.monate.map((m) => {
    const st = r.trainer.map((t) => (t.zellen[m.key] || {}).status).filter(Boolean);
    return st.some((x) => x === 'freigegeben' || x === 'überwiesen')
      ? `<td><button type="button" class="knopf-mini kassa-pdfs" data-jahr="${m.jahr}" data-monat="${m.monat}" aria-label="Alle PDFs ${MON[m.monat - 1]} herunterladen">PDFs ⬇</button></td>` : '<td></td>';
  }).join('');
  const offen = kassaOffene(r);
  ziel.innerHTML = `<section class="karte">
      <h2>PRAE-Freigaben ${esc(r.monate[0].jahr + '/' + String(r.monate[0].jahr + 1).slice(-2))}</h2>
      ${kann ? '<p class="hinweis klein">Freigegebenes Feld antippen = überwiesen. 5 Sekunden lang kannst du es rückgängig machen.</p>' : '<p class="hinweis klein">Abhaken kann nur der Kassier.</p>'}
      <div class="tabelle-scroll"><table class="tabelle kassa-matrix">
        <thead><tr><th>Trainer:in</th>${kopf}</tr></thead>
        <tbody>${zeilen}</tbody>
        <tfoot><tr><th scope="row"></th>${fuss1}</tr><tr><th scope="row"></th>${fuss2}</tr></tfoot>
      </table></div>
      <p class="meldung" id="kassaMeldung" role="status" aria-live="polite"></p>
      ${standZeile(r, ausGeraet)}
    </section>
    <section class="karte"><h2>Zur Überweisung offen</h2>
      ${offen.length ? `<p><strong id="kassaOffenSumme">${offen.length} PRAE · ${esc(euro(offen.reduce((s, x) => s + x.summe, 0)))}</strong></p>
      <ul class="liste kassa-offen">${offen.map((x) => `<li data-key="${esc(x.name + '|' + x.jahr + '-' + x.monat)}" data-summe="${x.summe}"><div><strong>${esc(x.name)}</strong> · ${MON[x.monat - 1]} ${x.jahr} · ${esc(euro(x.summe))}</div>
        ${hatRolle(benutzer, 'kassier') ? `<button type="button" class="knopf-mini kassa-qr" data-name="${esc(x.name)}" data-jahr="${x.jahr}" data-monat="${x.monat}" data-summe="${x.summe}">Zahlungs-QR</button>
        <div class="kassa-qr-ziel"></div>` : ''}</li>`).join('')}</ul>` : '<p class="hinweis">Nichts offen.</p>'}
    </section>`;
  ziel.querySelectorAll('.kassa-zelle').forEach((k) => k.addEventListener('click', () => kassaZelleKlick(k)));
  ziel.querySelectorAll('.kassa-alle').forEach((k) => k.addEventListener('click', () => kassaAlle(k, r)));
  ziel.querySelectorAll('.kassa-pdfs').forEach((k) => k.addEventListener('click', () => kassaPdfs(k)));
  ziel.querySelectorAll('.kassa-qr').forEach((k) => k.addEventListener('click', () => kassaQr(k)));
}

function kassaMeldung(text, fehler) {
  const m = $('kassaMeldung');
  if (!m) return;
  m.textContent = text || '';
  m.classList.toggle('fehler', !!fehler);
}

/** Feld antippen: sofort „überwiesen“ (eingerastet), nach 5 s wird gespeichert; erneut tippen = rückgängig. */
function kassaZelleKlick(k) {
  const td = k.parentElement;
  if (k.dataset.timer) {
    clearTimeout(Number(k.dataset.timer));
    delete k.dataset.timer;
    td.className = 'kz-frei';
    k.querySelector('span').textContent = 'freigegeben';
    k.setAttribute('aria-pressed', 'false');
    kassaMeldung('Rückgängig gemacht.');
    return;
  }
  td.className = 'kz-ueberw';
  k.querySelector('span').textContent = 'überwiesen';
  k.setAttribute('aria-pressed', 'true');
  kassaMeldung(`${k.dataset.name}, ${MON[k.dataset.monat - 1]}: überwiesen – zum Rückgängigmachen nochmals tippen.`);
  k.dataset.timer = String(setTimeout(() => {
    delete k.dataset.timer;
    k.disabled = true;
    kassaUeberweisen([{ name: k.dataset.name, jahr: Number(k.dataset.jahr), monat: Number(k.dataset.monat) }]);
  }, 5000));
}

async function kassaUeberweisen(liste) {
  kassaMeldung('Wird gespeichert …');
  const r = await api('kassaUeberweisen', { token: lesen(SPEICHER.token), liste }, 120000);
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  kassaMeldung(r.text || (r.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'), !r.ok || (r.fehler || []).length);
  cacheVerwerfen('kassa', 'obmann');
  if (r.ok) {   // erledigte aus „Zur Überweisung offen“ nehmen
    (r.erledigt || []).forEach((x) => { const li = document.querySelector(`.kassa-offen li[data-key="${CSS.escape(x.name + '|' + x.jahr + '-' + x.monat)}"]`); if (li) li.remove(); });
    const rest = [...document.querySelectorAll('.kassa-offen li')], z = $('kassaOffenSumme');
    if (z) z.textContent = rest.length ? `${rest.length} PRAE · ${euro(rest.reduce((s, li) => s + Number(li.dataset.summe), 0))}` : 'Alles überwiesen.';
  }
  if (!r.ok) setTimeout(() => { if ($('seite').dataset.seite === 'kassa') seiteZeichnen(); }, 2500);
}

function kassaAlle(k, r) {
  const jahr = Number(k.dataset.jahr), monat = Number(k.dataset.monat);
  const liste = r.trainer.filter((t) => (t.zellen[jahr + '-' + monat] || {}).status === 'freigegeben')
    .map((t) => ({ name: t.name, jahr, monat, summe: t.zellen[jahr + '-' + monat].summe }));
  if (!liste.length) return;
  const summe = liste.reduce((s, x) => s + x.summe, 0);
  if (!window.confirm(`${MON[monat - 1]} ${jahr}: ${liste.length} PRAE über ${euro(summe)} als überwiesen markieren?`)) return;
  document.querySelectorAll(`.kassa-zelle[data-jahr="${jahr}"][data-monat="${monat}"]`).forEach((z) => {
    if (z.dataset.timer) { clearTimeout(Number(z.dataset.timer)); delete z.dataset.timer; }
    z.parentElement.className = 'kz-ueberw';
    z.querySelector('span').textContent = 'überwiesen';
    z.setAttribute('aria-pressed', 'true');
    z.disabled = true;
  });
  k.outerHTML = '<span class="kassa-erledigt">✓ erledigt</span>';
  kassaUeberweisen(liste.map((x) => ({ name: x.name, jahr: x.jahr, monat: x.monat })));
}

async function kassaPdfs(k) {
  const alt = k.textContent;
  k.disabled = true; k.textContent = '…';
  kassaMeldung('PDFs werden zusammengestellt, das kann bis zu 2 Minuten dauern …');
  const r = await api('kassaPdfs', { token: lesen(SPEICHER.token), jahr: Number(k.dataset.jahr), monat: Number(k.dataset.monat) }, 300000);
  k.disabled = false; k.textContent = alt;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { kassaMeldung(r.text || 'Das hat nicht geklappt.', true); return; }
  dateiSpeichern(r.name, r.zip, 'application/zip');
  kassaMeldung(`${r.anzahl} PDF${r.anzahl === 1 ? '' : 's'} heruntergeladen.` + ((r.fehler || []).length ? ' Fehlt: ' + r.fehler.join(', ') : ''), (r.fehler || []).length);
}

/** 0.9.96 (Basti 25.12.): ohne Name die Liste der Trainer:innen, mit Name die Bankdaten dieser Person. Nur im Vorrat (Arbeitsspeicher), nie am Gerät. */
async function kassaBankHolen(name) {
  const r = await api('kassaBank', Object.assign({ token: lesen(SPEICHER.token) }, name ? { name } : {}), 60000);
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return null; }
  if (r.ok && !(name ? 'inhaber' in r : r.personen)) return { ok: false, fehler: 'VERSION', text: 'Der Server hat noch die alte Version. Bitte App.gs und Kassa.gs einspielen.' };
  return r;
}

/** EPC-QR („Zahlen mit Code“) – jede österreichische Banking-App liest ihn. */
function epcText(empfaenger, iban, bic, betrag, zweck) {
  return ['BCD', '002', '1', 'SCT', bic || '', String(empfaenger).slice(0, 70), iban, 'EUR' + Number(betrag).toFixed(2), '', '', String(zweck).slice(0, 140)].join('\n');
}

async function qrSvg(text) {
  const q = (await qrLaden())(0, 'M');
  q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 5, margin: 3, scalable: true });
}

async function kassaQr(k) {
  const ziel = k.nextElementSibling;
  if (ziel.innerHTML) { ziel.innerHTML = ''; return; }
  ziel.innerHTML = '<p class="hinweis klein">Bankdaten werden geladen …</p>';
  const p = await kassaBankHolen(k.dataset.name);
  if (!p || !p.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc((p && p.text) || 'Bankdaten nicht verfügbar.')}</p>`; return; }
  if (!p.iban) { ziel.innerHTML = `<p class="meldung fehler">Noch keine IBAN eingetragen. ${esc(k.dataset.name)} trägt sie im Profil unter „Bankdaten“ ein.</p>`; return; }
  const zweck = `PRAE ${MON[k.dataset.monat - 1]} ${k.dataset.jahr} ${k.dataset.name}`;
  let svg = '';
  try { svg = await qrSvg(epcText(p.inhaber, p.iban, p.bic, k.dataset.summe, zweck)); } catch (e) { svg = '<p class="meldung fehler">QR-Code konnte nicht erzeugt werden.</p>'; }
  ziel.innerHTML = `<div class="kassa-qr-box">${svg}<p class="klein">${esc(p.inhaber)}<br>${esc(ibanText(p.iban))}${p.bic ? ' · ' + esc(p.bic) : ''}<br>${esc(euro(k.dataset.summe))} · ${esc(zweck)}</p>
    <p class="hinweis klein">In der Banking-App „Zahlen mit Code“ / QR scannen.</p></div>`;
}

// ── 0.9.12: Zahlungen – Status je Kartenzeile, „habe bezahlt“ melden, Zahlen mit QR, Kontoauszug-Abgleich ──

/** Verwendungszweck nach Bastis Vorgabe (16.12.): vollständiger Name + Zweck. */
const ZAHL_ZWECK = { sem1: 'Mitgliedsbeitrag 1.Semester', sem2: 'Mitgliedsbeitrag 2.Semester', saisonSenior: 'Mitgliedsbeitrag Saison Hobby',
  saisonJunior: 'Mitgliedsbeitrag Saison Anfänger', saisonMixed: 'Mitgliedsbeitrag Mixed', liga: 'Mixedligazusatz', trikot: 'Trikot', camp: 'Camp2027' };
function zahlZweck(feld, karte) {
  if (feld === 'sem1' && karte && karte.art === 'saison') {
    const t = karte.tarif || '';
    return /mixed/i.test(t) ? ZAHL_ZWECK.saisonMixed : /junior|anf/i.test(t) ? ZAHL_ZWECK.saisonJunior : ZAHL_ZWECK.saisonSenior;
  }
  return ZAHL_ZWECK[feld] || 'Mitgliedsbeitrag';
}
function deDatum(iso) { const [j, m, t] = String(iso || '').split('-'); return t ? `${t}.${m}.${j}` : ''; }

/** Status einer Kartenzeile: grüner Haken oder rotes X mit Fälligkeit. */
function zahlStatus(z) {
  if (z.bezahlt === true) return '<span class="bz-zust"><span class="bz-status bz-ok" title="bezahlt">✓</span></span>';
  if (z.bezahlt === null || z.bezahlt === undefined) return '';
  const heute = new Date().toISOString().slice(0, 10);
  return '<span class="bz-zust"><span class="bz-status bz-x" title="offen">✗</span></span>';
}
function faelligText(z) {
  if (z.bezahlt !== false) return '';
  const heute = new Date().toISOString().slice(0, 10);
  return `<span class="bz-faellig">${z.faellig ? (z.faellig < heute ? 'fällig seit ' : 'fällig am ') + deDatum(z.faellig) : 'offen'}</span>`;
}

/** Zwei Haken je Zeile: Mitglied meldet, Obmann bestätigt (nur anzeigen). */
function zahlHaken(z, id, karte, vor, nach) {
  if (!z.feld || z.bezahlt === null || z.bezahlt === undefined) return '';
  const ich = z.bezahlt === true || !!z.gemeldet;
  const zweck = `${vor} ${nach} ${zahlZweck(z.feld, karte)}`;
  return `<div class="zahl-haken" data-id="${esc(id)}" data-feld="${esc(z.feld)}">${faelligText(z)}
      <label class="auswahl klein"><input type="checkbox" class="zahl-melden"${ich ? ' checked' : ''}${z.bezahlt === true ? ' disabled' : ''}> Ich habe bezahlt</label>
      <label class="auswahl klein obmann-haken"><input type="checkbox" disabled${z.bezahlt === true ? ' checked' : ''}> Obmann bestätigt</label>
      ${z.bezahlt !== true && z.betrag > 0 ? `<button type="button" class="knopf knopf-klein knopf-leise zahl-knopf" data-betrag="${z.betrag}" data-zweck="${esc(zweck)}" data-titel="${esc(z.text + " · " + vor)}">Zahlen</button>` : ''}
      <p class="meldung klein" role="status"></p></div>`;
}

let zahlKonto = null;
async function zahlDialog(titel, betrag, zweck) {
  const k = zahlKonto || {};
  const d = document.createElement('dialog');
  d.className = 'qr-dialog zahl-dialog';
  let svg = '';
  if (k.iban) {
    let epc = epcText(k.inhaber, String(k.iban).replace(/\s/g, ''), k.bic, betrag || 0, zweck);
    if (!betrag) epc = epc.replace('\nEUR0.00\n', '\n\n');   // ohne Betrag: Betrag in der Banking-App eingeben
    try { svg = await qrSvg(epc); } catch (e) { svg = ''; }
  }
  const zeile = (n, w, kopie) => `<div class="karte-zeile"><span>${n}</span><span>${esc(w)}</span>${kopie ? `<button type="button" class="knopf knopf-klein knopf-leise" data-kopie="${esc(kopie)}">Kopieren</button>` : ''}</div>`;
  d.innerHTML = `<h2>${esc(titel)}</h2>
    ${k.iban ? `<div class="zahl-qr">${svg || '<p class="meldung fehler">QR-Code konnte nicht erzeugt werden.</p>'}</div>
      <p class="hinweis klein">In der Banking-App „Zahlen mit Code“ / QR scannen – Empfänger, IBAN, Betrag und Verwendungszweck sind dann schon ausgefüllt.</p>
      ${zeile('Empfänger', k.inhaber)}${zeile('IBAN', ibanText(k.iban), String(k.iban).replace(/\s/g, ''))}
      ${betrag ? zeile('Betrag', euro(betrag), Number(betrag).toFixed(2).replace('.', ',')) : ''}${zeile('Zweck', zweck, zweck)}`
    : '<p class="meldung fehler">Die Bankverbindung des Vereins ist noch nicht hinterlegt. Bitte beim Obmann melden.</p>'}
    <p class="hinweis klein">Danach unten „Ich habe bezahlt“ anhaken – der Obmann bestätigt die Zahlung.</p>
    <button type="button" class="knopf knopf-klein zu">Schließen</button>`;
  d.querySelectorAll('[data-kopie]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.kopie); b.textContent = 'Kopiert ✓'; } catch (e) { b.textContent = 'Nicht möglich'; }
  }));
  d.querySelector('.zu').addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  d.showModal();
}

function zahlungVerbinden(ziel) {
  ziel.querySelectorAll('.zahl-knopf').forEach((k) => k.addEventListener('click', () => zahlDialog(k.dataset.titel, Number(k.dataset.betrag), k.dataset.zweck)));
  ziel.querySelectorAll('.zahl-melden').forEach((h) => h.addEventListener('change', async () => {
    const box = h.closest('.zahl-haken'), m = box.querySelector('.meldung');
    h.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
    const a = await api('zahlungMelden', { token: lesen(SPEICHER.token), id: box.dataset.id, feld: box.dataset.feld, wert: h.checked });
    h.disabled = false;
    if (!a.ok) h.checked = !h.checked;
    m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
  }));
}

// Kontoauszug-Abgleich (Obmann): CSV wird nur am Gerät gelesen, nichts davon wird gespeichert oder hochgeladen.
function csvZerlegen(text) {
  const zeile1 = text.split(/\r?\n/).find((z) => z.trim()) || '';
  const trenn = [';', '\t', ','].map((t) => [t, zeile1.split(t).length]).sort((a, b) => b[1] - a[1])[0][0];
  const out = []; let feld = '', reihe = [], q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { feld += '"'; i++; } else if (c === '"') q = false; else feld += c; }
    else if (c === '"') q = true;
    else if (c === trenn) { reihe.push(feld); feld = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; reihe.push(feld); if (reihe.some((x) => x.trim())) out.push(reihe); reihe = []; feld = ''; }
    else feld += c;
  }
  reihe.push(feld); if (reihe.some((x) => x.trim())) out.push(reihe);
  return out;
}
function csvBetrag(t) {
  let s = String(t || '').replace(/[^\d,.\-+]/g, '');
  if (!/\d/.test(s)) return NaN;
  if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  return Number(s);
}
function normName(t) {
  return String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
/** Zweck-Stichwort → Feld der Mitgliederliste. */
function zweckFeld(t) {
  const n = normName(t);
  if (/mixed ?liga|liga ?zusatz|ligazusatz|ligabeitrag|ligagebuehr/.test(n)) return 'liga';
  if (/1 ?\.? ?sem|erste[sn]? sem/.test(n)) return 'sem1';
  if (/2 ?\.? ?sem|zweite[sn]? sem/.test(n)) return 'sem2';
  if (/mixed/.test(n)) return 'saisonMixed';
  if (/saison|anfaenger|hobby/.test(n)) return 'saison';
  if (/trikot/.test(n)) return 'trikot';
  if (/camp/.test(n)) return 'camp';
  return '';
}
function csvBuchungen(zeilen) {
  const kopfI = zeilen.findIndex((z) => z.some((x) => /betrag|amount/i.test(x)));
  const kopf = kopfI >= 0 ? zeilen[kopfI] : [];
  let bI = kopf.findIndex((x) => /^\s*betrag|amount/i.test(x));
  const dI = kopf.findIndex((x) => /datum|date/i.test(x));
  const daten = zeilen.slice(kopfI + 1);
  if (bI < 0) {   // ohne Kopf: Spalte mit den meisten Zahlen mit Komma
    const n = (daten[0] || []).length;
    let best = -1, bestZ = 0;
    for (let i = 0; i < n; i++) { const c = daten.filter((z) => /^-?[\d.]+,\d{2}$/.test(String(z[i] || '').trim())).length; if (c > bestZ) { best = i; bestZ = c; } }
    bI = best;
  }
  return daten.map((z) => ({ datum: dI >= 0 ? z[dI] : '', betrag: csvBetrag(z[bI]), text: z.filter((_, i) => i !== bI && i !== dI).join(' ') }))
    .filter((x) => x.betrag > 0);
}
function abgleichVorschlaege(buchungen, mitglieder) {
  const namen = mitglieder.map((m) => ({ m, teile: normName(m.vorname).split(' ').concat(normName(m.nachname).split(' ')).filter((t) => t.length > 1) }));
  return buchungen.map((b) => {
    const wort = ' ' + normName(b.text) + ' ';
    const treffer = namen.filter((x) => x.teile.length >= 2 && x.teile.every((t) => wort.includes(' ' + t + ' '))).map((x) => x.m);
    const v = { buchung: b, treffer, feld: zweckFeld(b.text) };
    if (treffer.length === 1) {
      const m = treffer[0], offen = m.zeilen.filter((z) => z.bezahlt === false);
      let z = null;
      if (v.feld === 'saison') z = m.zeilen.find((y) => y.feld !== 'sem2' && y.feld !== 'liga');
      else if (v.feld) z = m.zeilen.find((y) => y.feld === v.feld);
      if (!z && !v.feld) z = offen.find((y) => Math.abs(y.betrag - b.betrag) < 0.01);
      v.zeile = z || null;
      v.sicher = !!z && z.bezahlt === false && (Math.abs(z.betrag - b.betrag) < 0.01 || !!v.feld);
    }
    return v;
  });
}

function abgleichKarteHtml() {
  return `<section class="karte" id="abgleichKarte"><h2>Kontoauszug abgleichen</h2>
    <p class="hinweis klein">CSV-Export vom Bankkonto wählen. Die Datei wird nur auf diesem Gerät gelesen und nirgends gespeichert. Treffer = vollständiger Name im Buchungstext; der Zweck (z. B. „Mitgliedsbeitrag 2.Semester“) bestimmt die Zeile, sonst der passende Betrag.</p>
    <label class="knopf knopf-klein knopf-leise datei-knopf">CSV wählen<input type="file" id="abgleichDatei" accept=".csv,text/csv,text/plain" hidden></label>
    <div id="abgleichErgebnis"></div></section>`;
}

async function abgleichStarten(datei, b) {
  const ziel = $('abgleichErgebnis');
  ziel.innerHTML = '<p class="hinweis">Wird gelesen …</p>';
  let text = await datei.text();
  if (text.includes('\uFFFD')) { const buf = await datei.arrayBuffer(); text = new TextDecoder('windows-1252').decode(buf); }
  const buchungen = csvBuchungen(csvZerlegen(text));
  if (!buchungen.length) { ziel.innerHTML = '<p class="meldung fehler">Keine Eingänge (positive Beträge) in der Datei gefunden.</p>'; return; }
  const r = await api('zahlungAbgleich', { token: lesen(SPEICHER.token), ansicht: 'obmann' }, 60000);
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Mitglieder konnten nicht geladen werden.')}</p>`; return; }
  const v = abgleichVorschlaege(buchungen, r.mitglieder);
  const zuordnung = v.filter((x) => x.treffer.length === 1 && x.zeile);
  const rest = v.length - zuordnung.length;
  ziel.innerHTML = `<p class="hinweis klein">${buchungen.length} Eingänge gelesen · ${zuordnung.length} zugeordnet · ${rest} ohne eindeutigen Treffer</p>
    <ul class="abgleich-liste">${zuordnung.map((x, i) => {
      const m = x.treffer[0], z = x.zeile, schon = z.bezahlt === true;
      return `<li class="${schon ? 'schon' : x.sicher ? '' : 'unsicher'}"><label class="auswahl"><input type="checkbox" class="abgleich-haken" data-i="${i}"${schon ? ' disabled checked' : x.sicher ? ' checked' : ''}>
        <span><strong>${esc(m.nachname)} ${esc(m.vorname)}</strong> · ${esc(z.text)} (${euro(z.betrag)})<br>
        <span class="hinweis klein">${esc(x.buchung.datum)} · ${euro(x.buchung.betrag)} · ${esc(x.buchung.text.slice(0, 90))}</span>
        ${schon ? '<span class="hinweis klein">schon bestätigt</span>' : x.sicher ? '' : '<span class="hinweis klein">Betrag passt nicht genau – bitte prüfen</span>'}</span></label></li>`;
    }).join('')}</ul>
    ${zuordnung.some((x) => x.zeile.bezahlt !== true) ? '<button type="button" class="knopf knopf-klein" id="abgleichBestaetigen">Ausgewählte als bezahlt bestätigen</button>' : ''}
    ${rest ? `<details class="abgleich-rest"><summary>${rest} ohne Zuordnung</summary><ul class="liste">${v.filter((x) => !(x.treffer.length === 1 && x.zeile)).map((x) => `<li>${esc(x.buchung.datum)} · ${euro(x.buchung.betrag)} · ${esc(x.buchung.text.slice(0, 90))}${x.treffer.length > 1 ? ' <span class="hinweis klein">(mehrere Namen passen)</span>' : ''}</li>`).join('')}</ul></details>` : ''}
    <p class="meldung" role="status"></p>`;
  const k = $('abgleichBestaetigen');
  if (k) k.addEventListener('click', async () => {
    const m = ziel.querySelector('.meldung'), haken = [...ziel.querySelectorAll('.abgleich-haken:checked:not([disabled])')];
    if (!haken.length) { m.textContent = 'Nichts ausgewählt.'; return; }
    k.disabled = true; let ok = 0, fehler = 0;
    for (const h of haken) {
      const x = zuordnung[Number(h.dataset.i)], mi = x.treffer[0];
      m.textContent = `Wird gespeichert … ${ok + fehler + 1}/${haken.length}`;
      const a = await api('mitgliedBezahlt', { token: lesen(SPEICHER.token), zeile: mi.zeile, id: mi.id, vorname: mi.vorname, nachname: mi.nachname, feld: x.zeile.feld, wert: true });
      if (a.ok) { ok++; h.disabled = true; h.closest('li').classList.add('schon'); } else fehler++;
    }
    m.textContent = `${ok} bestätigt${fehler ? `, ${fehler} fehlgeschlagen` : ''}.`; m.classList.toggle('fehler', !!fehler);
    k.disabled = false;
  });
}

function ibanText(iban) { return String(iban || '').replace(/(.{4})/g, '$1 ').trim(); }

// ── Budget ──

function kassaTabelle(t, titel, klapp) {   // klapp = Schlüssel → aufklappbare Karte (Übersicht des Obmanns)
  if (!t || !t.kopf || !t.kopf.length) return '';
  const zelle = (v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td class="${/^-\d/.test(v) ? 'minus' : ''}">${esc(v)}</td>`);
  const tabelle = `<div class="tabelle-scroll"><table class="tabelle">
        <thead><tr>${t.kopf.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead>
        <tbody>${t.zeilen.map((z) => `<tr>${z.map(zelle).join('')}</tr>`).join('')}
        ${t.summe ? `<tr class="summe">${t.summe.map(zelle).join('')}</tr>` : ''}</tbody>
      </table></div>`;
  return klapp ? finKlapp(klapp, 'diagramm', esc(titel), `${t.zeilen.length} Zeilen`, tabelle) : `<section class="karte"><h2>${esc(titel)}</h2>${tabelle}</section>`;
}

function kassaBudgetZeichnen(ziel, r, ausGeraet) {
  const bg = r.budget || {};
  ziel.innerHTML = (kassaTabelle(bg.gruppen, 'SOLL / IST je Gruppe') + kassaTabelle(bg.monate, 'Budget je Monat (IST)')
    || '<section class="karte"><p class="hinweis">Keine Budgetdaten gefunden (Tab Obmann-Gesamtübersicht).</p></section>')
    + `<section class="karte"><p class="hinweis klein">Nur lesen – Werte aus dem Tab „Obmann-Gesamtübersicht“ (gerechnet aus Finanzen). ${esc(bg.stand || '')}</p>${standZeile(r, ausGeraet)}</section>`;
}

// ── Belege je Person ──

function kassaBelegeLaden() {
  datenLaden('kassabelege', 'kassaBelege', {}, (r, ausGeraet, fehler) => {
    const ziel = $('kassaInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const mit = r.personen.filter((p) => p.belege.length);
    ziel.innerHTML = `<section class="karte"><h2>Belege je Trainer:in</h2>
        <p class="hinweis klein">Rechnungen, die mit der PRAE eingereicht wurden (Tab „Rechnungen“ der Trainerdateien, letzte 13 Monate).</p>
        ${mit.length ? mit.map((p) => `<details class="kassa-person"><summary><strong>${esc(p.name)}</strong> · ${p.belege.length} Beleg${p.belege.length === 1 ? '' : 'e'} · ${esc(euro(p.belege.reduce((s, x) => s + x.betrag, 0)))}</summary>
          <ul class="liste">${p.belege.map((x) => `<li class="kassa-beleg"><span>${esc(kurzDatum(x.datum))}${x.datum.slice(0, 4)}</span><strong>${esc(euro(x.betrag))}</strong><span>${esc(x.text)}</span>
            <span class="knopf-reihe">${x.id ? `<button type="button" class="knopf-mini kassa-beleg-dl" data-name="${esc(p.name)}" data-id="${esc(x.id)}">⬇</button>` : ''}${x.url ? `<a class="knopf-mini" href="${esc(x.url)}" target="_blank" rel="noopener">Öffnen</a>` : ''}</span></li>`).join('')}</ul>
          <button type="button" class="knopf knopf-leise knopf-klein kassa-beleg-zip" data-name="${esc(p.name)}">Alle Belege von ${esc(appVornameText(p.name))} (ZIP)</button>
        </details>`).join('') : '<p class="hinweis">Keine Belege.</p>'}
        <p class="meldung" id="kassaMeldung" role="status" aria-live="polite"></p>
        ${(r.fehler || []).length ? `<p class="hinweis klein">Nicht lesbar: ${esc(r.fehler.join(', '))}</p>` : ''}
        ${standZeile(r, ausGeraet)}</section>`;
    ziel.querySelectorAll('.kassa-beleg-dl, .kassa-beleg-zip').forEach((k) => k.addEventListener('click', async () => {
      k.disabled = true;
      kassaMeldung('Wird geladen …');
      const a = await api('kassaBeleg', { token: lesen(SPEICHER.token), name: k.dataset.name, id: k.dataset.id || '' }, 180000);
      k.disabled = false;
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      if (!a.ok) { kassaMeldung(a.text || 'Das hat nicht geklappt.', true); return; }
      if (a.zip) dateiSpeichern(a.name, a.zip, 'application/zip'); else dateiSpeichern(a.name, a.daten, a.mime);
      kassaMeldung('Heruntergeladen.' + ((a.fehler || []).length ? ' Ohne Zugriff: ' + a.fehler.join(', ') : ''));
    }));
  });
}

function appVornameText(name) { const t = String(name).trim().split(/\s+/); return t.length > 1 ? t[t.length - 1] : t[0]; }

// ── Bankdaten ──

/** 0.9.96 (Basti 25.12.): Liste der aktiven Trainer:innen, je Person aufklappbar die Karte „Bankdaten“ aus dem Profil (nur lesen). Geladen erst beim Aufklappen. */
async function kassaBankLaden() {
  const ziel = $('kassaInhalt');
  const r = await kassaBankHolen();
  if (!ziel || $('seite').dataset.seite !== 'kassa-bank') return;
  if (!r || !r.ok) { ziel.innerHTML = fehlerKarte((r && r.text) || 'Bankdaten nicht verfügbar.'); return; }
  const konto = r.konto && { inhaber: r.konto.inhaber, iban: String(r.konto.iban || '').replace(/\s+/g, '') };   // steht im Sheet mit Leerzeichen
  ziel.innerHTML = `<section class="karte"><h2>Bankdaten Trainer:innen</h2>
      <p class="hinweis klein">Name antippen, dann erscheinen die Bankdaten aus dem Profil. Die Trainer:innen tragen sie selbst ein. Sie erscheinen nur in der Kassier-Ansicht und werden nicht am Gerät gespeichert.</p>
      ${konto ? `<h3>Vereinskonto</h3>${bankZeile('Kontoinhaber', konto.inhaber)}${bankZeile('IBAN', ibanText(konto.iban), konto.iban)}` : ''}</section>
    <div class="kassa-bank">${r.personen.map((p) => finKlapp('b:' + p.name, 'person', esc(p.name), '', '<div class="bank-inhalt"></div>', { klasse: 'bank-person', kopf: bankKopf(p) })).join('') || '<p class="hinweis">Keine aktiven Trainer:innen.</p>'}</div>`;
  bankKopieBinden(ziel);
  bilderLaden(ziel);   // 0.9.103: Profilbilder, die Liste steht schon da
  ziel.querySelectorAll('.bank-person').forEach((d, i) => {
    d.addEventListener('toggle', () => { if (d.open) kassaBankPerson(d.querySelector('.bank-inhalt'), r.personen[i].name); });   // offen gezeichnete Karten melden sich auch
  });
}

/** 0.9.103 (Basti 25.12.): Profilbild neben dem Namen, ohne Bild der Anfangsbuchstabe des Vornamens. Ohne Schlüssel (kein Zugang, älterer Server) bleibt das Symbol. */
function bankKopf(p) {
  if (!p.k) return '';
  return `<span class="ava" data-pk="${esc(p.k)}" aria-hidden="true">${bildSpeicher[p.k] ? `<img src="${esc(bildSpeicher[p.k])}" alt="">` : esc(appVornameText(p.name).charAt(0).toUpperCase())}</span>`;
}

async function kassaBankPerson(ziel, name) {
  if (ziel.dataset.stand) return;   // lädt gerade oder ist schon da
  ziel.dataset.stand = 'laedt';
  ziel.innerHTML = '<p class="hinweis">Wird geladen …</p>';
  const p = await kassaBankHolen(name);
  if (!p) return;
  if (!p.ok) {
    ziel.dataset.stand = '';
    ziel.innerHTML = `<p class="meldung fehler">${esc(p.text || 'Bankdaten nicht verfügbar.')}</p><button type="button" class="knopf knopf-klein">Nochmal versuchen</button>`;
    ziel.querySelector('button').addEventListener('click', () => kassaBankPerson(ziel, name));
    return;
  }
  ziel.dataset.stand = 'da';
  ziel.innerHTML = bankZeile('Kontoinhaber:in', p.inhaber) + bankZeile('Name der Bank', p.bank) + bankZeile('IBAN', ibanText(p.iban), p.iban) + (p.bic ? bankZeile('BIC', p.bic) : '')
    + (p.iban ? '' : `<p class="hinweis klein">${esc(name)} trägt sie im Profil unter „Bankdaten“ ein.</p>`);
  bankKopieBinden(ziel);
}

/** 0.9.97 (Basti 25.12.): Feld mit rundem Kopier-Knopf (nur Symbol). kopie = was in die Zwischenablage kommt (IBAN ohne Leerzeichen). Leer = „fehlt“, ohne Knopf. */
function bankZeile(titel, wert, kopie = wert) {
  return `<div class="karte-zeile bank-zeile"><span>${titel}</span><span>${wert ? esc(wert) : '<span class="hinweis">fehlt</span>'}</span>${wert ? `<button type="button" class="kopie-knopf" data-kopie="${esc(kopie)}" data-feld="${esc(titel)}" aria-label="${esc(titel)} kopieren">${ikon('kopie', 18)}</button>` : ''}</div>`;
}

function bankKopieBinden(ziel) {
  ziel.querySelectorAll('.kopie-knopf').forEach((k) => k.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(k.dataset.kopie); } catch (e) { kurzMeldung('Kopieren nicht möglich.', true); return; }
    kurzMeldung(k.dataset.feld + ' kopiert.');
    k.innerHTML = ikon('haken', 18); clearTimeout(k.zurueck);
    k.zurueck = setTimeout(() => { k.innerHTML = ikon('kopie', 18); }, 1500);
  }));
}

// ── Buchung erfassen ──

// ── Anträge (0.9.5): Obmann beantragt, Kassier bestätigt → erst dann Buchung in Finanzen ──

const ANTRAG_KLASSE = { Offen: 'warn', 'Bestätigt': 'ok', Abgelehnt: 'fehler', 'Zurückgezogen': 'leer' };

/** Formular für einen Antrag (Gruppen aus Finanzen). */
function antragFormHtml(gruppen, opt = {}) {
  const heute = new Date(), iso = `${heute.getFullYear()}-${String(heute.getMonth() + 1).padStart(2, '0')}-${String(heute.getDate()).padStart(2, '0')}`;
  return `<form id="formAntrag" class="formular">
      ${opt.gruppe ? `<input type="hidden" name="gruppe" value="${esc(opt.gruppe)}">` : `<label>Gruppe <select name="gruppe" required>${gruppen.map((g) => `<option value="${esc(g.gruppe)}">${esc(g.gruppe)}</option>`).join('')}</select></label>`}
      <div class="umschalter umschalter-klein" role="group" aria-label="Art"><button type="button" data-art="ausgabe" class="aktiv" aria-pressed="true">Ausgabe</button><button type="button" data-art="einnahme" aria-pressed="false">Einnahme</button></div>
      <input type="hidden" name="art" value="ausgabe">
      <div class="feld-reihe"><label>Datum <input type="date" name="datum" required value="${iso}"></label>
        <label id="antragBetrag">Betrag € <input name="betrag" inputmode="decimal" required placeholder="0,00"></label></div>
      <div id="antragTeile" class="fin-felder" hidden></div>
      <label><span id="antragBez">Bezeichnung</span> <input name="bezeichnung" maxlength="120" required placeholder="z. B. Turnier Linz, Busmiete"></label>
      <details id="antragMehr" hidden><summary>Weitere Angaben</summary><div class="fin-felder"></div></details>
      <label>${opt.direkt ? 'Notiz' : 'Begründung / Notiz für den Kassier'} <input name="notiz" maxlength="300"></label>
      <div><span class="label-text">Angebot oder Beleg (Foto oder PDF, optional)</span>${einfuegenHtml()}</div>
      <button type="submit" class="pb-knopf">${ikon(opt.direkt ? 'haken' : 'senden', 16)}<span>${opt.direkt ? 'Eintragen' : 'Antrag an den Kassier senden'}</span></button>
      <p class="meldung" role="status" aria-live="polite"></p>
    </form>`;
}

/** Ein Zusatzfeld der Buchungstabelle (Name = Spaltenname im Sheet). */
function finFeldHtml(x) {
  const n = `data-extra="${esc(x.name)}"`;
  if (x.typ === 'haken') return `<label class="auswahl"><input type="checkbox" ${n}> ${esc(x.name)}</label>`;
  if (x.typ === 'wahl') return `<label>${esc(x.name)} <select ${n}><option value="">–</option>${x.optionen.map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`;
  return `<label>${esc(x.name)} <input ${n} ${x.typ === 'datum' ? 'type="date"' : x.typ === 'zahl' ? 'inputmode="decimal" placeholder="0,00"' : 'maxlength="120"'}></label>`;
}

function antragFormVerbinden(f, gruppen, danach, opt = {}) {
  const gr = () => gruppen.find((x) => x.gruppe === f.gruppe.value) || {};
  const teileAn = () => f.art.value === 'ausgabe' && !!gr().ausTeile;
  const artZeigen = () => {
    const t = teileAn();
    f.querySelector('#antragBetrag').hidden = t; f.betrag.required = !t; f.betrag.disabled = t;
    f.querySelector('#antragTeile').hidden = !t;
  };
  const artSetzen = (art) => {
    f.art.value = art;
    f.querySelectorAll('[data-art]').forEach((x) => { x.classList.toggle('aktiv', x.dataset.art === art); x.setAttribute('aria-pressed', String(x.dataset.art === art)); });
    artZeigen();
  };
  const gruppeZeigen = () => {
    const g = gr(), felder = g.felder || [], mehr = felder.filter((x) => !x.teil);
    f.querySelector('#antragBez').textContent = g.bezeichnung || 'Bezeichnung';
    f.querySelector('#antragTeile').innerHTML = felder.filter((x) => x.teil).map(finFeldHtml).join('');
    f.querySelector('#antragMehr').hidden = !mehr.length;
    f.querySelector('#antragMehr').querySelector('.fin-felder').innerHTML = mehr.map(finFeldHtml).join('');
    f.querySelector('[data-art=einnahme]').hidden = g.einnahmen === false;
    f.querySelector('[data-art=ausgabe]').hidden = g.ausgaben === false;
    artSetzen(g.ausgaben === false ? 'einnahme' : g.einnahmen === false ? 'ausgabe' : f.art.value);
  };
  f.gruppe.addEventListener('change', gruppeZeigen); gruppeZeigen();
  f.querySelectorAll('[data-art]').forEach((k) => k.addEventListener('click', () => artSetzen(k.dataset.art)));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const extras = {};
    f.querySelectorAll('[data-extra]').forEach((x) => { if (x.closest('#antragTeile') && !teileAn()) return; const w = x.type === 'checkbox' ? x.checked : x.value.trim(); if (w) extras[x.dataset.extra] = w; });
    const m = f.querySelector('.meldung'), d = { gruppe: f.gruppe.value, art: f.art.value, datum: f.datum.value, betrag: teileAn() ? '' : f.betrag.value,
      bezeichnung: f.bezeichnung.value.trim(), notiz: f.notiz.value.trim(), extras };
    const datei = einfuegenDatei(f);
    if (datei) {
      m.textContent = 'Beleg wird vorbereitet …';
      let teil;
      try { teil = await dateiVorbereiten(datei); } catch (err) { m.textContent = 'Beleg konnte nicht gelesen werden.'; m.classList.add('fehler'); return; }
      if (teil.groesse > 10 * 1024 * 1024) { m.textContent = 'Der Beleg ist größer als 10 MB.'; m.classList.add('fehler'); return; }
      Object.assign(d, { name: teil.name, mime: teil.mime, daten: teil.daten });
    }
    m.textContent = ''; m.classList.remove('fehler');
    if (opt.sofort) { opt.sofort(d); return; }
    schreibAnfrage(f, opt.direkt ? 'kassaBuchung' : 'antragStellen', d, () => {
      f.betrag.value = ''; f.bezeichnung.value = ''; f.notiz.value = ''; einfuegenLeeren(f);
      f.querySelectorAll('[data-extra]').forEach((x) => { if (x.type === 'checkbox') x.checked = false; else x.value = ''; });
      cacheVerwerfen('antraege', 'finanzen', 'kassa'); danach();
    }, 120000).then(artZeigen);   // schreibAnfrage gibt alle Felder wieder frei
  });
}

/** Knopf „Neuer Eintrag“: Felder der Gruppen einmal holen, dann das Formular zeigen. */
let finGruppenVorrat = null;
async function antragFormOeffnen(fz, opt, danach) {
  if (opt.form) {   // 0.9.55: Felder stehen schon in der Finanz-Antwort – ohne eigene Anfrage
    const fo = opt.form, gruppen = [{ gruppe: opt.gruppe, bezeichnung: fo.bezeichnung, einnahmen: fo.ein, ausgaben: fo.aus, ausTeile: fo.ausTeile, felder: fo.felder }];
    fz.innerHTML = antragFormHtml(gruppen, opt);
    antragFormVerbinden(fz.querySelector('#formAntrag'), gruppen, danach, opt);
    return true;
  }
  fz.innerHTML = '<p class="hinweis">Felder werden geladen …</p>';
  if (!finGruppenVorrat || Date.now() - finGruppenVorrat.zeit > 5 * 60000) {
    const g = await api('kassaGruppen', { token: lesen(SPEICHER.token) }, 60000);
    if (g.fehler === 'SITZUNG') { sitzungBeenden(g.text); return false; }
    if (!g.ok) { if (fz.isConnected) fz.innerHTML = `<p class="meldung fehler">${esc(g.text || 'Gruppen konnten nicht geladen werden.')}</p>`; return false; }
    finGruppenVorrat = { zeit: Date.now(), gruppen: g.gruppen };
  }
  if (!fz.isConnected) return false;
  fz.innerHTML = antragFormHtml(finGruppenVorrat.gruppen, opt);
  antragFormVerbinden(fz.querySelector('#formAntrag'), finGruppenVorrat.gruppen, danach, opt);
  return true;
}

function antragZeile(x, r, modus) {
  const art = x.art === 'einnahme' ? 'Einnahme' : 'Ausgabe';
  const entschieden = x.status !== 'Offen' && x.entschiedenVon ? `<p class="klein">${esc(x.status)} von ${esc(x.entschiedenVon)}${x.entschiedenAm ? ' am ' + esc(kurzDatum(x.entschiedenAm.slice(0, 10))) : ''}${x.kommentar ? ': „' + esc(x.kommentar) + '“' : ''}${x.finanzZeile ? ' · Finanzen Zeile ' + esc(x.finanzZeile) : ''}</p>` : '';
  let aktionen = '';
  if (x.status === 'Offen' && modus === 'kassier' && r.kannEntscheiden) {
    aktionen = `<div class="antrag-aktion"><label class="klein">Kommentar (bei Ablehnung Pflicht) <input class="antrag-kommentar" maxlength="300"></label>
      <div class="knopf-reihe"><button type="button" class="knopf knopf-klein antrag-ja" data-id="${esc(x.id)}">Bestätigen und buchen</button>
      <button type="button" class="knopf knopf-leise knopf-klein antrag-nein" data-id="${esc(x.id)}">Ablehnen</button></div></div>`;
  } else if (x.status === 'Offen' && modus === 'obmann' && x.eigener) {
    aktionen = `<div class="knopf-reihe"><button type="button" class="knopf-mini antrag-zurueck" data-id="${esc(x.id)}">Zurückziehen</button></div>`;
  }
  return `<li class="antrag" data-id="${esc(x.id)}"><div class="antrag-kopf"><strong>${esc(x.id)}</strong> <span class="marke marke-${ANTRAG_KLASSE[x.status] || 'leer'}">${esc(x.status)}</span>
      <strong class="antrag-betrag">${x.art === 'einnahme' ? '+' : '−'} ${esc(euro(x.betrag))}</strong></div>
    <div>${esc(x.gruppe)} · ${art} · ${esc(kurzDatum(x.datum))}${esc(x.datum.slice(0, 4))} · <strong>${esc(x.bezeichnung)}</strong></div>
    ${Object.keys(x.extras || {}).length ? `<p class="klein">${Object.entries(x.extras).map(([n, w]) => esc(n.replace(/\s*€$/, '')) + ': ' + esc(w === true ? 'ja' : typeof w === 'number' && /€/.test(n) ? euro(w) : w)).join(' · ')}</p>` : ''}
    ${x.notiz ? `<p class="klein">${esc(x.notiz)}</p>` : ''}
    <p class="klein">Beantragt von ${esc(x.von)}${x.am ? ' am ' + esc(kurzDatum(x.am.slice(0, 10))) : ''}${x.beleg ? ` · <a href="${esc(x.beleg)}" target="_blank" rel="noopener">Beleg öffnen</a>` : ''}</p>
    ${entschieden}${aktionen}</li>`;
}

/** Anträge laden und in ziel zeichnen. modus 'kassier' (Kassa-Tab) oder 'obmann' (Karte auf der Obmann-Seite). */
function antraegeLaden(ziel, modus) {
  datenLaden('antraege', 'antraege', {}, (r, ausGeraet, fehler) => {
    if (!ziel || !ziel.isConnected) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const offen = r.liste.filter((x) => x.status === 'Offen'), rest = r.liste.filter((x) => x.status !== 'Offen');
    const hinweis = modus === 'kassier'
      ? (r.kannEntscheiden ? 'Der Obmann beantragt Buchungen (Events, Ausflüge, Turniere, Camps …). Erst mit „Bestätigen“ landet die Buchung im Tab Finanzen.'
        : 'Nur ansehen – bestätigen oder ablehnen kann nur der Kassier.')
      : 'Buchungen für Events, Ausflüge, Turniere, Camps usw. gehen als Antrag an den Kassier. Gebucht wird erst nach seiner Bestätigung.';
    const rahmen = (inhalt) => (modus === 'kassier' ? `<section class="karte"><h2>Anträge prüfen</h2>${inhalt}</section>` : finKlapp('t:antraege', 'senden', 'Anträge an den Kassier', offen.length ? `${offen.length} offen` : 'keine offen', inhalt));
    ziel.innerHTML = rahmen(`
        <p class="hinweis klein">${hinweis}</p>
        ${modus === 'obmann' && r.kannStellen ? '<button type="button" class="knopf knopf-klein" id="knopfAntragNeu">Neuer Antrag</button><div id="antragFormZiel"></div>' : ''}
        <h3>Offen (${offen.length})</h3>
        ${offen.length ? `<ul class="liste antraege">${offen.map((x) => antragZeile(x, r, modus)).join('')}</ul>` : '<p class="hinweis">Keine offenen Anträge.</p>'}
        ${rest.length ? `<details><summary>Erledigt (letzte 90 Tage, ${rest.length})</summary><ul class="liste antraege">${rest.map((x) => antragZeile(x, r, modus)).join('')}</ul></details>` : ''}
        <p class="meldung" id="antragMeldung" role="status" aria-live="polite"></p>
        ${standZeile(r, ausGeraet)}`);
    const neu = $('knopfAntragNeu');
    if (neu) neu.addEventListener('click', async () => {
      neu.hidden = true;
      if (!(await antragFormOeffnen($('antragFormZiel'), {}, () => setTimeout(() => antraegeLaden(ziel, modus), 1500)))) neu.hidden = false;
    });
    const entscheiden = async (k, entscheidung) => {
      const li = k.closest('li'), m = $('antragMeldung'), kom = li.querySelector('.antrag-kommentar');
      const kommentar = kom ? kom.value.trim() : '';
      if (entscheidung === 'nein' && !kommentar) { m.textContent = 'Bitte im Kommentar kurz begründen, warum der Antrag abgelehnt wird.'; m.classList.add('fehler'); if (kom) kom.focus(); return; }
      li.querySelectorAll('button, input').forEach((el) => { el.disabled = true; });
      m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
      const a = await api('antragEntscheiden', { token: lesen(SPEICHER.token), id: k.dataset.id, entscheidung, kommentar }, 120000);
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
      if (!a.ok) { li.querySelectorAll('button, input').forEach((el) => { el.disabled = false; }); return; }
      cacheVerwerfen('antraege', 'kassa', 'obmann', 'finanzen');
      setTimeout(() => antraegeLaden(ziel, modus), 1500);
    };
    ziel.querySelectorAll('.antrag-ja').forEach((k) => k.addEventListener('click', () => entscheiden(k, 'ja')));
    ziel.querySelectorAll('.antrag-nein').forEach((k) => k.addEventListener('click', () => entscheiden(k, 'nein')));
    ziel.querySelectorAll('.antrag-zurueck').forEach((k) => k.addEventListener('click', () => entscheiden(k, 'zurueck')));
  });
}

// ── Export ──

function kassaExportLaden() {
  const ziel = $('kassaInhalt');
  const r = kassaDaten || lesenJson(DATEN_PREFIX + 'kassa');
  const heute = new Date();
  const monate = r ? r.monate : [];
  ziel.innerHTML = `<section class="karte"><h2>Export</h2>
      <form id="formExport" class="formular">
        <label>Zeitraum <select name="zeitraum">
          <option value="saison">Ganze Saison</option>
          ${monate.map((m) => `<option value="${m.jahr}-${m.monat}"${m.jahr === heute.getFullYear() && m.monat === heute.getMonth() + 1 ? ' selected' : ''}>${esc(m.name)} ${m.jahr}</option>`).join('')}
        </select></label>
        <div class="knopf-reihe"><button type="button" class="knopf knopf-klein" data-export="csv">CSV (Excel) ⬇</button>
          <button type="button" class="knopf knopf-leise knopf-klein" data-export="zip">Belege (ZIP) ⬇</button></div>
        <p class="hinweis klein">CSV: PRAE (Trainergehalt) und alle Buchungen aus Finanzen, Trennzeichen „;“. ZIP: PRAE-Belege der Trainer:innen und Kassa-Belege.</p>
        <p class="meldung" role="status" aria-live="polite"></p>
      </form></section>`;
  if (!r) datenLaden('kassa', 'kassa', {}, (x) => { if (x && $('formExport')) { kassaDaten = x; kassaExportLaden(); } });
  const f = $('formExport'), m = f.querySelector('.meldung');
  f.querySelectorAll('[data-export]').forEach((k) => k.addEventListener('click', async () => {
    const z = f.zeitraum.value, d = z === 'saison' ? { art: 'saison' } : { art: 'monat', jahr: Number(z.split('-')[0]), monat: Number(z.split('-')[1]) };
    if (k.dataset.export === 'zip') d.belege = true;
    f.querySelectorAll('button, select').forEach((x) => { x.disabled = true; });
    m.textContent = 'Wird erstellt …'; m.classList.remove('fehler');
    const a = await api('kassaExport', Object.assign({ token: lesen(SPEICHER.token) }, d), 300000);
    f.querySelectorAll('button, select').forEach((x) => { x.disabled = false; });
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    if (!a.ok) { m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    if (a.csv !== undefined) { dateiSpeichern(a.name, a.csv, 'text/csv;charset=utf-8', true); m.textContent = `${a.zeilen} Zeilen exportiert.${a.text || ''}`; }
    else { dateiSpeichern(a.name, a.zip, 'application/zip'); m.textContent = `${a.anzahl} Belege exportiert.` + ((a.fehler || []).length ? ' Ohne Zugriff: ' + a.fehler.length : ''); }
  }));
}

// ── Camp-Zahlungen ──

function kassaCampLaden(zielId = 'kassaInhalt') {
  datenLaden('kassacamp', 'kassaCamp', {}, (r, ausGeraet, fehler) => {
    const ziel = $(zielId);
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const e = r.eckdaten || {}, anz = r.liste.filter((x) => x.anzahlung).length, rest = r.liste.filter((x) => x.rest).length;
    const rahmen = (inhalt) => (zielId === 'kassaInhalt' ? `<section class="karte"><h2>Camp-Zahlungen</h2>${inhalt}</section>`
      : finKlapp('s:campzahlungen', 'euro', 'Camp-Zahlungen', `${r.liste.length} angemeldet · ${anz} Anzahlung${anz === 1 ? '' : 'en'}`, inhalt, { gold: true }));
    ziel.innerHTML = rahmen(`
        ${r.freigegeben ? '' : '<p class="hinweis">Die Camp-Anmeldung ist noch nicht freigeschaltet.</p>'}
        ${r.kannSetzen ? '' : '<p class="hinweis klein">Nur ansehen – Camp-Zahlungen hakt der Obmann ab.</p>'}
        <ul class="liste-zahlen">
          <li><span>Angemeldet</span><span></span><strong>${r.liste.length}${r.plaetze ? ' / ' + r.plaetze : ''}</strong></li>
          <li><span>Anzahlung bezahlt</span><span>${esc(e.anzahlung || '')}</span><strong>${anz}</strong></li>
          <li><span>Restzahlung bezahlt</span><span>${esc(e.rest || '')}</span><strong>${rest}</strong></li>
        </ul>
        ${e.anzahlungBis || e.restBis ? `<p class="hinweis klein">Fällig: Anzahlung bis ${esc(e.anzahlungBis || '–')}, Rest bis ${esc(e.restBis || '–')}</p>` : ''}
        ${r.liste.length ? `<div class="tabelle-scroll"><table class="tabelle kassa-camp"><thead><tr><th>Name</th><th>Kader</th><th>Anzahlung</th><th>Rest</th></tr></thead><tbody>
          ${r.liste.map((x) => `<tr><th scope="row">${esc(x.name)}</th><td>${esc(x.kader)}</td>
            <td><input type="checkbox" data-id="${esc(x.id)}" data-feld="anzahlung" ${x.anzahlung ? 'checked' : ''} ${r.kannSetzen ? '' : 'disabled'} aria-label="Anzahlung ${esc(x.name)}"></td>
            <td><input type="checkbox" data-id="${esc(x.id)}" data-feld="rest" ${x.rest ? 'checked' : ''} ${r.kannSetzen ? '' : 'disabled'} aria-label="Restzahlung ${esc(x.name)}"></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="hinweis">Noch keine Anmeldungen.</p>'}
        <p class="meldung" id="kassaMeldung" role="status" aria-live="polite"></p>
        ${standZeile(r, ausGeraet)}`);
    ziel.querySelectorAll('input[data-feld]').forEach((c) => c.addEventListener('change', async () => {
      c.disabled = true;
      const a = await api('kassaCampSetzen', { token: lesen(SPEICHER.token), id: c.dataset.id, feld: c.dataset.feld, wert: c.checked }, 60000);
      c.disabled = false;
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      if (!a.ok) c.checked = !c.checked;
      kassaMeldung(a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'), !a.ok);
      cacheVerwerfen('kassacamp');
    }));
  });
}

// ── Startseite (Kassier) ──

function kassaStartLaden() {
  datenLaden('kassa', 'kassa', {}, (r, ausGeraet, fehler) => {
    const ziel = $('startKassa');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = `<h2>Kassa</h2><p class="meldung fehler">${esc(fehler)}</p>`; return; }
    const offen = kassaOffene(r);
    ziel.innerHTML = `<h2>Kassa</h2>
      <p>${offen.length ? `<strong>${offen.length} PRAE zur Überweisung</strong> · ${esc(euro(offen.reduce((s, x) => s + x.summe, 0)))}` : 'Keine PRAE offen.'}</p>
      <p><a href="#kassa">Zur Kassa</a></p>`;
  });
}

// ── Obmann: offene Mitgliedsbeiträge ──

/** Entwürfe anzeigen; jede Mail geht erst, wenn der Obmann bei ihr „Senden“ drückt (mit letztem Hinweis). */
function beitraegeEntwuerfeZeigen(mails, ziel = $('beitraegeEntwuerfe')) {
  if (!ziel) return;
  ziel.innerHTML = mails.map((m, i) => `<form class="formular beitrag-entwurf" data-i="${i}">
      <p><strong>An:</strong> ${esc(m.an)}<br><strong>Betreff:</strong> ${esc(m.betreff)}${m.zuletzt ? `<br><span class="hinweis klein">Zuletzt erinnert am ${esc(m.zuletzt)}</span>` : ''}</p>
      <label>Text <textarea name="text" rows="12">${esc(m.text)}</textarea></label>
      <p class="hinweis klein">Letzter Hinweis: Mit „Senden“ geht diese Mail sofort vom Vereinspostfach an ${esc(m.an)} (${esc(m.namen.join(', '))}, ${esc(euro(m.summe))}).</p>
      <button type="submit" class="knopf knopf-klein">Senden</button>
      <p class="meldung" role="status" aria-live="polite"></p>
    </form>`).join('');
  ziel.querySelectorAll('form.beitrag-entwurf').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = mails[Number(f.dataset.i)], k = f.querySelector('button[type=submit]');
    if (f.dataset.sicher !== '1') { f.dataset.sicher = '1'; k.textContent = `Wirklich an ${m.an} senden?`; return; }
    schreibAnfrage(f, 'beitraegeSenden', { ids: m.ids, text: f.text.value }, () => {
      f.querySelectorAll('button, textarea').forEach((x) => { x.disabled = true; });
      k.textContent = '✓ Gesendet';
      cacheVerwerfen('beitraegeoffen');
    }, 60000);
  }));
}

// ── 0.9.48 (Basti 19.12.): Finanzen des Obmanns; seit 0.9.86 klappen alle Gruppen in der Übersicht auf ──
// Quelle ist der Tab „Finanzen“ der Obmann-Datei (Aktion „finanzen“, eine Antwort für alle Reiter). Einträge aus der App landen dort,
// Einträge aus dem Sheet erscheinen hier. Admin trägt direkt ein, der Obmann stellt einen Antrag an den Kassier (Regel vom 15.12.).
// 0.9.53 (Basti 22.12.): kein Verweis mehr auf das Sheet; jede Zeile ist eine Karte, ändern und löschen (nur Admin) geht hier.

function seiteFinanzen(k) {
  const kopf = '<div id="finKopf"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
  if (k === 'fin-camp') return `<div id="campAnlegen"></div>${kopf}<div id="finCamp"></div>`;   // campAnlegen: Platz fürs Anlegen und Ausschreiben des Camps
  if (k === 'fin-beitrag') return `${bereichAktiv(benutzer) === 'mixed' ? '' : kopf}<div id="beitraegeOffen"></div>`;   // 0.9.123: Finanzen nur im ersten Bereich
  return `${kopf}<div id="finRest"></div><div id="antraegeObmann"></div>`;
}

/**
 * 0.9.87 (Basti 25.12.): aufklappbare Karte im Layout der Trikots – großer Glasknopf mit Symbol, Titel, Info und Pfeil, darunter der Inhalt.
 * schluessel merkt sich „offen“ über das Auffrischen hinweg (finOffen). titel und info sind HTML, also vorher esc().
 * opt: id, klasse, kopf (HTML statt des Symbols, z. B. ein Profilbild), gold (goldene statt grüner Kante, wo Karten nicht direkt untereinander liegen).
 */
function finKlapp(schluessel, symbol, titel, info, inhalt, opt = {}) {
  return `<details class="karte tr-team fin-klapp${opt.gold ? ' karte-gold' : ''}${opt.klasse ? ' ' + opt.klasse : ''}"${opt.id ? ` id="${opt.id}"` : ''} data-auf="${esc(schluessel)}"${finOffen.has(schluessel) ? ' open' : ''}>
    <summary class="tr-team-knopf">${opt.kopf || ikon(symbol, 24)}<span class="fin-name">${titel}${info ? `<small>${info}</small>` : ''}</span><span class="tr-pfeil">${ikon('pfeil', 20)}</span></summary>
    <div class="tr-unterkarte">${inhalt}</div></details>`;
}

/** Kleinerer Knopf innerhalb einer finKlapp-Karte (wie „Trikot-Varianten“ und „Nummernvergabe“). */
function finUnter(schluessel, symbol, titel, info, inhalt) {
  return `<details class="fin-unter" data-auf="${esc(schluessel)}"${finOffen.has(schluessel) ? ' open' : ''}>
    <summary class="tr-klapp">${ikon(symbol, 20)}<span>${titel}<small>${info}</small></span><span class="tr-pfeil">${ikon('pfeil', 18)}</span></summary>
    <div class="tr-klapp-inhalt">${inhalt}</div></details>`;
}

function finanzenLaden(k) {
  if (k === 'finanzen') antraegeLaden($('antraegeObmann'), 'obmann');
  if (k === 'fin-beitrag') beitraegeOffenLaden();
  if (k === 'fin-camp') { kassaCampLaden('finCamp'); campAnlegenLaden(); }   // 0.9.88: camp.js
  if (!$('finKopf')) return;
  datenLaden('finanzen', 'finanzen', {}, (r, ausGeraet, fehler) => {
    if (!$('finKopf')) return;
    if (!r) { $('finKopf').innerHTML = fehlerKarte(fehler); return; }
    if (k === 'finanzen') finUebersicht(r, ausGeraet); else finGruppe(k, r, ausGeraet);
  });
  if (k === 'finanzen') datenLaden('antraege', 'antraege', {}, (r) => { if (r) finAntraegeZeigen(r); });
}
let finAntraegeStand = null;

function finRegel(k) { return FIN_GRUPPEN.find((x) => x[0] === k)[2]; }
function finSchluessel(gruppe) { return (FIN_GRUPPEN.find((x) => x[2].test(gruppe)) || [''])[0]; }
function finBlock(gruppe) { return (FIN_GRUPPEN.find((x) => x[2].test(gruppe)) || ['', '', null, 'Weitere Gruppen'])[3]; }
function finBetrag(x) { return `<span class="${x < 0 ? 'minus' : ''}">${x < 0 ? '−' : ''}${esc(euro(Math.abs(x)))}</span>`; }

/** Drei Zahlen nebeneinander: Einnahmen, Ausgaben, Saldo (IST), darunter klein das SOLL. */
function finKacheln(s) {
  const eine = (n, ist, soll) => `<div class="fin-kachel"><span>${n}</span><strong>${finBetrag(ist)}</strong><small>Plan ${finBetrag(soll)}</small></div>`;
  return `<div class="fin-kacheln">${eine('Einnahmen', s.istEin, s.sollEin)}${eine('Ausgaben', s.istAus, s.sollAus)}${eine('Saldo', s.istEin - s.istAus, s.sollEin - s.sollAus)}</div>`;
}

/** 0.9.53 (Basti 22.12.): Alles steht in der App – jede Gruppe ist eine eigene Karte, die nach unten aufklappt (wie die Kader bei „Trikot“). */
function finUebersicht(r, ausGeraet) {
  const mit = r.gruppen.filter((g) => g.summe), alle = { istEin: 0, istAus: 0, sollEin: 0, sollAus: 0 };
  mit.forEach((g) => Object.keys(alle).forEach((f) => { alle[f] += g.summe[f]; }));
  // 0.9.86: Link auf eine Gruppe (#finanzen/fin-sponsoren) – einmal aufklappen und hinscrollen
  const wunsch = FIN_GRUPPEN.some((x) => x[0] === seitenZusatz) ? r.gruppen.find((g) => finRegel(seitenZusatz).test(g.gruppe)) : null;
  if (wunsch) finOffen.add('g:' + wunsch.gruppe);
  $('finKopf').innerHTML = `<section class="karte"><h2>Übersicht</h2>
      ${r.hinweis ? `<p class="meldung fehler">${esc(r.hinweis)}</p>` : ''}${finKacheln(alle)}
      <p class="hinweis klein">Plan = SOLL für die ganze Saison. Tippe auf eine Gruppe, um sie aufzuklappen.</p>${standZeile(r, ausGeraet)}</section>
    ${FIN_BLOECKE.map((block) => { const l = r.gruppen.filter((g) => finBlock(g.gruppe) === block); return l.length ? `<h2 class="fin-block">${block}</h2><div class="fin-gruppen">${l.map((g) => finGruppeKarte(g, r)).join('')}</div>` : ''; }).join('')}`;
  const bg = r.budget || {};
  $('finRest').innerHTML = kassaTabelle(bg.gruppen, 'SOLL / IST je Gruppe', 't:gruppen') + kassaTabelle(bg.monate, 'Budget je Monat (IST)', 't:monate');
  finBinden($('finKopf'), r, 'finanzen');
  if (finAntraegeStand) finAntraegeZeigen(finAntraegeStand);
  if (wunsch) {
    seitenZusatz = ''; history.replaceState(null, '', '#finanzen');
    const el = Array.from(document.querySelectorAll('.fin-gruppe')).find((d) => d.dataset.auf === 'g:' + wunsch.gruppe);
    requestAnimationFrame(() => { if (el && el.isConnected) el.scrollIntoView({ block: 'center' }); });
  }
}

// Was es außer den Einträgen noch gibt: [Adresse, Text]
const FIN_ZUM = { gehalt: ['obmann/saetze', 'Sätze und Kader-Bonus', 's:gehalt'], 'fin-beitrag': ['fin-beitrag', 'Offene Beiträge ansehen und abhaken', 's:offen'], 'fin-camp': ['fin-camp', 'Camp-Zahlungen abhaken', 's:campzahlungen'] };

function finGruppeKarte(g, r) {
  const k = finSchluessel(g.gruppe);
  const prae = k === 'gehalt' ? r.prae.filter((x) => x.status !== 'überwiesen') : [], n = g.buchungen.length;
  const zahl = k === 'gehalt' ? `${prae.length} offene PRAE` : k === 'fin-beitrag' ? 'Beiträge der Mitglieder' : n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'}` : 'noch kein Eintrag';
  return finKlapp('g:' + g.gruppe, FIN_SYMBOL[k] || 'datei', esc(g.gruppe), [zahl].concat(finKurz(g)).join(' · '), `
    ${g.summe ? finKacheln(g.summe) : ''}${finStand(g)}
    ${g.text ? `<p class="hinweis klein">${esc(g.text)}</p>` : ''}<div data-fin-wartet="${esc(g.gruppe)}"></div>
    ${k === 'gehalt' ? `<h3>Offene PRAE (${prae.length})</h3>${finPraeKarten(prae)}` : k === 'fin-beitrag' ? '' : finEintraege(g, r)}
    ${finMonate(g)}
    ${FIN_ZUM[k] ? `<a class="pb-knopf pb-knopf-umriss fin-zum" href="#${FIN_ZUM[k][0]}" data-oeffnet="${FIN_ZUM[k][2]}"><span>${FIN_ZUM[k][1]}</span></a>` : ''}`, { klasse: 'fin-gruppe' });
}

/** Saldo und Plan in Kurzform für die zugeklappte Karte; Nullen bleiben weg. */
function finKurz(g) {
  if (!g.summe) return [];
  const ist = g.summe.istEin - g.summe.istAus, soll = g.summe.sollEin - g.summe.sollAus;
  return [ist ? finBetrag(ist) : '', soll ? `Plan ${finBetrag(soll)}` : ''].filter(Boolean);
}


function finStand(g) {
  return g.stand ? `<ul class="liste-zahlen">${g.stand.map((x) => `<li><span>${esc(x.name)}</span><span></span><strong>${esc(typeof x.wert === 'number' && !/Anzahl|Teilnehmer/i.test(x.name) ? euro(x.wert) : x.wert)}</strong></li>`).join('')}</ul>` : '';
}

/** Überschrift mit rundem „+“ und darunter jede Zeile der Liste als eigene Karte. */
function finEintraege(g, r) {
  const darf = g.eintragen && (r.kannDirekt || r.kannBeantragen);
  const liste = g.buchungen.slice().sort((a, b) => (b.datum || '9').localeCompare(a.datum || '9') || b.zeile - a.zeile);
  return `<div class="fin-kopfzeile"><h3>Einträge (${liste.length})</h3>${darf ? `<button type="button" class="pb-knopf fin-plusknopf" data-fin-neu="${esc(g.gruppe)}" aria-label="Neuer Eintrag" title="Neuer Eintrag">${ikon('plus', 22)}</button>` : ''}</div>
    ${liste.length ? `<div class="fin-buchungen">${liste.map((x) => finEintragKarte(g, x, r)).join('')}</div>` : `<p class="hinweis">Noch keine Einträge in dieser Saison.</p>`}
    ${darf && !r.kannDirekt ? '<p class="hinweis klein">Dein Eintrag geht als Antrag an den Kassier. Nach seiner Bestätigung steht er hier. Ändern und löschen kann der Admin.</p>' : ''}`;
}

function finDatum(d) { return /^\d{4}-\d\d-\d\d$/.test(d) ? kurzDatum(d) + d.slice(0, 4) : d; }

/** Eine Zeile der Liste: zugeklappt Bezeichnung, Datum und Betrag, aufgeklappt alle Spalten; ganz unten „Löschen“. */
function finEintragKarte(g, x, r) {
  const f = g.form || { bezeichnung: 'Bezeichnung', ein: true, aus: true, notiz: true, felder: [] }, auf = `e:${g.gruppe}:${x.zeile}`;
  const zeile = (n, w) => `<div><dt>${esc(n)}</dt><dd>${w || '<span class="fin-leer">–</span>'}</dd></div>`;
  const da = new Set(x.extras.map((e) => e.name));
  const aendern = r.kannDirekt && x.pruef;
  return `<details class="fin-eintrag" data-auf="${esc(auf)}"${finOffen.has(auf) ? ' open' : ''}>
    <summary><span class="fin-name">${esc(x.bez || 'ohne Bezeichnung')}<small>${esc(finDatum(x.datum) || 'ohne Datum')}${x.wartet ? ' · wird gespeichert …' : ''}</small></span>
      <span class="fin-werte">${x.ein ? `<strong class="fin-plus">+ ${esc(euro(x.ein))}</strong>` : ''}${x.aus ? `<strong class="minus">− ${esc(euro(x.aus))}</strong>` : ''}</span></summary>
    <dl>${zeile('Datum', esc(finDatum(x.datum)))}${zeile(f.bezeichnung, esc(x.bez))}
      ${x.extras.map((e) => zeile(e.name, esc(finDatum(String(e.wert))))).join('')}${f.felder.filter((y) => !da.has(y.name)).map((y) => zeile(y.name, y.typ === 'haken' ? 'nein' : '')).join('')}
      ${f.ein || x.ein ? zeile('Einnahmen', x.ein ? esc(euro(x.ein)) : '') : ''}${f.aus || x.aus ? zeile('Ausgaben', x.aus ? esc(euro(x.aus)) : '') : ''}
      ${f.notiz || x.notiz || x.beleg ? zeile('Notiz', esc(x.notiz) + (x.beleg ? `${x.notiz ? ' · ' : ''}<a href="${esc(x.beleg)}" target="_blank" rel="noopener">Beleg öffnen</a>` : '')) : ''}</dl>
    ${aendern ? `<div class="fin-aktionen" data-gruppe="${esc(g.gruppe)}" data-zeile="${x.zeile}"><button type="button" class="pb-knopf pb-knopf-umriss" data-fin-aendern>${ikon('stift', 16)}<span>Bearbeiten</span></button>
      <button type="button" class="pb-knopf pb-knopf-umriss knopf-warnung" data-fin-weg>${ikon('weg', 16)}<span>Löschen</span></button><p class="meldung" role="status" aria-live="polite"></p></div>` : ''}</details>`;
}

/** Offene PRAE als Karten (Trainergehalt): kommen aus den Abrechnungen, daher ohne „+“ und „Löschen“. */
function finPraeKarten(liste) {
  if (!liste.length) return '<p class="hinweis">Alles ausbezahlt.</p>';
  return `<div class="fin-buchungen">${liste.map((x) => { const auf = `p:${x.name}:${x.jahr}-${x.monat}`; return `<details class="fin-eintrag" data-auf="${esc(auf)}"${finOffen.has(auf) ? ' open' : ''}>
    <summary><span class="fin-name">${esc(x.name)}<small>${esc(MON[x.monat - 1])} ${x.jahr}</small></span><span class="fin-werte"><strong>${esc(euro(x.summe))}</strong><small>${esc(x.status)}</small></span></summary>
    <dl><div><dt>Trainer:in</dt><dd>${esc(x.name)}</dd></div><div><dt>Monat</dt><dd>${esc(MON[x.monat - 1])} ${x.jahr}</dd></div><div><dt>Status</dt><dd>${esc(x.status)}</dd></div><div><dt>Summe</dt><dd>${esc(euro(x.summe))}</dd></div></dl>
    <a class="pb-knopf pb-knopf-umriss fin-zum" href="#obmann" data-oeffnet="s:prae u:frei"><span>Zur PRAE-Freigabe</span></a></details>`; }).join('')}</div>`;
}

/** „+“, „Bearbeiten“, „Löschen“ und das Merken der offenen Karten. k = Reiter, der danach neu lädt. */
function finBinden(wurzel, r, k) {
  const neuLaden = () => { cacheVerwerfen('antraege', 'finanzen', 'kassa'); if ($('seite').dataset.seite === k) finanzenLaden(k); };
  const finden = (el) => { const d = el.closest('.fin-aktionen').dataset, g = r.gruppen.find((x) => x.gruppe === d.gruppe); return { g, x: g.buchungen.find((y) => y.zeile === Number(d.zeile)) }; };
  wurzel.querySelectorAll('[data-fin-neu]').forEach((b) => b.addEventListener('click', () => {
    const d = finDialog(`Neuer Eintrag: ${b.dataset.finNeu}`);
    const g = r.gruppen.find((x) => x.gruppe === b.dataset.finNeu);
    // 0.9.55: Der Admin trägt direkt ein – der Eintrag steht sofort in der Liste, die Felder sind schon da
    const sofort = r.kannDirekt ? (daten) => {
      const x = finVorlaeufig(g, Object.assign({}, daten, daten.art === 'einnahme' ? { ein: daten.betrag } : { aus: daten.betrag }), -Date.now());
      d.verstecken();
      finSpeichern(r, k, () => finTausch(g, null, x), () => finTausch(g, x, null), 'kassaBuchung', daten, d);
    } : null;
    antragFormOeffnen(d.querySelector('.fin-dialog-inhalt'), { gruppe: b.dataset.finNeu, direkt: r.kannDirekt, form: r.kannDirekt && g ? g.form : null, sofort }, () => setTimeout(() => { d.zu(); neuLaden(); }, 1200));
  }));
  wurzel.querySelectorAll('[data-fin-aendern]').forEach((b) => b.addEventListener('click', () => {
    const e = finden(b);
    finAendern(e.g, e.x, (d, daten) => {
      const neu = Object.assign(finVorlaeufig(e.g, daten, e.x.zeile), { beleg: e.x.beleg });
      d.verstecken();
      finSpeichern(r, k, () => finTausch(e.g, e.x, neu), () => finTausch(e.g, neu, e.x), 'kassaBuchungAendern', daten, d);
    });
  }));
  wurzel.querySelectorAll('[data-fin-weg]').forEach((b) => b.addEventListener('click', () => {
    const e = finden(b), text = b.querySelector('span');
    if (!b.dataset.sicher) {   // zweiter Tipp innerhalb von 5 Sekunden löscht
      b.dataset.sicher = '1'; text.textContent = 'Wirklich löschen?'; b.classList.add('knopf-warn');
      setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sicher; text.textContent = 'Löschen'; b.classList.remove('knopf-warn'); } }, 5000);
      return;
    }
    finOffen.delete(`e:${e.g.gruppe}:${e.x.zeile}`);
    finSpeichern(r, k, () => finTausch(e.g, e.x, null), () => finTausch(e.g, null, e.x), 'kassaBuchungLoeschen', { gruppe: e.g.gruppe, zeile: e.x.zeile, pruef: e.x.pruef });
  }));
}

// 0.9.55 (Basti 22.12., Ladezeiten): Finanz-Einträge stehen sofort da bzw. sind sofort weg; gespeichert wird dahinter.
let finUnterwegs = 0, finKette = Promise.resolve();

/** Zeile alt durch neu ersetzen (null = keine) und die Summe der Gruppe mitrechnen; die genauen Zahlen kommen danach aus dem Sheet. */
function finTausch(g, alt, neu) {
  g.buchungen = g.buchungen.filter((x) => x !== alt).concat(neu ? [neu] : []);
  if (!g.summe) return;
  g.summe = Object.assign({}, g.summe, { istEin: g.summe.istEin - (alt ? alt.ein : 0) + (neu ? neu.ein : 0), istAus: g.summe.istAus - (alt ? alt.aus : 0) + (neu ? neu.aus : 0) });
}

function finZahl(t) { return Math.round((Number(String(t == null ? '' : t).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0) * 100) / 100; }

/** Formulardaten → Karte, solange die Bestätigung vom Server fehlt (ohne Bearbeiten/Löschen). */
function finVorlaeufig(g, d, zeile) {
  const fo = g.form || { felder: [] }, teile = fo.ausTeile ? fo.felder.filter((f) => f.teil).reduce((s, f) => s + finZahl(d.extras[f.name]), 0) : 0;
  const extras = fo.felder.filter((f) => d.extras[f.name]).map((f) => ({ name: f.name, wert: f.typ === 'haken' ? 'ja' : f.typ === 'zahl' ? euro(finZahl(d.extras[f.name])) : d.extras[f.name] }));
  return { wartet: true, pruef: '', roh: {}, zeile, datum: d.datum, bez: d.bezeichnung, ein: finZahl(d.ein), aus: finZahl(d.aus) || teile, notiz: d.notiz || '', beleg: '', extras };
}

function finSpeichern(r, k, anwenden, zurueck, aktion, daten, dialog) {
  const b = benutzer;
  const zeigen = () => {
    cacheVerwerfen('antraege', 'kassa'); schreiben(DATEN_PREFIX + 'finanzen', JSON.stringify(r));
    if ($('seite').dataset.seite === k && $('finKopf')) { if (k === 'finanzen') finUebersicht(r, false); else finGruppe(k, r, false); }
  };
  finUnterwegs++; anwenden(); zeigen();
  finKette = finKette.then(async () => {
    const a = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten), 120000);
    finUnterwegs--;
    if (benutzer !== b) return;
    if (a.fehler === 'SITZUNG') { if (dialog) dialog.remove(); sitzungBeenden(a.text); return; }
    const text = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.');
    if (!a.ok) { zurueck(); zeigen(); }
    else if (!finUnterwegs) { r.gruppen.forEach((g) => g.buchungen.forEach((x) => { delete x.wartet; })); schreiben(DATEN_PREFIX + 'finanzen', JSON.stringify(r)); }
    if (dialog) { if (a.ok) dialog.remove(); else dialog.zeigen(text + (a.zeit ? ' Prüfe vorher in der Liste, ob der Eintrag schon da ist.' : '')); }
    if (a.ok || !dialog) kurzMeldung(text, !a.ok);
    if (finUnterwegs) return;
    const jetzt = $('seite').dataset.seite;   // genauer Stand aus dem Sheet, die Seite bleibt dabei stehen
    if ($('finKopf') && SEITEN[jetzt]) finanzenLaden(jetzt); else cacheVerwerfen('finanzen');
  });
}

function finDialog(titel) {
  const d = document.createElement('dialog');
  d.className = 'kz-dialog fin-dialog'; d.setAttribute('aria-label', titel);
  d.innerHTML = `<div class="kz-kopf"><h2>${esc(titel)}</h2><button type="button" class="knopf-mini" data-zu aria-label="Schließen">✕</button></div><div class="fin-dialog-inhalt"></div>`;
  document.body.appendChild(d);
  d.zu = () => { if (d.open) d.close(); d.remove(); };
  // 0.9.55: beim Speichern nur verstecken – klappt es nicht, kommt das Fenster samt Eingaben zurück
  d.verstecken = () => { d.haelt = true; d.close(); };
  d.zeigen = (text) => {
    d.haelt = false; if (!d.open) d.showModal();
    const m = d.querySelector('form .meldung'); if (m) { m.textContent = text; m.classList.add('fehler'); }
  };
  d.addEventListener('close', () => { if (!d.haelt && !d.open) d.remove(); });
  window.addEventListener('hashchange', () => { if (!d.haelt) d.zu(); });   // Zurück-Taste
  d.querySelector('[data-zu]').addEventListener('click', d.zu);
  d.showModal();
  return d;
}

/** Bearbeiten: dieselben Spalten wie in der Liste, vorausgefüllt. Ein angehängter Beleg bleibt. */
function finAendern(g, x, speichern) {
  const fo = g.form, d = finDialog('Eintrag bearbeiten'), z = (v) => (v ? String(v).replace('.', ',') : '');
  d.querySelector('.fin-dialog-inhalt').innerHTML = `<form class="formular" id="formFinAendern">
      <label>Datum <input type="date" name="datum" required></label>
      <label>${esc(fo.bezeichnung)} <input name="bezeichnung" maxlength="120" required></label>
      <div class="fin-felder">${fo.felder.map(finFeldHtml).join('')}
        ${fo.ein ? '<label>Einnahmen € <input name="ein" inputmode="decimal" placeholder="0,00"></label>' : ''}
        ${fo.aus && !fo.ausTeile ? '<label>Ausgaben € <input name="aus" inputmode="decimal" placeholder="0,00"></label>' : ''}</div>
      ${fo.ausTeile ? '<p class="hinweis klein">Die Ausgaben ergeben sich aus den Teilbeträgen.</p>' : ''}
      ${fo.notiz ? '<label>Notiz <input name="notiz" maxlength="300"></label>' : ''}
      <button type="submit" class="pb-knopf">${ikon('haken', 16)}<span>Speichern</span></button>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
  const f = d.querySelector('form'), feld = (n, w) => { if (f.elements[n]) f.elements[n].value = w; };
  feld('datum', /^\d{4}-/.test(x.datum) ? x.datum : ''); feld('bezeichnung', x.bez); feld('ein', z(x.ein)); feld('aus', z(x.aus)); feld('notiz', x.notiz);
  f.querySelectorAll('[data-extra]').forEach((el) => {
    const w = (x.roh || {})[el.dataset.extra];
    if (el.type === 'checkbox') { el.checked = w === true; return; }
    if (w === undefined) return;
    if (el.tagName === 'SELECT' && !Array.from(el.options).some((o) => o.value === String(w))) el.add(new Option(String(w)));
    el.value = String(w);
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const extras = {}, wert = (n) => (f.elements[n] ? f.elements[n].value.trim() : '');
    f.querySelectorAll('[data-extra]').forEach((el) => { const w = el.type === 'checkbox' ? el.checked : el.value.trim(); if (w) extras[el.dataset.extra] = w; });
    speichern(d, { gruppe: g.gruppe, zeile: x.zeile, pruef: x.pruef, datum: wert('datum'), bezeichnung: wert('bezeichnung'), ein: wert('ein'), aus: wert('aus'), notiz: wert('notiz'), extras });
  });
}

/** Monate mit Werten als Tabelle (zugeklappt). */
function finMonate(g) {
  const zeilen = g.monate.filter((m) => m.sollEin || m.sollAus || m.istEin || m.istAus);
  if (!zeilen.length) return '';
  return `<details class="fin-monate"><summary>Monate: Plan und IST</summary><div class="tabelle-scroll"><table class="tabelle"><thead><tr><th>Monat</th><th>Plan Einn.</th><th>Plan Ausg.</th><th>IST Einn.</th><th>IST Ausg.</th></tr></thead>
    <tbody>${zeilen.map((m) => `<tr><th scope="row">${esc(m.name)}</th>${[m.sollEin, m.sollAus, m.istEin, m.istAus].map((x) => `<td>${x ? esc(euro(x)) : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

/** Ausbezahlte PRAE (Status „überwiesen“) – nur diese kommen ins Archiv. */
function finPraeArchiv(liste) {
  const zu = liste.filter((x) => x.status === 'überwiesen');
  if (!zu.length) return '';
  const monate = new Map();
  zu.sort((a, b) => b.jahr - a.jahr || b.monat - a.monat || a.name.localeCompare(b.name, 'de')).forEach((x) => { const k = `${MON[x.monat - 1]} ${x.jahr}`; monate.set(k, (monate.get(k) || []).concat(x)); });
  const betrag = (x) => (typeof x === 'number' ? euro(x) : /€/.test(x) ? x : x + ' €');
  return finUnter('u:archiv', 'datei', `Archiv: ausbezahlte PRAE (${zu.length})`, `${monate.size} ${monate.size === 1 ? 'Monat' : 'Monate'}`, `
    ${[...monate].map(([m, l]) => `<h3>${esc(m)}</h3><ul class="liste-zahlen">${l.map((x) => `<li><span>${esc(x.name)}</span><span></span><strong>${esc(betrag(x.summe))}</strong></li>`).join('')}</ul>`).join('')}`);
}

/** Kopf der Seiten „Beiträge“ und „Camp“: Stand der Gruppe; darunter hakt man die Zahlungen je Mitglied ab. */
function finGruppe(k, r, ausGeraet) {
  const g = r.gruppen.find((x) => finRegel(k).test(x.gruppe)), titel = FIN_GRUPPEN.find((x) => x[0] === k)[1];
  if (!g) { $('finKopf').innerHTML = `<section class="karte"><h2>${esc(titel)}</h2><p class="hinweis">Diese Gruppe gibt es im Tab „Finanzen“ nicht (mehr).</p></section>`; return; }
  const leute = (g.stand || []).find((x) => /^Teilnehmer/i.test(x.name));
  const info = k === 'fin-beitrag' ? finKurz(g).join(' · ') || 'Stand der Saison' : leute ? `${esc(leute.wert)} Teilnehmer:innen` : 'Stand';
  $('finKopf').innerHTML = finKlapp('s:' + k, FIN_SYMBOL[k], esc(g.gruppe), info, `
      ${g.summe ? finKacheln(g.summe) : ''}${finStand(g)}
      ${g.text ? `<p class="hinweis klein">${esc(g.text)}</p>` : ''}
      ${k === 'fin-beitrag' ? '' : '<p class="hinweis klein">Die Ausgaben fürs Camp trägst du in der <a href="#finanzen/fin-camp">Übersicht</a> ein.</p>'}
      ${finMonate(g)}${standZeile(r, ausGeraet)}`);
}

/** Offene Anträge in der Karte ihrer Gruppe – sie sind noch nicht gebucht. */
function finAntraegeZeigen(r) {
  finAntraegeStand = r;
  document.querySelectorAll('[data-fin-wartet]').forEach((ziel) => {
    const offen = (r.liste || []).filter((x) => x.status === 'Offen' && (x.gruppe === ziel.dataset.finWartet || (finSchluessel(x.gruppe) && finSchluessel(x.gruppe) === finSchluessel(ziel.dataset.finWartet))));
    ziel.innerHTML = offen.length ? `<h3>Wartet auf den Kassier (${offen.length})</h3><ul class="liste antraege">${offen.map((x) => antragZeile(x, r, '')).join('')}</ul>
      <p class="hinweis klein">Zurückziehen kannst du eigene Anträge ganz unten bei „Anträge an den Kassier“.</p>` : '';
  });
}

/** 0.9.87: vorbereiteter Text für „Nachricht senden“ (öffnet die Nachrichten-App, gesendet wird erst dort). */
function beitragSmsLink(x) {
  const t = telNummer(x.mobil);
  if (!t) return '';
  const text = `Hallo! Laut unserer Mitgliederliste ist für ${x.name} noch offen: ${x.posten.map((p) => `${p.text} ${euro(p.betrag)}`).join(', ')}. Falls schon überwiesen, bitte einfach ignorieren. Liebe Grüße, USC Eugendorf Volleyball`;
  return `sms:${t}?&body=${encodeURIComponent(text)}`;   // „?&“ verstehen iPhone und Android
}

/** 0.9.89 (Basti 25.12.): offene Beiträge nach Kadern, von den Jüngsten zu den Erwachsenen. Wer mehrere Kader hat, steht nur beim ersten eingetragenen, damit niemand doppelt zählt. */
const BEITRAG_REIHE = [/anfänger/i, /minivolley/i, /kleinfeld/i, /kf\s*\+/i, /^u\d/i, /leistung/i, /\dd?\s*ll(?!\s*mixed)/i, /mixed|hobby|kraiwies/i];
function beitragGruppen(liste) {
  const rang = (k) => { if (!k) return 99; const i = BEITRAG_REIHE.findIndex((re) => re.test(k)); return i < 0 ? 98 : i; }, je = new Map();
  liste.forEach((x) => { const k = String(x.kader || '').split(',')[0].trim(); if (!je.has(k)) je.set(k, []); je.get(k).push(x); });
  return [...je].sort(([a], [b]) => rang(a) - rang(b) || a.localeCompare(b, 'de', { numeric: true }))
    .map(([k, leute]) => ({ name: k || 'Ohne Kader', leute, summe: leute.reduce((s, x) => s + x.offen, 0) }));
}

/** Schmale Zeile, links E-Mail, Nachricht und (0.9.90, Basti 25.12.) der Schalter ✗ → ✓ für „bezahlt“. Jeder weitere offene Posten hat eine eigene Zeile mit eigenem Schalter. */
function beitragZeile(x, darf) {
  const sms = beitragSmsLink(x), kurz = (t) => esc(t.replace(/\s*\([^)]*\)/g, '').replace(/\s*Semester/, '\u00a0Sem.')), auch = String(x.kader || '').split(',').slice(1).map((k) => k.trim()).filter(Boolean).join(', ');   // der erste Kader steht in der Überschrift
  const knopf = (symbol, text, rest) => `<button type="button" class="pb-knopf pb-knopf-umriss bo-knopf" aria-label="${esc(text)}" title="${esc(text)}" ${rest}>${ikon(symbol, 20)}</button>`;
  const schalter = (p) => `<button type="button" class="bo-schalter" role="switch" aria-checked="false" aria-label="${esc(`${p.text} von ${x.name} bezahlt`)}" ${p.feld && darf ? `data-bezahlt="${esc(p.feld)}"` : 'disabled'}><span class="bo-ziel" aria-hidden="true">✓</span><span class="bo-griff" aria-hidden="true"></span></button>`;
  return `<li data-id="${esc(x.id)}"><div class="bo-zeile"><div class="bo-knoepfe">
        ${knopf('mail', x.hatEmail ? `E-Mail an ${x.name} vorbereiten` : `${x.name}: keine E-Mail eingetragen`, x.hatEmail ? 'data-mail' : 'disabled')}
        ${sms ? `<a class="pb-knopf pb-knopf-umriss bo-knopf" data-sms href="${esc(sms)}" aria-label="Nachricht an ${esc(x.name)}" title="Nachricht senden">${ikon('blase', 20)}</a>` : knopf('blase', `${x.name}: keine Telefonnummer eingetragen`, 'disabled')}
        ${schalter(x.posten[0])}</div>
      <div class="bo-text"><strong>${esc(x.name)}</strong><small><b>${esc(euro(x.posten[0].betrag))}</b> · ${kurz(x.posten[0].text)}${auch ? ` · auch ${esc(auch)}` : ''}</small></div></div>
    ${x.posten.slice(1).map((p) => `<div class="bo-zeile"><div class="bo-knoepfe bo-nur">${schalter(p)}</div><div class="bo-text"><small><b>${esc(euro(p.betrag))}</b> · ${kurz(p.text)}</small></div></div>`).join('')}
    <div class="bo-entwurf"></div></li>`;
}

/** 0.9.90: eben bezahlt gemeldete Posten (id|feld → Zeit). Kommt gleich danach noch eine ältere Antwort vom Server, taucht die Zeile nicht wieder auf. */
const beitragWeg = new Map();
function beitraegeAktuell(liste) {
  beitragWeg.forEach((zeit, k) => { if (Date.now() - zeit > 120000) beitragWeg.delete(k); });
  return liste.map((x) => {
    const posten = x.posten.filter((p) => !beitragWeg.has(x.id + '|' + p.feld));
    return posten.length === x.posten.length ? x : Object.assign({}, x, { posten, offen: posten.reduce((s, p) => s + p.betrag, 0) });
  }).filter((x) => x.posten.length);
}

/** 0.9.90: Schalter ziehen. Umgelegt wird erst ab der Mitte, bloßes Antippen wackelt nur (sonst wäre ein Fehltipp gleich eine Zahlung). Tastatur und Vorlesehilfe lösen direkt aus. */
function beitragSchalter(ziel, umgelegt) {
  let zug = null;
  const weite = (k) => k.clientWidth - k.querySelector('.bo-griff').offsetWidth - 6;
  ziel.onpointerdown = (e) => {
    const k = e.target.closest('.bo-schalter');
    if (!k || k.disabled || e.button || !e.isPrimary || k.classList.contains('bo-an')) return;
    zug = { k, x: e.clientX, id: e.pointerId, dx: 0 };
    try { k.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
    k.classList.add('bo-zieht');
  };
  ziel.onpointermove = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    zug.dx = Math.max(0, Math.min(weite(zug.k), e.clientX - zug.x));
    zug.k.style.setProperty('--zug', zug.dx + 'px');
  };
  const ende = (e, gilt) => {
    if (!zug || e.pointerId !== zug.id) return;
    const { k, dx } = zug; zug = null;
    k.classList.remove('bo-zieht'); k.style.removeProperty('--zug');
    if (gilt && dx > weite(k) / 2) umgelegt(k);
    else if (gilt && dx < 4) { k.classList.remove('bo-wackelt'); void k.offsetWidth; k.classList.add('bo-wackelt'); }
  };
  ziel.onpointerup = (e) => ende(e, true);
  ziel.onpointercancel = (e) => ende(e, false);
}

/** Zoomt Elemente immer kleiner, bis sie verschwinden; danach schließt sich die Lücke. */
async function wegzoomen(teile, zeile) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !zeile.animate) return;
  const warten = (a) => Promise.race([a.finished.catch(() => {}), new Promise((f) => setTimeout(f, 1200))]);
  await Promise.all(teile.map((t) => warten(t.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.35)', opacity: .8, offset: .7 }, { transform: 'scale(0)', opacity: 0 }], { duration: 750, easing: 'ease-in', fill: 'forwards' }))));
  if (teile[0] !== zeile) return;
  zeile.style.overflow = 'hidden';
  await warten(zeile.animate([{ height: zeile.offsetHeight + 'px' }, { height: 0, paddingTop: 0, paddingBottom: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }));
}

function beitraegeOffenLaden() {
  datenLaden('beitraegeoffen', 'beitraegeOffen', {}, (r, ausGeraet, fehler) => {
    const ziel = $('beitraegeOffen');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const alleOffen = () => beitraegeAktuell(r.liste), aktuell = () => alleOffen().filter((x) => bereichPasst(x.kader, bereichAktiv(benutzer)));   // 0.9.123
    const kopfText = (l) => (l.length ? `${l.length} ${l.length === 1 ? 'Mitglied' : 'Mitglieder'} · ${esc(euro(l.reduce((s, x) => s + x.offen, 0)))}` : 'nichts offen');
    const gruppenText = (g) => `${g.leute.length} · ${esc(euro(g.summe))}`, mailText = (n) => `Alle per E-Mail erinnern (${n})`;
    const zeichnen = () => {
      const liste = aktuell(), mitMail = liste.filter((x) => x.hatEmail);
      ziel.innerHTML = finKlapp('s:offen', 'euro', 'Offene Mitgliedsbeiträge', kopfText(liste), `
      ${liste.length ? `<p class="hinweis klein bo-legende"><span>${ikon('mail', 16)} E-Mail</span><span>${ikon('blase', 16)} Nachricht</span><span><b class="bo-x">✗</b> nach rechts wischen = <b class="bo-ok">✓</b> bezahlt</span></p>
      ${beitragGruppen(liste).map((g) => `<h3 class="bo-kader"><span>${esc(g.name)}</span><small>${gruppenText(g)}</small></h3>
      <ul class="bo-liste">${g.leute.map((x) => beitragZeile(x, r.kannAbhaken)).join('')}</ul>`).join('')}
      ${mitMail.length ? `<form id="formBeitraege" class="formular"><button type="submit" class="knopf knopf-klein">${mailText(mitMail.length)}</button>
        <p class="hinweis klein">Du siehst zuerst jede Mail als Entwurf und schickst sie einzeln mit „Senden“ ab. Geschwister mit gleicher E-Mail bekommen eine gemeinsame Mail.</p>
        <p class="meldung" role="status" aria-live="polite"></p></form>
      <div id="beitraegeEntwuerfe"></div>` : ''}
      <p class="hinweis klein">Fällig laut „Beitrag laut Finanzen“ und noch nicht abgehakt (2. Semester erst ab März). Sonderregelung zählt nicht.</p>` : '<p class="hinweis">Alle fälligen Beiträge sind abgehakt.</p>'}
      ${standZeile(r, ausGeraet)}`, { gold: true }) + beitragMixedKarte(alleOffen(), r);
      beitragReminderBinden(r, zeichnen);
      const f = $('formBeitraege');
      if (f) f.addEventListener('submit', (e) => {
        e.preventDefault();
        schreibAnfrage(f, 'beitraegeVorschau', { ids: aktuell().filter((x) => x.hatEmail).map((x) => x.id) }, (v) => {
          f.querySelector('.meldung').textContent = `${v.mails.length} Entwurf${v.mails.length === 1 ? '' : 'e'} bereit – bitte prüfen und einzeln senden.`.replace('Entwurfe', 'Entwürfe');
          beitraegeEntwuerfeZeigen(v.mails);
        }, 180000);
      });
    };
    /** Nach dem Wegzoomen nur das Nötige ändern, damit offene Entwürfe und die Scrollposition bleiben. */
    const nachziehen = (li, id) => {
      const liste = aktuell(), x = liste.find((y) => y.id === id), mails = liste.filter((y) => y.hatEmail).length, f = $('formBeitraege');
      if (!li.isConnected) return;
      if (!liste.length || (f && !mails)) { zeichnen(); return; }
      const ul = li.parentElement, kopf = ul.previousElementSibling;
      if (x) li.outerHTML = beitragZeile(x, r.kannAbhaken); else li.remove();
      const g = beitragGruppen(liste).find((y) => y.name === kopf.querySelector('span').textContent);
      if (g) kopf.querySelector('small').innerHTML = gruppenText(g); else { kopf.remove(); ul.remove(); }
      ziel.querySelector('.fin-name small').innerHTML = kopfText(liste);
      if (f && !f.querySelector('button').disabled) f.querySelector('button').textContent = mailText(mails);
    };
    const speichern = async (x, p, wert) => {
      const a = await api('mitgliedBezahlt', { token: lesen(SPEICHER.token), zeile: x.zeile, id: x.id, vorname: x.vorname, nachname: x.nachname, feld: p.feld, wert }, 60000);
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return false; }
      if (!a.ok) { kurzMeldung(a.text || 'Das hat nicht geklappt.', true); return false; }
      if (wert) beitragWeg.set(x.id + '|' + p.feld, Date.now()); else beitragWeg.delete(x.id + '|' + p.feld);
      cacheVerwerfen('beitraegeoffen', 'finanzen', 'mitglieder', 'profil');
      return true;
    };
    const umgelegt = async (k) => {
      const li = k.closest('li'), x = r.liste.find((y) => y.id === li.dataset.id), p = x.posten.find((y) => y.feld === k.dataset.bezahlt), stand = (an) => { k.classList.toggle('bo-an', an); k.setAttribute('aria-checked', String(an)); };
      stand(true); k.classList.add('bo-speichert'); k.disabled = true;
      const ok = await speichern(x, p, true);   // erst wenn der Haken in der Mitgliederliste steht, verschwindet die Zeile
      k.classList.remove('bo-speichert');
      if (!ok) { stand(false); k.disabled = false; return; }
      meldungRueckgaengig(`${x.name}: ${p.text} ist bezahlt.`, async () => { if (await speichern(x, p, false)) { kurzMeldung(`${x.name}: ${p.text} ist wieder offen.`); if (ziel.isConnected) zeichnen(); } });
      const zeile = k.closest('.bo-zeile'), rest = li.querySelectorAll('.bo-schalter:not(.bo-an)').length;
      await wegzoomen(!rest ? [li] : zeile.querySelector('strong') ? [k, zeile.querySelector('small')] : [zeile], rest ? zeile : li);
      if (beitragWeg.has(x.id + '|' + p.feld)) nachziehen(li, x.id);
    };
    zeichnen();
    beitragSchalter(ziel, umgelegt);
    ziel.onclick = async (e) => {
      const s = e.target.closest('.bo-schalter');
      if (s) { if (e.detail === 0 && !s.disabled && !s.classList.contains('bo-an')) umgelegt(s); return; }
      const k = e.target.closest('[data-mail]');
      if (!k) return;
      const box = k.closest('li').querySelector('.bo-entwurf');
      if (box.innerHTML) { box.innerHTML = ''; return; }   // zweiter Tipp schließt den Entwurf
      k.disabled = true; box.innerHTML = '<p class="hinweis klein">Entwurf wird vorbereitet …</p>';
      const v = await api('beitraegeVorschau', { token: lesen(SPEICHER.token), ids: [k.closest('li').dataset.id] }, 180000);
      k.disabled = false;
      if (v.fehler === 'SITZUNG') { sitzungBeenden(v.text); return; }
      if (v.ok && v.mails.length) beitraegeEntwuerfeZeigen(v.mails, box);
      else { box.innerHTML = ''; kurzMeldung(v.text || 'Hier ist nichts mehr offen.', true); }
    };
  });
}

SEITEN.start.laden = startLaden;
SEITEN.person = { titel: 'Person', versteckt: true, sichtbar: (b) => !!b && !istGast(b) && !istFan(b), zeichnen: seitePerson, laden: personLaden };   // 0.9.18
SEITEN.termine.laden = termineLaden;
SEITEN.prae.laden = () => praeLaden();
SEITEN.eingaben.laden = eingabenLaden;
SEITEN.beleg.laden = eingabenLaden;
SEITEN.obmann.laden = () => { praeFreigabenLaden(); obmannLaden(); gehaltLaden(); };
Object.keys(KASSA_TABS).forEach((t) => { SEITEN[t === 'prae' ? 'kassa' : 'kassa-' + t].laden = () => kassaLaden(t); });
SEITEN.hallen.laden = () => { jkLaden(); hallenLaden(); };
SEITEN.kader.laden = (b) => { mitgliederLaden(b); probeLaden(); };
SEITEN.mitglieder.laden = (b) => { mitgliederLaden(b); probeLaden(); };
SEITEN.anwesenheit.laden = () => anwesenheitLaden();
SEITEN.buffet.laden = () => buffetLaden();
SEITEN.profil.laden = profilLaden;

let anmHinweis = '';
function sitzungBeenden(text) {
  const anmMail = text && benutzer && istGast(benutzer) ? lesen(ANM_MAIL) : '';   // 0.9.115
  if (benutzer) anmHinweis = '';
  if (anmMail) { schreiben(SPEICHER.email, anmMail); anmHinweis = `Deine Anmeldung ist bearbeitet. Bitte melde dich mit ${anmMail} an, der Code kommt per E-Mail. Klappt das nicht, frag kurz beim Obmann nach.`; }
  if (text && anmHinweis) text = anmHinweis;   // „ich“ und „gast“ melden das Ende oft beide, der Hinweis bleibt stehen
  schreiben(ANM_MAIL, null); schreiben(BEREICH_WAHL, null);
  schreiben(SPEICHER.token, null);
  schreiben(SPEICHER.benutzer, null);
  datenLoeschen();
  VORRAT.clear(); vorladenLauf++;   // 0.9.35
  feDaten = null;
  benutzer = null;
  document.body.classList.remove('mit-navi');
  loginZeigen();
  if (text) meldung(text, true);
}

function datenLoeschen() {
  if ($('profilKnopf')) $('profilKnopf').remove();   // 0.9.66
  try {
    Object.keys(localStorage).filter((k) => k.indexOf(DATEN_PREFIX) === 0).forEach((k) => localStorage.removeItem(k));
  } catch (e) { /* privat */ }
}

async function abmelden() {
  const token = lesen(SPEICHER.token), fcm = lesen(PUSH_SPEICHER);
  schreiben(UEB_SPEICHER, null); uebergabeCookie('');   // 0.9.32
  sitzungBeenden();
  schreiben(PUSH_SPEICHER, null);
  schreiben(PUSH_ZEIT, null);
  if (!token) return;
  if (fcm) await api('pushAbmelden', { token, fcm }); // dieses Gerät bekommt nichts mehr
  api('abmelden', { token }); // Ergebnis egal; lokal ist abgemeldet
}

/** 0.9.129: alle Sitzungen dieses Zugangs beenden, z. B. nach einem verlorenen Handy. Hier erst abmelden, wenn der Server es bestätigt hat. */
async function ueberallAbmelden() {
  if (!window.confirm('Wirklich auf allen Geräten abmelden? Danach brauchst du überall einen neuen Code per E-Mail.')) return;
  menueOeffnen(false);
  const r = await api('ueberallAbmelden', { token: lesen(SPEICHER.token) });
  if (!r.ok) { window.alert(r.text || 'Das hat nicht geklappt. Bitte nochmals versuchen.'); return; }
  schreiben(UEB_SPEICHER, null); uebergabeCookie('');
  schreiben(PUSH_SPEICHER, null); schreiben(PUSH_ZEIT, null);
  sitzungBeenden(r.text);
}

/** Start: mit gespeicherter Sitzung sofort anzeigen, dann im Hintergrund prüfen. */
/** 0.9.13: Inaktive Mitglieder sehen nur diese Karte. */
function inaktivZeigen(b) {
  const s = $('seite');
  s.dataset.seite = 'inaktiv';
  if (b.reaktivWartet) {   // 0.9.47: angefragt, der Obmann hat noch nicht bestätigt
    s.innerHTML = `<section class="karte karte-hinweis" id="inaktivKarte"><h2 class="hallo">Hallo ${esc(b.vorname || b.name)}</h2>
      <p>Deine Reaktivierung ist angefragt und <strong>wartet auf die Bestätigung des Obmanns</strong>. Er teilt dich dabei auch wieder einer Trainingsgruppe zu.</p>
      <p>Sobald er bestätigt hat, siehst du hier wieder alles. Mit eingeschalteten Benachrichtigungen erfährst du es sofort.</p>
      <button type="button" class="pb-knopf" id="knopfReaktivPruefen">Schon bestätigt? Neu laden</button>
      <p class="meldung" role="status" aria-live="polite"></p></section>`;
    $('knopfReaktivPruefen').addEventListener('click', async () => {
      const k = $('knopfReaktivPruefen'), m = s.querySelector('.meldung');
      k.disabled = true; m.textContent = 'Wird geprüft …'; m.classList.remove('fehler');
      const r = await api('ich', { token: lesen(SPEICHER.token) });
      k.disabled = false;
      if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
      if (!r.ok) { m.textContent = r.text || 'Gerade keine Verbindung.'; m.classList.add('fehler'); return; }
      if (r.benutzer.gesperrt) { m.textContent = 'Noch nicht bestätigt.'; return; }
      schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
      location.hash = '#start'; appZeigen(r.benutzer);
    });
    return;
  }
  s.innerHTML = `<section class="karte karte-hinweis" id="inaktivKarte"><h2 class="hallo">Hallo ${esc(b.vorname || b.name)}</h2>
      <p>Du bist derzeit <strong>inaktiv</strong> gemeldet. Trainings, Termine und Zu-/Absagen sind deshalb ausgeblendet.</p>
      <p>Du möchtest wieder mitmachen? Tippe auf <strong>Reaktivieren</strong>. Der Obmann bekommt eine Nachricht, bestätigt und teilt dich wieder einer Trainingsgruppe zu – erst danach siehst du wieder alles. Der Mitgliedsbeitrag ist ab der Reaktivierung wieder fällig (2 Wochen Frist).</p>
      <p class="hinweis klein">Fragen? Schreib deiner Trainerin / deinem Trainer oder dem Obmann.</p>
      <button type="button" class="knopf" id="knopfReaktivieren">Reaktivieren</button>
      <p class="meldung" role="status" aria-live="polite"></p></section>`;
  $('knopfReaktivieren').addEventListener('click', async () => {
    const k = $('knopfReaktivieren'), m = s.querySelector('.meldung');
    k.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
    const a = await api('reaktivieren', { token: lesen(SPEICHER.token) });
    if (!a.ok) { k.disabled = false; m.textContent = a.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    m.textContent = a.text;
    benutzerNeuLaden();
  });
}

async function benutzerNeuLaden() {
  const r = await api('ich', { token: lesen(SPEICHER.token) });
  if (!r.ok) return;
  schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
  setTimeout(() => { location.hash = '#start'; appZeigen(r.benutzer); }, 1200);
}

/** 0.9.81: Geteilter Link (?geteilt=1). Im Browser am Handy fragen, ob man lieber in die App möchte (linkFrage in tutorial.js). */
function geteilterLink() {
  const url = new URL(location.href);
  if (!url.searchParams.has('geteilt')) return;
  url.searchParams.delete('geteilt');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  if (istStartbildschirmApp() || lesen('usce.linkfrage') === 'nein') return;
  window.addEventListener('load', () => linkFrage());
}

async function starten() {
  geteilterLink();
  const einladung = einladungsCode();
  if (einladung) { einladungZeigen(einladung); return; }
  const familie = familieLink();   // 0.9.130
  if (familie) { familieZeigen(familie); return; }
  const schnupper = schnupperCode();
  if (schnupper) { schnupperZeigen(schnupper); return; }
  const fan = fanCode();   // 0.9.49
  if (fan) { fanZeigen(fan); return; }
  const kind = /^#kind=([a-f0-9]{32,})$/i.exec(location.hash || '');
  if (kind) { kindQrEinloesen(kind[1]); return; }
  // 0.9.32: Startbildschirm-App übernimmt die Anmeldung aus dem Browser
  if (!lesen(SPEICHER.token) && uebergabeAusStart()) {
    $('ansichtLogin').hidden = false; $('formEmail').hidden = true; $('formCode').hidden = true; meldung('Anmeldung wird übernommen …');
    if (await uebergabeEinloesen()) { location.hash = location.hash || '#start'; }
  } else uebergabeAdresseAufraeumen();
  const token = lesen(SPEICHER.token);
  const gespeichert = benutzerAusSpeicher();
  if (!token || !gespeichert) { loginZeigen(); return; }
  startansichtAnwenden(gespeichert);
  ansichtZumLink(gespeichert);   // 0.9.63
  appZeigen(gespeichert);
  const r = await api('ich', { token });
  offlineAnzeigen(r.fehler === 'NETZ');
  if (r.ok) {
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    if (JSON.stringify(r.benutzer) !== JSON.stringify(gespeichert)) appZeigen(r.benutzer);
  } else if (r.fehler === 'SITZUNG') {
    sitzungBeenden(r.text || 'Bitte neu anmelden.');
  }
}

// Finanzkarten: merken, was offen ist („toggle“ steigt nicht auf, daher in der Einfangphase); Links öffnen ihr Ziel gleich mit
document.addEventListener('toggle', (e) => { const d = e.target; if (d.matches && d.matches('details[data-auf]')) finOffen[d.open ? 'add' : 'delete'](d.dataset.auf); }, true);
document.addEventListener('click', (e) => { const a = e.target.closest('a[data-oeffnet]'); if (a) a.dataset.oeffnet.split(' ').forEach((x) => finOffen.add(x)); }, true);
window.addEventListener('online', () => { offlineAnzeigen(false); nochmalLaden(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) nochmalLaden(); });
document.addEventListener('click', (e) => { if (e.target.closest('[data-nochmal]')) nochmalLaden(); });
starten();

// ═════════════════════════════ 0.9.6 Trainergehalt (Obmann-Ansicht, Tab Finanzen) ═════════════════════════════

function gehaltBetrag(x) { return Number(x || 0).toFixed(2).replace('.', ','); }

function gehaltLaden() {
  datenLaden('gehalt', 'trainergehalt', {}, (r, ausGeraet, fehler) => {
    const ziel = $('gehaltInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    const aus = r.kannAendern ? '' : ' disabled';
    const feld = (art, x, name, f, wert) => `<input class="gehalt-feld" inputmode="decimal" data-art="${art}" data-zeile="${x.zeile}" data-name="${esc(name)}" data-feld="${f}" value="${esc(gehaltBetrag(wert))}" aria-label="${esc(name)} ${f}"${aus}>`;
    const tr = r.trainer;
    ziel.innerHTML = finUnter('u:rollen', 'person', 'Stundensätze je Rolle', `${r.rollen.length} ${r.rollen.length === 1 ? 'Rolle' : 'Rollen'}`, `
        <div class="tabelle-scroll"><table class="tabelle gehalt-tabelle"><thead><tr><th>Trainer-Rolle</th><th>€ / Std.</th><th>Turniertag €</th></tr></thead>
        <tbody>${r.rollen.slice().sort((x, y) => (/urgestein/i.test(y.rolle) ? 1 : 0) - (/urgestein/i.test(x.rolle) ? 1 : 0)).map((x) => `<tr><th scope="row">${esc(x.rolle)}</th><td>${feld('rolle', x, x.rolle, 'stundensatz', x.stundensatz)}</td><td>${feld('rolle', x, x.rolle, 'turniertag', x.turniertag)}</td></tr>`).join('')}</tbody></table></div>`)
      + finUnter('u:bonus', 'plus', 'Bonus je Kader', `${r.kader.length} Kader`, `
        <div class="tabelle-scroll"><table class="tabelle gehalt-tabelle"><thead><tr><th>Kader</th><th>Bonus / h €</th><th>bezahlt</th></tr></thead>
        <tbody>${r.kader.map((x) => `<tr><th scope="row">${esc(x.kader)}</th><td>${feld('kader', x, x.kader, 'bonus', x.bonus)}</td>
          <td class="mitte"><input type="checkbox" class="gehalt-feld" data-art="kader" data-zeile="${x.zeile}" data-name="${esc(x.kader)}" data-feld="bezahlt" ${x.bezahlt ? 'checked' : ''} aria-label="${esc(x.kader)} bezahlt"${aus}></td></tr>`).join('')}</tbody></table></div>
        <p class="hinweis klein">${r.kannAendern ? 'Änderung speichert sofort im Tab Finanzen; die Trainerdateien übernehmen die Sätze automatisch. „bezahlt“ aus = Trainer:innen spielen dort selbst, kein Stundensatz.' : 'Nur ansehen – ändern kann der Obmann.'}</p>`)
      + (tr && tr.zeilen.length ? finUnter('u:saetze', 'diagramm', 'Sätze je Trainer:in', `${tr.zeilen.length} Trainer:innen, berechnet`, `
        <div class="tabelle-scroll"><table class="tabelle"><thead><tr>${tr.kopf.map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead>
        <tbody>${tr.zeilen.map((z) => `<tr>${z.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td>${esc(v)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="hinweis klein">Nur lesen – rechnet das Sheet aus Rolle und Kader-Bonus.</p>`) : '')
      + `<p class="meldung" id="gehaltMeldung" role="status" aria-live="polite"></p>${standZeile(r, ausGeraet)}`;
    if (!r.kannAendern) return;
    ziel.querySelectorAll('.gehalt-feld').forEach((el) => el.addEventListener('change', async () => {
      const m = $('gehaltMeldung');
      const wert = el.type === 'checkbox' ? el.checked : el.value.trim();
      el.disabled = true; m.textContent = 'Wird gespeichert …'; m.classList.remove('fehler');
      const a = await api('trainergehaltSpeichern', { token: lesen(SPEICHER.token), art: el.dataset.art, zeile: Number(el.dataset.zeile), name: el.dataset.name, feld: el.dataset.feld, wert }, 60000);
      el.disabled = false;
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
      cacheVerwerfen('gehalt');
      if (a.ok && el.type !== 'checkbox') el.value = gehaltBetrag(String(wert).replace(',', '.'));
      if (!a.ok && a.fehler === 'STATUS') setTimeout(gehaltLaden, 2000);
    }));
  });
}

// ═════════════════════════════ 0.9.7 Aktuell laufendes Training (Startseite) ═════════════════════════════

let laufendTimer = null;

function laufendZeigen(termine) {
  if (laufendTimer) { clearInterval(laufendTimer); laufendTimer = null; }
  const zeichnen = () => {
    const ziel = $('startLaeuft');
    if (!ziel) { clearInterval(laufendTimer); laufendTimer = null; return; }
    const jetzt = new Date(), heute = isoVon(jetzt), min = jetzt.getHours() * 60 + jetzt.getMinutes() + jetzt.getSeconds() / 60;
    const laufen = (termine || []).filter((t) => t.datum === heute && !terminAus(t) && !terminWartet(t) && minuten(t.beginn) != null && minuten(t.ende) != null
      && minuten(t.beginn) <= min && min < minuten(t.ende));
    if (!laufen.length) { ziel.innerHTML = ''; return; }
    ziel.innerHTML = `<section class="karte laeuft"><h2>${laufen.length > 1 ? 'Aktuell laufende Trainings' : 'Aktuell laufendes Training'}</h2>
      ${laufen.map((t) => {
        const b = minuten(t.beginn), e = minuten(t.ende), p = Math.max(0, Math.min(100, ((min - b) / (e - b)) * 100)), rest = Math.ceil(e - min);
        return `<div class="laeuft-eintrag">${terminKarte(t)}
          <div class="laeuft-balken" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}" aria-label="Fortschritt ${esc(t.training)}">
            <span style="width:${p.toFixed(1)}%;--farbe:${kaderFarbe(t)}"></span></div>
          <p class="hinweis klein laeuft-text">${Math.round(p)} % · noch ${rest >= 60 ? Math.floor(rest / 60) + ' h ' + (rest % 60) + ' min' : rest + ' min'} (bis ${esc(t.ende)})</p></div>`;
      }).join('')}</section>`;
  };
  zeichnen();
  laufendTimer = setInterval(zeichnen, 30000);
}


// ═════════════════════════════ 0.9.8 Anwesenheit (Trainer:in / Obmann) ═════════════════════════════

const ANW_FARBEN = [['Teilgenommen', 'anw-teil'], ['Krank', 'anw-krank'], ['Abwesend (abgesagt)', 'anw-ab'], ['Abwesend – ohne Grund', 'anw-offen']]   // 0.9.46 (Basti 19.12.): keine Antwort zählt als abwesend;

function seiteAnwesenheit() {
  return '<div id="anwInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

function anwBalken(werte, gesamt) {
  if (!gesamt) return '<span class="hinweis klein">–</span>';
  const teile = werte.map((n, i) => (n ? `<span class="${ANW_FARBEN[i][1]}" style="width:${((n / gesamt) * 100).toFixed(1)}%" title="${ANW_FARBEN[i][0]}: ${n}"></span>` : '')).join('');
  return `<span class="anw-balken" role="img" aria-label="${werte.map((n, i) => ANW_FARBEN[i][0] + ' ' + n).join(', ')}">${teile}</span>`;
}

function anwKarte(titel, r, feld, gesamt, zuletzt, leer) {
  if (!gesamt) return `<section class="karte"><h2>${titel}</h2><p class="hinweis">${leer}</p></section>`;
  const summe = [0, 0, 0, 0];
  r.personen.forEach((p) => p[feld].forEach((n, i) => { summe[i] += n; }));
  const quote = Math.round((summe[0] / Math.max(1, summe.reduce((a, b) => a + b, 0))) * 100);
  const liste = r.personen.slice().sort((x, y) => (y[feld][0] - x[feld][0]) || x.name.localeCompare(y.name, 'de'));
  return `<section class="karte"><h2>${titel}</h2>
      <p class="hinweis klein">${gesamt} ${feld === 'tr' ? 'Trainings' : 'Turniere'} seit ${esc(kurzDatum(r.seit))}${feld === 'tr' ? ' (ohne Ferientrainings)' : ''}, zuletzt am ${esc(kurzDatum(zuletzt))} · ${summe[0] + summe[1] + summe[2] ? `Teilnahme gesamt ${quote} %` : 'noch keine Zu- oder Absage in der App, daher keine Quote'}</p>
      <ul class="anw-legende">${ANW_FARBEN.map((f, i) => `<li><span class="${f[1]}"></span>${f[0]} (${summe[i]})</li>`).join('')}</ul>
      <ul class="anw-liste">${liste.map((p) => `<li class="mit-kopf anw-zeile" data-anw-person="${esc(feld + ':' + p.name)}" tabindex="0" role="button" aria-expanded="false" aria-label="${esc(p.name)}: alle ${feld === 'tr' ? 'Trainings' : 'Turniere'} anzeigen">${mitgliedKopf(p.kopf, p.name.split(' ')[0])}<span class="anw-name"><span class="anw-pfeil" aria-hidden="true">▸</span> ${esc(p.name)}${p.ohneListe ? ' <span class="hinweis klein">(nicht in der Mitgliederliste)</span>' : ''}</span>
        ${anwBalken(p[feld], gesamt)}<span class="anw-zahl">${p[feld][0]}/${gesamt}</span><div class="anw-verlauf" hidden></div></li>`).join('')}</ul></section>`;
}

/** 0.9.40 (Basti 19.12.): Tipp auf die Leiste einer Person → alle Termine mit Antwort und Absagegrund. */
const ANW_SYMBOL = ['✓', '🤒', '✗', '–'];
function anwVerlauf(p, feld) {
  const liste = (p.verlauf || []).filter((v) => v.f === feld);
  if (!liste.length) return '<p class="hinweis klein">Keine Termine.</p>';
  const zahl = [`${p[feld][0]}× teilgenommen`, p[feld][1] ? `${p[feld][1]}× krank` : '', p[feld][2] ? `${p[feld][2]}× abgesagt` : '', p[feld][3] ? `${p[feld][3]}× ohne Grund` : ''].filter(Boolean).join(' · ');
  return `<p class="anw-v-summe">${zahl}</p><ul>${liste.map((v) => {
    const dt = new Date(v.d + 'T12:00:00');
    const text = v.a === 0 ? 'zugesagt' : v.a === 3 ? 'Abwesend – ohne Grund' : (v.g || (v.a === 1 ? 'Krank' : 'abgesagt, kein Grund angegeben'));
    return `<li class="${ANW_FARBEN[v.a][1]}-z"><span class="anw-v-datum">${WT[dt.getDay()]} ${dt.getDate()}.${dt.getMonth() + 1}.</span><span class="anw-v-name">${esc(v.n)}</span><span class="anw-v-a"><b>${ANW_SYMBOL[v.a]}</b> ${esc(text)}${v.s ? ' <span class="hinweis klein">(spät)</span>' : ''}</span></li>`;
  }).join('')}</ul>`;
}

/** 0.9.58: Verlauf aus der knappen Fassung des Servers (v = nur Antworten) – erst beim Aufklappen gebaut. */
function anwVerlaufVoll(p, termine) {
  if (p.verlauf || !p.v) return p;
  const mit = new Map(p.v.map((x) => [x[0], x]));
  const verlauf = termine.map((t, i) => { const x = mit.get(i) || [i, 3, '', 0]; return { d: t[1], b: t[2], f: t[0], n: t[3], a: x[1], g: x[2], s: !!x[3] }; }).slice(p.ab || 0);
  return Object.assign({}, p, { verlauf: verlauf.sort((x, y) => (y.d + y.b).localeCompare(x.d + x.b)) });
}


/**
 * 0.9.58 (Basti 22.12.: „Wechseln der Kader dauert extrem lang“): Der Server schickt alle Kader auf einmal, gewechselt wird ohne Anfrage.
 * Die Kaderknöpfe bleiben beim Auffrischen stehen (sonst geht ein Tipp verloren, der genau dann kommt). Ältere Server ohne „alle“
 * antworten je Kader – dann zeigt der Knopf sofort die Wahl, und die Auswertung folgt.
 */
function anwesenheitLaden(kader) {
  const nr = ++anwAnfrage;
  datenLaden('anwesenheit' + (kader ? '-' + kader : '-alle'), 'anwesenheit', kader ? { kader } : { alle: true }, (r, ausGeraet, fehler) => {
    const ziel = $('anwInhalt');
    if (!ziel || nr !== anwAnfrage) return;   // inzwischen anderer Kader gewählt
    if (!r) {
      if (kader && !/nochmals versuchen/.test(fehler || '')) { schreiben('usce.anwKader', ''); anwesenheitLaden(); return; }   // Kader nicht (mehr) sichtbar
      ziel.innerHTML = fehlerKarte(fehler); return;
    }
    anwZeichnen(ziel, r, ausGeraet, kader);
  });
}

function anwZeichnen(ziel, r, ausGeraet, gefragt) {
  if (bereichAktiv(benutzer) === 'mixed') r = Object.assign({}, r, { kaderListe: (r.kaderListe || []).filter((k) => nurMixed([k.name])) });   // 0.9.123
  let gewaehlt = lesen('usce.anwKader') || r.kader || '';
  if (bereichAktiv(benutzer) === 'mixed' && r.kaderListe.length && !r.kaderListe.some((k) => k.name === gewaehlt)) gewaehlt = r.kaderListe[0].name;
  const knoepfe = (r.kaderListe || []).map((k) => `<button type="button" class="chip" data-anw-kader="${esc(k.name)}">${esc(k.name)}${k.pflicht ? ' 📝' : ''}</button>`).join('') || '<span class="hinweis">Keine Kader mit Mitgliedern gefunden.</span>';
  if (!$('anwErgebnis')) ziel.innerHTML = `<section class="karte"><h2>Anwesenheit</h2><div class="chip-reihe" id="anwKader" role="group" aria-label="Kader wählen"></div>
      <p class="hinweis klein">Gezählt aus den Zu- und Absagen in der App: zugesagt = teilgenommen, abgesagt mit Grund „Krank“ = krank, keine Antwort = abwesend ohne Grund. Die Auswertung ist nach jedem Training sofort aktuell.<span id="anwPflicht" hidden> 📝 An-/Abmeldepflicht mit Begründung.</span></p></section><div id="anwErgebnis"></div>`;
  const leiste = $('anwKader'), feld = $('anwErgebnis');
  if (leiste.dataset.stand !== knoepfe) { leiste.dataset.stand = knoepfe; leiste.innerHTML = knoepfe; }
  const zeigen = (name) => {
    leiste.querySelectorAll('[data-anw-kader]').forEach((k) => { const an = k.dataset.anwKader === name; k.classList.toggle('aktiv', an); k.setAttribute('aria-pressed', String(an)); });
    const info = (r.kaderListe || []).find((k) => k.name === name), e = (r.alle || {})[name] || (r.kader && r.kader === name ? r : null);
    $('anwPflicht').hidden = !(info && info.pflicht);
    if (!name || !info) { feld.innerHTML = '<section class="karte"><p class="hinweis">Bitte einen Kader wählen.</p></section>'; return true; }
    if (!e) { feld.innerHTML = '<section class="karte"><p class="hinweis">Wird geladen …</p></section>'; return false; }
    const d = Object.assign({ seit: r.seit }, e), offen = feld.dataset.kader === name ? [...feld.querySelectorAll('.anw-zeile.offen')].map((z) => z.dataset.anwPerson) : [];
    feld.dataset.kader = name;
    feld.innerHTML = anwKarte('Trainings', d, 'tr', d.trainings, d.letztesTraining, 'Seit Saisonbeginn noch kein Training vorbei.')
      + anwKarte('Turniere', d, 'tu', d.turniere, d.letztesTurnier, 'Noch kein Turnier im Jahreskalender vorbei.') + `<section class="karte">${standZeile(r, ausGeraet)}</section>`;
    bilderLaden(feld);   // 0.9.34
    feld.querySelectorAll('[data-anw-person]').forEach((z) => {
      const klappen = () => {
        const v = z.querySelector('.anw-verlauf'), auf = v.hidden, [f, ...rest] = z.dataset.anwPerson.split(':');
        if (auf && !v.innerHTML) { const p = d.personen.find((x) => x.name === rest.join(':')); v.innerHTML = p ? anwVerlauf(anwVerlaufVoll(p, d.termine || []), f) : ''; }
        v.hidden = !auf; z.setAttribute('aria-expanded', String(auf)); z.classList.toggle('offen', auf);
      };
      const tipp = (e2) => {
        if (e2.target.closest('a, .anw-verlauf')) return;   // Kopf → Profil; im Verlauf scrollen/markieren erlaubt
        if (e2.type === 'keydown' && e2.key !== 'Enter' && e2.key !== ' ') return;
        e2.preventDefault(); klappen();
      };
      z.addEventListener('click', tipp); z.addEventListener('keydown', tipp);
      if (offen.includes(z.dataset.anwPerson)) klappen();   // beim stillen Auffrischen offen lassen
    });
    return true;
  };
  leiste.onclick = (e) => {
    const k = e.target.closest('[data-anw-kader]');
    if (!k) return;
    schreiben('usce.anwKader', k.dataset.anwKader);
    if (!zeigen(k.dataset.anwKader)) anwesenheitLaden(k.dataset.anwKader);
  };
  if (!zeigen(gewaehlt) && !r.alle && !ausGeraet && !gefragt && gewaehlt) anwesenheitLaden(gewaehlt);   // alter Server: nur die Kaderliste bekommen
}

// ═════════════════════════════ 0.9.8 Buffet-Schichtplan Heimspiele ═════════════════════════════

const HALLEN_NAMEN = { VSE: 'VS Eugendorf', MSE: 'MS Eugendorf', VSK: 'VS Kraiwiesen' };
let buffetDaten = null;

function seiteBuffet() {
  return '<div id="buffetInhalt"><section class="karte"><p class="hinweis">Wird geladen …</p></section></div>';
}

function buffetFormular(r, x) {
  x = x || { datum: '', anlass: '', halle: 'VSE', team: '', dienste: r.vorlage.dienste, bring: r.vorlage.bring, info: '' };
  return `<form id="formBuffet" class="formular" data-id="${esc(x.id || '')}">
      <h3>${x.id ? 'Heimspiel-Buffet ändern' : 'Neues Heimspiel-Buffet'}</h3>
      ${!x.id && (r.heimspiele || []).length ? `<label>Heimspiel aus der Turnierplanung <select name="heimspielWahl"><option value="">– wählen oder unten selbst ausfüllen –</option>${r.heimspiele.map((h, i) => `<option value="${i}" data-datum="${esc(h.datum)}" data-anlass="${esc(h.anlass)}" data-halle="${esc(h.halle)}">${esc(kurzDatum(h.datum))} · ${esc(h.anlass)}</option>`).join('')}</select></label>` : ''}
      <div class="feld-reihe"><label>Datum <input type="date" name="datum" required value="${esc(x.datum)}"></label>
        <label>Halle <select name="halle">${Object.keys(HALLEN_NAMEN).map((h) => `<option value="${h}"${h === x.halle ? ' selected' : ''}>${HALLEN_NAMEN[h]}</option>`).join('')}</select></label></div>
      <label>Anlass <input name="anlass" maxlength="80" placeholder="z. B. Turnier 3LLD" value="${esc(x.anlass)}"></label>
      <label>Team (macht das Buffet) <select name="team" required></select></label>
      <p class="hinweis klein" id="buffetTeamHinweis">Teams mit eigenem Turnier an diesem Tag sind ausgegraut.</p>
      <label>Dienste <textarea name="dienste" rows="8">${esc(x.dienste)}</textarea></label>
      <label>Bringliste <textarea name="bring" rows="3">${esc(x.bring)}</textarea></label>
      <p class="hinweis klein">Eine Zeile je Posten: „Anzahl x Name | Zeit“, z. B. „4x Hallenaufbau | 09:00–10:00“. Zeit kann fehlen.</p>
      <label>Info für Eltern <textarea name="info" rows="2" maxlength="400">${esc(x.info || '')}</textarea></label>
      <div class="knopf-reihe"><button type="submit" class="knopf knopf-klein">Speichern</button><button type="button" class="knopf knopf-leise knopf-klein" id="knopfBuffetAbbrechen">Abbrechen</button></div>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
}

function buffetTeamOptionen(f, r, gewaehlt) {
  const belegt = (r.turniere || {})[f.datum.value] || [];
  const istBelegt = (k) => belegt.some((t) => k === t || k.indexOf(t + ' ') === 0);
  f.team.innerHTML = '<option value="">– bitte wählen –</option>' + (r.kaderListe || []).map((k) => `<option value="${esc(k)}"${istBelegt(k) ? ' disabled' : ''}${k === gewaehlt ? ' selected' : ''}>${esc(k)}${istBelegt(k) ? ' (eigenes Turnier)' : ''}</option>`).join('');
}

function buffetPosten(x, p, i, r) {
  const plaetze = p.eintraege.map((e) => `<li class="bf-belegt${e.meins ? ' bf-meins' : ''}">${esc(e.name)}${e.notiz ? ` <span class="hinweis klein">(${esc(e.notiz)})</span>` : ''}${e.zufall ? ' <span class="hinweis klein" title="zufällig eingeteilt">🎲</span>' : ''}
      ${e.kannAustragen ? `<button type="button" class="bf-weg" data-bf-weg="${esc(x.id)}" data-posten="${esc(p.posten)}" data-name="${esc(e.name)}" aria-label="${esc(e.name)} austragen">✕</button>` : ''}</li>`);
  for (let k = 0; k < p.frei; k++) plaetze.push('<li class="bf-frei">frei</li>');
  const vorschlag = r.namen.length > 1 ? r.namen[1] : r.namen[0];
  const namen = [...new Set(r.namen.concat(x.kader || []))];
  return `<div class="bf-posten${p.art === 'bring' ? ' bf-bring' : ''}">
      <h4>${p.anzahl}× ${esc(p.name)}</h4>${p.zeit ? `<p class="bf-zeit">${esc(p.zeit)}</p>` : ''}
      <ul>${plaetze.join('')}</ul>
      ${x.kannEintragen && p.frei ? `<details class="bf-eintragen"><summary>Eintragen</summary>
        <form class="bf-form formular" data-id="${esc(x.id)}" data-posten="${esc(p.posten)}">
          <label>Name <input name="name" required maxlength="60" list="bfNamen-${esc(x.id)}-${i}" value="${esc(vorschlag || '')}"></label>
          <datalist id="bfNamen-${esc(x.id)}-${i}">${namen.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <label>${p.art === 'bring' ? 'Was genau?' : 'Notiz'} <input name="notiz" maxlength="60" placeholder="${p.art === 'bring' ? 'z. B. Nudelsalat, Cakepops' : 'optional'}"></label>
          <button type="submit" class="knopf knopf-klein">Eintragen</button><p class="meldung" role="status" aria-live="polite"></p></form></details>` : ''}
    </div>`;
}

function buffetKarte(x, r) {
  const dienste = x.posten.filter((p) => p.art === 'dienst'), bring = x.posten.filter((p) => p.art === 'bring');
  const frei = dienste.filter((p) => !/ersatz/i.test(p.name)).reduce((s, p) => s + p.frei, 0);
  return `<section class="karte buffet${x.vergangen ? ' buffet-alt' : ''}" id="buffet-${esc(x.id)}">
      <div class="bf-kopf"><div><h2>${esc(x.anlass || 'Heimspiel')}</h2><p>${esc(HALLEN_NAMEN[x.halle] || x.halle || '')} · Buffet: <strong>${esc(x.team)}</strong></p></div>
        <span class="bf-datum">${esc(datumText(x.datum))}</span></div>
      ${x.info ? `<p class="hinweis">${esc(x.info)}</p>` : ''}
      <p class="klein">${frei ? `Noch <strong>${frei}</strong> Dienstplätze frei.` : 'Alle Dienste sind besetzt. 🎉'}</p>
      <h3 class="bf-abschnitt">Dienste</h3><div class="bf-gitter">${dienste.map((p, i) => buffetPosten(x, p, i, r)).join('')}</div>
      ${bring.length ? `<h3 class="bf-abschnitt">Bringliste</h3><div class="bf-gitter">${bring.map((p, i) => buffetPosten(x, p, 100 + i, r)).join('')}</div>` : ''}
      ${r.orga && !x.vergangen ? `<div class="knopf-reihe bf-orga">
        <button type="button" class="knopf knopf-klein" data-bf-zufall="${esc(x.id)}">🎲 Freie Plätze zufällig aus ${esc(x.team)} befüllen</button>
        <button type="button" class="knopf knopf-leise knopf-klein" data-bf-bearbeiten="${esc(x.id)}">Bearbeiten</button>
        <button type="button" class="knopf knopf-leise knopf-klein" data-bf-loeschen="${esc(x.id)}">Löschen</button></div>` : ''}
      <p class="meldung bf-meldung" role="status" aria-live="polite"></p>
    </section>`;
}

function buffetLaden() {
  datenLaden('buffet', 'buffet', {}, (r, ausGeraet, fehler) => {
    const ziel = $('buffetInhalt');
    if (!ziel) return;
    if (!r) { ziel.innerHTML = fehlerKarte(fehler); return; }
    buffetDaten = r;
    const neu = () => { cacheVerwerfen('buffet', 'termine', 'termine-alle', 'termine-spieler'); setTimeout(buffetLaden, 400); };
    ziel.innerHTML = `${r.orga ? '<section class="karte"><h2>Buffet Heimspiele</h2><p class="hinweis klein">Team wählen, Dienste festlegen – die Kids des Teams sehen den Plan auf der Startseite und im Kalender und tragen sich selbst ein.</p><div id="buffetFormular"><button type="button" class="knopf knopf-klein" id="knopfBuffetNeu">+ Heimspiel-Buffet</button></div></section>' : ''}
      ${r.buffets.length ? r.buffets.map((x) => buffetKarte(x, r)).join('') : `<section class="karte"><h2>Buffet</h2><p class="hinweis">${r.orga ? 'Noch kein Buffet geplant.' : 'Für deine Kader ist gerade kein Buffet-Dienst geplant.'}</p></section>`}
      <section class="karte">${standZeile(r, ausGeraet)}</section>`;
    if (!ausGeraet && seitenZusatz && $('buffet-' + seitenZusatz)) $('buffet-' + seitenZusatz).scrollIntoView({ block: 'start' });
    if (ausGeraet) return;
    // Selbst eintragen / austragen
    ziel.querySelectorAll('form.bf-form').forEach((f) => f.addEventListener('submit', (e) => {
      e.preventDefault();
      schreibAnfrage(f, 'buffetSpeichern', { art: 'eintragen', id: f.dataset.id, posten: f.dataset.posten, name: f.name.value.trim(), notiz: f.notiz.value.trim() }, neu);
    }));
    ziel.querySelectorAll('[data-bf-weg]').forEach((k) => k.addEventListener('click', async () => {
      const m = k.closest('section').querySelector('.bf-meldung');
      k.disabled = true; m.textContent = 'Wird ausgetragen …'; m.classList.remove('fehler');
      const a = await api('buffetSpeichern', { token: lesen(SPEICHER.token), art: 'austragen', id: k.dataset.bfWeg, posten: k.dataset.posten, name: k.dataset.name });
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      m.textContent = a.text || ''; m.classList.toggle('fehler', !a.ok); k.disabled = false;
      if (a.ok) neu();
    }));
    if (!r.orga) return;
    ziel.querySelectorAll('[data-bf-zufall]').forEach((k) => k.addEventListener('click', async () => {
      const m = k.closest('section').querySelector('.bf-meldung');
      k.disabled = true; m.textContent = 'Wird eingeteilt …'; m.classList.remove('fehler');
      const a = await api('buffetSpeichern', { token: lesen(SPEICHER.token), art: 'zufall', id: k.dataset.bfZufall }, 60000);
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      m.textContent = a.text || ''; m.classList.toggle('fehler', !a.ok); k.disabled = false;
      if (a.ok) neu();
    }));
    ziel.querySelectorAll('[data-bf-loeschen]').forEach((k) => k.addEventListener('click', async () => {
      const x = r.buffets.find((y) => y.id === k.dataset.bfLoeschen);
      if (!x || !window.confirm(`Buffet „${x.anlass || 'Heimspiel'}“ am ${datumText(x.datum)} mit allen Einträgen löschen?`)) return;
      const m = k.closest('section').querySelector('.bf-meldung');
      k.disabled = true;
      const a = await api('buffetLoeschen', { token: lesen(SPEICHER.token), id: x.id });
      if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
      m.textContent = a.text || ''; m.classList.toggle('fehler', !a.ok); k.disabled = false;
      if (a.ok) neu();
    }));
    const oeffnen = (x) => {
      $('buffetFormular').innerHTML = buffetFormular(r, x);
      const f = $('formBuffet');
      buffetTeamOptionen(f, r, x && x.team);
      f.datum.addEventListener('change', () => buffetTeamOptionen(f, r, f.team.value));
      $('knopfBuffetAbbrechen').addEventListener('click', () => buffetLaden());
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        schreibAnfrage(f, 'buffetSpeichern', { id: f.dataset.id || undefined, datum: f.datum.value, halle: f.halle.value, anlass: f.anlass.value.trim(), team: f.team.value,
          dienste: f.dienste.value, bring: f.bring.value, info: f.info.value.trim() }, neu, 60000);
      });
      f.scrollIntoView({ block: 'start' });
    };
    $('knopfBuffetNeu').addEventListener('click', () => oeffnen(null));
    // 0.9.47: vom Heimspiel aus geöffnet → Formular mit Datum, Anlass und Halle vorbefüllt
    const neuFuer = /^neu-(\d{4}-\d{2}-\d{2})$/.exec(seitenZusatz || '');
    if (neuFuer) {
      seitenZusatz = ''; history.replaceState(null, '', '#buffet');
      const h = (r.heimspiele || []).find((y) => y.datum === neuFuer[1]) || { datum: neuFuer[1], anlass: '', halle: 'VSE' };
      oeffnen({ id: '', datum: h.datum, anlass: h.anlass, halle: h.halle || 'VSE', team: '', dienste: r.vorlage.dienste, bring: r.vorlage.bring, info: '' });
      $('formBuffet').team.focus({ preventScroll: true });
    }
    ziel.querySelectorAll('[data-bf-bearbeiten]').forEach((k) => k.addEventListener('click', () => oeffnen(r.buffets.find((y) => y.id === k.dataset.bfBearbeiten))));
  });
}

// ── 0.9.8: eigener QR-Zugang je Kind einlösen ──

async function kindQrEinloesen(code) {
  $('ansichtApp').hidden = true; $('ansichtLeiste').hidden = true; document.body.classList.remove('mit-ansicht'); $('navi').hidden = true; $('ansichtLogin').hidden = true;
  const v = $('ansichtEinladung');
  v.hidden = false;
  if (lesen(SPEICHER.token)) {
    v.innerHTML = `<h2>QR-Zugang</h2><p>Auf diesem Gerät ist schon jemand angemeldet. Der QR-Code ist für das Handy des Kindes gedacht.</p>
      <button type="button" class="knopf knopf-leise" id="knopfKindZurueck">Zur App</button>`;
    $('knopfKindZurueck').addEventListener('click', () => { history.replaceState(null, '', location.pathname); v.hidden = true; starten(); });
    return;
  }
  v.innerHTML = '<h2>Willkommen!</h2><p class="hinweis">Du wirst angemeldet …</p>';
  const r = await api('kindEinloesen', { code, geraet: geraetName() });
  if (!r.ok) { v.innerHTML = `<h2>QR-Zugang</h2><p class="meldung fehler">${esc(r.text || 'Das hat nicht geklappt.')}</p>`; return; }
  schreiben(SPEICHER.token, r.token);
  schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
  schreiben('usce.ansicht', 'spieler');
  history.replaceState(null, '', location.pathname + '#start');
  v.hidden = true;
  appZeigen(r.benutzer);
}


// ── 0.9.14: Trainingsregeln (Haupttrainer:in): Mindestteilnehmer Pflicht, Maximum optional, Anmeldefrist, Spätmeldungen ──

function regelnKarte() {
  return `<section class="karte"><details id="regelnDetails"><summary>Trainingsregeln: Mindestteilnehmer, Anmeldefrist, Ampel</summary>
      <div id="regelnInhalt"><p class="hinweis">Wird geladen …</p></div></details></section>`;
}

function regelText(g) {
  return g ? `mind. ${g.min}${g.max ? ' · höchstens ' + g.max : ''} · Frist ${g.frist} h · ${g.spaet} Spätmeldungen/Semester${g.auto === false ? ' · keine automatische Absage' : ''}` : 'noch nicht festgelegt';
}

async function regelnLaden() {
  const ziel = $('regelnInhalt');
  if (!ziel) return;
  const r = await api('trainingsRegeln', { token: lesen(SPEICHER.token) });
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Konnte nicht geladen werden.')}</p>`; return; }
  if (!r.trainings.length) { ziel.innerHTML = '<p class="hinweis">Du bist bei keinem kommenden Training als Haupttrainer:in eingetragen.</p>'; return; }
  ziel.innerHTML = `<p class="hinweis klein">Sind 1 Stunde vor Beginn weniger als das Minimum angemeldet, fällt das Training automatisch aus (Push an alle Zusagen und an dich). Nach der Anmeldefrist zählt eine Zusage als Spätmeldung; sind die Spätmeldungen eines Semesters aufgebraucht, ist danach keine Zusage mehr möglich.</p>
    <ul class="liste regel-liste">${r.trainings.map((x) => `<li><div><strong>${esc(x.training)}</strong><br><span class="hinweis klein">${esc(x.kader.join(', '))}${r.darfAlle && x.haupt.length ? ' · ' + esc(x.haupt.join(', ')) : ''}</span><br><span class="klein${x.regel ? '' : ' warn-text'}">${esc(regelText(x.regel))}</span></div>
      <button type="button" class="knopf knopf-klein knopf-leise" data-regel="${esc(x.training)}">${x.regel ? 'Ändern' : 'Festlegen'}</button></li>`).join('')}</ul>`;
  ziel.querySelectorAll('[data-regel]').forEach((k) => k.addEventListener('click', () => {
    const x = r.trainings.find((y) => y.training === k.dataset.regel);
    regelDialog([x], r.standard, false, regelnLaden);
  }));
}

async function regelPflichtPruefen() {
  if (regelGeprueft || !benutzer || !hatRolle(benutzer, 'trainer')) return;
  regelGeprueft = true;
  const r = await api('trainingsRegeln', { token: lesen(SPEICHER.token) });
  if (!r.ok) return;
  zusageStandard = r.haupttrainer ? { m: r.zusageStandard || '' } : null; standardMenue();   // 0.9.67
  const frage = !!zusageStandard && !zusageStandard.m;
  if (!(r.offen || []).length && !frage) return;
  regelDialog((r.trainings || []).filter((x) => (r.offen || []).indexOf(x.training) >= 0), r.standard, true, () => { if ($('regelnInhalt')) regelnLaden(); }, frage);
}

// ── 0.9.67 (Basti 23.12.): „Zusagen“ oder „Absagen“ – was gilt, wenn ein Mitglied nicht antwortet ──

const STANDARD_TEXT = {
  offen: 'Dein Kader muss aktiv <strong>zusagen</strong>. Wer nicht antwortet, bleibt uneingetragen.',
  zu: 'Dein Kader muss aktiv <strong>absagen</strong>. Wer nicht antwortet, gilt als zugesagt.',
  '': 'Noch nicht gewählt: Wer nicht antwortet, steht in keiner Liste.'
};

/** Schalter im Menü ☰, nur für Haupttrainer:innen. */
function standardMenue() {
  const ziel = $('menueStandard');
  if (!ziel) return;
  ziel.hidden = !benutzer || !hatRolle(benutzer, 'trainer') || !zusageStandard;
  if (ziel.hidden) return;
  const m = zusageStandard.m;
  ziel.querySelectorAll('[data-standard]').forEach((k) => { k.classList.toggle('an', k.dataset.standard === m); k.setAttribute('aria-checked', String(k.dataset.standard === m)); });
  $('standardSchalter').dataset.m = m;
  $('standardText').innerHTML = STANDARD_TEXT[m];
}

async function standardSpeichern(m) {
  const vorher = zusageStandard, meldung = $('standardMeldung');
  if (!vorher || vorher.m === m || vorher.laeuft) return;
  zusageStandard = { m, laeuft: true }; standardMenue();   // sofort umlegen, bei einem Fehler zurück
  meldung.classList.remove('fehler'); meldung.textContent = 'Wird gespeichert …';
  const r = await api('zusageStandard', { token: lesen(SPEICHER.token), m }, 60000);
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  zusageStandard = r.ok ? { m } : vorher; standardMenue();
  meldung.textContent = r.ok ? 'Gespeichert. Gilt für alle kommenden Termine.' : r.text || 'Das hat nicht geklappt.'; meldung.classList.toggle('fehler', !r.ok);
  if (r.ok) standardGeaendert();
}
document.querySelectorAll('#menueStandard [data-standard]').forEach((k) => k.addEventListener('click', () => standardSpeichern(k.dataset.standard)));
$('standardSchalter').addEventListener('click', () => { if (zusageStandard) standardSpeichern(zusageStandard.m === 'zu' ? 'offen' : 'zu'); });

/** Neue Wahl gilt: Termine frisch holen, auch wenn sie gerade offen sind. */
function standardGeaendert() {
  cacheVerwerfen('termine', 'termine-alle', 'termine-spieler');
  if ($('termineInhalt')) termineStill();
}

/**
 * 0.9.34 (Basti 18.12.): Ersteinrichtung für Trainer:innen – oben die freiwilligen Punkte (Sprache, Profilbild/Spitzname,
 * Benachrichtigungen, Kalender-Abo der eigenen Trainings), darunter je Training die Pflichtangaben.
 */
function trainerEinrichtungHtml() {
  const sprache = lesen('usce.sprache') === 'en' ? 'English' : 'Deutsch';
  const push = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  const punkt = (ok, titel, text, knopf) => `<li class="te-punkt${ok ? ' te-ok' : ''}"><span class="te-haken" aria-hidden="true">${ok ? '✓' : '○'}</span>
      <div><strong>${titel}</strong><span class="hinweis klein">${text}</span></div>${knopf || ''}</li>`;
  return `<ul class="te-liste">
      ${punkt(true, 'Sprache', 'Eingestellt: ' + sprache + '. Ändern im Menü ☰ → Sprache.')}
      ${punkt(false, 'Profilbild &amp; Spitzname', 'Damit dich deine Spieler:innen in Terminen erkennen.', `<a class="pb-knopf pb-knopf-umriss te-knopf" href="#profil" data-te-zu>${ikon('person')}<span>Zum Profil</span></a>`)}
      ${punkt(push, 'Benachrichtigungen', push ? 'Eingeschaltet.' : 'Damit du Absagen sofort erfährst.', push ? '' : `<button type="button" class="pb-knopf pb-knopf-umriss te-knopf" data-te-menue="menuePush">${ikon('glocke')}<span>Einschalten</span></button>`)}
      ${punkt(false, 'Kalender-Abo', 'Deine Trainings automatisch im Handy-Kalender (kostenlos).', `<button type="button" class="pb-knopf pb-knopf-umriss te-knopf" data-te-menue="menueKalender">${ikon('kalender')}<span>Abo einrichten</span></button>`)}
    </ul>
    <p class="hinweis klein">Diese vier Punkte sind freiwillig – du kannst sie jederzeit später erledigen.</p>`;
}

/** Dialog: Regeln für ein oder mehrere Trainings. pflicht = beim ersten Öffnen nach dem Update, nicht wegklickbar. */
function regelDialog(liste, standard, pflicht, fertig, frage) {
  const d = document.createElement('dialog');
  d.className = 'qr-dialog regel-dialog';
  const feld = (x, i) => {
    const g = x.regel || {};
    return `<form class="regel-form" data-training="${esc(x.training)}">
      <h3>${esc(x.training)}</h3><p class="hinweis klein">${esc(x.kader.join(', '))}</p>
      <div class="regel-gitter">
        <label>Mindestteilnehmer <span class="pflicht">*</span><input type="number" name="min" min="1" max="60" inputmode="numeric" required value="${g.min || ''}"></label>
        <label>Maximum <span class="hinweis klein">(optional)</span><input type="number" name="max" min="1" max="99" inputmode="numeric" value="${g.max || ''}"></label>
        <label>Anmeldefrist (Stunden vorher)<input type="number" name="frist" min="0" max="168" inputmode="numeric" value="${g.frist != null ? g.frist : standard.frist}"></label>
        <label>Spätmeldungen je Semester<input type="number" name="spaet" min="0" max="20" inputmode="numeric" value="${g.spaet != null ? g.spaet : standard.spaet}"></label>
      </div>
      <fieldset class="regel-grund"><legend>Absage nur mit Begründung? <span class="pflicht">*</span></legend>
        <label class="auswahl"><input type="radio" name="grund" value="ja"${g.grund === true ? ' checked' : ''} required> Ja – wer absagt, muss einen Grund angeben</label>
        <label class="auswahl"><input type="radio" name="grund" value="nein"${g.grund === false ? ' checked' : ''}> Nein – Absage ohne Begründung ist ok</label>
        ${typeof g.grund !== 'boolean' && x.vorschlagGrund ? '<p class="hinweis klein">Bisher galt hier die Vereinsregel „Absage mit Begründung“ – du entscheidest jetzt selbst.</p>' : ''}</fieldset>
      <label class="auswahl"><input type="checkbox" name="erinnerung"${g.erinnerung === false ? '' : ' checked'}> Mitglieder ohne Antwort erinnern (auf der Startseite und als Nachricht am Nachmittag vor der Anmeldefrist)</label>
      <label class="auswahl"><input type="checkbox" name="auto"${g.auto === false ? '' : ' checked'}> Training automatisch absagen, wenn 1 h vorher das Minimum fehlt</label>
      <button type="submit" class="knopf knopf-klein">Speichern</button>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
  };
  const nurFrage = frage && !liste.length;
  const frageHtml = !frage ? '' : `<form class="regel-form standard-form">
      <h3>${nurFrage ? 'Muss dein Kader zusagen oder absagen?' : 'Zusagen oder absagen?'}</h3>
      <p class="hinweis klein">Gilt für alle kommenden Termine, bei denen du Haupttrainer:in bist, auch für neue. Antworten, die schon da sind, bleiben.</p>
      <label class="standard-wahl"><input type="radio" name="m" value="offen" required><span><strong>Zusagen</strong><span class="hinweis klein">Alle bleiben uneingetragen, bis sie selbst zu- oder absagen.</span></span></label>
      <label class="standard-wahl"><input type="radio" name="m" value="zu"><span><strong>Absagen</strong><span class="hinweis klein">Alle gelten als zugesagt, bis sie auf „Nicht dabei“ tippen.</span></span></label>
      <button type="submit" class="knopf knopf-klein">Speichern</button>
      <p class="hinweis klein">Umschalten geht jederzeit im Menü ☰.</p>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
  d.innerHTML = nurFrage ? `<h2>Neu für Haupttrainer:innen</h2>${frageHtml}` : `<h2>${pflicht ? 'Einrichtung für Trainer:innen' : 'Trainingsregeln'}</h2>
    ${pflicht ? `${trainerEinrichtungHtml()}
      <h3 class="tag">Deine Trainings</h3>
      <p class="hinweis">Für jedes Training, das du als Haupttrainer:in leitest: <strong>Mindestteilnehmerzahl</strong> und ob eine <strong>Absage begründet</strong> werden muss. Maximum, Anmeldefrist und Spätmeldungen kannst du anpassen (Standard 24 h und 3 je Semester). Später änderbar unter Termine → Trainingsregeln.</p>` : ''}
    ${frageHtml}${liste.map(feld).join('')}
    ${pflicht ? '' : '<button type="button" class="knopf knopf-klein knopf-leise zu">Schließen</button>'}`;
  let offen = liste.length + (frage ? 1 : 0);
  if (frage) d.querySelector('.standard-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target, m = f.m.value;
    schreibAnfrage(f, 'zusageStandard', { m }, () => {
      zusageStandard = { m }; standardMenue(); standardGeaendert();
      if (!f.dataset.fertig) { f.dataset.fertig = '1'; offen--; }
      f.classList.add('erledigt');
      if (offen <= 0) setTimeout(() => d.close(), 900);
    });
  });
  d.querySelectorAll('form.regel-form:not(.standard-form)').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const gr = f.querySelector('input[name=grund]:checked');
    if (!gr) { const m = f.querySelector('.meldung'); m.textContent = 'Bitte wählen, ob eine Absage begründet werden muss.'; m.classList.add('fehler'); return; }
    schreibAnfrage(f, 'trainingsRegelSpeichern', { training: f.dataset.training, min: f.min.value, max: f.max.value, frist: f.frist.value, spaet: f.spaet.value, auto: f.auto.checked,
      grund: gr.value === 'ja', erinnerung: f.erinnerung.checked }, () => {
      cacheVerwerfen('termine', 'termine-alle', 'termine-spieler');
      if (!f.dataset.fertig) { f.dataset.fertig = '1'; offen--; }
      f.classList.add('erledigt');
      if (offen <= 0) setTimeout(() => d.close(), pflicht ? 900 : 600);
    });
  }));
  if (pflicht) d.addEventListener('cancel', (e) => e.preventDefault());
  const zu = d.querySelector('.zu');
  if (zu) zu.addEventListener('click', () => d.close());
  // Freiwillige Punkte: Menü an der richtigen Stelle öffnen; der Dialog kommt beim nächsten Öffnen der App wieder, solange Pflichtangaben fehlen
  d.querySelectorAll('[data-te-menue]').forEach((k) => k.addEventListener('click', () => {
    regelGeprueft = false; d.close();
    if ($('menueKnopf') && $('menue') && $('menue').hidden) $('menueKnopf').click();
    const det = $(k.dataset.teMenue); if (det) { det.open = true; det.scrollIntoView({ block: 'center' }); }
  }));
  d.querySelectorAll('[data-te-zu]').forEach((k) => k.addEventListener('click', () => { regelGeprueft = false; d.close(); }));
  d.addEventListener('close', () => { d.remove(); if (fertig) fertig(); });
  document.body.appendChild(d);
  d.showModal();
}


// ── 0.9.15: Profilbild + Spitzname; runde Köpfe in der Zu-/Absage-Liste ──

const bildSpeicher = {};   // Schlüssel → data-URL ('' = kein Bild), nur im Speicher dieser Sitzung

/** 0.9.34: Mitglied als Kopf (Profilbild, darunter Spitz-/Vorname) – mit App-Zugang antippbar (→ Profil, „‹ Zurück“ kommt hierher zurück). */
/** 0.9.107 (Basti 26.12.): Warum der Kopf grau ist. ohneMail kommt vom Server (Trainer:innen sehen die E-Mail selbst nicht), fehlt es, bleibt der Satz allgemein. */
function ohneZugangHtml(m, obmann, mitQr) {
  const ohneMail = obmann ? !m.email : m.ohneMail;
  const grund = ohneMail === false ? 'Der Zugang ist abgeschaltet oder noch nicht angelegt.'
    : (ohneMail ? 'In der Mitgliederliste fehlt die E-Mail-Adresse.' : 'Meist fehlt in der Mitgliederliste die E-Mail-Adresse.')
      + (obmann ? ' Sobald sie eingetragen ist, legt die App den Zugang innerhalb etwa einer Stunde an.' : ' Der Obmann kann sie nachtragen.');
  return `<p class="hinweis klein ohne-zugang"><strong>Noch kein App-Zugang.</strong> ${grund}${mitQr ? ' Alternativ geht der eigene QR-Zugang unten.' : ''}</p>`;
}

function mitgliedKopf(kopf, vorname) {
  if (kopf && kopf.k) return kopfHtml({ k: kopf.k, n: kopf.n || vorname });
  const n = String(vorname || '?').trim();
  return `<figure class="pkopf pkopf-ohne" title="Noch ohne App-Zugang"><span class="ava">${esc(n.charAt(0).toUpperCase())}</span><figcaption>${esc(n.split(' ')[0])}</figcaption></figure>`;
}

function kopfHtml(p) {
  const init = esc((p.n || '?').trim().charAt(0).toUpperCase());
  return `<a class="pkopf-link" href="#person/${esc(p.k)}" aria-label="Profil von ${esc(p.n)}"><figure class="pkopf${p.a === 'ab' ? ' pkopf-ab' : ''}"><span class="ava" data-pk="${esc(p.k)}">${bildSpeicher[p.k] ? `<img src="${esc(bildSpeicher[p.k])}" alt="">` : init}</span><figcaption>${esc(p.n)}</figcaption></figure></a>`;
}

// ── 0.9.74 (Basti 23.12.): Anrufen und „Zu Kontakten hinzufügen“ ──

function telNummer(nr) {
  const t = String(nr || '').replace(/\(0\)/g, '').replace(/[^+\d]/g, '');
  return t.length >= 5 ? t : '';
}

/** Runder Anruf-Knopf neben einer Telefonnummer. */
function telKnopf(nr, name) {
  const t = telNummer(nr);
  if (!t) return '';
  return `<a class="pb-knopf tel-knopf" href="tel:${esc(t)}" aria-label="${esc(name || '')} anrufen" title="Anrufen">${ikon('telefon', 20)}</a>`;
}

function kontaktKnopf() {
  return `<button type="button" class="pb-knopf pb-knopf-umriss kontakt-knopf">${ikon('kontakt', 18)}<span>Zu Kontakten hinzufügen</span></button>`;
}

/** Visitenkarte (vCard 3.0, von iPhone und Android gelesen). Bewusst nur Name, Verein, Telefon, E-Mail – ohne Adresse und Geburtsdatum. */
function visitenkarte(p) {
  const t = (x) => String(x || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1').trim();
  const zeilen = ['BEGIN:VCARD', 'VERSION:3.0', `N:${t(p.nachname)};${t(p.vorname)};;;`, `FN:${t([p.vorname, p.nachname].filter(Boolean).join(' '))}`, 'ORG:USC Eugendorf Volleyball'];
  if (telNummer(p.mobil)) zeilen.push('TEL;TYPE=CELL:' + telNummer(p.mobil));
  if (p.email) zeilen.push('EMAIL;TYPE=INTERNET:' + t(p.email));
  return zeilen.concat('END:VCARD', '').join('\r\n');
}

/**
 * Kontakt ans Handy geben. Android und Computer: als Datei, die sich in den Kontakten öffnet.
 * iPhone: Eine Web-App darf das Formular „Neuer Kontakt“ nicht selbst öffnen. Der kürzeste Weg ist der ausgefüllte Kontakt mit „Neuen Kontakt erstellen“;
 * er kommt nur, wenn eine echte Adresse mit text/vcard ohne Dateinamen geöffnet wird. Die liefert der Service Worker aus dem Gerät.
 * 0.9.76 (Basti 23.12.): ohne Zwischenfenster, ein Tipp genügt; die Hilfe steht danach unter dem Knopf.
 */
const KONTAKT_SPEICHER = 'usce-kontakt';
function istIphone() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }

async function kontaktSpeichern(p, knopf) {
  const inhalt = visitenkarte(p), voll = [p.vorname, p.nachname].filter(Boolean).join(' ');
  const alsDatei = () => dateiSpeichern((voll.replace(/[\\/:*?"<>|]/g, '') || 'Kontakt') + '.vcf', inhalt, 'text/vcard;charset=utf-8', true);
  if (!istIphone()) { alsDatei(); kurzMeldung('Kontakt gespeichert. Öffne die Datei, um ihn anzulegen.'); return; }
  kontaktHilfe(knopf, inhalt);
  try {
    if (!navigator.serviceWorker.controller) throw new Error('kein Service Worker');
    await (await caches.open(KONTAKT_SPEICHER)).put('./kontakt.vcf', new Response(inhalt, { headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': 'inline' } }));
    setTimeout(() => caches.delete(KONTAKT_SPEICHER), 60000);
    location.href = './kontakt.vcf';
  } catch (x) { alsDatei(); }
}

/** Hilfe unter dem Knopf, in der installierten App mit dem Ausweichweg über Safari. */
function kontaktHilfe(knopf, inhalt) {
  document.querySelectorAll('.kontakt-hilfe').forEach((x) => x.remove());
  const h = document.createElement('div'), installiert = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  h.className = 'kontakt-hilfe';
  h.innerHTML = `<p class="hinweis klein">Im Kontakt ganz unten auf <strong>„Neuen Kontakt erstellen“</strong> tippen, dann speichern.</p>
    ${installiert ? `<button type="button" class="pb-knopf pb-knopf-umriss kontakt-safari">${ikon('oeffnen', 18)}<span>Nichts aufgegangen? In Safari öffnen</span></button>` : ''}`;
  // Die Daten stehen hinter dem #, gehen also an keinen Server; kontakt.html löscht sie gleich aus der Adresse.
  const s = h.querySelector('.kontakt-safari');
  if (s) s.addEventListener('click', () => { location.href = new URL('kontakt.html', location.href).href.replace(/^http/, 'x-safari-http') + '#' + encodeURIComponent(inhalt); });
  knopf.after(h);
}

function kontaktBinden(ziel, person) {
  const k = ziel && ziel.querySelector('.kontakt-knopf');
  if (k) k.addEventListener('click', () => kontaktSpeichern(person(), k));
}

// ── 0.9.18: Profil einer Person (Tipp auf einen Kopf im Termin) – „‹ Zurück“ führt dorthin, woher man kam ──

function seitePerson() {
  return `<section class="karte person-karte"><div class="td-oben"><button type="button" class="knopf knopf-leise knopf-klein td-zurueck" data-zurueck>‹ Zurück</button></div>
      <div id="personInhalt"><p class="hinweis">Wird geladen …</p></div></section>`;
}

async function personLaden() {
  const k = seitenZusatz, seite = $('seite').dataset.seite;
  const ziel = $('personInhalt');
  if (!ziel) return;
  if (!/^[0-9a-f]{24}$/.test(k)) { ziel.innerHTML = '<p class="meldung fehler">Unbekannte Person.</p>'; return; }
  const r = await api('person', { token: lesen(SPEICHER.token), k });
  if ($('seite').dataset.seite !== seite || seitenZusatz !== k || !$('personInhalt')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = `<p class="meldung fehler">${esc(r.text || 'Das hat nicht geklappt.')}</p>`; return; }
  const zeile = (t, w, html) => (w ? `<div class="karte-zeile"><span>${t}</span><span>${html ? w : esc(w)}</span></div>` : '');
  const voll = [r.vorname, r.nachname].filter(Boolean).join(' ');
  const tel = r.mobil ? `<span class="tel-wert">${esc(r.mobil)}${telKnopf(r.mobil, r.vorname || r.anzeige)}</span>` : '';   // 0.9.74: Anruf-Knopf
  ziel.innerHTML = `<div class="person-kopf"><span class="ava ava-gross" data-pk="${esc(r.k)}">${esc((r.anzeige || '?').charAt(0).toUpperCase())}</span>
      <div><h2>${esc(r.anzeige || r.vorname || '')}</h2>${voll && voll !== r.anzeige ? `<p class="leise">${esc(voll)}</p>` : ''}
        ${r.trainer ? '<span class="marke marke-klein">Trainer:in</span>' : ''}</div></div>
    ${(r.social || []).length ? `<div class="social-reihe">${r.social.map(socialLink).join('')}</div>` : ''}
    ${(r.kader || []).length ? `<div class="person-kader">${r.kader.map((x) => `<span class="marke">${esc(x)}</span>`).join(' ')}</div>` : ''}
    <div class="person-daten">${zeile('Geburtsdatum', r.geburtsdatum)}${zeile('Telefon', tel, true)}
      ${zeile('E-Mail', r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : '', true)}${zeile('Adresse', r.adresse)}${zeile('Mitglieds-ID', r.id)}${zeile('Status', r.status)}</div>
    ${r.mobil || r.email ? `<div class="person-knoepfe">${kontaktKnopf()}</div>` : ''}
    ${r.hinweis ? `<p class="hinweis klein">${esc(r.hinweis)}</p>` : ''}
    ${r.ich && SEITEN.profil.sichtbar(benutzer) ? '<p><a href="#profil">Das bist du – zum eigenen Profil</a></p>' : ''}`;
  kontaktBinden(ziel, () => r);
  bilderLaden(ziel);
}

// ── 0.9.104 (Basti 25.12.): alle aus dem Kader, die noch nicht geantwortet haben – von dort zu „Zusagen“ oder „Absagen“ ziehen ──

/** Feld „Noch keine Antwort“ zeigen? Nicht, wenn ohne eigene Antwort automatisch zugesagt gilt (dann stehen alle oben) oder der Server die Liste nicht kennt. */
const poolZeigen = (t) => t.standard !== 'zu' && !!letzteTermine && Array.isArray(letzteTermine.r.pool);
/** t.pool enthält nur Nummern, die Personen { k, n } stehen einmal in der Antwort. */
const poolKoepfe = (t) => (t.pool || []).map((i) => letzteTermine.r.pool[i]).filter(Boolean).sort((a, b) => a.n.localeCompare(b.n, 'de'));

/** Antwort sofort in den geladenen Termin eintragen; antwort: 'zu' | 'ab' | 'offen'. Namen und Gründe kommen danach frisch vom Server. */
function antwortSetzen(t, p, antwort) {
  const z = t.zusagen = t.zusagen || { zu: [], ab: [], koepfe: [] }, pool = letzteTermine.r.pool || [];
  z.koepfe = z.koepfe.filter((x) => x.k !== p.k);
  t.pool = (t.pool || []).filter((i) => !pool[i] || pool[i].k !== p.k);
  if (antwort === 'offen') {
    let i = pool.findIndex((x) => x.k === p.k);
    if (i < 0) i = pool.push({ k: p.k, n: p.n }) - 1;
    t.pool.push(i);
  } else z.koepfe.push({ k: p.k, n: p.n, a: antwort });
  delete z.abText;
}

function koepfeZeilen(z, umtragen, pool) {
  const zu = z.koepfe.filter((p) => p.a === 'zu'), ab = z.koepfe.filter((p) => p.a === 'ab');
  const zeile = (zone, icon, titel, liste, mehr) => `<div class="td-zeile td-koepfe" data-zone="${zone}"><span class="td-icon" aria-hidden="true">${icon}</span><div><strong>${titel}</strong>
      ${liste.length ? `<div class="koepfe">${liste.map(kopfHtml).join('')}</div>` : '<span>–</span>'}${mehr || ''}</div></div>`;
  return `${zeile('zu', '👥', `${zu.length} Zusagen`, zu)}
    ${ab.length || umtragen ? zeile('ab', '🚫', `${ab.length} Absagen`, ab, z.abText && z.abText.length ? `<span class="hinweis klein">${z.abText.map(esc).join(', ')}</span>` : '') : ''}
    ${pool ? zeile('offen', '⏳', `${pool.length} ohne Antwort`, pool) : ''}
    ${umtragen ? `<p class="hinweis klein um-hinweis">${pool ? 'Eintragen: Bild gedrückt halten und zu „Zusagen“ oder „Absagen“ ziehen, zurück genauso.' : 'Umtragen: Bild gedrückt halten und auf „Absagen“ bzw. „Zusagen“ ziehen.'}</p><p class="meldung um-meldung" role="status" aria-live="polite"></p>` : ''}`;
}

/**
 * 0.9.47 (Basti 21.12.): Trainer:in bzw. Obmann zieht eine Person zwischen Zusagen, Absagen und (0.9.104) „ohne Antwort“. Am Handy erst gedrückt
 * halten (damit normales Scrollen bleibt), mit der Maus direkt ziehen. Gedrückt halten und ohne Ziehen loslassen öffnet dieselbe Frage.
 */
function umtragenBinden(ziel, t, fertig) {
  const zonen = [...ziel.querySelectorAll('.td-koepfe[data-zone]')];
  if (zonen.length < 2) return;
  koepfeZiehen(zonen, zonen.flatMap((zone) => [...zone.querySelectorAll('.pkopf-link')].map((el) => ({ el, von: zone.dataset.zone }))),
    (el, z, von) => umtragenFragen(t, el.querySelector('[data-pk]').dataset.pk, z ? z.dataset.zone : { zu: 'ab', ab: 'zu' }[von] || '', fertig));
}

/** Köpfe zwischen Ablagezonen ziehen. griffe = [{ el, von }], von auch als Funktion; ablegen(el, zone | null, von) – null = gehalten, aber nicht gezogen. */
function koepfeZiehen(zonen, griffe, ablegen) {
  let zug = null, zuletzt = 0, letztes = null;
  // 0.9.104: sichtbarer Bereich zwischen Kopfzeile und Fußleiste
  const rahmen = () => { const n = $('navi') && $('navi').getBoundingClientRect(); return { oben: kopfUnten(), unten: n && n.height && n.top > window.innerHeight / 2 ? n.top : window.innerHeight }; };
  // Finger auf Kopfzeile oder Fußleiste: es zählt das Feld, das dort gerade am Rand liegt
  const zoneBei = (x, yRoh) => { const b = rahmen(), y = Math.max(b.oben + 12, Math.min(b.unten - 12, yRoh)); return zonen.find((z) => { const r = z.getBoundingClientRect(); return x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 6 && y <= r.bottom + 6; }); };
  const haltTouch = (e) => { if (zug && zug.an) e.preventDefault(); };
  const setzen = () => {
    zug.geist.style.transform = `translate(${zug.x - zug.dx}px, ${zug.y - zug.dy}px) scale(1.12)`;
    const z = zoneBei(zug.x, zug.y); zug.ziel = z && z.dataset.zone !== zug.von ? z : null;
    zonen.forEach((q) => q.classList.toggle('um-ziel', q === zug.ziel));
  };
  // Am oberen/unteren Rand mitscrollen, falls die andere Liste nicht im Bild ist
  const rollen = () => {
    if (!zug || !zug.an) return;
    // 0.9.104: Rand ab Kopfzeile bzw. Fußleiste gerechnet, und nur solange dort noch ein Feld verdeckt ist
    const b = rahmen();
    const v = zug.y < b.oben + 22 && zonen[0].getBoundingClientRect().top < b.oben + 8 ? -9 : zug.y > b.unten - 22 && zonen[zonen.length - 1].getBoundingClientRect().bottom > b.unten - 8 ? 9 : 0;
    if (v) { window.scrollBy(0, v); setzen(); }
    zug.bild = requestAnimationFrame(rollen);
  };
  const an = () => {
    if (!zug || zug.an) return;
    clearTimeout(zug.uhr);
    const r = zug.el.getBoundingClientRect();
    zug.an = true; zug.dx = zug.x0 - r.left; zug.dy = zug.y0 - r.top;
    zug.geist = zug.el.cloneNode(true); zug.geist.classList.add('um-geist'); zug.geist.removeAttribute('href'); zug.geist.setAttribute('aria-hidden', 'true');
    zug.geist.style.width = r.width + 'px';
    document.body.appendChild(zug.geist); zug.el.classList.add('um-quelle'); document.body.classList.add('um-zieht');
    if (window.getSelection) window.getSelection().removeAllRanges();
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) { /* egal */ } }
    setzen(); rollen();
  };
  const bewegen = (e) => {
    if (!zug || e.pointerId !== zug.id) return;
    zug.x = e.clientX; zug.y = e.clientY;
    const weg = Math.hypot(zug.x - zug.x0, zug.y - zug.y0);
    if (zug.an) { if (weg > 12) zug.bewegt = true; setzen(); return; }
    if (weg > 8) { if (zug.maus) { zug.bewegt = true; an(); } else ende(true); }   // am Handy: bewegt, bevor gehalten = Scrollen
  };
  const ende = (abbruch) => {
    if (!zug) return;
    const z = zug; zug = null;
    clearTimeout(z.uhr); cancelAnimationFrame(z.bild);
    ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => window.removeEventListener(n, n === 'pointermove' ? bewegen : n === 'pointerup' ? hoch : aus));
    document.removeEventListener('touchmove', haltTouch);
    if (!z.an) return;
    zuletzt = Date.now(); letztes = z.el;
    z.geist.remove(); z.el.classList.remove('um-quelle'); document.body.classList.remove('um-zieht'); zonen.forEach((q) => q.classList.remove('um-ziel'));
    if (!abbruch && (z.ziel || !z.bewegt)) ablegen(z.el, z.ziel, z.von);
  };
  const hoch = () => ende(false), aus = () => ende(true);
  griffe.forEach(({ el, von }) => {
    el.draggable = false; el.classList.add('um-kopf');
    el.addEventListener('pointerdown', (e) => {
      if (zug || (e.pointerType === 'mouse' && e.button !== 0)) return;
      letztes = null;   // neue Berührung = echter Tipp, nicht mehr der Klick vom Loslassen
      zug = { el, id: e.pointerId, von: typeof von === 'function' ? von() : von, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, maus: e.pointerType === 'mouse' };
      zug.uhr = setTimeout(an, 320);
      window.addEventListener('pointermove', bewegen); window.addEventListener('pointerup', hoch); window.addEventListener('pointercancel', aus);
      document.addEventListener('touchmove', haltTouch, { passive: false });
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('click', (e) => { if (el === letztes && Date.now() - zuletzt < 600) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  });
}

/** Rückfrage beim Umtragen: bei „Absagen“ mit Grund. Ohne antwort (Bild nur gehalten, noch keine Antwort) wird zuerst gefragt, wohin. */
function umtragenFragen(t, k, antwort, fertig) {
  const p = ((t.zusagen && t.zusagen.koepfe) || []).concat(poolKoepfe(t)).find((x) => x.k === k);
  if (!p) return;
  const d = document.createElement('dialog');
  d.className = 'kz-dialog um-dialog'; d.setAttribute('aria-label', 'Antwort umtragen');
  const knopf = (icon, text, mehr, umriss) => `<button class="pb-knopf${umriss ? ' pb-knopf-umriss' : ''}" ${mehr}>${icon ? ikon(icon, 16) : ''}<span>${text}</span></button>`;
  const abbrechen = knopf('', 'Abbrechen', 'type="button" data-zu', true);
  d.innerHTML = !antwort ? `<form class="formular"><h2>${esc(p.n)} eintragen</h2>
      <div class="knopf-reihe">${knopf('', 'Zusagen', 'type="button" data-wohin="zu"')}${knopf('', 'Absagen', 'type="button" data-wohin="ab"')}${abbrechen}</div></form>`
    : `<form class="formular"><h2>${antwort === 'offen' ? `Antwort von ${esc(p.n)} entfernen?` : `${esc(p.n)} auf „${antwort === 'ab' ? 'Absagen' : 'Zusagen'}“ setzen?`}</h2>
      ${antwort === 'ab' ? `<label>Grund<select name="grund"><option value="">ohne Angabe</option>${Object.keys(ABSAGE_GRUENDE).map((g) => `<option value="${g}">${ABSAGE_GRUENDE[g]}</option>`).join('')}</select></label>` : ''}
      <p class="hinweis klein">${esc(p.n)} bekommt eine Nachricht. Die Änderung wird mit deinem Namen protokolliert.</p>
      <div class="knopf-reihe">${knopf('haken', antwort === 'offen' ? 'Entfernen' : p.a ? 'Umtragen' : 'Eintragen', 'type="submit"')}${abbrechen}</div>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
  document.body.appendChild(d);
  const zu = () => { if (d.open) d.close(); d.remove(); };
  d.addEventListener('cancel', () => d.remove());
  d.querySelector('[data-zu]').addEventListener('click', zu);
  d.querySelectorAll('[data-wohin]').forEach((w) => w.addEventListener('click', () => { zu(); umtragenFragen(t, k, w.dataset.wohin, fertig); }));
  const f = d.querySelector('form');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!antwort) return;
    const grund = f.grund ? f.grund.value : '';
    zu(); fertig(p, antwort, grund);   // 0.9.55: Bild wechselt sofort, gespeichert wird dahinter
  });
  d.showModal();
}

async function bilderLaden(ziel) {
  const offen = Array.from(new Set(Array.from(ziel.querySelectorAll('.ava[data-pk]')).map((x) => x.dataset.pk))).filter((k) => !(k in bildSpeicher));
  for (let i = 0; i < offen.length; i += 40) {   // 0.9.34: lange Listen (Trikot, Mitglieder) in Paketen zu 40
    const teil = offen.slice(i, i + 40);
    const r = await api('bilder', { token: lesen(SPEICHER.token), keys: teil });
    if (!r.ok) return;
    teil.forEach((k) => { bildSpeicher[k] = (r.bilder || {})[k] || ''; });
  }
  ziel.querySelectorAll('.ava[data-pk]').forEach((x) => {
    const u = bildSpeicher[x.dataset.pk];
    if (u && !x.querySelector('img')) x.innerHTML = `<img src="${esc(u)}" alt="">`;
  });
}

// ── 0.9.47 (Basti 21.12.): Social Media – ein Link genügt, die App erkennt die Plattform und zeigt nur Symbol und Namen ──
const SOCIAL_IKON = {
  Instagram: '<rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.4" cy="6.6" r=".7" fill="currentColor"/>',
  TikTok: '<path d="M14 3v12.2a4 4 0 1 1-4-4M14 3c.3 3 2.2 4.8 5 5"/>',
  Facebook: '<path d="M17.5 2.5H15a4.5 4.5 0 0 0-4.5 4.5v3H7.5v4h3v7.5h4V14h3l1-4h-4V7a1 1 0 0 1 1-1h3Z"/>',
  YouTube: '<rect x="2" y="5" width="20" height="14" rx="4.5"/><path d="m10 9 5 3-5 3Z" fill="currentColor"/>',
  X: '<path d="M4 4l16 16M20 4 4 20"/>',
  andere: '<path d="M10 13.5a4.5 4.5 0 0 0 6.4.5l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5"/><path d="M14 10.5a4.5 4.5 0 0 0-6.4-.5l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5"/>'
};
function socialBild(p) {
  return `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${SOCIAL_IKON[p] || SOCIAL_IKON.andere}</svg>`;
}
/** Kontoname aus dem Link (0.9.66, Basti 23.12.): „@name“, bei Facebook und LinkedIn ohne @. Leer, wenn der Link keinen Namen enthält. */
function socialName(x) {
  let t;
  try { t = decodeURIComponent(new URL(x.url).pathname).split('/').filter(Boolean); } catch (e) { return ''; }
  if (/^https:\/\/(vm\.|fb\.me|youtu\.be)/.test(x.url) || !t.length) return '';
  const mitAt = ['Instagram', 'TikTok', 'YouTube', 'Snapchat', 'X', 'Threads', 'Twitch'].includes(x.p);
  let n = t[0];
  if (x.p === 'Snapchat') n = t[0] === 'add' ? t[1] : t[0][0] === '@' ? t[0] : '';
  else if (x.p === 'LinkedIn') n = t[0] === 'in' ? t[1] : '';
  else if (x.p === 'YouTube') n = t[0] === 'c' || t[0] === 'user' ? t[1] : t[0][0] === '@' ? t[0] : '';
  else if (x.p === 'TikTok' || x.p === 'Threads') n = t[0][0] === '@' ? t[0] : '';
  else if (x.p === 'Instagram' && t[0] === 'stories') n = t[1];
  else if (/^(p|reel|reels|tv|explore|share|s|profile\.php|people|groups|pages|watch|i|videos|events)$/i.test(t[0])) n = '';
  n = (n || '').replace(/^@/, '');
  return n ? (mitAt ? '@' : '') + n : '';
}
function socialLink(x) {
  if (!/^https:\/\//.test(x.url || '')) return '';
  const name = socialName(x), logo = x.p === 'Instagram' ? `<span class="social-insta">${socialBild(x.p)}</span>` : socialBild(x.p);
  return `<a class="pb-knopf pb-knopf-umriss social-knopf" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(x.p + (name ? ' ' + name : ''))}">${logo}<span class="social-name">${esc(name || x.p)}</span></a>`;
}

function socialKarte(liste) {
  const k = $('socialKarte');
  if (!k) return;
  k.innerHTML = `<h2>Social Media</h2>
      ${liste.length ? `<ul class="social-liste">${liste.map((x, i) => `<li>${socialLink(x)}<button type="button" class="knopf-mini" data-social-weg="${i}" aria-label="${esc(x.p + ' ' + socialName(x))} entfernen">Entfernen</button></li>`).join('')}</ul>` : ''}
      <form class="formular social-form"><label>Link zum Profil<input name="link" type="text" inputmode="url" autocomplete="off" maxlength="300" placeholder="Link hier einfügen"></label>
        <button type="submit" class="pb-knopf">${socialBild('andere')}<span>Hinzufügen</span></button><p class="meldung" role="status" aria-live="polite"></p></form>
      <p class="hinweis klein">Freiwillig. Instagram, TikTok, Facebook, YouTube, Snapchat, X, Threads, Twitch oder LinkedIn. Andere Mitglieder sehen es nur, wenn du unten bei „Wer sieht mich?“ auch andere Mitglieder erlaubst.</p>`;
  const f = k.querySelector('form');
  const senden = async (links) => {
    const r = await schreibAnfrage(f, 'social', { links });
    if (!r.ok) return;
    socialKarte(r.social || []);
    const m = $('socialKarte').querySelector('.meldung'); m.textContent = r.text || 'Gespeichert.';
  };
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    let l = f.link.value.trim();
    if (!l) { f.querySelector('.meldung').textContent = 'Bitte zuerst den Link einfügen.'; return; }
    if (!/^https?:/i.test(l)) l = 'https://' + l;
    senden(liste.map((x) => x.url).concat([l]));
  });
  k.querySelectorAll('[data-social-weg]').forEach((b) => b.addEventListener('click', () => senden(liste.filter((x, i) => i !== Number(b.dataset.socialWeg)).map((x) => x.url))));
}

// 0.9.74 (Basti 23.12.): Zustimmung bleibt gespeichert, der Hinweis lässt sich einklappen (am Gerät gemerkt; ohne Zustimmung immer offen)
function pbInfoStand(ja) { return ja ? '✓ zugestimmt' : 'Zustimmung fehlt'; }
function pbInfoOffen(r) { return !(r.bildZustimmung || r.bild) || lesen('usce.pb.info') === 'offen'; }

function profilBildKarte(r) {
  if (!r.personKey && r.personKey !== '') return '';
  return `<section class="karte" id="profilBildKarte"><h2>Profilbild &amp; Spitzname</h2>
      <div class="pb-reihe">
        <label class="pb-ava" title="${r.bild ? 'Foto ändern' : 'Foto hochladen'}">
          <span class="ava ava-gross">${r.bild ? `<img src="${esc(r.bild)}" alt="Dein Profilbild">` : esc((r.spitzname || r.vorname || '?').charAt(0).toUpperCase())}</span>
          <svg class="pb-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47"></circle></svg>
          <span class="pb-kamera" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 8h3l1.6-2.2A1.5 1.5 0 0 1 9.8 5h4.4a1.5 1.5 0 0 1 1.2.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></span>
          <input type="file" accept="image/*" id="pbDatei" class="nur-vorlesen" aria-label="${r.bild ? 'Foto ändern' : 'Foto hochladen'}"></label>
        <div class="pb-knoepfe">
          ${r.bild ? '<button type="button" class="pb-knopf pb-knopf-leise" id="pbEntfernen"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 7h14M10 11v6m4-6v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Entfernen</span></button>' : ''}
        </div></div>
      <div class="pb-fortschritt" id="pbFortschritt" hidden role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Upload-Fortschritt">
        <div class="pb-fs-kopf"><span id="pbFsText">Wird vorbereitet …</span><strong id="pbFsProzent">0 %</strong></div>
        <div class="pb-fs-bahn"><div class="pb-fs-balken" id="pbFsBalken"></div></div>
      </div>
      <details class="pb-info" id="pbInfo"${pbInfoOffen(r) ? ' open' : ''}><summary><span>Sichtbarkeit</span><small id="pbInfoStand">${pbInfoStand(r.bildZustimmung || r.bild)}</small>${ikon('pfeil', 18)}</summary>
        <label class="auswahl"><input type="checkbox" id="pbZustimmung"${r.bildZustimmung || r.bild ? ' checked' : ''}> Das Bild darf in der App für angemeldete Vereinsmitglieder sichtbar sein (bei Kindern: Zustimmung eines Elternteils).</label>
        <div class="pb-frage" id="pbFrage" hidden><p>Ohne Zustimmung wird dein Bild entfernt.</p><div class="knopf-reihe"><button type="button" class="pb-knopf pb-knopf-umriss" id="pbFrageNein">Abbrechen</button><button type="button" class="pb-knopf" id="pbFrageJa">Bild entfernen</button></div></div>
        <p class="hinweis klein">Das Bild wird verkleinert im Vereins-Drive gespeichert, nicht öffentlich. Es erscheint rund in den Zu- und Absagen.</p></details>
      <form id="pbSpitzForm" class="pb-spitz"><label>Spitzname <span class="hinweis klein">(statt Vorname in den Listen)</span><input name="spitzname" maxlength="20" value="${esc(r.spitzname || '')}" placeholder="${esc(r.vorname || '')}"></label>
        <button type="submit" class="knopf knopf-klein">Speichern</button><p class="meldung" role="status" aria-live="polite"></p></form>
      <p class="meldung" id="pbMeldung" role="status" aria-live="polite"></p></section>`;
}

/**
 * 0.9.74 (Basti 23.12.): Foto vor dem Hochladen im runden Rahmen zoomen und verschieben – ein Finger verschiebt, zwei Finger oder der Regler zoomen,
 * am Computer Maus und Mausrad. Ergebnis: Quadrat mit 256 px als JPEG; null = abgebrochen; Fehler = Bild nicht lesbar. Der Rahmen bleibt immer ganz gefüllt.
 */
function bildZuschneiden(datei) {
  return new Promise((ok, fehler) => {
    const img = new Image(), url = URL.createObjectURL(datei), ZOOM = 4;
    img.onerror = () => { URL.revokeObjectURL(url); fehler(new Error('Bild nicht lesbar')); };
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) { img.onerror(); return; }
      const d = document.createElement('dialog');
      d.className = 'zu-dialog'; d.setAttribute('aria-label', 'Foto anpassen');
      d.innerHTML = `<h2>Foto anpassen</h2><p class="hinweis klein">Mit dem Finger verschieben, mit zwei Fingern oder dem Regler zoomen.</p>
        <div class="zu-feld" tabindex="0" role="img" aria-label="Bildausschnitt, mit den Pfeiltasten verschieben"><span class="zu-kreis" aria-hidden="true"></span></div>
        <label class="zu-zoom"><span class="nur-vorlesen">Zoom</span><span aria-hidden="true">−</span><input type="range" min="1" max="${ZOOM}" step="0.01" value="1"><span aria-hidden="true">+</span></label>
        <div class="zu-knoepfe"><button type="button" class="pb-knopf pb-knopf-umriss" data-zu="nein">Abbrechen</button><button type="button" class="pb-knopf" data-zu="ja">${ikon('haken', 18)}<span>Übernehmen</span></button></div>`;
      const feld = d.querySelector('.zu-feld'), regler = d.querySelector('input'), finger = new Map();
      img.alt = ''; img.draggable = false; feld.prepend(img);
      document.body.appendChild(d); d.showModal();
      const b = img.naturalWidth, h = img.naturalHeight, kurz = Math.min(b, h);
      let zoom = 1, mx = b / 2, my = h / 2, ergebnis = null;   // mx/my = Bildpunkt in der Mitte des Rahmens
      const seite = () => feld.clientWidth || 280, faktor = () => seite() * zoom / kurz;   // Bildschirm-px je Bild-px
      const malen = () => {
        const halb = kurz / zoom / 2, f = faktor();
        mx = Math.min(b - halb, Math.max(halb, mx)); my = Math.min(h - halb, Math.max(halb, my));
        img.style.width = b * f + 'px'; img.style.height = h * f + 'px';
        img.style.transform = `translate(${seite() / 2 - mx * f}px, ${seite() / 2 - my * f}px)`;
        regler.value = zoom;
      };
      // Zoomen um einen Punkt im Rahmen (Abstand zur Mitte in Bildschirm-px): der Bildpunkt darunter bleibt liegen
      const zoomen = (neu, x, y) => {
        const f = faktor(), px = mx + x / f, py = my + y / f;
        zoom = Math.min(ZOOM, Math.max(1, neu));
        mx = px - x / faktor(); my = py - y / faktor(); malen();
      };
      const lage = () => {
        const l = [...finger.values()], r = feld.getBoundingClientRect(), x = l.reduce((s, p) => s + p.x, 0) / l.length, y = l.reduce((s, p) => s + p.y, 0) / l.length;
        return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2, weite: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0 };
      };
      feld.addEventListener('pointerdown', (e) => {
        if (finger.size > 1) return;
        finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { feld.setPointerCapture(e.pointerId); } catch (x) { /* Finger schon weg */ }
      });
      feld.addEventListener('pointermove', (e) => {
        if (!finger.has(e.pointerId)) return;
        const vor = lage(); finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); const nach = lage();
        mx -= (nach.x - vor.x) / faktor(); my -= (nach.y - vor.y) / faktor();
        if (vor.weite > 10 && nach.weite) zoomen(zoom * nach.weite / vor.weite, nach.x, nach.y); else malen();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => feld.addEventListener(n, (e) => finger.delete(e.pointerId)));
      feld.addEventListener('wheel', (e) => {
        e.preventDefault(); const r = feld.getBoundingClientRect();
        zoomen(zoom * Math.exp(-e.deltaY / 400), e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      }, { passive: false });
      feld.addEventListener('keydown', (e) => {
        const w = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!w) return;
        e.preventDefault(); mx += w[0] * 12 / faktor(); my += w[1] * 12 / faktor(); malen();
      });
      regler.addEventListener('input', () => zoomen(Number(regler.value), 0, 0));
      window.addEventListener('resize', malen);
      d.querySelector('[data-zu=nein]').addEventListener('click', () => d.close());
      d.querySelector('[data-zu=ja]').addEventListener('click', () => {
        const c = document.createElement('canvas'), k = kurz / zoom;
        c.width = c.height = 256;
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high'; x.drawImage(img, mx - k / 2, my - k / 2, k, k, 0, 0, 256, 256);
        ergebnis = c.toDataURL('image/jpeg', 0.82); d.close();
      });
      d.addEventListener('close', () => { window.removeEventListener('resize', malen); URL.revokeObjectURL(url); d.remove(); ok(ergebnis); });
      malen();
    };
    img.src = url;
  });
}

/** 0.9.32: moderner Fortschrittsbalken (Profilfoto) – Balken + Ring um das Bild, Prozent und Status. */
function uploadFortschritt() {
  const box = $('pbFortschritt'), balken = $('pbFsBalken'), text = $('pbFsText'), proz = $('pbFsProzent'), karte = $('profilBildKarte');
  let wert = 0, timer = null;
  box.hidden = false; box.classList.remove('ok', 'fehler'); karte.classList.add('pb-laedt');
  const setze = (p, t) => {
    wert = Math.max(wert, Math.min(100, p));
    balken.style.width = wert + '%'; karte.style.setProperty('--pb-wert', wert);
    proz.textContent = Math.round(wert) + ' %'; box.setAttribute('aria-valuenow', String(Math.round(wert)));
    if (t) text.textContent = t;
  };
  return {
    setze,
    schaetzen(von, bis, ms) {
      const start = performance.now();
      clearInterval(timer);
      timer = setInterval(() => { const x = (performance.now() - start) / ms; setze(von + (bis - von) * (1 - Math.exp(-3 * x)), x > 1.2 ? 'Wird gespeichert …' : ''); }, 80);
    },
    fertig(ok) {
      clearInterval(timer);
      if (ok) setze(100, 'Fertig ✓');
      box.classList.add(ok ? 'ok' : 'fehler'); karte.classList.remove('pb-laedt');
      if (!ok) text.textContent = 'Nicht gespeichert';
      setTimeout(() => { box.hidden = true; karte.style.removeProperty('--pb-wert'); }, ok ? 1200 : 2500);
    }
  };
}

function profilBildBinden(r) {
  const m = $('pbMeldung');
  if (!m) return;
  const zeig = (t, f) => { m.textContent = t; m.classList.toggle('fehler', !!f); };
  // 0.9.74: Haken wird sofort gespeichert. Mit Bild wird vor dem Zurückziehen gefragt, weil das Bild dann verschwindet.
  const haken = $('pbZustimmung'), frage = $('pbFrage');
  $('pbInfo').querySelector('summary').addEventListener('click', () => schreiben('usce.pb.info', $('pbInfo').open ? 'zu' : 'offen'));
  const zustimmen = async (wert) => {
    haken.disabled = true; zeig('Wird gespeichert …');
    const a = await api('bildZustimmung', { token: lesen(SPEICHER.token), wert });
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    haken.disabled = false; haken.checked = a.ok ? wert : !wert;
    if ($('pbInfoStand')) $('pbInfoStand').textContent = pbInfoStand(haken.checked);
    zeig(a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'), !a.ok);
    if (a.ok && !wert && r.bild) { Object.keys(bildSpeicher).forEach((k) => delete bildSpeicher[k]); setTimeout(seiteZeichnen, 1100); }
  };
  haken.addEventListener('change', () => {
    if (!haken.checked && r.bild) { haken.checked = true; frage.hidden = false; return; }
    zustimmen(haken.checked);
  });
  $('pbFrageNein').addEventListener('click', () => { frage.hidden = true; });
  $('pbFrageJa').addEventListener('click', () => { frage.hidden = true; zustimmen(false); });
  $('pbDatei').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!$('pbZustimmung').checked) { $('pbInfo').open = true; zeig('Bitte zuerst die Zustimmung anhaken.', true); e.target.value = ''; return; }
    zeig('');
    let bild;
    try { bild = await bildZuschneiden(f); } catch (x) { zeig('Dieses Bild kann nicht gelesen werden.', true); return; } finally { e.target.value = ''; }
    if (!bild || !$('pbFortschritt')) return;   // abgebrochen
    const fs = uploadFortschritt();
    fs.setze(18, 'Wird hochgeladen …');
    // Der Server meldet keinen echten Upload-Fortschritt (Apps Script, keine Vorabanfrage möglich) → Schätzung nach Bildgröße,
    // die bei 92 % wartet, bis die Antwort da ist.
    fs.schaetzen(18, 92, 2500 + bild.length / 40);
    const a = await api('profilBild', { token: lesen(SPEICHER.token), bild, zustimmung: true }, 60000);
    if (!a.ok) { fs.fertig(false); zeig(a.text || 'Nicht gespeichert.', true); return; }
    fs.fertig(true);
    Object.keys(bildSpeicher).forEach((k) => delete bildSpeicher[k]);
    zeig(a.text);
    setTimeout(seiteZeichnen, 1100);
  });
  if ($('pbEntfernen')) $('pbEntfernen').addEventListener('click', async () => {
    const a = await api('profilBild', { token: lesen(SPEICHER.token), entfernen: true });
    zeig(a.text || '', !a.ok);
    if (a.ok) { Object.keys(bildSpeicher).forEach((k) => delete bildSpeicher[k]); setTimeout(seiteZeichnen, 800); }
  });
  $('pbSpitzForm').addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(e.target, 'spitzname', { spitzname: e.target.spitzname.value.trim() }, () => cacheVerwerfen('termine', 'termine-alle', 'termine-spieler'));
  });
}


// ── 0.9.16: Turnierplanung (Spieltage), Events, Live-Bibliothek, Fahrgemeinschaft + Chat je Termin ──

document.addEventListener('change', (e) => {
  const w = e.target.closest && e.target.closest('select[name=heimspielWahl]');
  if (!w || !w.value) return;
  const o = w.selectedOptions[0], f = w.form;
  f.datum.value = o.dataset.datum; f.anlass.value = o.dataset.anlass; f.halle.value = o.dataset.halle;
  f.datum.dispatchEvent(new Event('change', { bubbles: true })); f.datum.dispatchEvent(new Event('input', { bubbles: true }));
});

const MONATE_LANG = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

function liveKnoepfe(st, darf) {
  return st.kader.map((k) => {
    const u = (st.live || {})[k];
    return `${u ? `<a class="knopf knopf-klein live-knopf" href="${esc(u)}" target="_blank" rel="noopener">🔴 Live ${st.kader.length > 1 ? esc(k) : ''}</a>` : ''}
      ${darf ? `<form class="live-form" data-datum="${esc(st.datum)}" data-kader="${esc(k)}"><label>YouTube-Link${st.kader.length > 1 ? ' ' + esc(k) : ''}<input type="url" name="url" value="${esc(u || '')}" placeholder="https://youtube.com/live/…"></label>
        <button type="submit" class="knopf knopf-klein knopf-leise">Speichern</button><p class="meldung" role="status"></p></form>` : ''}`;
  }).join('');
}

/** 0.9.47 (Basti 19.12.): Buffetdienst direkt am Heimspiel – eingeteiltes Team bzw. Knopf zum Einteilen (Obmann/Buffet-Orga). */
function buffetAmSpieltag(x, orga, heute) {
  const da = (x.buffet || []).filter((b) => b.team), darf = SEITEN.buffet.sichtbar(benutzer);
  if (da.length) return `<p class="st-buffet">🥨 Buffet: ${da.map((b) => (darf ? `<a href="#buffet/${encodeURIComponent(b.id)}">${esc(b.team)}</a>` : esc(b.team))).join(', ')}</p>`;
  return orga && darf && x.datum >= heute ? `<p class="st-buffet"><a class="pb-knopf pb-knopf-umriss" href="#buffet/neu-${esc(x.datum)}">🥨 <span>Buffetdienst einteilen</span></a></p>` : '';
}

async function spieltageLaden() {
  const ziel = $('stInhalt');
  if (istFan(benutzer)) { fanKalenderLaden(); return; }   // 0.9.63
  const r = await api('spieltage', { token: lesen(SPEICHER.token) });
  if (!$('stInhalt')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || 'Nicht geladen.'); return; }
  const heute = isoVon(new Date()), monate = {};
  r.spieltage.forEach((st) => { const m = st.datum.slice(0, 7); (monate[m] = monate[m] || []).push(st); });
  // 0.9.34: Heute-Linie zwischen dem letzten vergangenen und dem nächsten Spieltag
  const naechster = r.spieltage.find((st) => st.datum >= heute);
  const heuteLinie = `<li class="st-heute-linie" id="stHeute"><span>${esc(/^heute/i.test(datumText(heute)) ? datumText(heute) : 'Heute · ' + datumText(heute))}</span></li>`;
  const eintrag = (st) => `${naechster === st ? heuteLinie : ''}<li class="st-eintrag${st.heim ? ' st-heim' : ''}${st.datum < heute ? ' st-vorbei' : ''}">
      <div class="st-datum"><strong>${esc(st.datum.slice(8, 10))}.</strong><span>${esc(['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(st.datum + 'T12:00').getDay()])}</span></div>
      <div class="st-text"><span><strong>${st.heim ? '🏠 ' : ''}${esc(st.kader.join(', '))}</strong>${st.gegner ? ` gegen ${esc(st.gegner)}` : ''}${st.bezeichnung && !(st.gegner && /^spieltag$/i.test(st.bezeichnung)) ? ` · ${esc(st.bezeichnung)}` : ''}</span>
        <span class="hinweis klein">${st.ort ? '📍 ' + esc(st.ort) : 'Ort fehlt'}${st.beginn ? ' · ' + esc(st.beginn) : ''}${st.treffpunkt ? ' · Treffpunkt ' + esc(st.treffpunkt) : ''}${st.quelle === 'jk' ? ' · Jahreskalender' : st.von ? ' · ' + esc(st.von) : ''}</span>
      </div>
      ${st.app && r.auswahl ? `<button type="button" class="knopf knopf-klein knopf-leise" data-st="${r.spieltage.indexOf(st)}">Ändern</button>` : '<span></span>'}
      <div class="st-live">${liveKnoepfe(st, st.darfLive && st.datum >= heute.slice(0, 8) + '01')}${st.heim ? buffetAmSpieltag(st, r.buffetOrga, heute) : ''}</div></li>`;
  const ohneNaechsten = r.spieltage.length && !naechster;
  ziel.innerHTML = `<section class="karte"><div class="st-kopf"><h2>Spieltage</h2>${r.spieltage.length ? '<button type="button" class="heute-knopf" data-heute aria-label="Zu heute springen">Heute</button>' : ''}</div>
      <p class="hinweis klein">Alle Spieltage aller Kader – aus dem Jahreskalender und aus der App. 🏠 = Heimspiel (VS/MS Eugendorf).</p>
      ${r.darfEintragen && r.auswahl ? `<button type="button" class="pb-knopf mx-plus" id="stNeu">${ikon('plus', 20)} Spieltag</button>` : ''}
      ${Object.keys(monate).length ? Object.keys(monate).map((m) => `<h3 class="tag" id="st-${m}">${MONATE_LANG[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}</h3><ul class="st-liste">${monate[m].map(eintrag).join('')}</ul>`).join('') : '<p class="hinweis">Noch keine Spieltage.</p>'}
      ${ohneNaechsten ? `<ul class="st-liste">${heuteLinie}</ul>` : ''}
    </section>`;
  ziel.querySelectorAll('[data-heute]').forEach((k) => k.addEventListener('click', () => { if ($('stHeute')) $('stHeute').scrollIntoView({ block: 'center', behavior: 'smooth' }); }));
  // 0.9.120: dasselbe Formular wie „+ Termin“ → „Spieltag“ (ferien.js)
  const formular = (x) => spieltagDialog(x, r.auswahl, '', () => { if ($('stInhalt')) spieltageLaden(); });
  if ($('stNeu')) $('stNeu').addEventListener('click', () => formular(null));
  ziel.querySelectorAll('[data-st]').forEach((k) => k.addEventListener('click', () => formular(r.spieltage[Number(k.dataset.st)].app)));
  liveFormenBinden(ziel, spieltageLaden);
  if ($('stHeute')) requestAnimationFrame(() => { if ($('stHeute')) $('stHeute').scrollIntoView({ block: 'center' }); });   // Reiter kann inzwischen gewechselt sein
}

function liveFormenBinden(ziel, danach) {
  ziel.querySelectorAll('form.live-form').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'livestream', { datum: f.dataset.datum, kader: f.dataset.kader, url: f.url.value.trim() }, () => setTimeout(danach, 900));
  }));
}

async function eventsLaden(art) {
  const ziel = $('evInhalt');
  const r = istFan(benutzer) ? await fanDaten(art) : await api('events', { token: lesen(SPEICHER.token) });
  if (!$('evInhalt')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || 'Nicht geladen.'); return; }
  if (art === 'live') {
    const lv = r.live || []; const kommend = lv.filter((x) => x.datum >= r.heute).reverse(), vorbei = lv.filter((x) => x.datum < r.heute);
    const z = (x) => `<li><div><strong>${esc(x.kader)}</strong>${x.bezeichnung ? ' · ' + esc(x.bezeichnung) : ''}<span class="hinweis klein">${esc(datumText(x.datum))}${x.ort ? ' · ' + esc(x.ort) : ''}</span></div>
      <a class="knopf knopf-klein live-knopf" href="${esc(x.url)}" target="_blank" rel="noopener">${x.datum < r.heute ? '▶ Ansehen' : '🔴 Live'}</a></li>`;
    ziel.innerHTML = `<section class="karte"><h2>🔴 Live</h2><p class="hinweis klein">Livestreams unserer Spiele auf YouTube.${istFan(benutzer) ? '' : ' Den Link tragen Obmann oder Haupttrainer:in beim Spieltag ein.'}</p>
        ${kommend.length ? `<h3>Demnächst</h3><ul class="liste live-liste">${kommend.map(z).join('')}</ul>` : '<p class="hinweis">Gerade ist kein Livestream angekündigt.</p>'}</section>
      <section class="karte"><h2>Bibliothek</h2>${vorbei.length ? `<ul class="liste live-liste">${vorbei.map(z).join('')}</ul>` : '<p class="hinweis">Noch keine vergangenen Übertragungen.</p>'}</section>`;
    fanFilterZeigen(ziel, () => eventsLaden('live'));   // 0.9.49
    return;
  }
  const ev = (x, i) => `<li class="ev-eintrag ev-${esc(x.art)}"><span class="news-icon" aria-hidden="true">${x.art === 'heimspiel' ? '🏐' : '🎉'}</span>
      <div><strong>${x.termin && SEITEN.termine.sichtbar(benutzer) ? `<a href="#termine/${encodeURIComponent(x.termin)}">${esc(x.titel)}</a>` : esc(x.titel)}</strong>
        <span class="news-zeit">${esc(datumText(x.datum))}${x.beginn ? ' · ' + esc(x.beginn) : ''}</span>${x.ort ? `<span class="hinweis klein">📍 ${esc(x.ort)}</span>` : ''}
        ${x.text ? `<span class="news-text">${esc(x.text)}</span>` : ''}
        ${Object.keys(x.live || {}).map((k) => `<a class="knopf knopf-klein live-knopf" href="${esc(x.live[k])}" target="_blank" rel="noopener">🔴 Live ${esc(k)}</a>`).join('')}<button type="button" class="knopf knopf-leise knopf-klein ev-teilen" data-ev="${i}" aria-label="${esc(x.titel)} teilen">${ikon('teilen', 16)} Teilen</button>${x.art === 'heimspiel' ? buffetAmSpieltag(x, r.buffetOrga, r.heute) : ''}</div></li>`;
  ziel.innerHTML = `<section class="karte"><h2>Events</h2><p class="hinweis klein">${istFan(benutzer) ? 'Alle Heimspiele' : 'Heimspiele, Vereinsfeste und Teamevents'} der nächsten Monate.</p>
      ${(r.events || []).length ? `<ul class="news-liste ev-liste">${r.events.map(ev).join('')}</ul>` : '<p class="hinweis">Gerade keine Events geplant.</p>'}</section>`;
  ziel.querySelectorAll('[data-ev]').forEach((k) => k.addEventListener('click', () => {   // 0.9.80; Heimspiele ohne Zusage-Link: die gehen auch an Zuschauer
    const x = r.events[Number(k.dataset.ev)];
    eventTeilen(Object.assign({}, x, { kader: x.art === 'heimspiel' ? '' : x.fuer, termin: x.art === 'heimspiel' ? '' : x.termin }));
  }));
}

// ── 0.9.80 (Basti 24.12.): Events teilen, z. B. in die WhatsApp-Gruppe. Den Chat wählt man im Teilen-Fenster des Handys. ──

/** e: { typ, art, titel, datum, beginn, ende, ort, adresse, kader, text, live, termin, faelltAus }. termin = ID, wenn man dazu in der App zu- oder absagen kann. */
function eventText(e) {
  const basis = location.origin + location.pathname.replace(/index\.html$/, ''), d = new Date(e.datum + 'T12:00:00');
  const tag = d.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const zeit = !e.beginn ? '' : e.ende && e.ende !== e.beginn ? `${e.beginn}–${e.ende} Uhr` : `ab ${e.beginn} Uhr`;
  const ort = [e.ort, e.adresse].filter(Boolean).join(', '), kader = Array.isArray(e.kader) ? e.kader.join(', ') : e.kader;
  return [`${e.faelltAus ? '❌ Entfällt:' : e.typ === 'verein' || e.art === 'veranstaltung' ? '🎉' : '🏐'} ${e.titel}`, `📅 ${[tag, zeit].filter(Boolean).join(', ')}`, ort && `📍 ${ort}`, kader && kader !== 'Alle' && kader !== e.titel && `👥 ${kader}`, e.text].filter(Boolean)
    .concat(Object.keys(e.live || {}).map((k) => `🔴 Livestream ${k}: ${e.live[k]}`))
    .concat(e.termin ? ['', e.faelltAus ? 'In der Vereinsapp ansehen:' : 'Zu- oder absagen in der Vereinsapp:', `${basis}?geteilt=1#termine/${encodeURIComponent(e.termin)}`] : [])
    .join('\n');
}

/** Teilen-Fenster des Geräts; wo es das nicht gibt (manche Computer), WhatsApp im Browser. */
async function eventTeilen(e) {
  const text = eventText(e);
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (x) { if (x && x.name === 'AbortError') return; }   // selbst abgebrochen
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
}

// Fahrgemeinschaft + Chat im Termin
function zeitKurz(iso) { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }

async function extrasLaden(id) {
  if (!$('terminExtras') || $('terminExtras').dataset.id !== id) return;
  const r = await api('terminExtras', { token: lesen(SPEICHER.token), id });
  const ziel = $('terminExtras');
  if (!ziel || ziel.dataset.id !== id) return;
  if (!r.ok) { ziel.innerHTML = `<p class="hinweis klein">${esc(r.text || 'Fahrgemeinschaft und Chat nicht geladen.')}</p>`; return; }
  const fahrt = (f) => `<li class="fahrt"><div><strong>🚗 ${esc(f.fahrer)}</strong> · ${esc(zeitKurz(f.abfahrt.replace(' ', 'T')))} · ${[f.hin ? 'Hinfahrt' : '', f.rueck ? 'Rückfahrt' : ''].filter(Boolean).join(' + ')}
      <span class="hinweis klein">📍 ${esc(f.treffpunkt)} · ${f.frei} von ${f.plaetze} Plätzen frei${f.mitfahrer.length ? ' · mit: ' + f.mitfahrer.map((m) => esc(m.name)).join(', ') : ''}</span>
      ${f.text ? `<span class="news-text">${esc(f.text)}</span>` : ''}</div>
      ${f.meine ? `<button type="button" class="knopf knopf-klein knopf-leise" data-fahrt-weg="${esc(f.id)}">Löschen</button>`
        : `<button type="button" class="knopf knopf-klein ${f.binDabei ? 'knopf-leise' : ''}" data-fahrt="${esc(f.id)}" data-an="${f.binDabei ? '' : '1'}"${!f.binDabei && !f.frei ? ' disabled' : ''}>${f.binDabei ? 'Doch nicht' : 'Mitfahren'}</button>`}</li>`;
  const nachricht = (c) => `<li class="chat-zeile${c.meins ? ' chat-meins' : ''}"><span class="ava ava-klein" data-pk="${esc(c.k)}">${esc((c.name || '?').charAt(0))}</span>
      <div class="chat-blase" tabindex="0" aria-haspopup="menu" data-zeile="${c.zeile}"><strong>${esc(c.name)}</strong> <span class="hinweis klein">${esc(zeitKurz(c.zeit))}</span><p class="chat-text">${esc(c.text)}</p></div></li>`;
  ziel.innerHTML = `<details class="extras" ${r.fahrten.length ? 'open' : ''}><summary>🚗 Fahrgemeinschaft${r.fahrten.length ? ` (${r.fahrten.length})` : ''}</summary>
      ${r.fahrten.length ? `<ul class="liste fahrt-liste">${r.fahrten.map(fahrt).join('')}</ul>` : '<p class="hinweis klein">Noch keine Fahrgemeinschaft.</p>'}
      <details class="aktion aktion-neutral"><summary>+ Ich fahre (neue Fahrgemeinschaft)</summary>
        <form id="formFahrt" class="formular"><label>Abfahrt <input type="datetime-local" name="abfahrt" required></label>
          <div class="auswahl-gitter"><label class="auswahl"><input type="checkbox" name="hin" checked> Hinfahrt</label><label class="auswahl"><input type="checkbox" name="rueck"> Rückfahrt</label></div>
          <div class="feld-reihe"><label>Freie Plätze <input type="number" name="plaetze" min="1" max="8" value="3" inputmode="numeric"></label><label>Treffpunkt <input name="treffpunkt" maxlength="100" required placeholder="z. B. Parkplatz VS Eugendorf"></label></div>
          <label>Beschreibung <input name="text" maxlength="300" placeholder="optional"></label>
          <button type="submit" class="knopf knopf-klein">Anlegen</button><p class="meldung" role="status"></p></form></details></details>
    <details class="extras" open><summary>💬 Chat${r.chat.length ? ` (${r.chat.length})` : ''}</summary>
      ${r.chat.length ? `<ul class="chat-liste">${r.chat.map(nachricht).join('')}</ul>` : '<p class="hinweis klein">Noch keine Nachrichten.</p>'}
      <form id="formChat" class="chat-form"><input name="text" maxlength="500" placeholder="Nachricht an alle in diesem Termin" autocomplete="off" required>
        <button type="submit" class="knopf knopf-klein">Senden</button><p class="meldung" role="status"></p></form></details>`;
  const neu = () => setTimeout(() => extrasLaden(id), 500);
  ziel.querySelector('#formChat').addEventListener('submit', (e) => { e.preventDefault(); schreibAnfrage(e.target, 'chatSenden', { id, text: e.target.text.value.trim() }, neu); });
  ziel.querySelector('#formFahrt').addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target;
    schreibAnfrage(f, 'fahrtSpeichern', { termin: id, abfahrt: f.abfahrt.value, hin: f.hin.checked, rueck: f.rueck.checked, plaetze: f.plaetze.value, treffpunkt: f.treffpunkt.value.trim(), text: f.text.value.trim() }, neu);
  });
  ziel.querySelectorAll('[data-fahrt]').forEach((k) => k.addEventListener('click', async () => { k.disabled = true; const a = await api('fahrtMitfahren', { token: lesen(SPEICHER.token), fid: k.dataset.fahrt, an: k.dataset.an === '1' }); if (!a.ok) alertMeldung(ziel, a.text); neu(); }));
  ziel.querySelectorAll('[data-fahrt-weg]').forEach((k) => k.addEventListener('click', async () => { k.disabled = true; await api('fahrtLoeschen', { token: lesen(SPEICHER.token), fid: k.dataset.fahrtWeg }); neu(); }));
  ziel.querySelectorAll('.chat-blase').forEach((b) => { const c = r.chat.find((x) => String(x.zeile) === b.dataset.zeile); if (c) chatHalten(b, () => chatMenue(b, c, id, neu)); });
  bilderLaden(ziel);
}

/** 0.9.132 (Basti 29.12.): Nachricht lange drücken öffnet das Menü. Am PC auch Rechtsklick, mit der Tastatur Enter. */
function chatHalten(el, auf) {
  let uhr = 0, x = 0, y = 0;
  const stopp = () => { clearTimeout(uhr); uhr = 0; };
  const oeffnen = () => {
    stopp();
    // Der Finger liegt noch auf: Bis er loslässt, darf er weder die Liste schieben noch zum nächsten Reiter wischen
    const still = (e) => e.stopPropagation(), fest = (e) => { if (e.cancelable) e.preventDefault(); };
    const ende = () => { window.removeEventListener('pointermove', still, true); document.removeEventListener('touchmove', fest); ['pointerup', 'pointercancel'].forEach((t) => window.removeEventListener(t, ende, true)); };
    window.addEventListener('pointermove', still, true); document.addEventListener('touchmove', fest, { passive: false });
    ['pointerup', 'pointercancel'].forEach((t) => window.addEventListener(t, ende, true));
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* egal */ } }
    auf();
  };
  el.addEventListener('pointerdown', (e) => { stopp(); if (!e.isPrimary || e.button !== 0) return; x = e.clientX; y = e.clientY; uhr = setTimeout(oeffnen, 450); });
  el.addEventListener('pointermove', (e) => { if (uhr && Math.hypot(e.clientX - x, e.clientY - y) > 10) stopp(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, stopp));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); if (e.pointerType === 'touch') return; stopp(); auf(); });   // am Handy zählt nur die eigene Uhr
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); auf(); } });
}

/** Menü zu einer Nachricht: Kopieren immer, Löschen nur mit Recht dazu (eigene Nachrichten, Obmann alle – der Server prüft es noch einmal). */
function chatMenue(blase, c, id, neu) {
  if (document.querySelector('.chat-menue') || !blase.isConnected) return;
  const d = document.createElement('dialog');
  d.className = 'chat-menue'; d.setAttribute('aria-label', 'Nachricht');
  d.innerHTML = `<button type="button" class="pb-knopf pb-knopf-umriss" data-m="kopie">${ikon('kopie', 18)}<span>Kopieren</span></button>
    ${c.darfLoeschen ? `<button type="button" class="pb-knopf pb-knopf-umriss chat-m-weg" data-m="weg">${ikon('weg', 18)}<span>Löschen</span></button>` : ''}`;
  document.body.appendChild(d);
  blase.classList.add('gehalten');
  d.addEventListener('close', () => { blase.classList.remove('gehalten'); d.remove(); });
  // Das Loslassen nach dem langen Drücken zählt nicht als Tipp: erst eine neue Berührung (oder die Tastatur, detail 0) löst etwas aus
  let bereit = false;
  d.addEventListener('pointerdown', () => { bereit = true; });
  d.addEventListener('contextmenu', (e) => e.preventDefault());
  d.addEventListener('click', async (e) => {
    if (!bereit && e.detail) return;
    if (e.target === d) { d.close(); return; }
    const k = e.target.closest('[data-m]');
    if (!k) return;
    if (k.dataset.m === 'kopie') { const gut = await textKopieren(c.text, d); d.close(); kurzMeldung(gut ? 'Nachricht kopiert.' : 'Kopieren nicht möglich.', !gut); return; }
    d.close();
    const zeile = blase.closest('.chat-zeile'); zeile.hidden = true;   // sofort weg, gespeichert wird dahinter
    const a = await api('chatLoeschen', { token: lesen(SPEICHER.token), id, zeile: c.zeile });
    if (!a.ok) { zeile.hidden = false; kurzMeldung(a.text || 'Löschen nicht möglich.', true); return; }
    neu();
  });
  d.showModal();
  // Unter der Nachricht, bei wenig Platz darüber; immer ganz im Bild
  const b = blase.getBoundingClientRect(), m = d.getBoundingClientRect(), rand = 10;
  const oben = b.bottom + 8 + m.height + rand <= innerHeight ? b.bottom + 8 : b.top - 8 - m.height;
  d.style.top = Math.max(rand, Math.min(oben, innerHeight - m.height - rand)) + 'px';
  d.style.left = Math.max(rand, Math.min(c.meins ? b.right - m.width : b.left, innerWidth - m.width - rand)) + 'px';
}

/** Text in die Zwischenablage. Ältere Browser brauchen dafür ein kurz eingeblendetes Textfeld (im offenen Fenster, sonst bekommt es keinen Fokus). */
async function textKopieren(text, ort) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* alter Browser */ }
  const f = document.createElement('textarea');
  f.value = text; f.readOnly = true; f.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  (ort || document.body).appendChild(f); f.select();
  let gut = false;
  try { gut = document.execCommand('copy'); } catch (e) { /* geht nicht */ }
  f.remove();
  return gut;
}

function alertMeldung(ziel, text) {
  const p = document.createElement('p'); p.className = 'meldung fehler'; p.textContent = text || 'Das hat nicht geklappt.'; ziel.prepend(p);
}


// ── 0.9.16: „Einfügen“ wie in WhatsApp: Datei, Bild oder Dokument scannen (Kamera → PDF, mehrere Seiten) ──

function ikon(name, gr) {
  return `<svg viewBox="0 0 24 24" width="${gr || 18}" height="${gr || 18}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IKON[name]}</svg>`;
}

// ── 0.9.43 (Basti 19.12.): Feedback-Knopf in der Fußzeile → Fenster mit Absender, Betreff, formatiertem Text und Bildern ──
// Geht per E-Mail an das Vereinspostfach. Ein angefangener Entwurf bleibt erhalten, bis er gesendet ist (nur im Arbeitsspeicher).
const FB_BILDER_MAX = 10;
let fbEntwurf = null;
document.getElementById('feedbackKnopf').addEventListener('click', () => feedbackOeffnen());

function fbGeraet() {
  const ua = navigator.userAgent || '';
  const art = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Computer';
  const app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? 'Startbildschirm-App' : 'Browser';
  return art + ' · ' + app;
}

function feedbackOeffnen() {
  if (!benutzer || document.querySelector('.fb-dialog')) return;
  const e = fbEntwurf || { anonym: false, betreff: '', html: '', bilder: [] };
  const name = benutzer.vorname || benutzer.name || 'mein Profil';
  const taste = (cmd, inhalt, titel, wert) => `<button type="button" class="fb-taste" data-cmd="${cmd}"${wert ? ` data-wert="${wert}"` : ''} title="${titel}" aria-label="${titel}">${inhalt}</button>`;
  const d = document.createElement('dialog');
  d.className = 'fb-dialog';
  d.innerHTML = `<form method="dialog" class="fb-form" novalidate>
      <div class="fb-kopf"><h2>${ikon('feedback', 22)}<span>Feedback an den Verein</span></h2>
        <button type="button" class="fb-zu" aria-label="Schließen">✕</button></div>
      <fieldset class="fb-absender"><legend>Absender</legend>
        <label class="fb-wahl"><input type="radio" name="fbAbs" value="profil"${e.anonym ? '' : ' checked'}><span>${ikon('person', 16)} ${esc(name)}</span></label>
        <label class="fb-wahl"><input type="radio" name="fbAbs" value="anonym"${e.anonym ? ' checked' : ''}><span>Anonym</span></label>
      </fieldset>
      <p class="hinweis klein fb-abs-info"></p>
      <label for="fbBetreff">Betreff</label>
      <input id="fbBetreff" type="text" maxlength="150" autocomplete="off" placeholder="Worum geht es?" value="${esc(e.betreff)}">
      <label for="fbText" class="fb-text-label">Nachricht</label>
      <div class="fb-editor">
        <div class="fb-leiste" role="toolbar" aria-label="Formatierung">
          <span class="fb-gruppe">${taste('bold', '<b>F</b>', 'Fett')}${taste('italic', '<i>K</i>', 'Kursiv')}${taste('underline', '<u>U</u>', 'Unterstrichen')}${taste('strikeThrough', '<s>ab</s>', 'Durchgestrichen')}</span>
          <span class="fb-gruppe">${taste('insertUnorderedList', ikon('punkte'), 'Aufzählung (Punkte)')}${taste('insertOrderedList', ikon('nummern'), 'Nummerierung')}${taste('indent', ikon('einruecken'), 'Einrücken (Unterpunkt)')}${taste('outdent', ikon('ausruecken'), 'Ausrücken')}</span>
          <span class="fb-gruppe">${taste('formatBlock', '<b>Ü</b>', 'Überschrift', 'h3')}${taste('formatBlock', ikon('zitat'), 'Zitat', 'blockquote')}${taste('insertHorizontalRule', ikon('linie'), 'Trennlinie')}${taste('removeFormat', ikon('radieren'), 'Formatierung entfernen')}</span>
          <span class="fb-gruppe">${taste('undo', ikon('rueck'), 'Rückgängig')}${taste('redo', ikon('vor'), 'Wiederholen')}</span>
        </div>
        <div id="fbText" class="fb-text" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="fbTextLabel"
          data-leer="Was ist dir aufgefallen? Verbesserungsvorschläge, Fehler, Wünsche …">${e.html}</div>
      </div>
      <div class="fb-bilder-kopf">
        <label class="pb-knopf pb-knopf-umriss fb-bild-knopf">${ikon('bild')}<span>Bilder hinzufügen</span><input id="fbBilder" type="file" accept="image/*" multiple hidden></label>
        <span class="hinweis klein fb-bild-info"></span>
      </div>
      <div class="fb-bilder"></div>
      <p class="hinweis klein">Mitgeschickt werden App-Version, Reiter und Gerätetyp – das hilft bei Fehlern.</p>
      <p class="meldung fb-meldung" role="status" aria-live="polite"></p>
      <button type="submit" id="fbSenden" class="pb-knopf fb-senden">${ikon('senden')}<span>Absenden</span></button>
    </form>`;
  document.body.appendChild(d);
  d.querySelector('.fb-text-label').id = 'fbTextLabel';
  const f = d.querySelector('form'), ed = d.querySelector('#fbText'), m = d.querySelector('.fb-meldung');
  const bilder = e.bilder.slice();
  let gesendet = false, bereich = null;

  const absInfo = () => {
    const anonym = f.fbAbs.value === 'anonym';
    d.querySelector('.fb-abs-info').textContent = anonym
      ? 'Die Mail enthält weder deinen Namen noch deine E-Mail-Adresse. Der Verein kann dir dann aber nicht direkt antworten.'
      : 'Der Verein sieht deinen Namen und kann dir direkt antworten.';
  };
  const leerPruefen = () => ed.classList.toggle('leer', !ed.textContent.trim() && !ed.querySelector('li, hr'));
  const merken = () => {
    if (gesendet) return;
    fbEntwurf = { anonym: f.fbAbs.value === 'anonym', betreff: f.querySelector('#fbBetreff').value, html: ed.innerHTML, bilder: bilder.slice() };
  };
  const bilderZeigen = () => {
    d.querySelector('.fb-bilder').innerHTML = bilder.map((b, i) => `<figure class="fb-bild"><img src="data:${b.mime};base64,${b.daten}" alt="Bild ${i + 1}">
      <button type="button" class="fb-bild-weg" data-i="${i}" aria-label="Bild ${i + 1} entfernen">✕</button></figure>`).join('');
    d.querySelector('.fb-bild-info').textContent = bilder.length ? bilder.length + ' von ' + FB_BILDER_MAX + ' Bildern' : 'z. B. Bildschirmfotos von Fehlern';
    d.querySelector('.fb-bild-knopf').classList.toggle('aus', bilder.length >= FB_BILDER_MAX);
  };
  const bilderDazu = async (dateien) => {
    const liste = [...dateien].filter((x) => /^image\//.test(x.type || '') || /\.(heic|heif|jpe?g|png|webp|gif)$/i.test(x.name || ''));
    for (const datei of liste) {
      if (bilder.length >= FB_BILDER_MAX) { m.textContent = 'Höchstens ' + FB_BILDER_MAX + ' Bilder.'; m.className = 'meldung fb-meldung fehler'; break; }
      try {
        const t = await dateiVorbereiten(datei);
        if (!/^image\/(jpeg|png|webp|gif)$/.test(t.mime)) { m.textContent = (datei.name || 'Bild') + ': Format nicht lesbar – bitte als JPG oder PNG.'; m.className = 'meldung fb-meldung fehler'; continue; }
        if (t.groesse > 4 * 1024 * 1024) { m.textContent = (datei.name || 'Bild') + ' ist zu groß (über 4 MB).'; m.className = 'meldung fb-meldung fehler'; continue; }
        bilder.push({ name: t.name, mime: t.mime, daten: t.daten });
      } catch (x) { m.textContent = 'Bild konnte nicht gelesen werden.'; m.className = 'meldung fb-meldung fehler'; }
    }
    bilderZeigen(); merken();
  };
  const tastenStand = () => {
    d.querySelectorAll('.fb-taste').forEach((t) => {
      const c = t.dataset.cmd;
      let an = false;
      try {
        if (c === 'formatBlock') an = String(document.queryCommandValue('formatBlock') || '').toLowerCase() === t.dataset.wert;
        else if (!/^(indent|outdent|undo|redo|removeFormat|insertHorizontalRule)$/.test(c)) an = document.queryCommandState(c);
      } catch (x) { an = false; }
      t.classList.toggle('an', !!an); t.setAttribute('aria-pressed', an ? 'true' : 'false');
    });
  };
  const auswahlMerken = () => {
    const s = window.getSelection();
    if (s && s.rangeCount && ed.contains(s.anchorNode)) { bereich = s.getRangeAt(0).cloneRange(); tastenStand(); }
  };
  document.addEventListener('selectionchange', auswahlMerken);

  // Tasten: Fokus im Textfeld lassen (sonst verliert iPhone/Android die Markierung)
  d.querySelectorAll('.fb-taste').forEach((t) => {
    t.addEventListener('pointerdown', (ev) => ev.preventDefault());
    t.addEventListener('mousedown', (ev) => ev.preventDefault());
    t.addEventListener('click', () => {
      if (document.activeElement !== ed) {
        ed.focus();
        if (bereich) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(bereich); }
      }
      try { document.execCommand('styleWithCSS', false, false); } catch (x) { /* älterer Browser */ }
      let cmd = t.dataset.cmd, wert = t.dataset.wert || null;
      if (cmd === 'formatBlock') {
        const aktiv = String(document.queryCommandValue('formatBlock') || '').toLowerCase() === wert;
        wert = '<' + (aktiv ? 'div' : wert) + '>';
      }
      document.execCommand(cmd, false, wert);
      leerPruefen(); tastenStand(); merken();
    });
  });
  ed.addEventListener('input', () => { leerPruefen(); merken(); });
  ed.addEventListener('keyup', tastenStand);
  ed.addEventListener('keydown', (ev) => {   // Tab = Unterpunkt in Listen (am Computer)
    if (ev.key === 'Tab' && window.getSelection().anchorNode && (window.getSelection().anchorNode.parentElement || {}).closest && window.getSelection().anchorNode.parentElement.closest('li')) {
      ev.preventDefault(); document.execCommand(ev.shiftKey ? 'outdent' : 'indent'); merken();
    }
  });
  // Einfügen: Bilder aus der Zwischenablage landen bei den Bildern, Text ohne fremde Formatierung
  ed.addEventListener('paste', (ev) => {
    const cd = ev.clipboardData; if (!cd) return;
    const dateien = [...(cd.files || [])].filter((x) => /^image\//.test(x.type));
    ev.preventDefault();
    if (dateien.length) { bilderDazu(dateien); return; }
    const text = cd.getData('text/plain'); if (text) document.execCommand('insertText', false, text);
  });
  ed.addEventListener('drop', (ev) => {
    const dateien = [...((ev.dataTransfer && ev.dataTransfer.files) || [])].filter((x) => /^image\//.test(x.type));
    if (dateien.length) { ev.preventDefault(); bilderDazu(dateien); }
  });
  f.querySelector('#fbBilder').addEventListener('change', async (ev) => { await bilderDazu(ev.target.files); ev.target.value = ''; });
  d.querySelector('.fb-bilder').addEventListener('click', (ev) => {
    const w = ev.target.closest('.fb-bild-weg'); if (!w) return;
    bilder.splice(Number(w.dataset.i), 1); bilderZeigen(); merken();
  });
  f.querySelectorAll('input[name="fbAbs"]').forEach((r) => r.addEventListener('change', () => { absInfo(); merken(); }));
  f.querySelector('#fbBetreff').addEventListener('input', merken);
  d.querySelector('.fb-zu').addEventListener('click', () => d.close());
  d.addEventListener('close', () => { document.removeEventListener('selectionchange', auswahlMerken); if (!gesendet) merken(); d.remove(); });

  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const betreff = f.querySelector('#fbBetreff').value.trim(), text = ed.innerText.replace(/\n{3,}/g, '\n\n').trim();
    m.className = 'meldung fb-meldung';
    if (!betreff) { m.textContent = 'Bitte einen Betreff eingeben.'; m.classList.add('fehler'); f.querySelector('#fbBetreff').focus(); return; }
    if (!text && !bilder.length) { m.textContent = 'Bitte schreib eine Nachricht oder füge ein Bild hinzu.'; m.classList.add('fehler'); ed.focus(); return; }
    const knopf = f.querySelector('#fbSenden');
    knopf.disabled = true; knopf.querySelector('span').textContent = 'Wird gesendet …';
    m.textContent = bilder.length ? 'Bilder werden hochgeladen …' : '';
    const r = await api('feedback', { token: lesen(SPEICHER.token), anonym: f.fbAbs.value === 'anonym', betreff, text, html: ed.innerHTML,
      bilder, version: APP_VERSION, seite: (location.hash || '#start').slice(1), geraet: fbGeraet() }, 120000);
    knopf.disabled = false; knopf.querySelector('span').textContent = 'Absenden';
    if (r.fehler === 'SITZUNG') { merken(); d.close(); sitzungBeenden(r.text); return; }
    if (!r.ok) { m.textContent = r.text || 'Senden hat nicht geklappt. Dein Text bleibt erhalten – bitte nochmals versuchen.'; m.classList.add('fehler'); return; }
    gesendet = true; fbEntwurf = null;
    f.innerHTML = `<div class="fb-fertig"><div class="fb-haken" aria-hidden="true">✓</div><h2>Danke!</h2><p>${esc(r.text || 'Deine Nachricht ist beim Verein angekommen.')}</p>
      <button type="button" class="pb-knopf fb-ok">Schließen</button></div>`;
    f.querySelector('.fb-ok').addEventListener('click', () => d.close());
  });

  absInfo(); leerPruefen(); bilderZeigen();
  d.showModal();
  if (!e.betreff) f.querySelector('#fbBetreff').focus({ preventScroll: true }); else { ed.focus({ preventScroll: true }); }
}

function einfuegenHtml() {
  return `<div class="einfuegen">
      <label class="pb-knopf einf-gross">${ikon('scan')}<span>Dokument scannen</span><input type="file" class="einf-scan" accept="image/*" capture="environment" hidden></label>
      <label class="pb-knopf pb-knopf-umriss">${ikon('datei')}<span>Datei</span><input type="file" class="einf-datei" accept="application/pdf,image/*" hidden></label>
      <label class="pb-knopf pb-knopf-umriss">${ikon('bild')}<span>Foto</span><input type="file" class="einf-bild" accept="image/*" hidden></label>
      <span class="einf-name hinweis klein">Noch nichts eingefügt.</span>
      <button type="button" class="pb-knopf pb-knopf-leise einf-weg" hidden>${ikon('weg', 16)}<span>Entfernen</span></button></div>`;
}

function einfuegenDatei(form) { return form._einfuegen || null; }
function einfuegenLeeren(form) {
  form._einfuegen = null; form._scanSeiten = [];
  const n = form.querySelector('.einf-name'), w = form.querySelector('.einf-weg');
  if (n) n.textContent = 'Noch nichts eingefügt.';
  if (w) w.hidden = true;
}

document.addEventListener('change', async (e) => {
  const inp = e.target;
  if (!inp.closest || !inp.closest('.einfuegen')) return;
  const form = inp.form || inp.closest('form'), f = inp.files && inp.files[0];
  if (!form || !f) return;
  const name = form.querySelector('.einf-name'), weg = form.querySelector('.einf-weg');
  if (inp.classList.contains('einf-scan')) {
    name.textContent = 'Seite wird verarbeitet …';
    try {
      form._scanSeiten = (form._scanSeiten || []).concat([await scanSeite(f)]);
      const pdf = scanPdf(form._scanSeiten), heute = new Date().toISOString().slice(0, 10);
      form._einfuegen = new File([pdf], `Scan_${heute}.pdf`, { type: 'application/pdf' });
      name.innerHTML = `${ikon('pdf', 16)} Scan als PDF · ${form._scanSeiten.length} Seite${form._scanSeiten.length > 1 ? 'n' : ''} – „Dokument scannen“ fügt eine weitere Seite hinzu.`;
    } catch (x) { name.textContent = 'Foto konnte nicht gelesen werden.'; }
  } else {
    form._scanSeiten = [];
    form._einfuegen = f;
    name.innerHTML = ikon(inp.classList.contains('einf-bild') ? 'bild' : 'datei', 16) + ' ' + esc(f.name);
  }
  weg.hidden = !form._einfuegen;
  inp.value = '';
});
document.addEventListener('click', (e) => {
  const w = e.target.closest && e.target.closest('.einf-weg');
  if (w) einfuegenLeeren(w.closest('form'));
});

/** Foto → JPEG-Seite (max. 1600 px, leicht aufgehellt/kontrastreicher wie ein Scan). */
function scanSeite(datei) {
  return new Promise((ok, fehler) => {
    const img = new Image(), url = URL.createObjectURL(datei);
    img.onload = () => {
      const f = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
      const g = c.getContext('2d');
      g.filter = 'grayscale(1) contrast(1.35) brightness(1.08)';
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const b64 = c.toDataURL('image/jpeg', 0.8).split(',')[1], bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      ok({ w: c.width, h: c.height, jpeg: bytes });
    };
    img.onerror = () => { URL.revokeObjectURL(url); fehler(new Error('Bild')); };
    img.src = url;
  });
}

/** Minimaler PDF-Schreiber: je Seite ein JPEG, auf A4 eingepasst. */
function scanPdf(seiten) {
  const enc = new TextEncoder(), teile = [], offsets = [];
  let laenge = 0;
  const add = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); laenge += b.length; };
  const n = seiten.length, objNr = (i, k) => 3 + i * 3 + k;   // k: 0 Seite, 1 Inhalt, 2 Bild
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj = (nr, body) => { offsets[nr] = laenge; add(`${nr} 0 obj\n`); body(); add('\nendobj\n'); };
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add(`<< /Type /Pages /Count ${n} /Kids [${seiten.map((_, i) => objNr(i, 0) + ' 0 R').join(' ')}] >>`));
  seiten.forEach((s, i) => {
    const W = 595, H = 842, rand = 24, f = Math.min((W - 2 * rand) / s.w, (H - 2 * rand) / s.h);
    const w = (s.w * f).toFixed(2), h = (s.h * f).toFixed(2), x = ((W - s.w * f) / 2).toFixed(2), y = ((H - s.h * f) / 2).toFixed(2);
    const inhalt = `q ${w} 0 0 ${h} ${x} ${y} cm /Im${i} Do Q`;
    obj(objNr(i, 0), () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${objNr(i, 2)} 0 R >> >> /Contents ${objNr(i, 1)} 0 R >>`));
    obj(objNr(i, 1), () => add(`<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`));
    obj(objNr(i, 2), () => { add(`<< /Type /XObject /Subtype /Image /Width ${s.w} /Height ${s.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`); add(s.jpeg); add('\nendstream'); });
  });
  const anzahl = 3 + n * 3, xref = laenge;
  add(`xref\n0 ${anzahl}\n0000000000 65535 f \n`);
  for (let i = 1; i < anzahl; i++) add(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  add(`trailer\n<< /Size ${anzahl} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(laenge); let p = 0;
  teile.forEach((b) => { out.set(b, p); p += b.length; });
  return out;
}


// ── 0.9.18: Obmann bearbeitet einen Termin (Stift oben rechts im Termin) ──

function darfTerminBearbeiten(t) {
  return !!benutzer && ansicht(benutzer) === 'obmann' && hatRolle(benutzer, 'obmann') && !nurLesendObmann(benutzer)
    && t && t.id && !/^V\|/.test(t.id) && !t.typ;   // 0.9.32: auch rückwirkend (Basti 18.12.)
}

function heuteIso() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

const TB_HALLEN = ['VS Eugendorf', 'MS Eugendorf', 'VS Kraiwiesen'];
function terminBearbeitenDialog(t, alle, fertig) {
  const selbst = !darfTerminBearbeiten(t);   // 0.9.75 (Basti 23.12.): Haupttrainer:in ändert das eigene Ferientraining; für jemand anderen gibt es „Ersatz“
  // 0.9.23 (Basti 18.12.): Ort als Auswahl wie Haupttrainer:in – die drei Trainingshallen; ein abweichender bisheriger Ort bleibt wählbar.
  const orte = [...new Set(TB_HALLEN.concat(t.ort ? [t.ort] : []))];
  const trainer = [...new Set((trainerListe || []).concat(t.haupt ? [t.haupt] : []))].sort((x, y) => x.localeCompare(y, 'de'));
  const tag = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][new Date(t.datum + 'T12:00').getDay()];
  const d = document.createElement('dialog');
  d.className = 'tb-dialog';
  d.innerHTML = `<form method="dialog" class="formular" id="formTerminBearbeiten">
      <h2>✏️ Termin bearbeiten</h2>
      <p class="hinweis klein">${esc(t.training)} · ${esc(datumText(t.datum))}</p>
      <label>Ort <select name="ort" required>${orte.map((o) => `<option value="${esc(o)}"${o === t.ort ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
      <div class="feld-reihe"><label>Beginn <input type="time" name="beginn" required value="${esc(t.beginn || '')}"></label>
        <label>Ende <input type="time" name="ende" required value="${esc(t.ende === '24:00' ? '00:00' : t.ende || '')}"></label></div>
      <label${selbst ? ' hidden' : ''}>Haupttrainer:in <select name="haupt">${trainer.map((n) => `<option value="${esc(n)}"${n === t.haupt ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <fieldset class="tb-umfang"${selbst || t.datum < heuteIso() ? ' hidden' : ''}><legend>Gilt für</legend>
        <label class="auswahl"><input type="radio" name="umfang" value="einzeln" checked> Nur diesen Termin</label>
        <label class="auswahl"><input type="radio" name="umfang" value="zukunft"> Diesen und alle künftigen „${esc(t.training)}“ am ${esc(tag)} um ${esc(t.beginn || '')}</label></fieldset>
      <div class="tour-knoepfe"><button type="button" class="knopf knopf-klein knopf-leise" value="abbrechen">Abbrechen</button>
        <button type="submit" class="knopf knopf-klein">Weiter</button></div>
      <p class="meldung" role="status"></p></form>
    <div class="tb-frage" hidden></div>`;
  document.body.appendChild(d);
  const f = d.querySelector('form'), frage = d.querySelector('.tb-frage'), m = f.querySelector('.meldung');
  const zu = () => { d.close(); d.remove(); };
  f.querySelector('[value=abbrechen]').addEventListener('click', zu);
  d.addEventListener('cancel', () => d.remove());
  const daten = () => ({ token: lesen(SPEICHER.token), id: t.id, ort: f.ort.value.trim(), beginn: f.beginn.value, ende: f.ende.value, haupt: f.haupt.value, zukunft: f.umfang.value === 'zukunft' });
  const fragen = (html, jaText, warn) => new Promise((ok) => {
    f.hidden = true; frage.hidden = false;
    frage.innerHTML = `${html}<div class="tour-knoepfe"><button type="button" class="knopf knopf-klein knopf-leise" data-nein>Abbrechen</button>
      <button type="button" class="knopf knopf-klein${warn ? ' knopf-warn' : ''}" data-ja>${jaText}</button></div>`;
    frage.querySelector('[data-nein]').addEventListener('click', () => ok(false));
    frage.querySelector('[data-ja]').addEventListener('click', () => ok(true));
  });
  const zurueck = () => { frage.hidden = true; frage.innerHTML = ''; f.hidden = false; };
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    m.textContent = 'Wird geprüft …'; m.classList.remove('fehler');
    const v = await api('terminBearbeiten', Object.assign(daten(), { vorschau: true }), 90000);
    if (v.fehler === 'SITZUNG') { zu(); sitzungBeenden(v.text); return; }
    if (!v.ok) { m.textContent = v.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    m.textContent = '';
    const zukunft = f.umfang.value === 'zukunft';
    const folgen = `${(v.dateien || []).length ? `<p class="hinweis klein">Trainerdateien, die mitgeändert werden: ${v.dateien.map(esc).join(', ')}</p>` : ''}${zukunft ? `<p class="hinweis klein">${v.trainings ? 'Der Tab Trainings wird ebenfalls angepasst.' : 'Der Tab Trainings bleibt unverändert.'}</p>` : ''}${(v.hinweise || []).length ? `<ul class="hinweis klein warn-text tb-hinweise">${v.hinweise.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}`;
    const ja1 = await fragen(zukunft
      ? `<h2>Auch künftige Termine ändern?</h2><p><strong>${esc(v.was)}</strong></p><p>Das betrifft diesen und <strong>${v.anzahl - 1} künftige</strong> Termine von „${esc(t.training)}“.</p>${folgen}`
      : `<h2>Änderung speichern?</h2><p><strong>${esc(v.was)}</strong></p><p>Nur für diesen Termin am ${esc(datumText(t.datum))}.</p>${folgen}`, zukunft ? 'Ja, weiter' : 'Ja, speichern');
    if (!ja1) { zurueck(); return; }
    if (zukunft) {
      const ja2 = await fragen(`<h2>⚠️ Bist du dir 100 % sicher?</h2><p>Du änderst <strong>${v.anzahl} Termine</strong> auf einmal. Das lässt sich nicht mit einem Knopf rückgängig machen – nur, indem du sie wieder einzeln oder gesammelt zurückänderst.</p>`, 'Ja, alle ändern', true);
      if (!ja2) { zurueck(); return; }
    }
    frage.innerHTML = '<p class="hinweis">Wird gespeichert …</p>';
    const r = await api('terminBearbeiten', Object.assign(daten(), { sicher: zukunft }), 180000);
    if (r.fehler === 'SITZUNG') { zu(); sitzungBeenden(r.text); return; }
    if (!r.ok) { zurueck(); m.textContent = r.text || 'Das hat nicht geklappt.'; m.classList.add('fehler'); return; }
    frage.innerHTML = `<h2>✓ Gespeichert</h2><p>${esc(r.text)}</p><div class="tour-knoepfe"><button type="button" class="knopf knopf-klein" data-ok>OK</button></div>`;
    frage.querySelector('[data-ok]').addEventListener('click', zu);
    fertig(r);
  });
  d.showModal();
}

// ── 0.9.20: Trikots (Basti 17.12.) – Gruppen, Varianten mit Bildern, Sponsoren, Design-Anträge, Nummern ──

const trikotBildSpeicher = {};

/** Bilder (Varianten, Sponsorenlogos) nachladen: <img data-tb="<Datei-ID>">. */
async function trikotBilderLaden(ziel) {
  const ids = [...new Set(Array.from(ziel.querySelectorAll('img[data-tb]')).map((i) => i.dataset.tb))];
  await Promise.all(ids.map(async (id) => {
    if (!(id in trikotBildSpeicher)) {
      const r = await api('trikotBild', { token: lesen(SPEICHER.token), id });
      trikotBildSpeicher[id] = r.ok ? r.bild : '';
    }
    ziel.querySelectorAll(`img[data-tb="${CSS.escape(id)}"]`).forEach((i) => {
      if (trikotBildSpeicher[id]) i.src = trikotBildSpeicher[id]; else i.classList.add('tb-fehlt');
    });
  }));
}

/** Bild im Gerät verkleinern: Trikots max. 1200 px als JPEG, Logos max. 600 px als PNG (Transparenz bleibt). */
function trikotBildVorbereiten(datei, logo) {
  return new Promise((ok, fehler) => {
    const img = new Image(), url = URL.createObjectURL(datei);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let max = logo ? 600 : 1200, daten = '';
      for (let versuch = 0; versuch < 4; versuch++) {
        const f = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        daten = logo ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82);
        if (daten.length < 900000) break;
        max = Math.round(max * 0.7);
      }
      ok(daten);
    };
    img.onerror = () => { URL.revokeObjectURL(url); fehler(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}

function trikotBereich(g) {
  if (g.ohneNummern) return 'Ohne Nummern' + (g.groessen && g.groessen.length ? ' · Größen ' + g.groessen.join(', ') : '');
  return `Nummern ${g.von}–${g.bis}${g.ersatzVon ? ` · Ersatz ${g.ersatzVon}–${g.ersatzBis} (ohne Namen)` : ''}${g.groessen && g.groessen.length ? ' · Größen ' + g.groessen.join(', ') : ''}`;
}

function trikotSieger(g) {
  const st = g.stimmen || {}, frei = (g.varianten || []).filter((v) => v.status === 'frei');
  const max = Math.max(0, ...frei.map((v) => st[v.id] || 0));
  const top = frei.filter((v) => max && (st[v.id] || 0) === max);
  return top.length === 1 ? top[0].id : '';
}

function trikotVarianteHtml(v, g, extra) {
  const st = (g.stimmen || {})[v.id] || 0, sieger = trikotSieger(g) === v.id;
  const status = v.status === 'antrag' ? '<span class="tr-status tr-antrag">Antrag</span>' : v.status === 'abgelehnt' ? '<span class="tr-status tr-ab">Abgelehnt</span>' : '';
  return `<figure class="tr-var${sieger ? ' tr-sieger' : ''}" data-var="${esc(v.id)}"><img data-tb="${esc(v.bild)}" alt="${esc(v.name)}">
      <figcaption><strong>${esc(v.name)}</strong>${status}<span class="hinweis klein">${v.status === 'frei' ? `${st} Stimme${st === 1 ? '' : 'n'}${sieger ? ' · 👑 Mehrheit' : ''}` : ''}${v.vonName ? ` · von ${esc(v.vonName)}` : ''}</span>
      ${v.status === 'abgelehnt' && v.grund ? `<span class="hinweis klein">Grund: ${esc(v.grund)}</span>` : ''}${extra || ''}</figcaption></figure>`;
}

function trikotSponsorenKarte(r) {
  const darf = r.darfVerwalten;
  if (!darf && !r.sponsoren.length) return '';
  return `<details class="karte tr-knoten tr-karte" id="trSponsoren" data-knoten="sponsoren"${trikotOffen().has('sponsoren') ? ' open' : ''}><summary><span class="tr-k-titel">🏷️ Sponsoren auf dem Trikot</span><span class="tr-k-info">${r.sponsoren.length} Logo${r.sponsoren.length === 1 ? '' : 's'} · ${r.sponsoren.filter((s) => s.pflicht).length} Pflicht</span></summary>
      <p class="hinweis klein">${darf ? 'Logos hochladen und festlegen, welche Sponsoren auf jedes Trikot müssen. Eigene Designs von Trainer:innen müssen alle Pflicht-Sponsoren enthalten.' : 'Diese Sponsoren müssen auf jedes Trikot-Design.'}</p>
      <div class="tr-sponsoren">${r.sponsoren.filter((s) => darf || s.pflicht).map((s) => `<figure class="tr-sponsor"><img data-tb="${esc(s.bild)}" alt="${esc(s.name)}">
        <figcaption><strong>${esc(s.name)}</strong>${darf ? `<label class="auswahl klein"><input type="checkbox" data-sp-pflicht="${esc(s.id)}"${s.pflicht ? ' checked' : ''}> Pflicht</label>
        <button type="button" class="knopf-mini" data-sp-weg="${esc(s.id)}">Entfernen</button>` : ''}</figcaption></figure>`).join('') || '<p class="hinweis">Noch keine Sponsoren.</p>'}</div>
      ${darf ? `<form id="formSponsor" class="formular tr-hoch"><label>Sponsor<input name="name" maxlength="40" required placeholder="z. B. Bäckerei Huber"></label>
        <label class="knopf knopf-klein knopf-leise pb-wahl">🖼️ Logo wählen<input type="file" name="datei" accept="image/*" hidden></label>
        <label class="auswahl"><input type="checkbox" name="pflicht" checked> Muss aufs Trikot</label>
        <button type="submit" class="knopf knopf-klein">Hochladen</button><p class="meldung" role="status" aria-live="polite"></p></form>` : ''}
      <p class="meldung" id="trSpMeldung" role="status" aria-live="polite"></p></details>`;
}

function trikotGruppeFormular(r, g) {
  g = g || { name: '', kader: [], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [] };
  const kader = [...new Set(r.kaderAlle.concat(g.kader))];
  return `<form class="formular tr-gruppe-form" data-gruppe="${esc(g.id || '')}">
      <label>Name der Trikot-Gruppe<input name="name" maxlength="40" required value="${esc(g.name)}" placeholder="z. B. Kleinfeld"></label>
      <fieldset class="hallen-wahl"><legend>Kader mit diesem Trikot</legend>${kader.map((k) => `<label class="auswahl"><input type="checkbox" name="kader" value="${esc(k)}"${g.kader.includes(k) ? ' checked' : ''}> ${esc(k)}</label>`).join('')}</fieldset>
      <label class="auswahl"><input type="checkbox" name="ohneNummern"${g.ohneNummern ? ' checked' : ''}> Ohne Nummern (z. B. Hobby, Trikot als Fanartikel)</label>
      <div class="zeile-2"><label>Nummern von<input name="von" type="number" min="0" max="99" value="${g.von}"></label><label>bis<input name="bis" type="number" min="0" max="99" value="${g.bis}"></label></div>
      <div class="zeile-2"><label>Ersatz von <span class="hinweis klein">(leer = keine)</span><input name="ersatzVon" type="number" min="0" max="99" value="${g.ersatzVon || ''}"></label><label>bis<input name="ersatzBis" type="number" min="0" max="99" value="${g.ersatzBis || ''}"></label></div>
      <label>Größen zur Auswahl <span class="hinweis klein">(optional, mit Komma; dann Pflicht für Kinder/Eltern)</span><input name="groessen" maxlength="200" value="${esc((g.groessen || []).join(', '))}" placeholder="z. B. 128, 140, 152, S, M, L"></label>
      ${r.trainer && r.trainer.length ? `<fieldset class="hallen-wahl"><legend>Trainer:innen dürfen eigene Designs einreichen</legend>${r.trainer.map((t) => `<label class="auswahl"><input type="checkbox" name="design" value="${esc(t.email)}"${(g.design || []).includes(t.email) ? ' checked' : ''}> ${esc(t.name)}</label>`).join('')}</fieldset>` : ''}
      <div class="knopf-reihe"><button type="submit" class="knopf knopf-klein">Speichern</button><button type="button" class="knopf knopf-klein knopf-leise" data-tr-abbrechen>Abbrechen</button>
        ${g.id ? '<button type="button" class="knopf knopf-klein knopf-leise" data-tr-loeschen>Gruppe löschen</button>' : ''}</div>
      <p class="meldung" role="status" aria-live="polite"></p></form>`;
}

/** Was aufgeklappt ist, merkt sich das Gerät (Kader-Karten, Varianten, Nummern, Sponsoren). */
function trikotOffen() { try { return new Set(JSON.parse(lesen('usce.trikot.offen') || '[]')); } catch (e) { return new Set(); } }
function trikotKnoten(id, kopf, inhalt, klasse, htmlId) {
  return `<details class="tr-knoten${klasse ? ' ' + klasse : ''}"${htmlId ? ` id="${esc(htmlId)}"` : ''} data-knoten="${esc(id)}"${trikotOffen().has(id) ? ' open' : ''}>
      <summary>${kopf}</summary><div class="tr-knoten-inhalt">${inhalt}</div></details>`;
}

/** 0.9.32: Trikot bezahlt? Bestand = Nummer eines bisherigen Mitglieds; neue Mitglieder (ab 1.1.2027) zahlen, Obmann hakt ab. */
function trikotBezahltMarke(r, g, m) {
  if (g.ohneNummern || m.bezahlt === 'bestand' || (!m.nummer && !m.neu && !m.bezahlt)) return '';   // 0.9.46: Bestand = grüner Haken statt Pille
  if (m.antrag) return '<span class="tr-bez tr-bez-offen">wartet auf Obmann</span>';   // 0.9.74; der Obmann sieht stattdessen Bestätigen/Ablehnen
  const text = m.bezahlt === 'ja' ? '✓ bezahlt' : '€ offen';
  const klasse = m.bezahlt ? 'tr-bez tr-bez-ok' : 'tr-bez tr-bez-offen';
  return r.darfVerwalten
    ? `<button type="button" class="${klasse}" data-tr-bezahlt="${m.bezahlt ? '' : '1'}" data-gruppe="${esc(g.id)}" data-id="${esc(m.id)}" title="${m.bezahlt ? 'Als offen markieren' : 'Als bezahlt abhaken'}">${text}${m.neu ? ' · neu' : ''}</button>`
    : `<span class="${klasse}">${text}${m.neu ? ' · neu' : ''}</span>`;
}

/** 0.9.46 (Basti 21.12.): Kopf mit Vor- UND Nachname darunter, kein Name und keine Kaderliste mehr daneben. Grüner Haken = Trikot aus Bestand. */
function trikotNummernListe(r, g, mitglieder) {
  // 0.9.122: gemeldete Trikots stehen für den Obmann zuerst, mit Bestätigen und Ablehnen übereinander
  const wartet = (m) => r.darfVerwalten && m.antrag, sortiert = mitglieder.filter(wartet).concat(mitglieder.filter((m) => !wartet(m)));
  return `<ul class="tr-nummern">${sortiert.map((m) => {
    const v = g.varianten.find((x) => x.id === m.stimme), bestand = m.bezahlt === 'bestand';
    const vor = m.vorname || '', nach = vor && m.name.endsWith(' ' + vor) ? m.name.slice(0, -vor.length - 1) : vor ? '' : m.name;
    const zwei = m.trikots || [];   // 0.9.117: mehrere Teams = mehrere Trikots
    const info = [zwei.length > 1 ? `<strong class="tr-zwei">${zwei.length} Trikots</strong>${zwei.filter((t) => t.id !== g.id).map((t) => `<span class="tr-zwei-zeile">${esc(t.name)}: ${t.nummer ? 'Nr. ' + t.nummer : 'offen'}</span>`).join('')}` : '', m.groesse ? 'Größe ' + esc(m.groesse) : '', v ? '👍 ' + esc(v.name) : ''].filter(Boolean).join(' · ');
    return `<li class="mit-kopf tr-mitglied"><div class="tr-person">${mitgliedKopf(m.kopf, vor || m.name)}<span class="tr-nachname">${esc(nach)}</span></div>
      ${wartet(m) ? trikotBestaetigenKnoepfe(m.id, g.id, m.nummer, info) + '</li>' : `<span class="hinweis klein tr-info">${info}</span>
      ${g.ohneNummern ? '' : r.darfNummern ? `<form class="tr-nr-form" data-gruppe="${esc(g.id)}" data-id="${esc(m.id)}"><input name="nummer" type="number" inputmode="numeric" min="0" max="99" value="${m.nummer || ''}" placeholder="Nr." aria-label="Nummer für ${esc(m.name)}"><button type="submit" class="knopf-mini tr-ok${bestand ? ' tr-bestand' : ''}" aria-label="Nummer speichern${bestand ? ' (Trikot aus Bestand)' : ''}"${bestand ? ' title="Trikot aus Bestand"' : ''}>${ikon('haken', 18)}</button><p class="meldung" role="status"></p></form>`
        : `<strong class="tr-nr">${m.nummer || '–'}</strong>${bestand ? `<span class="tr-ok tr-bestand" title="Trikot aus Bestand" role="img" aria-label="Trikot aus Bestand">${ikon('haken', 18)}</span>` : ''}`}${m.ersatz ? '<span class="tr-status">Ersatz</span>' : ''}${trikotBezahltMarke(r, g, m)}</li>`}`;
  }).join('') || '<li class="hinweis">Keine aktiven Mitglieder.</li>'}</ul>`;
}

function trikotGruppeKarte(r, g) {
  const frei = g.varianten.filter((v) => v.status === 'frei').length, antr = g.varianten.filter((v) => v.status === 'antrag').length;
  const obm = r.darfVerwalten;
  const variantKnopf = (v) => {
    if (obm && v.status === 'antrag') return `<div class="knopf-reihe"><button type="button" class="knopf-mini" data-tr-frei="${esc(v.id)}">Freigeben</button><button type="button" class="knopf-mini" data-tr-ab="${esc(v.id)}">Ablehnen</button></div>`;
    if (obm || (v.status !== 'frei' && g.darfDesign)) return `<button type="button" class="knopf-mini" data-tr-weg="${esc(v.id)}">Entfernen</button>`;
    return '';
  };
  const hochladen = obm ? (frei < 4) : g.darfDesign;
  const pflicht = r.pflicht || [];
  const varianten = `<h3 class="tag">Varianten (${frei} von höchstens 4) – die Mehrheit im Kader entscheidet</h3>
      <div class="tr-varianten">${g.varianten.map((v) => trikotVarianteHtml(v, g, variantKnopf(v))).join('') || '<p class="hinweis">Noch keine Varianten.</p>'}</div>
      ${hochladen ? `<form class="formular tr-hoch tr-var-form" data-gruppe="${esc(g.id)}"><label>${obm ? 'Neue Variante' : 'Eigenes Design einreichen'}<input name="name" maxlength="40" required placeholder="z. B. Heim schwarz-gold"></label>
        <label class="knopf knopf-klein knopf-leise pb-wahl">🖼️ Bild wählen<input type="file" name="datei" accept="image/*" hidden></label>
        ${!obm && pflicht.length ? `<label class="auswahl"><input type="checkbox" name="sponsorenOk"> Alle Pflicht-Sponsoren sind drauf: ${esc(pflicht.join(', '))}</label>` : ''}
        <button type="submit" class="knopf knopf-klein">${obm ? 'Hochladen' : 'Als Antrag an den Obmann'}</button><p class="meldung" role="status" aria-live="polite"></p></form>` : ''}`;
  // 0.9.46 (Basti 19.12.): eine Karte je Kader – Team-Knopf über die ganze Breite, darin zwei Knöpfe, die direkt darunter aufklappen
  const offen = trikotOffen();
  const klapp = (id, symbol, titel, info, inhalt) => `<button type="button" class="tr-klapp" data-tr-klapp="${esc(id)}" aria-expanded="${offen.has(id)}">${ikon(symbol, 20)}<span>${titel}<small>${info}</small></span><span class="tr-pfeil">${ikon('pfeil', 18)}</span></button>
      <div class="tr-klapp-inhalt" data-tr-inhalt="${esc(id)}"${offen.has(id) ? '' : ' hidden'}>${inhalt}</div>`;
  const teams = g.kader.map((k, i) => {
    const id = g.id + '|' + k, ms = g.mitglieder.filter((m) => m.kader.includes(k)), mit = ms.filter((m) => m.nummer).length, best = obm ? ms.filter((m) => m.antrag).length : 0;
    const zuBest = best ? ` · <strong class="tr-zu-best">${best} zu bestätigen</strong>` : '';
    return `<section class="karte tr-team" data-kader="${esc(k)}"${i === 0 ? ` id="tr-${esc(g.id)}"` : ''}>
      <button type="button" class="tr-team-knopf" data-tr-klapp="${esc(id)}" aria-expanded="${offen.has(id)}">${ikon('hemd', 24)}<span>${esc(k)}<small>${ms.length} Mitglied${ms.length === 1 ? '' : 'er'}${g.ohneNummern ? '' : ` · ${mit}/${ms.length} Nummern`}${antr ? ` · 📝 ${antr}` : ''}${zuBest}</small></span><span class="tr-pfeil">${ikon('pfeil', 20)}</span></button>
      <div class="tr-unterkarte" data-tr-inhalt="${esc(id)}"${offen.has(id) ? '' : ' hidden'}>
        <p class="hinweis klein">${g.kader.length > 1 || g.name !== k ? `Trikot <strong>${esc(g.name)}</strong>${g.kader.length > 1 ? ' gemeinsam mit ' + esc(g.kader.filter((x) => x !== k).join(', ')) : ''} · ` : ''}${esc(trikotBereich(g))}</p>
        ${klapp(id + '|varianten', 'bild', 'Trikot-Varianten', `${frei} zur Wahl${antr ? ` · ${antr} Antrag${antr === 1 ? '' : 'e'}` : ''}`, varianten)}
        ${klapp(id + '|nummern', g.ohneNummern ? 'person' : 'raute', g.ohneNummern ? 'Mitglieder' : 'Nummernvergabe', (g.ohneNummern ? `${ms.length} Mitglieder` : `${mit} von ${ms.length} vergeben`) + zuBest, trikotNummernListe(r, g, ms))}
        ${obm ? `<div class="tr-gruppe-knopf"><button type="button" class="knopf knopf-klein knopf-leise" data-tr-bearbeiten="${esc(g.id)}">Trikot-Gruppe bearbeiten</button><div class="tr-bearbeiten"></div></div>` : ''}
      </div></section>`;
  }).join('');
  // Gruppe ohne Kader: für den Obmann trotzdem erreichbar lassen
  return teams || (obm ? `<section class="karte tr-team" id="tr-${esc(g.id)}"><h2>${esc(g.name)}</h2><p class="hinweis">Noch kein Kader zugeordnet.</p><button type="button" class="knopf knopf-klein knopf-leise" data-tr-bearbeiten="${esc(g.id)}">Trikot-Gruppe bearbeiten</button><div class="tr-bearbeiten"></div></section>` : '');
}

function trikotOhneGruppe(r) {
  if (!r.darfVerwalten) return '';
  const drin = new Set(r.gruppen.flatMap((g) => g.kader));
  const rest = (r.kaderAlle || []).filter((k) => !drin.has(k));
  const weg = r.kaderAusgeblendet || [];
  if (!rest.length && !weg.length) return '';
  return '<section class="karte">' + trikotKnoten('ohne', `<span class="tr-k-titel">Ohne Trikot-Gruppe</span><span class="tr-k-info">${rest.length} Kader</span>`,
    `<ul class="tr-nummern">${rest.map((k) => `<li><span class="tr-name">${esc(k)}</span><span class="tr-knoepfe"><button type="button" class="knopf-mini" data-tr-neu-kader="${esc(k)}">+ Gruppe</button><button type="button" class="knopf-mini knopf-leise" data-tr-aus="${esc(k)}" title="Kader ohne eigenes Trikot ausblenden">ausblenden</button></span></li>`).join('')}</ul>
    ${weg.length ? `<p class="hinweis klein tr-ausgeblendet">Ausgeblendet (kein eigenes Trikot): ${weg.map((k) => `<button type="button" class="knopf-mini knopf-leise" data-tr-ein="${esc(k)}" title="wieder einblenden">${esc(k)} ↺</button>`).join(' ')}</p>` : ''}`, 'tr-gruppe') + '</section>';
}

async function trikotLaden() {
  const ziel = $('trInhalt');
  let r = await api('trikot', { token: lesen(SPEICHER.token) });
  if (!$('trInhalt')) return;
  if (r.fehler === 'SITZUNG') { sitzungBeenden(r.text); return; }
  if (!r.ok) { ziel.innerHTML = fehlerKarte(r.text || 'Nicht geladen.'); return; }
  r = bereichTrikot(r, ziel);   // 0.9.123 (bereich.js)
  const antraege = r.darfVerwalten ? r.gruppen.flatMap((g) => g.varianten.filter((v) => v.status === 'antrag').map((v) => ({ v, g }))) : [];
  ziel.innerHTML = `<section class="karte"><h2>Trikots</h2>
      <p class="hinweis klein">${r.darfVerwalten ? 'Je Trikot-Gruppe 2–4 Varianten zur Wahl. Mitglieder stimmen im Profil ab, wählen Nummer und (falls vorgegeben) Größe. Ersatz-Nummern vergibst du oder die Trainer:in.'
        : 'Nummern deiner Kader vergeben, auch Ersatz-Nummern (ohne Namen). ' + (r.gruppen.some((g) => g.darfDesign) ? 'Eigene Designs reichst du als Antrag beim Obmann ein.' : '')}</p>
      ${antraege.length ? `<p class="tr-hinweis">📝 ${antraege.length} Design-Antrag${antraege.length === 1 ? '' : 'e'} warte${antraege.length === 1 ? 't' : 'n'} auf deine Freigabe: ${antraege.map(({ v, g }) => `<a href="#trikot" data-tr-gehe="${esc(g.id)}">${esc(v.name)} (${esc(g.name)})</a>`).join(', ')}</p>` : ''}
      ${trikotBestaetigenHinweis(r)}
      ${r.darfVerwalten ? '<button type="button" class="knopf knopf-klein" id="trNeueGruppe">+ Trikot-Gruppe anlegen</button><div id="trNeuFormular"></div>' : ''}
      <p class="meldung" id="trMeldung" role="status" aria-live="polite"></p></section>
    ${trikotSponsorenKarte(r)}
    ${r.gruppen.map((g) => trikotGruppeKarte(r, g)).join('') || '<section class="karte"><p class="hinweis">Für deine Kader ist noch keine Trikot-Gruppe angelegt.</p></section>'}
    ${trikotBestaetigenRest(r)}
    ${trikotOhneGruppe(r)}`;
  trikotBilderLaden(ziel);
  trikotBestaetigenBinden(ziel);
  const merken = () => { try { localStorage.setItem('usce.trikot.offen', JSON.stringify(Array.from(ziel.querySelectorAll('details.tr-knoten[open]')).map((d) => d.dataset.knoten)
    .concat(Array.from(ziel.querySelectorAll('[data-tr-klapp][aria-expanded="true"]')).map((k) => k.dataset.trKlapp)))); } catch (x) { /* privat */ } };
  bilderLaden(ziel);   // 0.9.34: Profilbilder in den Trikot-Listen
  ziel.querySelectorAll('details.tr-knoten').forEach((d) => d.addEventListener('toggle', merken));
  const klappen = (k, auf) => { k.setAttribute('aria-expanded', String(auf)); const i = k.parentElement.querySelector(`[data-tr-inhalt="${CSS.escape(k.dataset.trKlapp)}"]`); if (i) i.hidden = !auf; };
  ziel.querySelectorAll('[data-tr-klapp]').forEach((k) => k.addEventListener('click', () => { klappen(k, k.getAttribute('aria-expanded') !== 'true'); merken(); }));
  ziel.querySelectorAll('[data-tr-gehe]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const g = $('tr-' + a.dataset.trGehe); if (!g) return;
    const team = g.querySelector('.tr-team-knopf'), v = g.querySelector('[data-tr-klapp$="|varianten"]');
    if (team) klappen(team, true);
    if (v) klappen(v, true);
    merken();
    (v || g).scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  ziel.querySelectorAll('[data-tr-best-gehe]').forEach((a) => a.addEventListener('click', (e) => {   // 0.9.122
    e.preventDefault();
    const id = a.dataset.trBestGehe, knopf = (x) => ziel.querySelector(`[data-tr-klapp="${CSS.escape(x)}"]`);
    const team = knopf(id), nummern = knopf(id + '|nummern');
    if (team) klappen(team, true);
    if (nummern) klappen(nummern, true);
    merken();
    const hin = nummern || $('trBestaetigen'); if (hin) hin.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  const meld = (el, t, f) => { if (el) { el.textContent = t; el.classList.toggle('fehler', !!f); } };
  const neu = () => setTimeout(trikotLaden, 700);
  const aufruf = async (aktion, daten, el) => {
    meld(el, 'Wird gespeichert …');
    const a = await api(aktion, Object.assign({ token: lesen(SPEICHER.token) }, daten), 60000);
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return a; }
    meld(el, a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'), !a.ok);
    if (a.ok) neu();
    return a;
  };
  const gruppeForm = (f) => {
    f.querySelector('[data-tr-abbrechen]').addEventListener('click', () => { f.remove(); });
    const weg = f.querySelector('[data-tr-loeschen]');
    if (weg) { let sicher = false; weg.addEventListener('click', () => {
      if (!sicher) { sicher = true; weg.textContent = 'Wirklich löschen? (Varianten weg, Nummern bleiben im Tab)'; weg.classList.add('knopf-warnung'); return; }
      aufruf('trikotGruppe', { id: f.dataset.gruppe, loeschen: true }, f.querySelector('.meldung'));
    }); }
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      schreibAnfrage(f, 'trikotGruppe', { id: f.dataset.gruppe, name: f.name.value.trim(), von: f.von.value, bis: f.bis.value, ersatzVon: f.ersatzVon.value, ersatzBis: f.ersatzBis.value,
        groessen: f.groessen.value, ohneNummern: f.ohneNummern.checked, kader: Array.from(f.querySelectorAll('input[name=kader]:checked')).map((c) => c.value),
        design: Array.from(f.querySelectorAll('input[name=design]:checked')).map((c) => c.value) }, neu);
    });
  };
  const neueGruppe = (kader) => {
    $('trNeuFormular').innerHTML = trikotGruppeFormular(r, kader ? { name: kader, kader: [kader], von: 1, bis: 39, ersatzVon: 40, ersatzBis: 59, groessen: [], design: [] } : null);
    const f = $('trNeuFormular').querySelector('form'); gruppeForm(f);
    if (kader) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  if ($('trNeueGruppe')) $('trNeueGruppe').addEventListener('click', () => neueGruppe(null));
  ziel.querySelectorAll('[data-tr-neu-kader]').forEach((k) => k.addEventListener('click', () => neueGruppe(k.dataset.trNeuKader)));
  ziel.querySelectorAll('[data-tr-aus], [data-tr-ein]').forEach((k) => k.addEventListener('click', () => {
    k.disabled = true;
    aufruf('trikotAusblenden', { kader: k.dataset.trAus || k.dataset.trEin, aus: !!k.dataset.trAus }, null);
  }));
  ziel.querySelectorAll('[data-tr-bearbeiten]').forEach((k) => k.addEventListener('click', () => {
    const box = k.nextElementSibling; box.innerHTML = trikotGruppeFormular(r, r.gruppen.find((g) => g.id === k.dataset.trBearbeiten)); gruppeForm(box.querySelector('form'));
  }));
  // Bild-Uploads (Varianten und Sponsorenlogos): Dateiname neben dem Knopf zeigen
  ziel.querySelectorAll('form.tr-hoch input[type=file]').forEach((i) => i.addEventListener('change', () => {
    const l = i.closest('label'); if (i.files[0]) l.firstChild.textContent = '✓ ' + i.files[0].name.slice(0, 24) + ' ';
  }));
  const hochladen = async (f, aktion, logo, daten) => {
    const m = f.querySelector('.meldung'), d = f.datei.files && f.datei.files[0];
    if (!d) { meld(m, 'Bitte ein Bild wählen.', true); return; }
    meld(m, 'Wird verkleinert …');
    let bild;
    try { bild = await trikotBildVorbereiten(d, logo); } catch (x) { meld(m, 'Dieses Bild kann nicht gelesen werden.', true); return; }
    schreibAnfrage(f, aktion, Object.assign({ name: f.name.value.trim(), bild }, daten), neu, 120000);
  };
  const fs = $('formSponsor');
  if (fs) fs.addEventListener('submit', (e) => { e.preventDefault(); hochladen(fs, 'trikotSponsor', true, { pflicht: fs.pflicht.checked }); });
  ziel.querySelectorAll('form.tr-var-form').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    hochladen(f, 'trikotVariante', false, { gruppe: f.dataset.gruppe, sponsorenOk: f.sponsorenOk ? f.sponsorenOk.checked : undefined });
  }));
  ziel.querySelectorAll('[data-sp-pflicht]').forEach((c) => c.addEventListener('change', () => aufruf('trikotSponsor', { id: c.dataset.spPflicht, pflicht: c.checked }, $('trSpMeldung'))));
  ziel.querySelectorAll('[data-sp-weg]').forEach((k) => k.addEventListener('click', () => aufruf('trikotSponsor', { id: k.dataset.spWeg, loeschen: true }, $('trSpMeldung'))));
  ziel.querySelectorAll('[data-tr-weg]').forEach((k) => k.addEventListener('click', () => aufruf('trikotVariante', { id: k.dataset.trWeg, loeschen: true }, $('trMeldung'))));
  ziel.querySelectorAll('[data-tr-frei]').forEach((k) => k.addEventListener('click', () => aufruf('trikotEntscheiden', { id: k.dataset.trFrei, entscheidung: 'frei' }, k.closest('figcaption').querySelector('.hinweis'))));
  ziel.querySelectorAll('[data-tr-ab]').forEach((k) => k.addEventListener('click', () => {
    const fc = k.closest('figcaption');
    if (fc.querySelector('form')) return;
    fc.insertAdjacentHTML('beforeend', `<form class="tr-ab-form"><input name="grund" maxlength="300" required placeholder="Grund (z. B. Sponsor fehlt)"><button type="submit" class="knopf-mini">Ablehnen</button><p class="meldung" role="status"></p></form>`);
    const f = fc.querySelector('form');
    f.grund.focus();
    f.addEventListener('submit', (e) => { e.preventDefault(); schreibAnfrage(f, 'trikotEntscheiden', { id: k.dataset.trAb, entscheidung: 'ab', grund: f.grund.value.trim() }, neu); });
  }));
  ziel.querySelectorAll('[data-tr-bezahlt]').forEach((k) => k.addEventListener('click', async () => {   // 0.9.32
    k.disabled = true;
    const a = await api('trikotBezahlt', { token: lesen(SPEICHER.token), ansicht: 'obmann', id: k.dataset.id, gruppe: k.dataset.gruppe, wert: k.dataset.trBezahlt === '1' });
    if (!a.ok) { k.disabled = false; k.title = a.text || 'Das hat nicht geklappt.'; k.classList.add('fehler'); return; }
    trikotLaden();
  }));
  ziel.querySelectorAll('form.tr-nr-form').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    schreibAnfrage(f, 'trikotNummer', { gruppe: f.dataset.gruppe, id: f.dataset.id, nummer: f.nummer.value }, neu);
  }));
}

/** 0.9.74: Mitglieder haben ein vorhandenes Trikot gemeldet, der Obmann bestätigt es. 0.9.122 (Basti 27.12.): direkt beim Team statt in einer eigenen Karte. */
function trikotBestaetigenKnoepfe(id, gruppe, nummer, info) {
  return `<div class="tr-best" data-id="${esc(id)}" data-gruppe="${esc(gruppe)}" data-nummer="${nummer}">
        <div class="tr-best-kopf"><strong class="tr-best-nr">Nr. ${nummer}</strong><span class="hinweis klein">${info}</span></div>
        <button type="button" class="pb-knopf" data-tr-best="1">${ikon('haken', 18)}<span>Bestätigen</span></button><button type="button" class="pb-knopf pb-knopf-umriss" data-tr-best="">Ablehnen</button>
        <p class="meldung" role="status" aria-live="polite"></p></div>`;
}

/** Meldungen, die bei keinem Team stehen (Kader ohne Trikot-Gruppe oder Kader inzwischen gewechselt). */
function trikotBestaetigenOhneTeam(r) {
  if (!r.darfVerwalten) return [];
  const beimTeam = new Set(r.gruppen.flatMap((g) => g.mitglieder.filter((m) => m.antrag && g.kader.some((k) => m.kader.includes(k))).map((m) => g.id + '|' + m.id)));
  return (r.bestaetigen || []).filter((x) => !beimTeam.has(x.gruppe + '|' + x.id));
}

/** Kurzer Hinweis oben: wo etwas wartet, ein Tipp öffnet die Nummernvergabe des Teams. */
function trikotBestaetigenHinweis(r) {
  const n = r.darfVerwalten ? (r.bestaetigen || []).length : 0;
  if (!n) return '';
  const orte = r.gruppen.flatMap((g) => g.kader.map((k) => ({ id: g.id + '|' + k, name: k, n: g.mitglieder.filter((m) => m.antrag && m.kader.includes(k)).length }))).filter((x) => x.n);
  const rest = trikotBestaetigenOhneTeam(r).length;
  if (rest) orte.push({ id: 'rest', name: 'Ohne Team', n: rest });
  return `<p class="tr-hinweis" id="trBestHinweis">👕 ${n} Trikot${n === 1 ? '' : 's'} zu bestätigen: ${orte.map((x) => `<a href="#trikot" data-tr-best-gehe="${esc(x.id)}">${esc(x.name)} (${x.n})</a>`).join(', ')}</p>`;
}

function trikotBestaetigenRest(r) {
  const l = trikotBestaetigenOhneTeam(r);
  if (!l.length) return '';
  return `<section class="karte" id="trBestaetigen"><h2>Trikots ohne Team · ${l.length}</h2>
      <p class="hinweis klein">Gemeldete Trikots von Mitgliedern, deren Kader keine passende Trikot-Gruppe hat.</p>
      <ul class="tr-nummern">${l.map((x) => `<li class="mit-kopf tr-mitglied"><div class="tr-person">${mitgliedKopf(x.kopf, x.vorname)}<span class="tr-nachname">${esc(x.nachname)}</span></div>
      ${trikotBestaetigenKnoepfe(x.id, x.gruppe, x.nummer, esc(x.gruppeName || (x.kader || []).join(', ')))}</li>`).join('')}</ul></section>`;
}

function trikotBestaetigenBinden(ziel) {
  ziel.querySelectorAll('[data-tr-best]').forEach((k) => k.addEventListener('click', async () => {
    const li = k.closest('.tr-best'), m = li.querySelector('.meldung'), alle = li.querySelectorAll('button');
    alle.forEach((x) => { x.disabled = true; }); m.classList.remove('fehler'); m.textContent = 'Wird gespeichert …';
    const a = await api('trikotBestand', { token: lesen(SPEICHER.token), ansicht: 'obmann', id: li.dataset.id, gruppe: li.dataset.gruppe, nummer: Number(li.dataset.nummer), wert: k.dataset.trBest === '1' });
    if (a.fehler === 'SITZUNG') { sitzungBeenden(a.text); return; }
    m.textContent = a.text || (a.ok ? 'Gespeichert.' : 'Das hat nicht geklappt.'); m.classList.toggle('fehler', !a.ok);
    if (!a.ok) { alle.forEach((x) => { x.disabled = false; }); return; }
    setTimeout(trikotLaden, 700);
  }));
}

/** Profil: je eigener Karte und Trikot-Gruppe Nummer, Größe und Stimme für eine Variante. */
async function trikotProfilLaden() {
  const ziel = $('profilTrikot');
  const r = await api('trikot', { token: lesen(SPEICHER.token), ansicht: 'spieler' });
  if (!$('profilTrikot') || !r.ok || !r.karten || !r.karten.length) return;
  ziel.innerHTML = r.karten.map((k) => k.gruppen.map((g) => {
    const belegt = new Set(g.belegt);
    const nummern = [];
    for (let n = g.von; n <= g.bis; n++) if (!belegt.has(n) || n === g.nummer) nummern.push(n);
    const frei = g.varianten;
    return `<section class="karte tr-profil" id="trp-${esc(k.id)}-${esc(g.id)}"><h2>👕 Trikot ${esc(g.name)}${r.karten.length > 1 ? ' · ' + esc(k.vorname) : ''}</h2>
      <form class="formular tr-wahl" data-id="${esc(k.id)}" data-gruppe="${esc(g.id)}">
        ${frei.length ? `<fieldset class="tr-varianten tr-wahl-var"><legend>Welche Variante gefällt dir? Die Mehrheit im Kader entscheidet.</legend>
          ${frei.map((v) => `<label class="tr-var-wahl"><input type="radio" name="stimme" value="${esc(v.id)}"${g.stimme === v.id ? ' checked' : ''}>${trikotVarianteHtml(v, g, '')}</label>`).join('')}</fieldset>`
          : '<p class="hinweis klein">Noch keine Varianten zur Wahl – der Obmann lädt sie hoch.</p>'}
        ${g.ohneNummern ? '' : g.ersatz ? `<p><strong>Nummer ${g.nummer}</strong> <span class="tr-status">Ersatz</span><span class="hinweis klein"> – Ersatztrikot ohne Namen; ändern nur Obmann oder Trainer:in.</span></p><input type="hidden" name="nummer" value="${g.nummer}">`
          : `<label>Trikotnummer <span class="hinweis klein">(je Trikot nur einmal; vergebene fehlen in der Liste)</span><select name="nummer"><option value="">– noch keine –</option>${nummern.map((n) => `<option value="${n}"${n === g.nummer ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`}
        ${g.groessen.length ? `<label>Größe <span class="hinweis klein">(Pflicht)</span><select name="groesse" required><option value="">– bitte wählen –</option>${g.groessen.map((x) => `<option${x === g.groesse ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}
        <button type="submit" class="knopf knopf-klein">Speichern</button><p class="meldung" role="status" aria-live="polite"></p>
      </form></section>`;
  }).join('')).join('');
  trikotBilderLaden(ziel);
  ziel.querySelectorAll('form.tr-wahl').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    const st = f.querySelector('input[name=stimme]:checked');
    schreibAnfrage(f, 'trikotWahl', { ansicht: 'spieler', id: f.dataset.id, gruppe: f.dataset.gruppe, nummer: f.nummer ? f.nummer.value : '', groesse: f.groesse ? f.groesse.value : '', stimme: st ? st.value : '' },
      () => setTimeout(() => profilLaden(benutzer), 1200));   // 0.9.74: auch der Trikot-Status oben kann sich ändern
  }));
}
