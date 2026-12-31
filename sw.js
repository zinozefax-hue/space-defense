// Lets the installed game open without internet. Online it always takes the newest files.
const CACHE = 'mars';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/config.js', 'js/maps.js', 'js/engine.js', 'js/art.js', 'js/creatures.js', 'js/cosmic.js', 'js/hero.js', 'js/render.js', 'js/sound.js', 'js/main.js', ...['laser-3', 'particle-2', 'missile-1', 'missile-hit-1', 'tesla-1', 'barrel-4', 'kill-1', 'leak-1', 'build-1', 'upgrade-1', 'boss-1', 'waveDone-1', 'won-3', 'lost-1', 'lay-1', 'missile-4', 'tesla-3', 'tesla-4', 'barrel-1', 'sell-1'].map((s) => `sounds/${s}.wav`), 'fonts/heebo-hebrew-wght-normal.woff2', 'fonts/heebo-latin-wght-normal.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(e.request, { cache: 'no-cache' }); // ask the site every time: the browser's own memory may be ten minutes old
      if (!fresh.ok) return fresh;
      const headers = new Headers(fresh.headers); headers.set('cache-control', 'no-cache'); // and the page must not keep old files either
      const page = new Response(fresh.body, { status: 200, headers });
      cache.put(e.request, page.clone());
      return page;
    }
    catch { return (await cache.match(e.request, { ignoreSearch: true })) || Response.error(); }
  })());
});
