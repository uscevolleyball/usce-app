// USCE Vereinsapp – Service Worker
// Bei jeder Änderung an den App-Dateien CACHE_NAME hochzählen, damit Geräte die neue Version laden.
'use strict';

const CACHE_NAME = 'usce-app-v80';
const APP_DATEIEN = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './fanshop.js',
  './fans.js',
  './ferien.js',
  './app.js',
  './tutorial.js',
  './layout.js',
  './sprache.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './bilder/kopf-widder.jpg',
  './vendor/qrcode/qrcode.js',
  './vendor/jsqr/jsQR.js'
];

self.addEventListener('install', (event) => {
  // cache: 'reload' umgeht den HTTP-Cache, damit wirklich die neue Version gespeichert wird
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(APP_DATEIEN.map((u) => new Request(u, { cache: 'reload' })))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE_NAME && n !== 'usce-insta').map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // später: Apps-Script-Aufrufe nie cachen

  // Emblem: immer frisch vom Server (ohne HTTP-Cache), offline die letzte Version
  if (url.pathname.endsWith('/emblem/aktuell.png')) {
    const schluessel = new Request(url.origin + url.pathname);
    event.respondWith(
      fetch(schluessel, { cache: 'no-store' })
        .then((antwort) => {
          if (antwort.ok) {
            const kopie = antwort.clone();
            caches.open(CACHE_NAME).then((c) => c.put(schluessel, kopie));
          }
          return antwort;
        })
        .catch(() => caches.match(schluessel))
    );
    return;
  }

  // Seite: zuerst Netz (mit Rückfrage beim Server), offline aus dem Cache
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((antwort) => {
          if (antwort.ok) {
            const kopie = antwort.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', kopie));
          }
          return antwort;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Übrige App-Dateien: zuerst Cache (neue Versionen kommen über CACHE_NAME)
  event.respondWith(caches.match(req).then((r) => r || fetch(req)));
});

// ── Push-Nachrichten (Firebase Cloud Messaging, nur Datennachrichten) ──
// Jede Push-Nachricht muss sichtbar angezeigt werden (iOS entzieht sonst die Erlaubnis).
self.addEventListener('push', (event) => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch (e) { p = { data: { text: event.data && event.data.text() } }; }
  const d = p.data || p.notification || {};
  const titel = d.titel || d.title || 'USC Eugendorf Volleyball';
  event.waitUntil(self.registration.showNotification(titel, {
    body: d.text || d.body || '',
    icon: './icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || './' }
  }));
});

// Tipp auf die Nachricht: offene App nach vorne holen und Seite wechseln, sonst App öffnen
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const ziel = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((fenster) => {
      const offen = fenster.find((f) => f.url.startsWith(self.registration.scope));
      if (offen) return offen.focus().then((f) => (f && f.navigate ? f.navigate(ziel) : f));
      return self.clients.openWindow(ziel);
    })
  );
});
