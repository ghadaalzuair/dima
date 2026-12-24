import { describe, expect, it } from 'vitest';
import { applyEdit, ensureDay, isDone, reflection, removeEntry, setCount, shownCount, summarize, type DayRecord, type Wird } from '../src/lib/model';
import { validateDraft } from '../src/lib/validate';

const w = (id: string, order: number, target = 100, extra: Partial<Wird> = {}): Wird => ({
  id, name: id, target, unit: 'times', order, createdOn: '2026-12-01', updatedAt: 0, ...extra,
});

describe('day records', () => {
  it('creates a record with every active wird at 0, never archived ones', () => {
    const rec = ensureDay(undefined, [w('a', 2), w('b', 1), w('c', 3, 1, { archivedOn: '2026-12-01' })], '2026-12-02')!;
    expect(rec.entries.map((e) => e.wirdId)).toEqual(['b', 'a']);
    expect(rec.entries.every((e) => e.count === 0)).toBe(true);
  });
  it('adds a missing wird without touching existing counts, and is a no-op when complete', () => {
    let rec = ensureDay(undefined, [w('a', 1)], '2026-12-02')!;
    rec = setCount(rec, 'a', 40);
    const next = ensureDay(rec, [w('a', 1), w('b', 2)], '2026-12-02')!;
    expect(next.entries.find((e) => e.wirdId === 'a')!.count).toBe(40);
    expect(ensureDay(next, [w('a', 1), w('b', 2)], '2026-12-02')).toBeNull();
  });
  it('clamps counts to 0…target', () => {
    const rec = ensureDay(undefined, [w('a', 1, 10)], 'd')!;
    expect(setCount(rec, 'a', 99).entries[0].count).toBe(10);
    expect(setCount(rec, 'a', -5).entries[0].count).toBe(0);
  });
  it('an edit updates the snapshot and never loses progress when a target is lowered then raised', () => {
    let rec = setCount(ensureDay(undefined, [w('a', 1, 100)], 'd')!, 'a', 70);
    rec = applyEdit(rec, w('a', 1, 50, { name: 'جديد' }));
    expect(rec.entries[0]).toMatchObject({ name: 'جديد', target: 50 });
    expect(shownCount(rec.entries[0])).toBe(50);
    expect(isDone(rec.entries[0])).toBe(true);
    rec = applyEdit(rec, w('a', 1, 100));
    expect(rec.entries[0].count).toBe(70);
    expect(removeEntry(rec, 'a').entries).toHaveLength(0);
  });
});

describe('summaries', () => {
  const rec = (counts: [number, number][]): DayRecord => ({
    date: '2026-12-01', updatedAt: 0,
    entries: counts.map(([count, target], i) => ({ wirdId: String(i), name: String(i), target, unit: 'times', order: i, count })),
  });
  it('distinguishes none, partial, complete and future', () => {
    expect(summarize('2026-12-01', undefined, '2026-12-02').status).toBe('none');
    expect(summarize('2026-12-01', rec([[0, 10], [0, 1]]), '2026-12-02').status).toBe('none');
    expect(summarize('2026-12-01', rec([[3, 10], [0, 1]]), '2026-12-02')).toMatchObject({ status: 'partial', k: 0, n: 2 });
    expect(summarize('2026-12-01', rec([[10, 10], [0, 1]]), '2026-12-02')).toMatchObject({ status: 'partial', k: 1 });
    expect(summarize('2026-12-01', rec([[10, 10], [1, 1]]), '2026-12-02').status).toBe('complete');
    expect(summarize('2026-12-03', rec([[10, 10]]), '2026-12-02').status).toBe('future');
  });
  it('reflection counts only days since first use', () => {
    const days = new Map<string, DayRecord>();
    days.set('2026-12-01', { ...rec([[10, 10]]), date: '2026-12-01', entries: [{ wirdId: 'a', name: 'a', target: 10, unit: 'times', order: 1, count: 10 }] });
    days.set('2026-12-02', { date: '2026-12-02', updatedAt: 0, entries: [{ wirdId: 'a', name: 'a', target: 10, unit: 'times', order: 1, count: 4 }] });
    const s = reflection(days, [w('a', 1, 10)], '2026-12-03', '2026-12-01');
    expect(s.window).toHaveLength(30);
    expect(s.tracked).toBe(3);
    expect(s.complete).toBe(1);
    expect(s.partial).toBe(1);
    expect(s.perWird[0]).toMatchObject({ done: 1, tracked: 2 });
  });
});

describe('validation', () => {
  const base = { name: 'الاستغفار', target: '١٠٠', unit: 'times' as const, customUnit: '', meta: '', text: '' };
  it('accepts a valid draft and normalises it', () => {
    const r = validateDraft({ ...base, name: '  الاستغفار  ', meta: ' بعد العصر ' });
    expect(r.ok && r.value).toMatchObject({ name: 'الاستغفار', target: 100, meta: 'بعد العصر' });
  });
  it('has no length limits and needs no time', () => {
    const name = 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير'.repeat(3);
    const text = 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ '.repeat(100);
    const r = validateDraft({ ...base, name, text, meta: '' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.name).toBe(name);
      expect(r.value.text).toBe(text.trim());
      expect(r.value.meta).toBeUndefined();
    }
  });
  it('rejects empty names, zero/negative/huge/non-numeric targets and empty custom units', () => {
    expect(validateDraft({ ...base, name: ' ' }).ok).toBe(false);
    expect(validateDraft({ ...base, target: '٠' }).ok).toBe(false);
    expect(validateDraft({ ...base, target: '-5' }).ok).toBe(false);
    expect(validateDraft({ ...base, target: '1000001' }).ok).toBe(false);
    expect(validateDraft({ ...base, target: 'abc' }).ok).toBe(false);
    expect(validateDraft({ ...base, unit: 'custom', customUnit: '' }).ok).toBe(false);
    expect(validateDraft({ ...base, unit: 'custom', customUnit: 'ركعة' }).ok).toBe(true);
  });
});
