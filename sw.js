const CACHE_NAME = 'aethra-codex-v6';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-16.png',
  './icon-32.png',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {}) // don't fail install if precache hiccups — runtime caching still works
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Stale-while-revalidate for same-origin GET requests only.
// Cross-origin requests (Google Fonts, Pusher, the chat API on Vercel) are
// left alone — the chat needs live network and shouldn't be cached.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isPageRequest = req.mode === 'navigate' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname === '/';

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() => cached);

      // Always check the network for HTML so a published codex update appears
      // on the next page load; retain cached HTML as the offline fallback.
      return isPageRequest ? network.then((resp) => resp || cached) : (cached || network);
    })
  );
});
