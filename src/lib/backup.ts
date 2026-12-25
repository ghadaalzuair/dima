// Backup file: a plain JSON copy of the user's own data, created and opened only on this device.
// Nothing is uploaded; the user decides where the file goes (Files, Drive, AirDrop …).

import { UNITS, type Unit } from './arabic';
import { MAX_TARGET, type DayEntry, type DayRecord, type Wird } from './model';
import type { Prefs } from './db';

export const BACKUP_KIND = 'dima-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: number;
  exportedAt: string;
  firstUse?: string;
  wirds: Wird[];
  days: DayRecord[];
  prefs?: Partial<Prefs>;
}

export function makeBackup(data: { wirds: Wird[]; days: Iterable<DayRecord>; firstUse?: string; prefs?: Prefs }, now = new Date()): BackupFile {
  return {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    firstUse: data.firstUse,
    prefs: data.prefs,
    wirds: data.wirds,
    days: [...data.days].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function backupFileName(today: string): string {
  return `dima-${today}.json`;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const unitIds = new Set<string>(UNITS.map((u) => u.id));
const str = (v: unknown): v is string => typeof v === 'string';
const optStr = (v: unknown) => v === undefined || typeof v === 'string';
const count = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10_000_000;
const target = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_TARGET;

function validWird(w: any): w is Wird {
  return (
    w && str(w.id) && str(w.name) && target(w.target) && unitIds.has(w.unit) &&
    typeof w.order === 'number' && str(w.createdOn) && DAY.test(w.createdOn) &&
    optStr(w.text) && optStr(w.meta) && optStr(w.customUnit) &&
    (w.archivedOn === undefined || (str(w.archivedOn) && DAY.test(w.archivedOn)))
  );
}

function validEntry(e: any): e is DayEntry {
  return e && str(e.wirdId) && str(e.name) && target(e.target) && unitIds.has(e.unit) && count(e.count) && typeof e.order === 'number';
}

function validDay(d: any): d is DayRecord {
  return d && str(d.date) && DAY.test(d.date) && Array.isArray(d.entries) && d.entries.every(validEntry);
}

const BROKEN = 'الملف تالف أو ناقص، ولم يُستورد منه شيء.';

export type ParseResult = { ok: true; data: BackupFile } | { ok: false; error: string };

/** Reads a backup file's text. Anything unexpected is rejected whole; nothing is half-imported. */
export function parseBackup(text: string): ParseResult {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'هذا الملف ليس نسخة احتياطية من ديمة.' };
  }
  if (!raw || raw.kind !== BACKUP_KIND) return { ok: false, error: 'هذا الملف ليس نسخة احتياطية من ديمة.' };
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION)
    return { ok: false, error: 'هذه النسخة من إصدار أحدث من ديمة. حدّث التطبيق ثم أعد المحاولة.' };
  if (!Array.isArray(raw.wirds) || !Array.isArray(raw.days) || !raw.wirds.every(validWird) || !raw.days.every(validDay))
    return { ok: false, error: BROKEN };
  if (raw.firstUse !== undefined && !(str(raw.firstUse) && DAY.test(raw.firstUse)))
    return { ok: false, error: BROKEN };
  if (new Set(raw.wirds.map((w: Wird) => w.id)).size !== raw.wirds.length) return { ok: false, error: BROKEN };
  if (new Set(raw.days.map((d: DayRecord) => d.date)).size !== raw.days.length) return { ok: false, error: BROKEN };
  let prefs: Partial<Prefs> | undefined;
  if (raw.prefs !== undefined) {
    const p = raw.prefs;
    if (!p || typeof p !== 'object') return { ok: false, error: BROKEN };
    prefs = {};
    if (p.dayStartHour === 0 || p.dayStartHour === 3) prefs.dayStartHour = p.dayStartHour;
    if (typeof p.haptics === 'boolean') prefs.haptics = p.haptics;
    if (p.theme === 'dark' || p.theme === 'light' || p.theme === 'system') prefs.theme = p.theme;
    // Not nudgeOn: permission and the push address belong to one device, so it is switched on there.
    if (typeof p.nudgeTime === 'string' && /^([01]\d|2[0-3]):(00|15|30|45)$/.test(p.nudgeTime)) prefs.nudgeTime = p.nudgeTime;
  }
  // Rebuilt field by field: nothing unknown from a file is ever written into the database.
  const opt = (v: unknown) => (typeof v === 'string' ? v : undefined);
  const wirds: Wird[] = raw.wirds.map((w: any) => ({
    id: w.id, name: w.name, target: w.target, unit: w.unit as Unit, order: w.order, createdOn: w.createdOn,
    updatedAt: Number(w.updatedAt) || 0, text: opt(w.text), meta: opt(w.meta), customUnit: opt(w.customUnit),
    archivedOn: opt(w.archivedOn),
  }));
  const days: DayRecord[] = raw.days.map((d: any) => ({
    date: d.date, updatedAt: Number(d.updatedAt) || 0,
    entries: d.entries.map((e: any) => ({
      wirdId: e.wirdId, name: e.name, target: e.target, unit: e.unit as Unit, order: e.order, count: e.count,
      text: opt(e.text), meta: opt(e.meta), customUnit: opt(e.customUnit),
    })),
  }));
  return { ok: true, data: { kind: BACKUP_KIND, version: raw.version, exportedAt: String(raw.exportedAt ?? ''), firstUse: raw.firstUse, prefs, wirds, days } };
}
