// Service worker registration with a safe update policy:
// a new version downloads in the background and is applied only while the app is hidden,
// so an update can never interrupt counting. Data lives in IndexedDB and is never touched.

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;

  let reloadWhenHidden = false;
  const hadController = !!navigator.serviceWorker.controller;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install: nothing to reload
    if (document.visibilityState === 'hidden') location.reload();
    else reloadWhenHidden = true;
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL, updateViaCache: 'none' });
      const applyIfWaiting = () => {
        if (reg.waiting && navigator.serviceWorker.controller) reg.waiting.postMessage('SKIP_WAITING');
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          if (reloadWhenHidden) location.reload();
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
