// USCE Vereinsapp – Grundgerüst (Startseite + Installation)
'use strict';

const APP_VERSION = '0.1.0';
document.getElementById('version').textContent = APP_VERSION;

// Service Worker registrieren (Offline-Fähigkeit, Installierbarkeit)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.warn('Service Worker nicht registriert:', err);
    });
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
