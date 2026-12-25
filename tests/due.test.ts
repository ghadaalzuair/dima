import { describe, expect, it } from 'vitest';
import { dueDay, parseSaved, validEndpoint, type Saved } from '../server/src/due';
import { roundQuarter, timeLabel } from '../src/lib/push';

const s = (p: Partial<Saved> = {}): Saved => ({
  subscription: { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) } },
  time: '21:00', dayStart: 0, tz: 'Asia/Riyadh', doneDate: null, ...p,
});
const at = (iso: string) => new Date(iso + '+03:00');

describe('when the reminder is due', () => {
  it('at the chosen time, once, and only if the day is not complete', () => {
    expect(dueDay(s(), at('2026-12-25T20:59:00'), null)).toBeNull();
    expect(dueDay(s(), at('2026-12-25T21:00:05'), null)).toBe('2026-12-25');
    expect(dueDay(s(), at('2026-12-25T21:20:00'), null)).toBe('2026-12-25'); // a late run still delivers
    expect(dueDay(s(), at('2026-12-25T22:00:00'), null)).toBeNull();
    expect(dueDay(s(), at('2026-12-25T21:15:00'), '2026-12-25')).toBeNull();
    expect(dueDay(s({ doneDate: '2026-12-25' }), at('2026-12-25T21:00:00'), null)).toBeNull();
    expect(dueDay(s({ doneDate: '2026-12-24' }), at('2026-12-25T21:00:00'), '2026-12-24')).toBe('2026-12-25');
  });
  it('a day that starts at 3 a.m.: 1:30 a.m. still belongs to the evening before', () => {
    const late = s({ time: '01:30', dayStart: 3 });
    expect(dueDay(late, at('2026-12-26T01:30:00'), null)).toBe('2026-12-25');
    expect(dueDay({ ...late, doneDate: '2026-12-25' }, at('2026-12-26T01:30:00'), null)).toBeNull();
  });
  it('follows the time zone', () => {
    expect(dueDay(s({ tz: 'Europe/Madrid' }), new Date('2026-12-25T20:00:00Z'), null)).toBe('2026-12-25');
  });
});

describe('what the server accepts', () => {
  it('only real push services, and only known fields', () => {
    expect(validEndpoint('https://web.push.apple.com/x')).toBe(true);
    expect(validEndpoint('https://evil.example/x')).toBe(false);
    expect(validEndpoint('http://web.push.apple.com/x')).toBe(false);
    expect(parseSaved({ ...s(), name: 'x' })).toEqual(s());
    expect(parseSaved({ ...s(), time: '21:07' })).toBeNull();
    expect(parseSaved({ ...s(), tz: 'Nowhere/X' })).toBeNull();
    expect(parseSaved(null)).toBeNull();
  });
});

describe('times', () => {
  it('round to a quarter hour and read in Arabic', () => {
    expect(roundQuarter('08:08')).toBe('08:15');
    expect(roundQuarter('23:55')).toBe('00:00');
    expect(timeLabel('21:15')).toBe('٩:١٥ مساءً');
    expect(timeLabel('12:00')).toBe('١٢:٠٠ ظهرًا');
    expect(timeLabel('00:00')).toBe('١٢:٠٠ صباحًا');
  });
});
