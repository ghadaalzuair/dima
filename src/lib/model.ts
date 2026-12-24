// Domain model and pure rules. No I/O here, so every rule is unit-tested.
//
// Historical integrity: each day owns a DayRecord holding *snapshots* of the wirds that were
// active that day (name, target, unit …) plus the count. Editing or deleting a wird only
// touches today's record; earlier records are never rewritten.

import type { Unit } from './arabic';
import { addDays, diffDays, type DayKey } from './dates';

export interface Wird {
  id: string;
  name: string;
  text?: string; // recitation text with tashkeel, shown on Counting
  meta?: string; // «بعد العصر», «سورة الكهف»
  target: number;
  unit: Unit;
  customUnit?: string;
  order: number;
  createdOn: DayKey;
  archivedOn?: DayKey; // set when deleted; history is kept
  updatedAt: number;
}

export interface DayEntry {
  wirdId: string;
  name: string;
  text?: string;
  meta?: string;
  target: number;
  unit: Unit;
  customUnit?: string;
  order: number;
  count: number;
}

export interface DayRecord {
  date: DayKey;
  entries: DayEntry[];
  updatedAt: number;
}

export const MAX_TARGET = 100000;

export function activeWirds(wirds: Wird[]): Wird[] {
  return wirds.filter((w) => !w.archivedOn).sort((a, b) => a.order - b.order);
}

export function snapshot(w: Wird, count = 0): DayEntry {
  return {
    wirdId: w.id,
    name: w.name,
    text: w.text,
    meta: w.meta,
    target: w.target,
    unit: w.unit,
    customUnit: w.customUnit,
    order: w.order,
    count: Math.max(0, Math.min(count, w.target)),
  };
}

function sortEntries(entries: DayEntry[]): DayEntry[] {
  return [...entries].sort((a, b) => a.order - b.order);
}

/**
 * Make sure the record for `date` exists and lists every active wird.
 * Creates it (all counts 0) when missing. Never removes entries and never touches other days.
 * Returns null when nothing needs to change.
 */
export function ensureDay(record: DayRecord | undefined, wirds: Wird[], date: DayKey, now = Date.now()): DayRecord | null {
  const active = activeWirds(wirds);
  if (!record) {
    return { date, entries: active.map((w) => snapshot(w)), updatedAt: now };
  }
  const have = new Set(record.entries.map((e) => e.wirdId));
  const missing = active.filter((w) => !have.has(w.id));
  if (missing.length === 0) return null;
  return { ...record, entries: sortEntries([...record.entries, ...missing.map((w) => snapshot(w))]), updatedAt: now };
}

export function setCount(record: DayRecord, wirdId: string, count: number, now = Date.now()): DayRecord {
  return {
    ...record,
    updatedAt: now,
    entries: record.entries.map((e) =>
      e.wirdId === wirdId ? { ...e, count: Math.max(0, Math.min(Math.floor(count), e.target)) } : e,
    ),
  };
}

/**
 * Today's snapshot follows an edit. The count is kept as it was, even above a lowered target,
 * so lowering a target and raising it again never loses progress. Use `shownCount` to display it.
 */
export function applyEdit(record: DayRecord, w: Wird, now = Date.now()): DayRecord {
  const found = record.entries.some((e) => e.wirdId === w.id);
  const entries = found
    ? record.entries.map((e) => (e.wirdId === w.id ? { ...snapshot(w), count: Math.max(0, e.count) } : e))
    : [...record.entries, snapshot(w)];
  return { ...record, entries: sortEntries(entries), updatedAt: now };
}

export function removeEntry(record: DayRecord, wirdId: string, now = Date.now()): DayRecord {
  return { ...record, entries: record.entries.filter((e) => e.wirdId !== wirdId), updatedAt: now };
}

/** The count as shown and as acted on: never above the target. */
export function shownCount(e: { count: number; target: number }): number {
  return Math.max(0, Math.min(e.count, e.target));
}

export function isDone(e: DayEntry): boolean {
  return e.count >= e.target;
}

export type DayStatus = 'future' | 'none' | 'partial' | 'complete';

export interface DaySummary {
  date: DayKey;
  status: DayStatus;
  k: number; // wirds that reached their target
  n: number; // wirds active that day
  activity: boolean; // any count recorded
}

/**
 * none     — no record, no wirds, or nothing counted that day
 * partial  — something counted, not every wird complete
 * complete — every wird of the day reached its target
 */
export function summarize(date: DayKey, record: DayRecord | undefined, today: DayKey): DaySummary {
  if (diffDays(date, today) > 0) return { date, status: 'future', k: 0, n: 0, activity: false };
  const entries = record?.entries ?? [];
  const n = entries.length;
  const k = entries.filter(isDone).length;
  const activity = entries.some((e) => e.count > 0);
  let status: DayStatus = 'none';
  if (n > 0 && k === n) status = 'complete';
  else if (activity) status = 'partial';
  return { date, status, k, n, activity };
}

export interface ReflectionStats {
  window: DaySummary[]; // oldest first
  tracked: number; // days in the window since first use
  complete: number;
  partial: number;
  perWird: { wirdId: string; name: string; done: number; tracked: number }[];
}

export const REFLECTION_DAYS = 30;

export function reflection(
  records: Map<DayKey, DayRecord>,
  wirds: Wird[],
  today: DayKey,
  firstUse: DayKey | undefined,
  span = REFLECTION_DAYS,
): ReflectionStats {
  const window: DaySummary[] = [];
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    window.push(summarize(d, records.get(d), today));
  }
  const since = firstUse ?? today;
  const inUse = window.filter((s) => diffDays(s.date, since) >= 0);
  const perWird = activeWirds(wirds).map((w) => {
    let done = 0;
    let tracked = 0;
    for (const s of inUse) {
      const e = records.get(s.date)?.entries.find((x) => x.wirdId === w.id);
      if (!e) continue;
      tracked++;
      if (isDone(e)) done++;
    }
    return { wirdId: w.id, name: w.name, done, tracked };
  });
  return {
    window,
    tracked: inUse.length,
    complete: inUse.filter((s) => s.status === 'complete').length,
    partial: inUse.filter((s) => s.status === 'partial').length,
    perWird,
  };
}

export interface WirdDraft {
  name: string;
  target: string;
  unit: Unit;
  customUnit: string;
  meta: string;
  text: string;
}

export type DraftErrors = Partial<Record<'name' | 'target' | 'customUnit', string>>;
