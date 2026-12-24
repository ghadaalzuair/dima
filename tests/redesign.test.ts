import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { backupFileName, makeBackup, parseBackup } from '../src/lib/backup';
import { currentDayKey, msUntilNextMidnight, setDayStartHour } from '../src/lib/dates';
import { milestoneStep } from '../src/lib/haptics';
import { Store } from '../src/lib/store';
import { resetDbHandle } from '../src/lib/db';
import { segments } from '../src/screens/Counting';

let now = new Date(2026, 11, 2, 10, 0);
const clock = () => now;
async function fresh(): Promise<Store> {
  resetDbHandle();
  const s = new Store(clock);
  await s.init();
  return s;
}
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetDbHandle();
  setDayStartHour(0);
  now = new Date(2026, 11, 2, 10, 0);
});

describe('day start', () => {
  it('midnight by default; 3 a.m. keeps 01:30 on the previous day', () => {
    const late = new Date(2026, 11, 3, 1, 30);
    expect(currentDayKey(late)).toBe('2026-12-03');
    setDayStartHour(3);
    expect(currentDayKey(late)).toBe('2026-12-02');
    expect(currentDayKey(new Date(2026, 11, 3, 3, 0))).toBe('2026-12-03');
    expect(Math.abs(msUntilNextMidnight(late) - 90 * 60 * 1000)).toBeLessThan(1000);
  });
});

describe('counting row', () => {
  it('splits any target into at most ten contiguous parts that cover it exactly', () => {
    for (const t of [1, 3, 7, 10, 33, 99, 100, 1000, 4321]) {
      const s = segments(t);
      expect(s.length).toBe(Math.min(10, t));
      expect(s[0].start).toBe(0);
      expect(s.at(-1)!.end).toBe(t);
      s.forEach((x, i) => { expect(x.end).toBeGreaterThan(x.start); if (i) expect(x.start).toBe(s[i - 1].end); });
    }
  });
  it('milestone haptic every 33 for tasbih counts, else every 10', () => {
    expect(milestoneStep(33)).toBe(33);
    expect(milestoneStep(99)).toBe(33);
    expect(milestoneStep(100)).toBe(10);
    expect(milestoneStep(330)).toBe(10);
  });
});

describe('store.increment', () => {
  it('stops at the target and at zero', async () => {
    const s = await fresh();
    const a = s.addWird({ name: 'أ', target: 2, unit: 'times' });
    expect(s.increment(a.id, 1)).toBe(1);
    expect(s.increment(a.id, 1)).toBe(2);
    expect(s.increment(a.id, 1)).toBe(2);
    expect(s.increment(a.id, -1)).toBe(1);
    expect(s.increment(a.id, -1)).toBe(0);
    expect(s.increment(a.id, -1)).toBe(0);
    await s.flush();
  });
  it('a tap after midnight counts toward the new day, never yesterday', async () => {
    const s = await fresh();
    const a = s.addWird({ name: 'أ', target: 10, unit: 'times' });
    s.increment(a.id, 1);
    s.increment(a.id, 1);
    now = new Date(2026, 11, 3, 0, 0, 5);
    expect(s.increment(a.id, 1)).toBe(1);
    expect(s.get().days.get('2026-12-02')!.entries[0].count).toBe(2);
    expect(s.get().today).toBe('2026-12-03');
    await s.flush();
  });
});

describe('backup', () => {
  it('round-trips through a file and restores atomically, replacing what was there', async () => {
    let s = await fresh();
    const a = s.addWird({ name: 'الاستغفار', target: 100, unit: 'times', text: 'أَسْتَغْفِرُ اللهَ' });
    s.setCount(a.id, 40);
    await s.flush();
    const text = JSON.stringify(makeBackup({ wirds: s.get().wirds, days: s.get().days.values(), firstUse: s.get().firstUse }));
    expect(backupFileName('2026-12-02')).toBe('dima-2026-12-02.json');

    globalThis.indexedDB = new IDBFactory();
    s = await fresh();
    s.addWird({ name: 'غير ذلك', target: 5, unit: 'times' });
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await s.restore(parsed.data);
    s = await fresh();
    expect(s.get().wirds.map((w) => w.name)).toEqual(['الاستغفار']);
    expect(s.get().days.get('2026-12-02')!.entries[0].count).toBe(40);
  });
  it('rejects anything unexpected, whole', () => {
    expect(parseBackup('not json').ok).toBe(false);
    expect(parseBackup('{"kind":"other"}').ok).toBe(false);
    expect(parseBackup(JSON.stringify({ kind: 'dima-backup', version: 99, wirds: [], days: [] }))).toMatchObject({ ok: false });
    const bad = { kind: 'dima-backup', version: 1, wirds: [{ id: 'x', name: 'x', target: 0, unit: 'times', order: 1, createdOn: '2026-12-01' }], days: [] };
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
    const neg = { kind: 'dima-backup', version: 1, wirds: [], days: [{ date: '2026-12-01', entries: [{ wirdId: 'x', name: 'x', target: 5, unit: 'times', count: -1, order: 1 }] }] };
    expect(parseBackup(JSON.stringify(neg)).ok).toBe(false);
  });
});

