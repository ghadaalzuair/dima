// Backup file: a plain JSON copy of the user's own data, created and opened only on this device.
// Nothing is uploaded; the user decides where the file goes (Files, Drive, AirDrop …).

import { UNITS, type Unit } from './arabic';
import type { DayEntry, DayRecord, Wird } from './model';

export const BACKUP_KIND = 'dima-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  kind: typeof BACKUP_KIND;
  version: number;
  exportedAt: string;
  firstUse?: string;
  wirds: Wird[];
  days: DayRecord[];
}

export function makeBackup(data: { wirds: Wird[]; days: Iterable<DayRecord>; firstUse?: string }, now = new Date()): BackupFile {
  return {
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    firstUse: data.firstUse,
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
const count = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const target = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1;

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
    return { ok: false, error: 'الملف تالف أو ناقص، ولم يُستورد منه شيء.' };
  if (raw.firstUse !== undefined && !(str(raw.firstUse) && DAY.test(raw.firstUse)))
    return { ok: false, error: 'الملف تالف أو ناقص، ولم يُستورد منه شيء.' };
  const wirds: Wird[] = raw.wirds.map((w: Wird) => ({ ...w, unit: w.unit as Unit, updatedAt: Number(w.updatedAt) || 0 }));
  const days: DayRecord[] = raw.days.map((d: DayRecord) => ({ ...d, updatedAt: Number(d.updatedAt) || 0 }));
  return { ok: true, data: { kind: BACKUP_KIND, version: raw.version, exportedAt: String(raw.exportedAt ?? ''), firstUse: raw.firstUse, wirds, days } };
}
