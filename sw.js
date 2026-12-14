// USCE Vereinsapp – Service Worker
// Bei jeder Änderung an den App-Dateien CACHE_NAME hochzählen, damit Geräte die neue Version laden.
'use strict';

const CACHE_NAME = 'usce-app-v10';
const APP_DATEIEN = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './bilder/kopf-widder.jpg'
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
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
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
