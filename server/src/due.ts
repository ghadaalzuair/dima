// When is a reminder due? Pure, tested in tests/due.test.ts.

export interface Saved {
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
  time: string; // "HH:MM", local
  dayStart: 0 | 3;
  tz: string;
  /** The day (YYYY-MM-DD, as the app counts days) already completed. */
  doneDate: string | null;
}

/** Late runs still deliver within this many minutes; after that the day's reminder is skipped. */
export const LATE_LIMIT = 60;

/** The app's day and the minutes since that day began, in the user's time zone. */
export function localDay(now: Date, tz: string, dayStart: number): { day: string; minute: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(now.getTime() - dayStart * 3600000));
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return { day: `${g('year')}-${g('month')}-${g('day')}`, minute: Number(g('hour')) * 60 + Number(g('minute')) };
}

/** The day to send for, or null when nothing should be sent now. */
export function dueDay(s: Saved, now: Date, lastSent: string | null): string | null {
  const { day, minute } = localDay(now, s.tz, s.dayStart);
  const [h, m] = s.time.split(':').map(Number);
  const at = (h * 60 + m - s.dayStart * 60 + 1440) % 1440;
  if (minute < at || minute >= at + LATE_LIMIT) return null;
  if (s.doneDate === day || lastSent === day) return null;
  return day;
}

const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function validEndpoint(e: unknown): e is string {
  if (typeof e !== 'string' || e.length > 1000) return false;
  try {
    const u = new URL(e);
    return u.protocol === 'https:' && !u.port && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

/** Rebuilt field by field: nothing unknown is ever stored. */
export function parseSaved(b: any): Saved | null {
  const s = b?.subscription;
  const key = (v: unknown): v is string => typeof v === 'string' && /^[\w-]{10,200}=*$/.test(v);
  if (!validEndpoint(s?.endpoint) || !key(s?.keys?.p256dh) || !key(s?.keys?.auth)) return null;
  if (typeof b.time !== 'string' || !/^([01]\d|2[0-3]):(00|15|30|45)$/.test(b.time)) return null;
  if (b.dayStart !== 0 && b.dayStart !== 3) return null;
  if (typeof b.tz !== 'string' || b.tz.length > 64) return null;
  try { new Intl.DateTimeFormat('en', { timeZone: b.tz }); } catch { return null; }
  if (b.doneDate !== null && !(typeof b.doneDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.doneDate))) return null;
  return {
    subscription: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } },
    time: b.time, dayStart: b.dayStart, tz: b.tz, doneDate: b.doneDate,
  };
}
