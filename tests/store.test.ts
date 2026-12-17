import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { Store } from '../src/lib/store';
import { resetDbHandle } from '../src/lib/db';

let now = new Date(2026, 11, 1, 9, 0);
const clock = () => now;
const draft = (name: string, target = 100) => ({ name, target, unit: 'times' as const });

const opened: Store[] = [];
async function reopen(): Promise<Store> {
  await Promise.all(opened.map((x) => x.flush()));
  resetDbHandle();
  const s = new Store(clock);
  opened.push(s);
  await s.init();
  return s;
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((x) => x.flush()));
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetDbHandle();
  now = new Date(2026, 11, 1, 9, 0);
});

describe('store + IndexedDB', () => {
  it('starts empty and creates no records for a new user', async () => {
    const s = await reopen();
    expect(s.get().wirds).toHaveLength(0);
    expect(s.get().days.size).toBe(0);
  });

  it('persists counts across a restart', async () => {
    let s = await reopen();
    const a = s.addWird(draft('الاستغفار'));
    s.setCount(a.id, 67);
    await s.flush();
    s = await reopen();
    expect(s.entry(a.id)?.count).toBe(67);
    expect(s.get().firstUse).toBe('2026-12-01');
  });

  it('rolls over at midnight while open, keeping yesterday intact', async () => {
    const s = await reopen();
    const a = s.addWird(draft('الاستغفار'));
    s.setCount(a.id, 100);
    now = new Date(2026, 11, 2, 0, 0, 1);
    s.rollover();
    expect(s.get().today).toBe('2026-12-02');
    expect(s.entry(a.id)?.count).toBe(0);
    expect(s.get().days.get('2026-12-01')!.entries[0].count).toBe(100);
  });

  it('creates no artificial records for days the app was not opened', async () => {
    let s = await reopen();
    s.addWird(draft('الاستغفار'));
    await s.flush();
    now = new Date(2026, 11, 6, 8, 0);
    s = await reopen();
    expect([...s.get().days.keys()].sort()).toEqual(['2026-12-01', '2026-12-06']);
  });

  it('editing a target or name never rewrites earlier days', async () => {
    let s = await reopen();
    const a = s.addWird(draft('الاستغفار', 100));
    s.setCount(a.id, 80);
    await s.flush();
    now = new Date(2026, 11, 2, 9, 0);
    s = await reopen();
    s.updateWird(a.id, draft('استغفار', 33));
    await s.flush();
    s = await reopen();
    expect(s.get().days.get('2026-12-01')!.entries[0]).toMatchObject({ name: 'الاستغفار', target: 100, count: 80 });
    expect(s.entry(a.id)).toMatchObject({ name: 'استغفار', target: 33, count: 0 });
  });

  it('deleting a wird keeps its history and removes it from today onwards', async () => {
    let s = await reopen();
    const a = s.addWird(draft('أ'));
    const b = s.addWird(draft('ب'));
    s.setCount(a.id, 50);
    now = new Date(2026, 11, 2, 9, 0);
    s.rollover();
    s.deleteWird(a.id);
    await s.flush();
    s = await reopen();
    expect(s.get().days.get('2026-12-01')!.entries.map((e) => e.wirdId)).toEqual([a.id, b.id]);
    expect(s.todayRecord()!.entries.map((e) => e.wirdId)).toEqual([b.id]);
    now = new Date(2026, 11, 3, 9, 0);
    s.rollover();
    expect(s.todayRecord()!.entries.map((e) => e.wirdId)).toEqual([b.id]);
  });

  it('reorders wirds and today’s list', async () => {
    const s = await reopen();
    const a = s.addWird(draft('أ'));
    const b = s.addWird(draft('ب'));
    s.move(b.id, -1);
    expect(s.todayRecord()!.entries.map((e) => e.wirdId)).toEqual([b.id, a.id]);
  });

  it('keeps every write when counting fast', async () => {
    let s = await reopen();
    const a = s.addWird(draft('أ', 1000));
    for (let i = 1; i <= 250; i++) s.setCount(a.id, i);
    await s.flush();
    s = await reopen();
    expect(s.entry(a.id)?.count).toBe(250);
  });
});
