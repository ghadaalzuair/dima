# ديمة — Dima

A private, offline-first Progressive Web App for a daily wird: dhikr counts, Quran pages, any steady daily practice.
«كَانَ عَمَلُهُ دِيمَةً» — متفق عليه

Live: **https://ghadaalzuair.github.io/dima/** (GitHub Pages, deployed from `main`).

## Design in one paragraph
One night canvas (`#0E1328`) on every screen, so the iOS status bar (`black-translucent`, white clock) never shows a white strip or a seam. The concept is «الإناء والمطر»: a square vessel that fills from the bottom. A small vessel marks each wird on اليوم; counting shows a row of up to ten vessels (each a tenth of the target), with a square drop falling on every tap. The recitation text is the focus, set in Amiri; the interface is IBM Plex Sans Arabic. Radius 0, no shadows, no gradients. Tokens live in `src/styles/tokens.css` (primitives, then semantic roles); contrast is checked by `tests/contrast.test.ts`.

## Stack
React 18 · TypeScript · Vite · IndexedDB (no library) · hand-written service worker · Web App Manifest.
Runtime dependencies: `react`, `react-dom` only. No analytics, no accounts. The only network calls belong to the optional reminder (below).

## Run, test, build
```bash
npm install
npm run dev          # http://localhost:5173 (no service worker in dev)
npm test             # unit + IndexedDB integration + contrast tests (vitest, fake-indexeddb)
npm run build        # type-check + production build into dist/ (generates dist/sw.js)
npm run preview      # serve dist/ on http://localhost:4173
npx playwright test  # end-to-end on WebKit (iPhone 13) and Chromium (Pixel 7), against the build
npx playwright test e2e/screens.spec.ts --project=iphone-webkit   # screenshots into ../screenshots
npm run icons        # regenerate icons, favicon and the 12 iOS launch images
LIVE_URL=https://ghadaalzuair.github.io/dima/ npx playwright test e2e/live.spec.ts   # check the deployed site
```

## Structure
```
src/lib/arabic.ts     Arabic-Indic digits, number–noun agreement, copy helpers
src/lib/dates.ts      local day keys, day-start hour, Umm al-Qura Hijri (Intl), Hijri month grids
src/lib/model.ts      pure rules: day records, snapshots, rollover, summaries
src/lib/db.ts         IndexedDB schema, migrations, atomic writes (incl. whole-replace for restore)
src/lib/store.ts      in-memory state mirrored to IndexedDB (ordered writes, save-error retry)
src/lib/backup.ts     JSON backup file: make, name, strict parse (rejected whole, never half-imported)
src/lib/haptics.ts    tap / milestone / complete beats; switch in الخيارات
src/screens/          Today, Counting, Record, WirdForm, EditList, Options
src/components/       Vessel, Digits, Sheet, TabBar, Icons
src/styles/           tokens.css, base.css, today.css, counting.css, record.css, forms.css
src/sw.template.js    service worker; vite.config.ts fills in the precache list + version
public/fonts/         IBM Plex Sans Arabic 400/500, Amiri 400 (OFL 1.1, licences included)
scripts/make-icons.mjs  icon «قطرة في المربع», favicon, launch images (writes their links into index.html)
e2e/                  Playwright flows, screenshot capture, live-site check
```

## Data model and integrity
- `wirds`: the user's definitions (stable UUID, name, target, unit, order, `archivedOn` when deleted).
- `days`: one record per day the app was used, holding **snapshots** of that day's wirds plus counts.
- A day starts at midnight, or at 3 a.m. if chosen in الخيارات (so a wird said at 00:40 before sleep belongs to the evening it was said in).
- Days the app wasn't opened have no record and show as «لا سجل» — nothing is fabricated.
- Editing a wird changes today's snapshot only; earlier days are never rewritten. Lowering a target keeps the real count, so raising it back restores it. Deleting archives a wird: its history stays.
- Day status: *complete* = every wird of the day reached its target; *started* = something counted; *none* = nothing counted / no record.

### Database migrations
Bump `DB_VERSION` in `src/lib/db.ts` and add an `if (oldVersion < N)` step in `migrate`. Steps are additive; never delete stores holding user data. The redesign added only a `prefs` key in the existing `meta` store, so existing installs keep all their data without a migration.

## Local storage — what users should know
- All data lives only on the device. الخيارات → «حفظ نسخة» saves a JSON backup file (share sheet or download); «استعادة من نسخة» replaces the device's data with a backup after a confirmation.
- Clearing site data, or deleting the home-screen app, erases the data unless a backup was saved.
- **iPhone:** the home-screen app and the Safari tab have *separate* storage. Install first, then use the installed app; use a backup to move between them.
- The app requests persistent storage (`navigator.storage.persist()`) on every launch.

## Reminder (ذكّرني بما لم أتمّه)
A closed web app cannot wake itself, so `server/` (Netlify project `dima-reminders-gz`) sends a web push at the chosen time, only when today is not complete.
- The server stores: the device's push address, the time, day start, time zone, and the last completed day. Never names or counts.
- The push is empty; `src/sw.template.js` reads IndexedDB on the device and writes the notification («الاستغفار، ٤٠ من ١٠٠»).
- `server/src/api.ts`: key, save, remove, test. `remind.ts`: every 15 minutes. After a change run `npm run bundle` in `server/` and commit `server/dist/` (deploys install nothing). `server/src/due.ts`: the rules (tested in `tests/due.test.ts`).
- The VAPID keys are created by the server on first use and stay in its private Blobs store. Deleting that store breaks every existing subscription.
- iPhone: works only from the home-screen app (iOS 16.4+).

## Offline and updates
The service worker precaches the entire app on the first visit; afterwards it opens fully offline. A new deployment downloads in the background and is applied only when no count is in progress and pending writes are flushed. Updates never touch IndexedDB.

## Deploy (GitHub Pages)
`.github/workflows/deploy.yml` runs `npm ci`, `npm test` and `npm run build` on every push to `main`, then publishes `dist/` to GitHub Pages. The build uses relative paths (`base: './'`), so the app works under `/dima/`. After a deploy, verify with the `LIVE_URL` command above.

## Reports
`../COUNCIL-1.md`, `../COUNCIL-2.md` (advisory council rounds), `../QA-REPORT.md` (tests, screenshots, known limitations).
