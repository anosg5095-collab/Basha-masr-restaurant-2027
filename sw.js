const CACHE_NAME = 'basha-misr-restaurant-v2';
const ASSETS_TO_CACHE = [
  'index.html',
  'manifest.json',
  'images/logoso.png'
];

// تثبيت الـ Service Worker وحفظ الملفات الأساسية
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

// تنظيف الكاش القديم عند تحديث الملف
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME && !cache.startsWith('basha-misr-images-')) {
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// إدارة الطلبات (الإنترنت أولاً لضمان التحديث التلقائي الفوري للزبون)
self.addEventListener('fetch', (event) => {
  // عدم عمل كاش لطلبات Google Sheets CSV و Firebase لضمان التحديث الفوري
  if (
    event.request.url.includes('docs.google.com') ||
    event.request.url.includes('firebaseio.com')
  ) {
    return event.respondWith(fetch(event.request));
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && event.request.method === 'GET') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request);
      })
  );
});