describe('round-2 fixes', () => {
  it('restore without firstUse clears the old one, and restores prefs', async () => {
    let s = await fresh();
    s.addWird({ name: 'قديم', target: 5, unit: 'times' }); // sets firstUse
    await s.flush();
    const b = parseBackup(JSON.stringify({ kind: 'dima-backup', version: 1, wirds: [], days: [], prefs: { dayStartHour: 3, haptics: false } }));
    if (!b.ok) throw new Error(b.error);
    await s.restore(b.data);
    expect(s.get().prefs).toMatchObject({ dayStartHour: 3, haptics: false });
    s = await fresh();
    expect(s.get().firstUse).toBeUndefined();
    expect(s.get().wirds).toHaveLength(0);
    expect(s.get().prefs.dayStartHour).toBe(3);
  });

  it('moving the day start later after midnight carries the counts back; nothing waits on tomorrow', async () => {
    now = new Date(2026, 11, 2, 22, 0);
    let s = await fresh();
    const a = s.addWird({ name: 'أ', target: 10, unit: 'times' });
    s.setCount(a.id, 2); // evening of the 2nd
    now = new Date(2026, 11, 3, 0, 30);
    s.rollover();
    expect(s.get().today).toBe('2026-12-03');
    s.setCount(a.id, 4); // after midnight, counted on the 3rd
    s.setPrefs({ dayStartHour: 3 });
    expect(s.get().today).toBe('2026-12-02');
    expect(s.get().days.get('2026-12-02')!.entries[0].count).toBe(4);
    expect(s.get().days.has('2026-12-03')).toBe(false);
    await s.flush();
    s = await fresh();
    expect(s.get().days.has('2026-12-03')).toBe(false);
    expect(s.get().days.get('2026-12-02')!.entries[0].count).toBe(4);
  });

  it('holds the day while counting and rolls over on release', async () => {
    now = new Date(2026, 11, 2, 23, 59);
    const s = await fresh();
    const a = s.addWird({ name: 'أ', target: 100, unit: 'times' });
    s.holdRollover(true);
    s.increment(a.id, 1);
    now = new Date(2026, 11, 3, 0, 1);
    s.increment(a.id, 1);
    expect(s.get().today).toBe('2026-12-02');
    expect(s.get().days.get('2026-12-02')!.entries[0].count).toBe(2);
    s.holdRollover(false);
    expect(s.get().today).toBe('2026-12-03');
    await s.flush();
  });

  it('backup parse: rejects duplicates, fractions and huge targets; drops unknown fields', () => {
    const w = { id: 'x', name: 'x', target: 5, unit: 'times', order: 1, createdOn: '2026-12-01' };
    const ok = (o: object) => parseBackup(JSON.stringify({ kind: 'dima-backup', version: 1, days: [], ...o })).ok;
    expect(ok({ wirds: [w, w] })).toBe(false);
    expect(ok({ wirds: [{ ...w, target: 10_000_000 }] })).toBe(false);
    expect(ok({ wirds: [w], days: [{ date: '2026-12-01', entries: [{ wirdId: 'x', name: 'x', target: 5, unit: 'times', order: 1, count: 1.5 }] }] })).toBe(false);
    const r = parseBackup(JSON.stringify({ kind: 'dima-backup', version: 1, days: [], wirds: [{ ...w, evil: '<script>' }] }));
    expect(r.ok && 'evil' in r.data.wirds[0]).toBe(false);
  });
});
