import { ar, parseCount } from './arabic';
import { MAX_NAME, MAX_TARGET, type DraftErrors, type WirdDraft } from './model';

export interface ValidDraft {
  name: string;
  target: number;
  unit: WirdDraft['unit'];
  customUnit?: string;
  meta?: string;
  text?: string;
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

export function validateDraft(d: WirdDraft): { ok: true; value: ValidDraft } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const name = clean(d.name);
  if (!name) errors.name = 'اكتب اسم الورد';
  else if (name.length > MAX_NAME) errors.name = `الاسم أطول من ${ar(MAX_NAME)} حرفًا`;

  const target = parseCount(d.target);
  if (target === null || target < 1) errors.target = 'اكتب عددًا صحيحًا أكبر من صفر';
  else if (target > MAX_TARGET) errors.target = `أكبر عدد ممكن ${ar(MAX_TARGET)}`;

  const customUnit = clean(d.customUnit);
  if (d.unit === 'custom' && !customUnit) errors.customUnit = 'اكتب اسم الوحدة';
  else if (customUnit.length > 16) errors.customUnit = 'اسم الوحدة طويل';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      target: target!,
      unit: d.unit,
      customUnit: d.unit === 'custom' ? customUnit : undefined,
      meta: clean(d.meta) || undefined,
      text: d.text.trim() || undefined,
    },
  };
}
