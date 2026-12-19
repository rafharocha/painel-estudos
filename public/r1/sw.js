const R1_CACHE_NAME = 'treino-r1-v1';
const R1_ASSETS = [
  '/r1/',
  '/r1/index.html',
  '/r1/styles.css',
  '/r1/r1-svg.js',
  '/r1/r1-engine.js',
  '/r1/app.js',
  '/r1/manifest.webmanifest',
  '/r1/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(R1_CACHE_NAME).then((cache) => cache.addAll(R1_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('treino-r1-') && k !== R1_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/r1')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(R1_CACHE_NAME).then((cache) => cache.put('/r1/index.html', clone)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          return (await caches.match('/r1/index.html')) || (await caches.match('/r1/'));
        })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(R1_CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
