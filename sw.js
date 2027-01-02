const CACHE_NAME = 'hometrainer-pwa-v57';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/clickride-192.png',
  './icons/clickride-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL.map(path => new Request(path, {cache: 'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('hometrainer-pwa-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const appPath = new URL('./', self.location).pathname;
    const cacheKey = url.pathname === appPath || url.pathname === `${appPath}index.html`
      ? './index.html' : request;
    event.respondWith(
      // GitHub Pages autorise 10 min de cache : on revalide toujours la page auprès du serveur
      fetch(request.url, {cache: 'no-cache', credentials: 'same-origin'})
        .then(response => response.redirected ? fetch(request) : response)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy)));
          }
          return response;
        })
        .catch(() => caches.match(cacheKey))
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(cached => cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }))
  );
});
