const CACHE_NAME = 'plo-pwa-v1-portrait3v3';
const CORE_ASSETS = [
  './',
  './index.html',
  './play.html',
  './manifest.json',
  './css/ui_hibit.css',
  './js/assetManifest.js',
  './js/spriteAnimator.js',
  './js/heroConfig.js',
  './js/audio.js',
  './js/isekaiBattle.js',
  './js/postBattle2Stage.js',
  './js/heroWardrobe.js',
  './assets/ui/9slice/panel_primary.png',
  './assets/ui/9slice/header_banner.png',
  './assets/ui/9slice/btn_gold_normal.png',
  './assets/ui/slots/slot_empty.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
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

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Always network-first for PHP APIs
  if (url.pathname.includes('/api/') || url.pathname.endsWith('.php')) {
    return;
  }
  event.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return resp;
      }).catch(() => cached);
      return cached || netFetch;
    })
  );
});
