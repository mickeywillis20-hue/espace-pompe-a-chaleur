// Service worker de l'Espace pompe a chaleur de Julu.
const CACHE_NAME = 'espace-pac-v2';

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith('app.js')) {
    event.respondWith(
      fetch(request).then((response) => {
        if (!response || !response.ok) return response;
        return response.text().then((text) => {
          const patched = 'window.__pac_top = true;\n' + text
            .split('renderDIagrams').join('renderDiagrams')
            .split("addEventListener('DOMContentLoaded', err)").join("addEventListener('DOMContentLoaded', init)")
            .split("} else {\n    init();\n  }").join("} else {\n    try { init(); } catch (e) { console.error('INITERR', e && e.stack ? e.stack : e); }\n  }")
            .split('.natch(').join('.catch(')
            .split("RES.power.textContent = \u2014';").join("RES.power.textContent = '\\u2014';")
          const patchedResponse = new Response(patched, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
          caches.open(CACHE_NAME).then((cache) => cache.put(request, patchedResponse.clone()));
          return patchedResponse;
        });
      }).catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === 'navigate') {
            return caches.match('./index.html').then((fallback) => fallback || Response.error());
          }
          return new Response('', { status: 503, statusText: 'Hors ligne' });
        });
      return cached || network;
    })
  );
});
