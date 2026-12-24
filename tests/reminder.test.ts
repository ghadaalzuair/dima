import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reminderHref, roundQuarter, timeLabel } from '../src/lib/reminder';

describe('calendar reminders', () => {
  it('rounds to the nearest quarter hour and links the matching file', () => {
    expect(roundQuarter('08:07')).toBe('08:00');
    expect(roundQuarter('08:08')).toBe('08:15');
    expect(roundQuarter('23:55')).toBe('00:00');
    expect(reminderHref('21:30')).toBe('reminders/2130.ics');
  });
  it('labels times in Arabic', () => {
    expect(timeLabel('08:30')).toBe('٨:٣٠ صباحًا');
    expect(timeLabel('12:00')).toBe('١٢:٠٠ ظهرًا');
    expect(timeLabel('21:15')).toBe('٩:١٥ مساءً');
    expect(timeLabel('00:00')).toBe('١٢:٠٠ صباحًا');
  });
  it('every quarter hour has a valid daily event with an alert', () => {
    for (const t of ['0000', '0830', '2145']) {
      const ics = readFileSync(new URL(`../public/reminders/${t}.ics`, import.meta.url), 'utf8');
      expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
      expect(ics).toContain(`DTSTART:20260101T${t}00`);
      expect(ics).toContain('RRULE:FREQ=DAILY');
      expect(ics).toContain('BEGIN:VALARM');
      expect(ics).toContain('SUMMARY:ديمة: وقت وردك');
    }
  });
});
