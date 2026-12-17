# ديمة — Dima

A private, offline-first Progressive Web App for daily wird, dhikr and Quran reading.
«كَانَ عَمَلُهُ دِيمَةً» — متفق عليه

Implements the approved handoff in `../handoff/dima-handoff/` (the single source of truth for visuals).

## Stack
React 18 · TypeScript · Vite · IndexedDB (no library) · hand-written service worker · Web App Manifest.
Runtime dependencies: `react`, `react-dom` only. No analytics, no network calls, no accounts.

## Run, test, build
```bash
npm install
npm run dev          # http://localhost:5173 (no service worker in dev)
npm test             # unit + IndexedDB integration tests (vitest, fake-indexeddb)
npm run build        # type-check + production build into dist/ (generates dist/sw.js)
npm run preview      # serve dist/ on http://localhost:4173
npx playwright test  # end-to-end on WebKit (iPhone 13) and Chromium (Pixel 7), against the build
npm run icons        # regenerate app icons from the approved wordmark
```

## Structure
```
src/lib/arabic.ts     Arabic-Indic digits, number–noun agreement, copy helpers
src/lib/dates.ts      local day keys, Umm al-Qura Hijri (Intl), Hijri month grids
src/lib/model.ts      pure rules: day records, snapshots, rollover, summaries, reflection
src/lib/db.ts         IndexedDB schema + versioned migrations
src/lib/store.ts      in-memory state mirrored to IndexedDB (ordered writes)
src/screens/          Today, Counting, Record, Reflect, WirdForm, EditList
src/sw.template.js    service worker; vite.config.ts fills in the precache list + version
public/fonts/         Tajawal 400/500, Noto Naskh Arabic 500 (OFL 1.1, licences included)
public/icons/         192, 512, maskable, apple-touch icon (from the approved wordmark)
e2e/                  Playwright flows + screenshot capture
```

## Data model and integrity
- `wirds`: the user's definitions (stable UUID, name, target, unit, order, `archivedOn` when deleted).
- `days`: one record per local calendar day the app was used, holding **snapshots** of that day's wirds plus counts.
- A new day's record is created on first open that day (or at midnight while open). Days the app wasn't opened have no record and show as «لا يوجد سجل» — nothing is fabricated.
- Editing a wird changes today's snapshot only; earlier days are never rewritten. Deleting archives it: it leaves today's list, its history stays.
- Day status: *complete* = every wird of the day reached its target; *partial* = something counted; *none* = nothing counted / no record.

### Database migrations
Bump `DB_VERSION` in `src/lib/db.ts` and add an `if (oldVersion < N)` step in `migrate`. Steps are additive; never delete stores holding user data.

## Local storage — limitations (tell users)
- All data lives only on the device, in the browser's storage for this site. There is no backup or sync.
- Clearing site data / browser data, or deleting the home-screen app, erases it.
- **iPhone:** the home-screen app and the Safari tab have *separate* storage. Install first, then use the installed app.
- Safari may evict storage of sites not visited for 7 days; installed home-screen apps are exempt. The app also requests persistent storage (`navigator.storage.persist()`).

## Offline and updates
The service worker precaches the entire app (HTML, JS, CSS, fonts, icons) on the first visit; afterwards it opens fully offline. A new deployment downloads in the background and is applied only while the app is hidden, so it never interrupts counting. Updates never touch IndexedDB.

## Deploy (any static HTTPS host)
Output is `dist/`. `vercel.json` and `public/_headers` (Netlify / Cloudflare Pages) set `sw.js` to `no-cache` and long-cache hashed assets.
```bash
npm run build
vercel deploy --prod          # after `vercel login`; or drag dist/ into Netlify Drop
```
Requirements: HTTPS, `sw.js` served from the site root, `manifest.webmanifest` served as `application/manifest+json`.

## Deviations and open items (need the design owner's approval)
See `../QA-REPORT.md`.
