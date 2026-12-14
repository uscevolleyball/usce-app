// USCE Vereinsapp – Service Worker
// Bei jeder Änderung an den App-Dateien CACHE_NAME hochzählen, damit Geräte die neue Version laden.
'use strict';

const CACHE_NAME = 'usce-app-v1';
const APP_DATEIEN = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_DATEIEN))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((namen) =>
      Promise.all(namen.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // später: Apps-Script-Aufrufe nie cachen

  // Emblem und Seite: zuerst Netz (damit ein Emblemwechsel sofort sichtbar ist), offline aus dem Cache
  const zuerstNetz = req.mode === 'navigate' || url.pathname.includes('/emblem/');

  if (zuerstNetz) {
    event.respondWith(
      fetch(req)
        .then((antwort) => {
          if (antwort.ok) {
            const kopie = antwort.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, kopie));
          }
          return antwort;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Übrige App-Dateien: zuerst Cache
  event.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
