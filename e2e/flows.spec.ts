import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { addWird, DESIGN_DAY, openApp } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
});

/** The counting surface announces its count in its accessible name: «عُدّ مرّة، ٥ من ١٠٠ مرة». */
const zone = (page: Page) => page.getByRole('button', { name: /^عُدّ مرّة/ });
async function expectCount(page: Page, n: string) {
  await expect(zone(page)).toHaveAttribute('aria-label', new RegExp(`^عُدّ مرّة، ${n} `));
}
async function tap(page: Page, times = 1) {
  for (let i = 0; i < times; i++) {
    await page.locator('.c-stage').click();
    await page.waitForTimeout(70);
  }
}
const back = (page: Page) => page.locator('.nav-back:visible').first().click();
const tab = (page: Page, name: 'اليوم' | 'السجل') =>
  page.getByRole('navigation', { name: 'التنقل' }).getByRole('button', { name, exact: true }).click();

test('first launch: splash, then an empty Today with real fonts and dark status edge', async ({ page }) => {
  await openApp(page, { splash: true });
  await expect(page.locator('#splash')).toBeVisible();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByRole('heading', { name: '٢٢ جمادى الآخرة' })).toBeVisible();
  await expect(page.getByText('الأربعاء، ٢ ديسمبر ٢٠٢٦')).toBeVisible();
  await expect(page.getByRole('button', { name: 'أضف وردك الأول' })).toBeVisible();
  // The top edge under the translucent status bar is the night canvas, never white.
  const top = await page.evaluate(() => getComputedStyle(document.querySelector('.screen')!).backgroundColor);
  expect(top).toBe('rgb(29, 38, 82)');
  expect(await page.locator('meta[name=apple-mobile-web-app-status-bar-style]').getAttribute('content')).toBe('black-translucent');
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'التنقل' }).getByRole('button')).toHaveText(['اليوم', 'السجل']);
});

test('create, count, undo, manual entry, zero confirm, reset, complete, next, persist', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'أضف وردك الأول' }).click();
  await expect(page.getByRole('button', { name: 'حفظ' })).toBeDisabled();
  await page.getByLabel('الاسم').fill('الاستغفار');
  await page.getByLabel('العدد اليومي').fill('0');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.getByRole('alert')).toHaveText('اكتب عددًا صحيحًا أكبر من صفر');
  await page.getByLabel('العدد اليومي').fill('100');
  await expect(page.getByLabel('العدد اليومي')).toHaveValue('١٠٠');
  await expect(page.getByLabel('الوقت')).toHaveCount(0); // a name, a number, a unit: nothing else is asked
  await expect(page.getByLabel('نص الذكر')).toHaveCount(0);
  await page.getByRole('button', { name: 'حفظ' }).click();
  await addWird(page, { name: 'ورد القرآن', target: '4', unit: 'صفحة' });
  await addWird(page, { name: 'أذكار الصباح', target: '1' });

  await expect(page.getByText('بقيت ٣ أوراد')).toBeVisible();
  await expect(page.getByRole('button', { name: /^ورد القرآن، ٠ من ٤ صفحات/ })).toBeVisible();

  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await expect(page.locator('.c-text')).toHaveText('الاستغفار');
  await tap(page, 5);
  await expectCount(page, '٥');
  await expect(page.locator('.sq.on')).toHaveCount(5);
  await expect(page.locator('.sq.next')).toHaveCount(1);
  await page.getByRole('button', { name: 'تراجع' }).click();
  await expectCount(page, '٤');

  // Manual entry: Western digits accepted, shown Arabic-Indic, clamped to the target.
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('67');
  await expect(page.getByLabel('العدد المنجز')).toHaveValue('٦٧');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expectCount(page, '٦٧');
  await expect(page.locator('.sq.on')).toHaveCount(67);

  // Entering ٠ never wipes silently: it asks first, and «إبقاء العدد» keeps it.
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('0');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.getByRole('heading', { name: 'تصفير العدد؟' })).toBeVisible();
  await page.getByRole('button', { name: 'تأكيد التصفير' }).click(); // too soon: not yet armed
  await expect(page.getByRole('heading', { name: 'تصفير العدد؟' })).toBeVisible();
  await page.getByRole('button', { name: 'إبقاء العدد' }).click();
  await page.keyboard.press('Escape');
  await expectCount(page, '٦٧');

  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('٥٠٠');
  await expect(page.getByText('يُحتسب ١٠٠، وهو العدد اليومي.')).toBeVisible();
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expectCount(page, '١٠٠');
  await expect(page.locator('.c-done-word')).toHaveText('تمّ');
  await page.locator('.c-stage').click({ force: true }); // taps after completion do nothing
  await expectCount(page, '١٠٠');

  // Reset: needs the armed confirmation.
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByRole('button', { name: 'تصفير' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'تأكيد التصفير' }).click();
  await expectCount(page, '٠');
  await tap(page, 2);
  await expectCount(page, '٢');

  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.getByRole('button', { name: /^الاستغفار، ٢ من ١٠٠/ })).toBeVisible();

  // Completing a wird offers the next one in place.
  await page.getByRole('button', { name: /^أذكار الصباح،/ }).click();
  await tap(page);
  await expect(page.locator('.c-done-word')).toHaveText('تمّ');
  await page.getByRole('button', { name: /^التالي: الاستغفار/ }).click();
  await expect(page.locator('.c-text')).toHaveText('الاستغفار');
  await expect(page.locator('.c-zone')).toBeFocused();
  await back(page);
  await expect(page.getByRole('button', { name: 'أذكار الصباح، تمّ' })).toBeVisible();
  await expect(page.getByText('بقي وردان')).toBeVisible();
});

