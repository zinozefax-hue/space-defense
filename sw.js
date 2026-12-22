// Lets the installed game open without internet. Online it always takes the newest files.
const CACHE = 'mars';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/config.js', 'js/engine.js', 'js/art.js', 'js/creatures.js', 'js/render.js', 'js/sound.js', 'js/main.js', 'fonts/heebo-hebrew-wght-normal.woff2', 'fonts/heebo-latin-wght-normal.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try { const fresh = await fetch(e.request); if (fresh.ok) cache.put(e.request, fresh.clone()); return fresh; }
    catch { return (await cache.match(e.request, { ignoreSearch: true })) || Response.error(); }
  })());
});
