// IndexedDB persistence. Wirds, counts and the record stay on this device (see push.ts for the one thing the
// optional reminder sends: a push address, a time, and whether today is complete).
//
// Versioning: bump DB_VERSION and add a step to `migrate` for every schema change.
// Steps are additive and run in order, so an update never clears existing data.

import type { DayRecord, Wird } from './model';

export const DB_NAME = 'dima';
export const DB_VERSION = 1;

type MetaKey = 'firstUse' | 'schema' | 'prefs';

/** Small user preferences, kept in the existing `meta` store (no schema change). */
export interface Prefs {
  dayStartHour: 0 | 3;
  haptics: boolean;
  /** التذكير: a notification at this time, only if today's wirds are not complete. */
  nudgeOn: boolean;
  /** "HH:MM", on a quarter hour. */
  nudgeTime: string;
  /** المظهر: dark (default), light, or follow the phone. */
  theme: Theme;
}
export type Theme = 'dark' | 'light' | 'system';
export const DEFAULT_PREFS: Prefs = { dayStartHour: 0, haptics: true, nudgeOn: false, nudgeTime: '21:00', theme: 'dark' };

function migrate(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    db.createObjectStore('wirds', { keyPath: 'id' });
    db.createObjectStore('days', { keyPath: 'date' });
    db.createObjectStore('meta');
  }
  // if (oldVersion < 2) { … future steps … }
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => migrate(req.result, ev.oldVersion);
    req.onsuccess = () => {
      const db = req.result;
      // Another tab opened a newer version: close so its upgrade can proceed. A closed or dropped
      // connection (WebKit can drop it while the app is suspended) must never be reused.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => (dbPromise = null);
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB upgrade blocked'));
  });
  dbPromise.catch(() => (dbPromise = null));
  return dbPromise;
}

/** For tests only. */
export function resetDbHandle(): void {
  dbPromise = null;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
  });
}

function all<T>(store: IDBObjectStore): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const r = store.getAll();
    r.onsuccess = () => resolve(r.result as T[]);
    r.onerror = () => reject(r.error);
  });
}

export interface Snapshot {
  wirds: Wird[];
  days: DayRecord[];
  firstUse?: string;
  prefs?: Partial<Prefs>;
}

export async function loadAll(): Promise<Snapshot> {
  const db = await openDb();
  const tx = db.transaction(['wirds', 'days', 'meta'], 'readonly');
  const meta = <T>(key: MetaKey) =>
    new Promise<T | undefined>((resolve, reject) => {
      const r = tx.objectStore('meta').get(key);
      r.onsuccess = () => resolve(r.result as T | undefined);
      r.onerror = () => reject(r.error);
    });
  const [wirds, days, firstUse, prefs] = await Promise.all([
    all<Wird>(tx.objectStore('wirds')),
    all<DayRecord>(tx.objectStore('days')),
    meta<string>('firstUse'),
    meta<Partial<Prefs>>('prefs'),
  ]);
  return { wirds, days, firstUse, prefs };
}

export interface WriteSet {
  wirds?: Wird[];
  days?: DayRecord[];
  firstUse?: string;
  prefs?: Prefs;
  /** Restore from a backup: clear wirds, days and firstUse first, in the same transaction. */
  replace?: boolean;
  /** Day records to remove (a day that stopped being "today" after the day-start setting moved back). */
  deleteDays?: string[];
}

/** One atomic transaction: wird changes and the day records they affect are saved together. */
export async function write(set: WriteSet): Promise<void> {
  try {
    await writeOnce(set);
  } catch (err) {
    // A stale connection fails every later write: drop it, open a fresh one and try once more.
    dbPromise = null;
    await writeOnce(set).catch(() => Promise.reject(err));
  }
}

async function writeOnce(set: WriteSet): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['wirds', 'days', 'meta'], 'readwrite');
  if (set.replace) {
    tx.objectStore('wirds').clear();
    tx.objectStore('days').clear();
    if (!set.firstUse) tx.objectStore('meta').delete('firstUse' satisfies MetaKey);
  }
  for (const d of set.deleteDays ?? []) tx.objectStore('days').delete(d);
  for (const w of set.wirds ?? []) tx.objectStore('wirds').put(w);
  for (const d of set.days ?? []) tx.objectStore('days').put(d);
  if (set.firstUse) tx.objectStore('meta').put(set.firstUse, 'firstUse' satisfies MetaKey);
  if (set.prefs) tx.objectStore('meta').put(set.prefs, 'prefs' satisfies MetaKey);
  await done(tx);
}

/** Ask the browser not to evict our storage under pressure (granted silently where supported). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