test('a lowered target keeps the real count; raising it back restores it', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'أ', target: '100' });
  await page.getByRole('button', { name: /^أ،/ }).click();
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('70');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await back(page);
  await page.getByRole('button', { name: 'ترتيب وتعديل' }).click();
  await page.getByRole('button', { name: 'تعديل أ' }).click();
  await page.getByLabel('العدد اليومي').fill('50');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await back(page);
  await expect(page.getByRole('button', { name: 'أ، تمّ' })).toBeVisible();
  await page.getByRole('button', { name: 'ترتيب وتعديل' }).click();
  await page.getByRole('button', { name: 'تعديل أ' }).click();
  await page.getByLabel('العدد اليومي').fill('100');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await back(page);
  await expect(page.getByRole('button', { name: /^أ، ٧٠ من ١٠٠/ })).toBeVisible();
});

test('edit, reorder and delete keep history intact and end on the edit list', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'أ', target: '10' });
  await addWird(page, { name: 'ب', target: '10' });
  await page.getByRole('button', { name: 'ترتيب وتعديل' }).click();
  await page.getByRole('button', { name: 'نقل ب إلى أعلى' }).click();
  await page.getByRole('button', { name: 'تعديل ب' }).click();
  await page.getByLabel('الاسم').fill('ب٢');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.getByRole('button', { name: 'تعديل أ' }).click();
  await page.getByRole('button', { name: 'حذف الورد' }).click();
  await page.getByRole('button', { name: 'إبقاء' }).click();
  await page.getByRole('button', { name: 'حذف الورد' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'تأكيد الحذف' }).click();
  await expect(page.getByRole('heading', { name: 'ترتيب وتعديل' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^تعديل / })).toHaveText([/ب٢/]);
  await back(page);
  await expect(page.locator('.t-row .t-nm')).toHaveText(['ب٢']);
});

test('record reads real data; future days are inert', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'أ', target: '1' });
  await page.getByRole('button', { name: /^أ،/ }).click();
  await tap(page);
  await back(page);
  await tab(page, 'السجل');
  await expect(page.getByRole('heading', { name: 'جمادى الآخرة ١٤٤٨' })).toBeVisible();
  await expect(page.getByText('الأربعاء ٢٢ جمادى الآخرة، اليوم').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^الخميس ٢٣ جمادى الآخرة$/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'الشهر التالي' })).toBeDisabled();
  await expect(page.locator('.per .q')).toHaveText(['١ من ١']);
  await expect(page.locator('.weeks li').last().locator('.wk-v')).toHaveText('١ من ١');
  await expect(page.locator('.weeks li.off')).toHaveCount(3); // weeks before first use: nothing drawn
  // 1 Jumada al-Akhirah 1448 is a Wednesday: four leading blanks (Sat…Tue) hold their columns.
  const blanks = page.locator('.cal:not(.heads) li.blank');
  await expect(blanks).toHaveCount(4);
  expect((await blanks.first().boundingBox())!.width).toBeGreaterThan(20);
  const head = await page.locator('.cal.heads span').nth(4).boundingBox();
  const day1 = await page.getByRole('button', { name: /^الأربعاء ١ جمادى الآخرة/ }).boundingBox();
  expect(Math.abs(head!.x + head!.width / 2 - (day1!.x + day1!.width / 2))).toBeLessThan(4);
  await expect(page.locator('.r-detail .q')).toHaveText(['١ من ١']);
  // Android/browser back from السجل returns to اليوم.
  await page.goBack();
  await expect(page.getByRole('heading', { name: '٢٢ جمادى الآخرة' })).toBeVisible();
});

test('options: day start at 3 a.m. keeps a late-night session on the same day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T01:30:00+03:00') });
  await openApp(page);
  await expect(page.getByRole('heading', { name: '٢٣ جمادى الآخرة' })).toBeVisible();
  await page.getByRole('button', { name: 'الخيارات' }).click();
  await page.getByRole('radio', { name: 'الثالثة فجرًا' }).click();
  await expect(page.getByRole('radio', { name: 'الثالثة فجرًا' })).toHaveAttribute('aria-checked', 'true');
  await back(page);
  await expect(page.getByRole('heading', { name: '٢٢ جمادى الآخرة' })).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.getByRole('heading', { name: '٢٢ جمادى الآخرة' })).toBeVisible();
});

