// Service worker registration with a safe update policy:
// a new version downloads in the background and is applied only while the app is hidden,
// so an update can never interrupt counting. Data lives in IndexedDB and is never touched.

interface Hooks {
  /** Resolves when every pending local write is committed. */
  flush: () => Promise<void>;
  /** False while the user is in the middle of something (counting): the update waits. */
  canReload: () => boolean;
}

export function registerServiceWorker(hooks: Hooks): void {
  if (!('serviceWorker' in navigator)) return;

  const reload = async () => {
    if (!hooks.canReload()) return;
    try { await hooks.flush(); } catch { /* the write error is already shown; reload anyway */ }
    location.reload();
  };

  let reloadWhenHidden = false;
  const hadController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install: nothing to reload
    reloadWhenHidden = true;
    if (document.visibilityState === 'hidden') void reload();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL, updateViaCache: 'none' });
      const applyIfWaiting = () => {
        if (reg.waiting && navigator.serviceWorker.controller && hooks.canReload()) reg.waiting.postMessage('SKIP_WAITING');
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          if (reloadWhenHidden) void reload();
          else applyIfWaiting();
        } else {
          reg.update().catch(() => {});
        }
      });
    } catch (err) {
      console.warn('[dima] service worker registration failed', err);
    }
  });
}
