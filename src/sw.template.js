/* ديمة service worker — generated at build time from src/sw.template.js.
   Offline-first: the whole app shell is precached on install and served from the cache.
   It only ever reads IndexedDB (to name what is left in the reminder), so updates can never affect the user's records. */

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

/* ---------- The end-of-day reminder ----------
   The push carries no content. What is left today is read here, on the device. */

const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

function readToday() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('dima');
    open.onupgradeneeded = () => open.transaction.abort(); // never create or change the database here
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(['wirds', 'days', 'meta'], 'readonly');
      const get = (store, key) => tx.objectStore(store).get(key);
      const wirds = tx.objectStore('wirds').getAll();
      const prefs = get('meta', 'prefs');
      let day;
      prefs.onsuccess = () => {
        const now = new Date(Date.now() - (prefs.result?.dayStartHour === 3 ? 3 : 0) * 3600000);
        const p = (n) => String(n).padStart(2, '0');
        day = get('days', `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`);
      };
      tx.oncomplete = () => {
        db.close();
        const counts = new Map((day.result?.entries ?? []).map((e) => [e.wirdId, e.count]));
        resolve(
          wirds.result
            .filter((w) => !w.archivedOn)
            .sort((a, b) => a.order - b.order)
            .map((w) => ({ name: w.name, target: w.target, count: Math.min(counts.get(w.id) ?? 0, w.target) })),
        );
      };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

function reminderText(list) {
  const left = list.filter((w) => w.count < w.target);
  if (list.length && !left.length) return { title: 'أتممت أورادك اليوم', body: 'تقبّل الله منك.' };
  if (!left.length) return { title: 'ديمة', body: 'افتح ديمة لترى أورادك اليوم.' };
  const short = (name) => {
    const s = name.replace(/[ً-ٰٟۖ-ۭـ]/g, '');
    return s.length > 44 ? s.slice(0, 42).trimEnd() + '…' : s;
  };
  const lines = left.slice(0, 3).map((w) => (w.target === 1 ? short(w.name) : `${short(w.name)}، ${AR(w.count)} من ${AR(w.target)}`));
  if (left.length > 3) lines.push(`وغيرها: ${AR(left.length - 3)}`);
  return { title: left.length === 1 ? 'بقي ورد لم تتمّه اليوم' : 'بقيت أوراد لم تتمّها اليوم', body: lines.join('\n') };
}

self.addEventListener('push', (event) => {
  event.waitUntil(
    readToday()
      .catch(() => [])
      .then((list) => {
        const { title, body } = reminderText(list);
        return self.registration.showNotification(title, {
          body, tag: 'dima-reminder', renotify: true, lang: 'ar', dir: 'rtl',
          icon: new URL('icons/icon-192.png', self.registration.scope).href,
        });
      }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) =>
      all.length ? all[0].focus() : self.clients.openWindow(self.registration.scope),
    ),
  );
});
