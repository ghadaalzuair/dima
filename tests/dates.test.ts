import { describe, expect, it } from 'vitest';
import { addDays, dayKey, diffDays, gregorianLong, hijri, hijriDayMonth, hijriMonthOf, nextHijriMonth, prevHijriMonth, satColumn, weekdayName } from '../src/lib/dates';

describe('dates', () => {
  it('matches the approved design date (Wed 2 Dec 2026 = 22 Jumada al-Akhirah 1448)', () => {
    expect(weekdayName('2026-12-02')).toBe('الأربعاء');
    expect(hijriDayMonth('2026-12-02')).toBe('٢٢ جمادى الآخرة');
    expect(gregorianLong('2026-12-02')).toBe('٢ ديسمبر ٢٠٢٦');
    expect(hijri('2026-12-02')).toEqual({ y: 1448, m: 6, d: 22 });
  });
  it('builds Hijri months that tile without gaps', () => {
    const m = hijriMonthOf('2026-12-02');
    expect(m.days.length === 29 || m.days.length === 30).toBe(true);
    expect(hijri(m.days[0]).d).toBe(1);
    const next = nextHijriMonth(m);
    expect(diffDays(next.days[0], m.days[m.days.length - 1])).toBe(1);
    expect(prevHijriMonth(next).days[0]).toBe(m.days[0]);
    // weekday alignment: Saturday-first column of 2 Dec 2026 (Wednesday) is 4
    expect(satColumn('2026-12-02')).toBe(4);
    expect(satColumn('2026-12-05')).toBe(0); // Saturday
  });
  it('steps days across DST and month/year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(1);
    expect(dayKey(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03');
    expect(dayKey(new Date(2026, 11, 4, 0, 0))).toBe('2026-12-04');
  });
});
