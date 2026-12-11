'use strict';
// Keeps the phone app itself on the phone, so it opens without a connection (or a slow one). Game
// information, pictures and your account always come fresh from the network: only the app's own files
// are kept. build/phone.js fills in the cache name (a hash of the files) and the file list.

const CACHE = 'ta-phone-682dcad5bdbf';
const FILES = ["./","app.js","styles.css","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","fonts/dm-sans-latin-wght-normal.woff2","fonts/jetbrains-mono-latin-wght-normal.woff2"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ta-phone-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // The page: the newest from the network when there is one, else the kept copy. Other files: the kept copy.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('./', { ignoreSearch: true })));
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
