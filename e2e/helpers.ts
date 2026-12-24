import type { Page } from '@playwright/test';

/** Fixed clock: Wednesday 2 Dec 2026, 10:00 Riyadh — the date shown in the approved design. */
export const DESIGN_DAY = new Date('2026-12-02T10:00:00+03:00');

export async function openApp(page: Page, opts: { splash?: boolean } = {}) {
  if (!opts.splash) await page.addInitScript(() => sessionStorage.setItem('dima.splash', '1'));
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok', null, { timeout: 15000 });
}

export async function addWird(page: Page, w: { name: string; target: string; unit?: string; meta?: string; text?: string; customUnit?: string }) {
  await page.getByRole('button', { name: /^(ورد جديد|أضف وردك الأول)$/ }).first().click();
  await page.getByLabel('الاسم').fill(w.name);
  await page.getByLabel('العدد اليومي').fill(w.target);
  if (w.unit) await page.getByRole('radio', { name: w.unit }).click();
  if (w.customUnit) await page.getByLabel('اسم الوحدة').fill(w.customUnit);
  if (w.meta) await page.getByLabel('الوقت').fill(w.meta);
  if (w.text) await page.getByLabel('نص الذكر').fill(w.text);
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.getByRole('heading', { name: /ورد جديد/ }).waitFor({ state: 'detached' });
}

/** Writes the approved design's sample month straight into IndexedDB (test browser only). */
export async function seedDesignMonth(page: Page) {
  await page.evaluate(async () => {
    const W = [
      ['w1', 'أذكار الصباح', 'بعد الفجر', 1, 'times'],
      ['w2', 'أذكار المساء', 'بعد المغرب', 1, 'times'],
      ['w3', 'ورد القرآن', 'سورة الكهف', 4, 'page'],
      ['w4', 'الاستغفار', 'بعد العصر', 100, 'times'],
      ['w5', 'الصلاة على النبي ﷺ', 'في أي وقت', 100, 'times'],
      ['w6', 'سبحان الله وبحمده', 'قبل النوم', 100, 'times'],
    ] as const;
    const wirds = W.map(([id, name, meta, target, unit], i) => ({
      id, name, meta, target, unit, order: i + 1, createdOn: '2026-11-11', updatedAt: 0,
      text: id === 'w4' ? 'أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْهِ' : undefined,
    }));
    // k complete wirds for 1…22 Jumada al-Akhirah 1448 (11 Nov … 2 Dec 2026), as in 04-calendar.
    const K = [6, 6, 5, 6, 6, 6, 4, 6, 6, 6, 6, 3, 6, 6, 6, 6, 5, 6, 6, 6, 6, 2];
    const todayCounts = [1, 1, 2, 67, 40, 0];
    const days = K.map((k, i) => {
      const d = new Date(2026, 10, 11 + i, 12);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const last = i === K.length - 1;
      return {
        date: key, updatedAt: 0,
        entries: wirds.map((w, j) => ({
          wirdId: w.id, name: w.name, meta: w.meta, text: w.text, target: w.target, unit: w.unit, order: w.order,
          count: last ? todayCounts[j] : j < k ? w.target : Math.floor(w.target / 2),
        })),
      };
    });
    const db: IDBDatabase = await new Promise((res, rej) => {
      const r = indexedDB.open('dima', 1);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction(['wirds', 'days', 'meta'], 'readwrite');
    wirds.forEach((w) => tx.objectStore('wirds').put(w));
    days.forEach((d) => tx.objectStore('days').put(d));
    tx.objectStore('meta').put('2026-11-11', 'firstUse');
    await new Promise((res) => (tx.oncomplete = res));
    db.close();
  });
}
