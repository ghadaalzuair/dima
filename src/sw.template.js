/* ديمة service worker — generated at build time from src/sw.template.js.
   Offline-first: the whole app shell is precached on install and served from the cache.
   It never touches IndexedDB, so updates can never affect the user's records. */

const VERSION = '__VERSION__';
const CACHE = 'dima-' + VERSION;
const ASSETS = __ASSETS__; // relative to the registration scope (works at / or /repo/)

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(ASSETS.map((p) => new Request(new URL(p, self.registration.scope), { cache: 'reload' })));
      // First install: take over right away so the app works offline after the first visit.
      // Updates wait until the page asks (it does so while hidden, never mid-count).
      if (!self.registration.active) await self.skipWaiting();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('dima-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        return (await cache.match(self.registration.scope)) || fetch(req);
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req, { ignoreSearch: true, ignoreVary: true });
      return hit || fetch(req);
    })(),
  );
});
