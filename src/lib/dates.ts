// Local calendar days and Umm al-Qura Hijri presentation.
// A "day key" is the user's local calendar date as YYYY-MM-DD. By default the day starts at local
// midnight; the user may move the start to 03:00 so late-night wirds count for the evening they belong to.

import { ar } from './arabic';

export type DayKey = string;

let dayStartHour = 0;

/** 0 (midnight) or 3 (after 3 am). Only changes how *now* maps to a day; stored days are never rewritten. */
export function setDayStartHour(h: number): void {
  dayStartHour = h === 3 ? 3 : 0;
}
export function getDayStartHour(): number {
  return dayStartHour;
}

/** The day key "now" belongs to, honouring the day-start setting. */
export function currentDayKey(now: Date): DayKey {
  return dayKey(new Date(now.getTime() - dayStartHour * 3600000));
}

export function dayKey(d: Date): DayKey {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Local noon of a day key — noon avoids DST edge cases when stepping days. */
export function fromKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(key: DayKey, n: number): DayKey {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function diffDays(a: DayKey, b: DayKey): number {
  return Math.round((fromKey(a).getTime() - fromKey(b).getTime()) / 86400000);
}

/** Time until the next day boundary (local midnight, or 03:00 when the day starts after 3 am). */
export function msUntilNextMidnight(now = new Date()): number {
  let next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), dayStartHour, 0, 0, 50);
  if (next.getTime() <= now.getTime()) next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, dayStartHour, 0, 0, 50);
  return next.getTime() - now.getTime();
}

export const HIJRI_MONTHS = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
];
export const GREGORIAN_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];
/** Indexed by Date.getDay() (0 = Sunday). */
export const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
/** Calendar column heads, week starting Saturday (copy.md). */
export const WEEK_HEADS = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];

export interface Hijri { y: number; m: number; d: number }

let hijriFmt: Intl.DateTimeFormat | null = null;
const hijriCache = new Map<DayKey, Hijri>();

export function hijri(key: DayKey): Hijri {
  const hit = hijriCache.get(key);
  if (hit) return hit;
  hijriFmt ??= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC',
  });
  const [y, m, d] = key.split('-').map(Number);
  const parts = hijriFmt.formatToParts(new Date(Date.UTC(y, m - 1, d, 12)));
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? '0', 10);
  const h = { y: get('year') || get('relatedYear'), m: get('month'), d: get('day') };
  hijriCache.set(key, h);
  return h;
}

/** «٢٢ جمادى الآخرة» */
export function hijriDayMonth(key: DayKey): string {
  const h = hijri(key);
  return `${ar(h.d)} ${HIJRI_MONTHS[h.m - 1]}`;
}

/** «٢ ديسمبر ٢٠٢٦» */
export function gregorianLong(key: DayKey): string {
  const d = fromKey(key);
  return `${ar(d.getDate())} ${GREGORIAN_MONTHS[d.getMonth()]} ${ar(d.getFullYear())}`;
}

export function weekdayName(key: DayKey): string {
  return WEEKDAYS[fromKey(key).getDay()];
}

/** Column (0 = Saturday … 6 = Friday) for a Saturday-first week. */
export function satColumn(key: DayKey): number {
  return (fromKey(key).getDay() + 1) % 7;
}

export interface HijriMonth { y: number; m: number; days: DayKey[] }

/** All Gregorian days that belong to the Umm al-Qura month containing `key`. */
export function hijriMonthOf(key: DayKey): HijriMonth {
  const h = hijri(key);
  const start = addDays(key, -(h.d - 1));
  const days: DayKey[] = [];
  let cur = start;
  for (let i = 0; i < 31; i++) {
    const hc = hijri(cur);
    if (hc.m !== h.m || hc.y !== h.y) break;
    days.push(cur);
    cur = addDays(cur, 1);
  }
  return { y: h.y, m: h.m, days };
}

export function prevHijriMonth(month: HijriMonth): HijriMonth {
  return hijriMonthOf(addDays(month.days[0], -1));
}

export function nextHijriMonth(month: HijriMonth): HijriMonth {
  return hijriMonthOf(addDays(month.days[month.days.length - 1], 1));
}
