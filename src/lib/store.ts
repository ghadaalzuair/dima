// Application state: an in-memory mirror of IndexedDB. State changes synchronously
// (the UI never waits), and every change is written in order, one transaction per change.

import { currentDayKey, setDayStartHour, type DayKey } from './dates';
import type { BackupFile } from './backup';
import * as db from './db';
import {
  activeWirds, applyEdit, ensureDay, removeEntry, setCount as setEntryCount, shownCount,
  type DayEntry, type DayRecord, type Wird,
} from './model';
import type { ValidDraft } from './validate';

export interface State {
  ready: boolean;
  today: DayKey;
  wirds: Wird[];
  days: Map<DayKey, DayRecord>;
  firstUse?: DayKey;
  saveError: boolean;
  /** Local storage could not be opened at all (private mode, blocked, unsupported). */
  loadError: boolean;
  prefs: db.Prefs;
}

type Listener = () => void;

function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export class Store {
  private state: State;
  private listeners = new Set<Listener>();
  private queue: Promise<void> = Promise.resolve();

  constructor(private clock: () => Date = () => new Date()) {
    this.state = {
      ready: false, today: currentDayKey(clock()), wirds: [], days: new Map(),
      saveError: false, loadError: false, prefs: { ...db.DEFAULT_PREFS },
    };
  }

  get = (): State => this.state;

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private set(patch: Partial<State>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  /** Queue one write. Resolves true once committed, false if it failed (the save notice shows). */
  private persist(set: db.WriteSet): Promise<boolean> {
    const result = this.queue.then(() => db.write(set)).then(
      () => true,
      (err) => {
        console.error('[dima] save failed', err);
        this.set({ saveError: true });
        return false;
      },
    );
    this.queue = result.then(() => undefined);
    return result;
  }

  /** While counting, the day does not change under the user's thumb; it rolls over on leaving. */
  private held = false;
  holdRollover(on: boolean): void {
    this.held = on;
    if (!on) this.rollover();
  }

  /** Resolves once every queued write has been committed. */
  flush(): Promise<void> {
    return this.queue;
  }

  async init(): Promise<void> {
    let snap: db.Snapshot;
    try {
      snap = await db.loadAll();
    } catch (err) {
      this.set({ loadError: true });
      throw err;
    }
    const days = new Map(snap.days.map((d) => [d.date, d] as const));
    const prefs: db.Prefs = { ...db.DEFAULT_PREFS, ...snap.prefs };
    setDayStartHour(prefs.dayStartHour);
    this.state = { ...this.state, wirds: snap.wirds, days, firstUse: snap.firstUse, prefs, ready: true };
    this.rollover(true);
    this.listeners.forEach((l) => l());
  }

  /** Try the last failed write again (from the save-error notice). */
  retrySave(): void {
    const { wirds, days, firstUse, prefs } = this.state;
    this.set({ saveError: false });
    void this.persist({ wirds, days: [...days.values()], firstUse, prefs });
  }

  setPrefs(patch: Partial<db.Prefs>): void {
    const prefs = { ...this.state.prefs, ...patch };
    const was = this.state.today;
    setDayStartHour(prefs.dayStartHour);
    const now = currentDayKey(this.clock());
    if (now < was) {
      // The day start moved later (e.g. 00:30 with "3 a.m." chosen): the record begun after midnight
      // belongs to the day still running. Carry its counts back and remove it, so nothing is stranded
      // on tomorrow and tomorrow starts clean.
      const days = new Map(this.state.days);
      const moved = days.get(was);
      days.delete(was);
      let rec = ensureDay(days.get(now), this.state.wirds, now) ?? days.get(now);
      if (rec && moved) {
        for (const e of moved.entries) {
          const cur = rec.entries.find((x) => x.wirdId === e.wirdId);
          if (cur && e.count > cur.count) rec = setEntryCount(rec, e.wirdId, e.count);
        }
      }
      if (rec) days.set(now, rec);
      this.set({ prefs, today: now, days });
      void this.persist({ prefs, days: rec ? [rec] : [], deleteDays: [was] });
      return;
    }
    this.set({ prefs });
    void this.persist({ prefs });
    this.rollover();
  }

  /**
   * Replace everything with a backup's contents, in one atomic write. The screen changes only
   * after the write has committed; on failure nothing changes and the promise rejects.
   */
  async restore(b: BackupFile): Promise<void> {
    const prefs: db.Prefs = { ...this.state.prefs, ...(b.prefs ?? {}) };
    const ok = await this.persist({ replace: true, wirds: b.wirds, days: b.days, firstUse: b.firstUse, prefs });
    if (!ok) {
      this.set({ saveError: false });
      throw new Error('restore failed');
    }
    setDayStartHour(prefs.dayStartHour);
    const days = new Map(b.days.map((d) => [d.date, d] as const));
    this.set({ wirds: b.wirds, days, firstUse: b.firstUse, prefs, today: currentDayKey(this.clock()) });
    this.rollover(true);
  }

  /**
   * Call on launch, on focus, on visibility change and at local midnight.
   * Moves "today" to the current local date and makes sure its record exists.
   * Days the app was not opened get no record at all (never artificial ones).
   */
  rollover(force = false): void {
    if (this.held && !force && this.state.days.has(this.state.today)) return;
    const today = currentDayKey(this.clock());
    if (!force && today === this.state.today && this.state.days.has(today)) return;
    if (activeWirds(this.state.wirds).length === 0) {
      if (today !== this.state.today) this.set({ today });
      return;
    }
    const next = ensureDay(this.state.days.get(today), this.state.wirds, today);
    if (next) {
      const days = new Map(this.state.days);
      days.set(today, next);
      this.set({ today, days });
      void this.persist({ days: [next] });
    } else if (today !== this.state.today) {
      this.set({ today });
    }
  }

  todayRecord(): DayRecord | undefined {
    return this.state.days.get(this.state.today);
  }

  entry(wirdId: string): DayEntry | undefined {
    return this.todayRecord()?.entries.find((e) => e.wirdId === wirdId);
  }

  addWird(v: ValidDraft): Wird {
    this.rollover();
    const { today, wirds } = this.state;
    const order = wirds.reduce((m, w) => Math.max(m, w.order), 0) + 1;
    const w: Wird = { id: uuid(), ...v, order, createdOn: today, updatedAt: Date.now() };
    const base = this.state.days.get(today) ?? { date: today, entries: [], updatedAt: Date.now() };
    const rec = applyEdit(ensureDay(base, wirds, today) ?? base, w);
    const days = new Map(this.state.days);
    days.set(today, rec);
    const firstUse = this.state.firstUse ?? today;
    this.set({ wirds: [...wirds, w], days, firstUse });
    void this.persist({ wirds: [w], days: [rec], firstUse });
    void db.requestPersistence();
    return w;
  }

  updateWird(id: string, v: ValidDraft): void {
    this.rollover();
    const old = this.state.wirds.find((w) => w.id === id);
    if (!old) return;
    const w: Wird = {
      ...old, ...v,
      // optional fields cleared in the form must be cleared here too
      text: v.text, meta: v.meta, customUnit: v.customUnit,
      updatedAt: Date.now(),
    };
    const wirds = this.state.wirds.map((x) => (x.id === id ? w : x));
    const rec = this.todayRecord();
    const set: db.WriteSet = { wirds: [w] };
    const patch: Partial<State> = { wirds };
    if (rec) {
      const next = applyEdit(rec, w);
      const days = new Map(this.state.days);
      days.set(next.date, next);
      patch.days = days;
      set.days = [next];
    }
    this.set(patch);
    void this.persist(set);
  }

  /** Archive: the wird leaves today's list; its earlier days stay in the record untouched. */
  deleteWird(id: string): void {
    this.rollover();
    const old = this.state.wirds.find((w) => w.id === id);
    if (!old || old.archivedOn) return;
    const w: Wird = { ...old, archivedOn: this.state.today, updatedAt: Date.now() };
    const wirds = this.state.wirds.map((x) => (x.id === id ? w : x));
    const rec = this.todayRecord();
    const set: db.WriteSet = { wirds: [w] };
    const patch: Partial<State> = { wirds };
    if (rec) {
      const next = removeEntry(rec, id);
      const days = new Map(this.state.days);
      days.set(next.date, next);
      patch.days = days;
      set.days = [next];
    }
    this.set(patch);
    void this.persist(set);
  }

  /** Move a wird one place up (-1) or down (+1) among active wirds. */
  move(id: string, dir: -1 | 1): void {
    this.rollover();
    const list = activeWirds(this.state.wirds);
    const i = list.findIndex((w) => w.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const reordered = [...list];
    [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
    const now = Date.now();
    const changed = reordered
      .map((w, idx) => ({ w, order: idx + 1 }))
      .filter(({ w, order }) => w.order !== order)
      .map(({ w, order }) => ({ ...w, order, updatedAt: now }));
    const byId = new Map(changed.map((w) => [w.id, w]));
    const wirds = this.state.wirds.map((w) => byId.get(w.id) ?? w);
    let rec = this.todayRecord();
    if (rec) for (const w of changed) rec = applyEdit(rec, w);
    const patch: Partial<State> = { wirds };
    const set: db.WriteSet = { wirds: changed };
    if (rec) {
      const days = new Map(this.state.days);
      days.set(rec.date, rec);
      patch.days = days;
      set.days = [rec];
    }
    this.set(patch);
    void this.persist(set);
  }

  /**
   * Add `delta` to today's count, read from the store at call time (never from a rendered value,
   * which may be stale after a rollover or a fast double tap). Returns the new shown count.
   */
  increment(wirdId: string, delta: 1 | -1): number {
    this.rollover();
    const e = this.entry(wirdId);
    if (!e) return 0;
    const cur = shownCount(e);
    if (delta > 0 && cur >= e.target) return cur;
    if (delta < 0 && cur <= 0) return 0;
    return this.setCount(wirdId, cur + delta);
  }

  /** Set today's count for a wird (clamped to 0…target). Returns the stored count. */
  setCount(wirdId: string, count: number): number {
    this.rollover();
    const rec = this.todayRecord();
    if (!rec) return 0;
    const next = setEntryCount(rec, wirdId, count);
    const days = new Map(this.state.days);
    days.set(next.date, next);
    this.set({ days });
    void this.persist({ days: [next] });
    return next.entries.find((e) => e.wirdId === wirdId)?.count ?? 0;
  }
}
