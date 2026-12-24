import { describe, expect, it } from 'vitest';
import { ar, completeDaysPhrase, glue, hundredLabel, kOfNWords, parseCount, targetInWords, unitAfterTarget } from '../src/lib/arabic';

describe('arabic formatting', () => {
  it('uses Arabic-Indic digits', () => {
    expect(ar(67)).toBe('٦٧');
    expect(ar(2026)).toBe('٢٠٢٦');
  });
  it('parses Arabic-Indic, Persian and Western digits', () => {
    expect(parseCount('٦٧')).toBe(67);
    expect(parseCount('۱۲')).toBe(12);
    expect(parseCount(' 100 ')).toBe(100);
    expect(parseCount('-3')).toBeNull();
    expect(parseCount('3.5')).toBeNull();
    expect(parseCount('')).toBeNull();
    expect(parseCount('abc')).toBeNull();
  });
  it('matches the approved copy', () => {
    expect(targetInWords('times', 100)).toBe('مئة مرة'); // «الاستغفار · مئة مرة»
    expect(unitAfterTarget('page', 4)).toBe('صفحات'); // «٢ من ٤ صفحات»
    expect(unitAfterTarget('times', 100)).toBe(''); // «٦٧ من ١٠٠»
    expect(kOfNWords(2, 6)).toBe('اثنان من ستة');
    expect(kOfNWords(6, 6)).toBe('تامّ');
    expect(kOfNWords(0, 6)).toBe('لم يتمّ شيء من ستة');
    expect(completeDaysPhrase(0)).toBe('لا أيام تامة بعد');
    expect(completeDaysPhrase(17)).toBe('١٧ يومًا تامًا'); // «١٧ يومًا تامًا من ٢٢»
  });
  it('agrees number and noun', () => {
    expect(targetInWords('times', 1)).toBe('مرة واحدة');
    expect(targetInWords('page', 2)).toBe('صفحتان');
    expect(targetInWords('page', 4)).toBe('أربع صفحات');
    expect(targetInWords('juz', 3)).toBe('ثلاثة أجزاء');
    expect(targetInWords('times', 33)).toBe('٣٣ مرة');
    expect(targetInWords('times', 1000)).toBe('ألف مرة');
    expect(targetInWords('custom', 5, 'ركعة')).toBe('٥ ركعة');
    expect(completeDaysPhrase(5)).toBe('٥ أيام تامة');
    expect(completeDaysPhrase(2)).toBe('يومان تامان');
    expect(hundredLabel(1)).toBe('المئة الثانية');
  });
});

import { remainingPhrase } from '../src/lib/arabic';
describe('remainingPhrase', () => {
  it('agrees in number', () => {
    expect(remainingPhrase(1)).toBe('بقي ورد واحد');
    expect(remainingPhrase(2)).toBe('بقي وردان');
    expect(remainingPhrase(4)).toBe('بقيت ٤ أوراد');
    expect(remainingPhrase(11)).toBe('بقي ١١ وردًا');
  });
});

describe('glue', () => {
  it('ties short particles to the next word, never elsewhere', () => {
    const nb = String.fromCharCode(0xa0);
    expect(glue('لَا إِلَٰهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ')).toBe(`لَا${nb}إِلَٰهَ إِلَّا اللهُ وَحْدَهُ لَا${nb}شَرِيكَ لَهُ`);
    expect(glue('سبحان الله')).toBe('سبحان الله');
  });
});
