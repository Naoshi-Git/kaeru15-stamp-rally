const CACHE_NAME = 'kaeru15-rally-v5';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/mascot-dance.gif',
  './assets/frog-mascot.webp',
  './assets/frog-welcome.webp',
  './assets/frog-cheer.webp',
  './assets/frog-warm.webp',
  './assets/frog-award.webp',
  './assets/daisen-park-cg.webp',
  './assets/celebration-bg.webp',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './images/stamps/stamp-ennichi.png',
  './images/stamps/stamp-stage.png',
  './images/stamps/stamp-yosakoi.png',
  './images/stamps/stamp-kitchen.png',
  /*__VITE_BUILT_ASSETS__*/
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.allSettled(CORE_ASSETS.map((asset) => cache.add(asset))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});
