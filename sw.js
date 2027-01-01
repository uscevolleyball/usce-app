// USCE Vereinsapp – Service Worker
// Bei jeder Änderung an den App-Dateien CACHE_NAME hochzählen, damit Geräte die neue Version laden.
'use strict';

const CACHE_NAME = 'usce-app-v159';
const EMBLEM_CACHE = 'usce-emblem';   // bleibt bei einem App-Update erhalten
const APP_DATEIEN = [
  './',
  './index.html',
  './style.css',
  './config.js',
  './fanshop.js',
  './fans.js',
  './ferien.js',
  './saisonplan.js',
  './kalender.js',
  './zusage.js',
  './camp.js',
  './mitglieder.js',
  './bereich.js',
  './app.js',
  './tutorial.js',
  './einstieg.js',
  './layout.js',
  './sprache.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './bilder/kopf-widder.jpg',
  './bilder/widder-herr.webp',
  './bilder/widder-dame.webp',
  './vendor/qrcode/qrcode.js',
  './vendor/jsqr/jsQR.js'
];

self.addEventListener('install', (event) => {
  // 0.9.105: 'no-cache' fragt bei jeder Datei am Server nach und lädt nur, was sich wirklich geändert hat (Bilder und Bibliotheken bleiben meist gleich)
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(APP_DATEIEN.map((u) => new Request(u, { cache: 'no-cache' })))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== CACHE_NAME && n !== EMBLEM_CACHE && n !== 'usce-insta').map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // später: Apps-Script-Aufrufe nie cachen

  // Emblem (0.9.62): sofort aus dem Gerät. Die App fragt danach mit ?pruefen=1 nach, ob es ein neues gibt (siehe emblemPruefen)
  if (url.pathname.endsWith('/emblem/aktuell.png')) {
    event.respondWith(url.searchParams.has('pruefen') ? emblemPruefen(url) : emblemAntwort(url));
    return;
  }

  // Visitenkarte (0.9.75, iPhone): von der App kurz im Gerät abgelegt, siehe kontaktSpeichern in app.js
  if (url.pathname.endsWith('/kontakt.vcf')) {
    event.respondWith(caches.match(url.origin + url.pathname, { cacheName: 'usce-kontakt' }).then((r) => r || Response.redirect('./', 302)));
    return;
  }

  // Seite (0.9.62): sofort aus dem Gerät, ohne auf das Netz zu warten. index.html wird NICHT einzeln nachgeladen:
  // Alle App-Dateien kommen gemeinsam mit der neuen CACHE_NAME, sonst passt die Seite nicht zum Programm.
  if (req.mode === 'navigate') {
    const start = new URL('./', self.registration.scope).pathname;
    if (url.pathname !== start && url.pathname !== start + 'index.html') return;   // andere Dateien normal öffnen
    event.respondWith(ausDemGeraet('./index.html').then((r) => r || fetch(req)));
    return;
  }

  // Übrige App-Dateien: zuerst Cache (neue Versionen kommen über CACHE_NAME)
  event.respondWith(ausDemGeraet(req).then((r) => r || fetch(req)));
});

/** Datei aus dem Speicher dieser Version; sonst aus einem der übrigen Speicher. */
const ausDemGeraet = (was) => caches.match(was, { cacheName: CACHE_NAME }).then((r) => r || caches.match(was));

let emblemLaedt = null;   // gleichzeitige Anfragen teilen sich einen Abruf
const emblemSchluessel = (url) => url.origin + url.pathname;

async function emblemAntwort(url) {
  const da = await caches.match(emblemSchluessel(url), { cacheName: EMBLEM_CACHE });
  if (da) return da;
  if (!emblemLaedt) emblemLaedt = emblemHolen(url, null).finally(() => { emblemLaedt = null; });
  return (await emblemLaedt).clone();
}

/** Nur fragen, ob sich das Emblem geändert hat: 204 = unverändert (ein paar Byte), 200 = neues Bild. */
async function emblemPruefen(url) {
  const da = await caches.match(emblemSchluessel(url), { cacheName: EMBLEM_CACHE });
  try {
    const r = await emblemHolen(url, da && da.headers.get('ETag'));
    return r.ok ? r : new Response(null, { status: 204 });
  } catch (e) { return new Response(null, { status: 204 }); }   // offline: das bisherige bleibt
}

async function emblemHolen(url, etag) {
  const r = await fetch(emblemSchluessel(url), { cache: 'no-store', headers: etag ? { 'If-None-Match': etag } : {} });
  if (r.ok) await (await caches.open(EMBLEM_CACHE)).put(emblemSchluessel(url), r.clone());
  return r;
}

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
