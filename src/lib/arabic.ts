// Arabic formatting helpers. Interface digits are always Arabic-Indic (copy.md).

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function ar(n: number | string): string {
  return String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}

/** Accepts Arabic-Indic, Persian or Western digits; returns a non-negative integer or null. */
export function parseCount(input: string): number | null {
  const western = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  if (!/^\d{1,7}$/.test(western)) return null;
  return parseInt(western, 10);
}

export type Unit = 'times' | 'page' | 'verse' | 'surah' | 'juz' | 'custom';

export const UNITS: { id: Unit; label: string }[] = [
  { id: 'times', label: 'مرة' },
  { id: 'page', label: 'صفحة' },
  { id: 'verse', label: 'آية' },
  { id: 'surah', label: 'سورة' },
  { id: 'juz', label: 'جزء' },
  { id: 'custom', label: 'أخرى' },
];

interface Forms {
  one: string; // ١ / ١٠٠ … (singular)
  twoNom: string; // مرتان
  twoGen: string; // مرتين
  few: string; // ٣–١٠ (plural)
  many: string; // ١١–٩٩ (singular, accusative)
  fem: boolean; // grammatical gender of the counted noun
}

const FORMS: Record<Exclude<Unit, 'custom'>, Forms> = {
  times: { one: 'مرة', twoNom: 'مرتان', twoGen: 'مرتين', few: 'مرات', many: 'مرة', fem: true },
  page: { one: 'صفحة', twoNom: 'صفحتان', twoGen: 'صفحتين', few: 'صفحات', many: 'صفحة', fem: true },
  verse: { one: 'آية', twoNom: 'آيتان', twoGen: 'آيتين', few: 'آيات', many: 'آية', fem: true },
  surah: { one: 'سورة', twoNom: 'سورتان', twoGen: 'سورتين', few: 'سور', many: 'سورة', fem: true },
  juz: { one: 'جزء', twoNom: 'جزءان', twoGen: 'جزأين', few: 'أجزاء', many: 'جزءًا', fem: false },
};

function formFor(f: Forms, n: number, genitive: boolean): string {
  const r = n % 100;
  if (n === 2) return genitive ? f.twoGen : f.twoNom;
  if (n >= 3 && n <= 10) return f.few;
  if (n > 100 && r >= 3 && r <= 10) return f.few;
  if (r >= 11) return f.many;
  return f.one;
}

/** Unit word that follows a numeral after «من», e.g. «من ٤ صفحات». Empty for «مرة» (approved: «من ١٠٠»). */
export function unitAfterTarget(unit: Unit, target: number, customUnit?: string): string {
  if (unit === 'times') return '';
  if (unit === 'custom') return (customUnit ?? '').trim();
  return formFor(FORMS[unit], target, true);
}

// Cardinal words. Counted feminine nouns (مرة، صفحة…) take the "masculine-looking" numbers 3–10 and vice versa.
const FEM_NOUN_3_10 = ['ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'];
const MASC_NOUN_3_10 = ['ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

/** «مئة مرة», «أربع صفحات», «مرة واحدة», «٣٣ مرة». Used on the Counting eyebrow. */
export function targetInWords(unit: Unit, target: number, customUnit?: string): string {
  if (unit === 'custom') return `${ar(target)} ${(customUnit ?? '').trim()}`.trim();
  const f = FORMS[unit];
  if (target === 1) return `${f.one} ${f.fem ? 'واحدة' : 'واحد'}`;
  if (target === 2) return f.twoNom;
  if (target >= 3 && target <= 10) {
    return `${(f.fem ? FEM_NOUN_3_10 : MASC_NOUN_3_10)[target - 3]} ${f.few}`;
  }
  if (target === 100) return `مئة ${f.one}`;
  if (target === 1000) return `ألف ${f.one}`;
  return `${ar(target)} ${formFor(f, target, false)}`;
}

const COUNT_WORDS = ['لا شيء', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
const OF_WORDS = ['', 'واحد', 'اثنين', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

/** Record day detail: «اثنان من ستة», «تامّ» when complete. */
export function kOfNWords(k: number, n: number): string {
  if (n > 0 && k >= n) return 'تامّ';
  if (k === 0) return n === 1 ? 'لم يتمّ' : `لم يتمّ شيء من ${n <= 10 ? OF_WORDS[n] : ar(n)}`;
  const kw = k <= 10 ? COUNT_WORDS[k] : ar(k);
  const nw = n <= 10 ? OF_WORDS[n] : ar(n);
  return `${kw} من ${nw}`;
}

/** «١٧ يومًا تامًا», «٥ أيام تامة», «يومان تامان», «يوم تام واحد». */
export function completeDaysPhrase(k: number): string {
  const r = k % 100;
  if (k === 0) return 'لا أيام تامة بعد';
  if (k === 1) return 'يوم تام واحد';
  if (k === 2) return 'يومان تامان';
  if ((k >= 3 && k <= 10) || (k > 100 && r >= 3 && r <= 10)) return `${ar(k)} أيام تامة`;
  if (r >= 11) return `${ar(k)} يومًا تامًا`;
  return `${ar(k)} يوم تام`;
}

/** Plain day count: «يوم واحد», «يومان», «٥ أيام», «٣٠ يومًا». */
export function daysPhrase(k: number): string {
  const r = k % 100;
  if (k === 1) return 'يوم واحد';
  if (k === 2) return 'يومان';
  if ((k >= 3 && k <= 10) || (k > 100 && r >= 3 && r <= 10)) return `${ar(k)} أيام`;
  if (r >= 11) return `${ar(k)} يومًا`;
  return `${ar(k)} يوم`;
}

const ORDINAL_HUNDREDS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة'];

/** «المئة الثانية» above the counting grid when a target exceeds 100. */
export function hundredLabel(index: number): string {
  return index < ORDINAL_HUNDREDS.length ? `المئة ${ORDINAL_HUNDREDS[index]}` : `المئة ${ar(index + 1)}`;
}

/** Today's quiet status line: «بقي ورد واحد», «بقي وردان», «بقيت ٤ أوراد», «بقي ١١ وردًا». */
export function remainingPhrase(n: number): string {
  const r = n % 100;
  if (n === 1) return 'بقي ورد واحد';
  if (n === 2) return 'بقي وردان';
  if ((n >= 3 && n <= 10) || (n > 100 && r >= 3 && r <= 10)) return `بقيت ${ar(n)} أوراد`;
  if (r >= 11) return `بقي ${ar(n)} وردًا`;
  return `بقي ${ar(n)} ورد`;
}

const MARKS = /[ً-ٰٟۖ-ۭـ]/g;
/** Letters only: harakat, Quranic annotation marks and tatweel removed (lists stay clean, and lengths compare). */
export const stripMarks = (t: string) => t.replace(MARKS, '');

/** Short words that must never end a line alone in a recitation («لَا» | «شَرِيكَ لَهُ»). */
const PARTICLES = new Set(['لا', 'يا', 'من', 'في', 'على', 'إلى', 'عن', 'ما', 'لم', 'لن', 'قد', 'أن', 'إن', 'ثم', 'أو', 'بل', 'هو', 'له']);
const NBSP = String.fromCharCode(0xa0);

/** Joins each short particle to the word after it with a no-break space, so a line never strands it. */
export function glue(text: string): string {
  // No regex lookbehind: it would not even parse on iOS before 16.4.
  const parts = text.split(' ');
  return parts.map((w, i) => (i < parts.length - 1 && w && PARTICLES.has(w.replace(MARKS, '')) ? w + NBSP : w + (i < parts.length - 1 ? ' ' : ''))).join('');
}