test('backup: save a file, wipe, restore it whole; a bad file is refused', async ({ page }, info) => {
  await openApp(page);
  await addWird(page, { name: 'الاستغفار', target: '100' });
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await tap(page, 3);
  await back(page);
  await page.getByRole('button', { name: 'الخيارات' }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'حفظ نسخة' }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toBe('dima-2026-12-02.json');
  const path = info.outputPath('backup.json');
  await file.saveAs(path);
  const json = JSON.parse(readFileSync(path, 'utf8'));
  expect(json.kind).toBe('dima-backup');
  expect(json.wirds).toHaveLength(1);

  // A broken file changes nothing.
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"kind":"other"}') });
  await expect(page.getByRole('status')).not.toHaveText('');
  await expect(page.getByRole('heading', { name: 'استعادة هذه النسخة؟' })).toHaveCount(0);

  // Wipe the device, then restore.
  await page.evaluate(() => new Promise((r) => { const q = indexedDB.deleteDatabase('dima'); q.onsuccess = q.onerror = q.onblocked = r; }));
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.getByRole('button', { name: 'أضف وردك الأول' })).toBeVisible();
  await page.getByRole('button', { name: 'الخيارات' }).click();
  await page.locator('input[type=file]').setInputFiles(path);
  await expect(page.getByRole('heading', { name: 'استعادة هذه النسخة؟' })).toBeVisible();
  await page.getByRole('button', { name: 'استعادة', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('استُعيدت النسخة.');
  await back(page);
  await expect(page.getByRole('button', { name: /^الاستغفار، ٣ من ١٠٠/ })).toBeVisible();
});

test('works offline after the first visit', async ({ page, context }) => {
  await openApp(page);
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated');
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await addWird(page, { name: 'دون اتصال', target: '3' });
  await page.getByRole('button', { name: /^دون اتصال،/ }).click();
  await tap(page);
  await expectCount(page, '١');
  await page.reload();
  await expect(page.getByRole('button', { name: /^دون اتصال، ١ من ٣/ })).toBeVisible();
  await context.setOffline(false);
});

test('rolls over at midnight while open; yesterday stays in the record', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-02T23:59:00+03:00') });
  await openApp(page);
  await addWird(page, { name: 'أ', target: '5' });
  await page.getByRole('button', { name: /^أ،/ }).click();
  await tap(page);
  await back(page);
  await page.clock.runFor(2 * 60 * 1000);
  await expect(page.getByRole('heading', { name: '٢٣ جمادى الآخرة' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^أ، ٠ من ٥/ })).toBeVisible();
  await tab(page, 'السجل');
  await page.locator('.cal').getByRole('button', { name: /^الأربعاء ٢٢/ }).click();
  await expect(page.locator('.r-detail .q')).toHaveText(['١ من ٥']);
  // The weekly chart: this week has two days in use (yesterday and today), none complete.
  await expect(page.locator('.weeks li').last()).toContainText('هذا الأسبوع');
  await expect(page.locator('.weeks li').last().locator('.wk-v')).toHaveText('٠ من ٢');
});

test('a very long dhikr as the name: saved whole, scrolls without counting', async ({ page }) => {
  await openApp(page);
  const name = 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ '.repeat(40).trim();
  await page.getByRole('button', { name: 'أضف وردك الأول' }).click();
  await page.getByLabel('الاسم').fill(name);
  await page.getByLabel('العدد اليومي').fill('10');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.getByRole('heading', { name: 'ورد جديد' })).toHaveCount(0);
  await page.locator('.t-row').click();
  await expect(page.locator('.c-text')).toHaveText(name);
  await page.locator('.c-text').evaluate((el) => el.scrollTo(0, 200));
  await expectCount(page, '٠');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.locator('.t-row')).toHaveAttribute('aria-label', new RegExp('^' + name.slice(0, 60)));
});

test('a dhikr of four lines shows whole beside the grid', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد، يحيي ويميت، وهو على كل شيء قدير، ولا حول ولا قوة إلا بالله العلي العظيم', target: '100' });
  await page.locator('.t-row').click();
  await page.waitForTimeout(500);
  expect(await page.locator('.c-text').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(2);
});

test('light theme: paper on every screen, counting included, remembered from the first paint', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'أ', target: '10' });
  await page.getByRole('button', { name: 'الخيارات' }).click();
  await page.getByRole('radio', { name: 'فاتح' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await back(page);
  const bg = (sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await bg('.screen-host .screen')).toBe('rgb(248, 248, 250)');
  // No navy strip behind the clock in light.
  expect(await page.locator('.screen-host .screen').evaluate((el) => getComputedStyle(el).backgroundImage)).toBe('none');
  await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', '#F8F8FA');
  await page.getByRole('button', { name: /^أ،/ }).click();
  expect(await bg('.counting')).toBe('rgb(248, 248, 250)');
  await back(page);
  await page.reload();
  // Set by the inline script before the app runs: no dark flash on launch.
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light');
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.getByRole('button', { name: /^أ، ٠ من ١٠/ })).toBeVisible();
  // A fresh launch: the splash is paper too, so iOS never picks up navy for the area behind the clock.
  await page.addInitScript(() => sessionStorage.removeItem('dima.splash'));
  await page.reload();
  expect(await bg('#splash')).toBe('rgb(248, 248, 250)');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe('rgb(248, 248, 250)');
});
