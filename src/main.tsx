import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';
import { Store } from './lib/store';
import { StoreContext } from './lib/useStore';
import { registerServiceWorker } from './sw-register';

const store = new Store();
const ready = store.init().catch((err) => {
  console.error('[dima] could not open local storage', err);
});

const appEl = document.createElement('div');
appEl.className = 'app';
document.getElementById('root')!.appendChild(appEl);

const splash = document.getElementById('splash');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (splash && !reduce) appEl.classList.add('settle');

createRoot(appEl).render(
  <StrictMode>
    <StoreContext.Provider value={store}>
      <App />
    </StoreContext.Provider>
  </StrictMode>,
);

// Launch: splash holds 1.3 s (0.9 s with Reduce Motion), then dissolves while Today settles 6 pt → 0.
// Data loads under the splash; we never wait on it longer than the hold.
if (splash) {
  const hold = reduce ? 900 : 1300;
  const fade = reduce ? 350 : 500;
  const wait = Math.max(0, hold - performance.now());
  const maxData = new Promise((r) => setTimeout(r, 1600));
  Promise.all([new Promise((r) => setTimeout(r, wait)), Promise.race([ready, maxData])]).then(() => {
    splash.classList.add('out');
    if (!reduce) {
      appEl.classList.add('settle-go');
      appEl.classList.remove('settle');
    }
    setTimeout(() => {
      splash.remove();
      appEl.classList.remove('settle-go');
    }, fade + 150);
  });
}

// Fonts must be the real bundled faces, never a silent fallback.
if (document.fonts) {
  const faces = ["400 16px 'Tajawal'", "500 16px 'Tajawal'", "500 22px 'Noto Naskh Arabic'"];
  Promise.all(faces.map((f) => document.fonts.load(f, 'ديمة ٦٧'))).then(() => {
    const ok = faces.every((f) => document.fonts.check(f, 'ديمة ٦٧'));
    document.documentElement.dataset.fonts = ok ? 'ok' : 'missing';
    if (!ok) console.error('[dima] bundled fonts failed to load — rendering would fall back');
  });
}

if (import.meta.env.PROD) registerServiceWorker();
