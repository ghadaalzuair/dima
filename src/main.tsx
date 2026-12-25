import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/today.css';
import './styles/counting.css';
import './styles/record.css';
import './styles/forms.css';
import { App } from './App';
import { requestPersistence } from './lib/db';
import { Store } from './lib/store';
import { StoreContext } from './lib/useStore';
import { refreshStatusBar } from './lib/statusBar';
import { registerServiceWorker } from './sw-register';

const store = new Store();
const ready = store.init().catch((err) => {
  console.error('[dima] could not open local storage', err);
});
// Ask, on every launch, that the browser never evicts the user's record under storage pressure.
void ready.then(() => requestPersistence());

const appEl = document.createElement('div');
appEl.className = 'app';
document.getElementById('root')!.appendChild(appEl);

const splash = document.getElementById('splash');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (splash) appEl.classList.add('settle');

createRoot(appEl).render(
  <StrictMode>
    <StoreContext.Provider value={store}>
      <App />
    </StoreContext.Provider>
  </StrictMode>,
);

// Launch: the splash holds three seconds, long enough to read the hadith (a tap skips it), then dissolves while Today settles.
// Data loads underneath; we never wait on it longer than the hold.
if (splash) {
  const hold = reduce ? 2400 : 3000;
  const fade = reduce ? 300 : 700;
  const wait = Math.max(0, hold - performance.now());
  const maxData = new Promise((r) => setTimeout(r, 1600));
  const held = new Promise<void>((r) => {
    setTimeout(r, wait);
    splash.addEventListener('pointerdown', () => r(), { once: true });
  });
  Promise.all([held, Promise.race([ready, maxData])]).then(() => {
    splash.classList.add('out');
    appEl.classList.add('settle-go');
    appEl.classList.remove('settle');
    setTimeout(() => {
      splash.remove();
      refreshStatusBar();
      appEl.classList.remove('settle-go');
    }, fade + 150);
  });
}

// Fonts must be the real bundled faces, never a silent fallback.
if (document.fonts) {
  const faces = ["400 16px 'Plex Arabic'", "500 16px 'Plex Arabic'", "500 22px 'Noto Naskh Arabic'"];
  Promise.all(faces.map((f) => document.fonts.load(f, 'ديمة ٦٧'))).then(() => {
    const ok = faces.every((f) => document.fonts.check(f, 'ديمة ٦٧'));
    document.documentElement.dataset.fonts = ok ? 'ok' : 'missing';
    if (!ok) console.error('[dima] bundled fonts failed to load — rendering would fall back');
  });
}

if (import.meta.env.PROD) {
  registerServiceWorker({
    flush: () => store.flush(),
    canReload: () => document.documentElement.dataset.busy !== '1',
  });
}
