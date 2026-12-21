const STATIC_CACHE = 'basha-misr-static-v9';
const IMAGE_CACHE = 'basha-misr-images-permanent-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './images/logoso.png',
  './images/default.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== IMAGE_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1) الصور: Cache First دائم للسرعة القصوى
  if (req.destination === 'image' || url.pathname.includes('/images/')) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put(req, fresh.clone());
          }
          return fresh;
        } catch (err) {
          return (await cache.match('./images/default.jpg')) || Response.error();
        }
      })
    );
    return;
  }

  // 2) بيانات الشيت وFirebase: Network First مع fallback للكاش
  if (url.hostname.includes('docs.google.com') || url.hostname.includes('firebaseio.com')) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
    return;
  }

  // 3) ملفات التطبيق الأساسية: Network First مع fallback للكاش
  event.respondWith(
    fetch(req)
      .then((fresh) => {
        if (fresh && fresh.ok && url.origin === self.location.origin) {
          const copy = fresh.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(req, copy));
        }
        return fresh;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
