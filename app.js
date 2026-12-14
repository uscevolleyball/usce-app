// USCE Vereinsapp – Startseite, Installation, Anmeldung
'use strict';

const APP_VERSION = '0.2.0';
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

// ───────────── Anmeldung und Sitzung (Phase A) ─────────────

const API_URL = ((window.USCE_CONFIG || {}).apiUrl || '').trim();
const SPEICHER = { token: 'usce.token', benutzer: 'usce.benutzer', email: 'usce.email' };
const $ = (id) => document.getElementById(id);

function lesen(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function schreiben(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* privat */ } }

/** Anfrage an die Apps-Script-Web-App. text/plain vermeidet die CORS-Vorabanfrage. */
async function api(aktion, daten = {}) {
  if (!API_URL) return { ok: false, fehler: 'NICHT_BEREIT', text: 'Die Anmeldung ist noch nicht eingerichtet.' };
  const abbruch = new AbortController();
  const timer = setTimeout(() => abbruch.abort(), 25000);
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
  $('installieren').hidden = false;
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
  prae: { titel: 'PRAE', sichtbar: (b) => hatRolle(b, 'trainer'), zeichnen: seitePrae },
  obmann: { titel: 'Obmann', sichtbar: (b) => hatRolle(b, 'obmann'), zeichnen: seiteObmann }
};

function hatRolle(b, r) { return !!b && (b.rollen || []).indexOf(r) >= 0; }

function appZeigen(b) {
  benutzer = b;
  $('ansichtLogin').hidden = true;
  $('ansichtApp').hidden = false;
  const navi = $('navi');
  navi.innerHTML = Object.keys(SEITEN).filter((k) => SEITEN[k].sichtbar(b))
    .map((k) => `<a href="#${k}" data-seite="${k}">${SEITEN[k].titel}</a>`).join('');
  navi.hidden = false;
  document.body.classList.add('mit-navi');
  seiteZeichnen();
}

function seiteZeichnen() {
  if (!benutzer) return;
  let name = (location.hash || '#start').slice(1);
  if (!SEITEN[name] || !SEITEN[name].sichtbar(benutzer)) name = 'start';
  $('navi').querySelectorAll('a').forEach((a) => {
    const aktiv = a.dataset.seite === name;
    a.classList.toggle('aktiv', aktiv);
    if (aktiv) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('installieren').hidden = name !== 'start';
  $('seite').innerHTML = SEITEN[name].zeichnen(benutzer);
  const ab = $('knopfAbmelden');
  if (ab) ab.addEventListener('click', abmelden);
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', seiteZeichnen);

const ROLLEN_NAME = { obmann: 'Obmann / Vorstand', trainer: 'Trainer:in' };

function bald(titel, text) {
  return `<section class="karte"><h2>${esc(titel)}</h2><p>${esc(text)}</p>
    <p class="hinweis">Kommt in der nächsten Ausbaustufe.</p></section>`;
}

function seiteStart(b) {
  const rollen = (b.rollen || []).map((r) => `<span class="marke">${esc(ROLLEN_NAME[r] || r)}</span>`).join(' ');
  return `<section class="karte">
      <h2>Hallo ${esc(b.vorname || b.name)}</h2>
      <p>${rollen || '<span class="hinweis">Keine Rolle hinterlegt</span>'}</p>
      <p class="hinweis">Angemeldet als ${esc(b.email)}</p>
    </section>
    <section class="karte">
      <h2>Was hier entsteht</h2>
      <ul class="liste">
        ${hatRolle(b, 'trainer') ? '<li><a href="#termine">Meine Trainings</a> und die nächsten 7 Tage</li><li><a href="#prae">Stunden und PRAE</a> je Monat</li>' : ''}
        ${hatRolle(b, 'obmann') ? '<li><a href="#obmann">PRAE-Übersicht</a> aller Trainer:innen und Hallensperren</li>' : ''}
      </ul>
    </section>
    <section class="karte">
      <button class="knopf knopf-leise" type="button" id="knopfAbmelden">Abmelden</button>
    </section>`;
}

function seiteTermine(b) {
  return bald('Termine', hatRolle(b, 'obmann')
    ? 'Alle Trainings mit Status, Hallensperren und Ferien; als Trainer:in zusätzlich deine eigenen Kader.'
    : 'Deine Trainings mit Status, Hallensperren und Ferien.');
}

function seitePrae() {
  return bald('Stunden und PRAE', 'Deine Stunden und Trainings je Monat, Lohn und PRAE-Status (übermittelt, freigegeben, überwiesen).');
}

function seiteObmann() {
  return bald('Obmann', 'PRAE-Übersicht aller Trainer:innen, Budget-Kennzahlen und Hallensperren.');
}

async function abmelden() {
  const token = lesen(SPEICHER.token);
  schreiben(SPEICHER.token, null);
  schreiben(SPEICHER.benutzer, null);
  benutzer = null;
  document.body.classList.remove('mit-navi');
  loginZeigen();
  if (token) api('abmelden', { token }); // Ergebnis egal; lokal ist abgemeldet
}

/** Start: mit gespeicherter Sitzung sofort anzeigen, dann im Hintergrund prüfen. */
async function starten() {
  const token = lesen(SPEICHER.token);
  const gespeichert = benutzerAusSpeicher();
  if (!token || !gespeichert) { loginZeigen(); return; }
  appZeigen(gespeichert);
  const r = await api('ich', { token });
  $('offlineHinweis').hidden = r.fehler !== 'NETZ';
  if (r.ok) {
    schreiben(SPEICHER.benutzer, JSON.stringify(r.benutzer));
    if (JSON.stringify(r.benutzer) !== JSON.stringify(gespeichert)) appZeigen(r.benutzer);
  } else if (r.fehler === 'SITZUNG') {
    schreiben(SPEICHER.token, null);
    schreiben(SPEICHER.benutzer, null);
    benutzer = null;
    document.body.classList.remove('mit-navi');
    loginZeigen();
    meldung(r.text || 'Bitte neu anmelden.', true);
  }
}

window.addEventListener('online', () => { $('offlineHinweis').hidden = true; });
starten();
