import { expect, test } from '@playwright/test';
import { addWird, DESIGN_DAY, openApp } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
});

test('first launch: splash, then an empty Today with real fonts', async ({ page }) => {
  await openApp(page, { splash: true });
  await expect(page.locator('#splash')).toBeVisible();
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 5000 });
  await expect(page.getByRole('heading', { name: '٢٢ جمادى الآخرة' })).toBeVisible();
  await expect(page.getByText('الأربعاء')).toBeVisible();
  await expect(page.getByText('٢ ديسمبر ٢٠٢٦')).toBeVisible();
  await expect(page.getByRole('button', { name: 'أضف وردك الأول' })).toBeVisible();
  // splash does not replay on reload in the same session
  await page.reload();
  await expect(page.locator('#splash')).toHaveCount(0);
  const tabs = page.getByRole('navigation', { name: 'التنقل' }).getByRole('button');
  await expect(tabs).toHaveText(['اليوم', 'السجل', 'تأمّل']);
});

test('create, validate, count, undo, manual entry, reset, complete, persist', async ({ page }) => {
  await openApp(page);
  // validation: empty / zero target
  await page.getByRole('button', { name: 'ورد جديد' }).click();
  await expect(page.getByRole('button', { name: 'حفظ' })).toBeDisabled();
  await page.getByLabel('الاسم').fill('الاستغفار');
  await page.getByLabel('العدد اليومي').fill('0');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.getByRole('alert')).toHaveText('اكتب عددًا صحيحًا أكبر من صفر');
  await page.getByLabel('العدد اليومي').fill('100');
  await expect(page.getByLabel('العدد اليومي')).toHaveValue('١٠٠');
  await page.getByLabel('الوقت').fill('بعد العصر');
  await page.getByLabel('نص الذكر').fill('أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْهِ');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await addWird(page, { name: 'ورد القرآن', target: '4', unit: 'صفحة', meta: 'سورة الكهف' });
  await addWird(page, { name: 'أذكار الصباح', target: '1', meta: 'بعد الفجر' });

  await expect(page.getByText('٠ من ٣')).toBeVisible();
  await expect(page.getByRole('button', { name: /ورد القرآن، ٠ من ٤ صفحات/ })).toBeVisible();

  // counting
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await expect(page.getByText('الاستغفار · مئة مرة')).toBeVisible();
  await expect(page.getByText('١ من ٣')).toBeVisible();
  const tapArea = page.getByRole('button', { name: /^عُدّ مرّة/ });
  for (let i = 0; i < 5; i++) {
    await tapArea.click();
    await page.waitForTimeout(60);
  }
  await expect(page.locator('.c-num .n')).toHaveText('٥');
  await expect(page.locator('.sq.on')).toHaveCount(5);
  await page.getByRole('button', { name: 'تراجع' }).click();
  await expect(page.locator('.c-num .n')).toHaveText('٤');

  // manual entry (Western digits accepted, shown Arabic-Indic, clamped to target)
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('67');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.locator('.c-num .n')).toHaveText('٦٧');
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('٥٠٠');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.locator('.c-num .n')).toHaveText('١٠٠');
  await expect(page.locator('.c-num .o')).toHaveText('تم');
  await tapArea.click({ force: true }); // taps after completion do nothing
  await expect(page.locator('.c-num .n')).toHaveText('١٠٠');

  // reset needs a second confirming tap
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByRole('button', { name: 'تصفير' }).click();
  await expect(page.locator('.c-edit')).toBeVisible();
  await page.getByRole('button', { name: 'تأكيد التصفير' }).click();
  await expect(page.locator('.c-num .n')).toHaveText('٠');
  await tapArea.click();
  await page.waitForTimeout(60);
  await tapArea.click();
  await expect(page.locator('.c-num .n')).toHaveText('٢');

  // persistence across a reload (reload returns to Today)
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.getByRole('button', { name: /^الاستغفار، ٢ من ١٠٠/ })).toBeVisible();

  // complete a 1-time wird: moves to «تم»
  await page.getByRole('button', { name: /^أذكار الصباح،/ }).click();
  await page.getByRole('button', { name: /^عُدّ مرّة/ }).click();
  await expect(page.locator('.c-num .o')).toHaveText('تم');
  await page.getByRole('button', { name: 'اليوم' }).first().click();
  await expect(page.getByRole('button', { name: 'أذكار الصباح، تم' })).toBeVisible();
  await expect(page.getByText('١ من ٣')).toBeVisible();
});

test('edit, reorder and delete keep history intact', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'أ', target: '10' });
  await addWird(page, { name: 'ب', target: '10' });
  await page.getByRole('button', { name: 'تعديل', exact: true }).click();
  await page.getByRole('button', { name: 'نقل ب إلى أعلى' }).click();
  await page.getByRole('button', { name: 'تعديل ب' }).click();
  await page.getByLabel('الاسم').fill('ب٢');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.getByRole('button', { name: 'تعديل أ' }).click();
  await page.getByRole('button', { name: 'حذف الورد' }).click();
  await page.getByRole('button', { name: 'تأكيد الحذف' }).click();
  await page.getByRole('button', { name: 'اليوم' }).first().click();
  await expect(page.locator('.row .nm')).toHaveText(['ب٢']);
});

test('record and reflection read real data; future days are inert', async ({ page }) => {
  await openApp(page);
  await addWird(page, { name: 'أ', target: '1' });
  await page.getByRole('button', { name: /^أ،/ }).click();
  await page.getByRole('button', { name: /^عُدّ مرّة/ }).click();
  await page.getByRole('button', { name: 'اليوم' }).first().click();
  await page.getByRole('button', { name: 'السجل' }).click();
  await expect(page.getByRole('heading', { name: 'جمادى الآخرة ١٤٤٨' })).toBeVisible();
  await expect(page.getByText('يوم تام واحد من ١')).toBeVisible();
  await expect(page.getByText('الأربعاء ٢٢ — اليوم')).toBeVisible();
  await expect(page.getByRole('button', { name: /^الخميس ٢٣ جمادى الآخرة$/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'الشهر التالي' })).toBeDisabled();
  await page.getByRole('button', { name: 'تأمّل' }).click();
  await expect(page.getByText('تام ١')).toBeVisible();
  await expect(page.locator('.f-grid .cell')).toHaveCount(30);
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
  await page.getByRole('button', { name: /^عُدّ مرّة/ }).click();
  await expect(page.locator('.c-num .n')).toHaveText('١');
  await page.reload();
  await expect(page.getByRole('button', { name: /^دون اتصال، ١ من ٣/ })).toBeVisible();
  await context.setOffline(false);
});

test('rolls over at midnight while open', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-02T23:59:00+03:00') });
  await openApp(page);
  await addWird(page, { name: 'أ', target: '5' });
  await page.getByRole('button', { name: /^أ،/ }).click();
  await page.getByRole('button', { name: /^عُدّ مرّة/ }).click();
  await page.getByRole('button', { name: 'اليوم' }).first().click();
  await page.clock.runFor(2 * 60 * 1000);
  await expect(page.getByRole('heading', { name: '٢٣ جمادى الآخرة' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^أ، ٠ من ٥/ })).toBeVisible();
  await page.getByRole('button', { name: 'السجل' }).click();
  await page.getByRole('button', { name: /^الأربعاء ٢٢/ }).click();
  await expect(page.locator('.wd-item .q')).toHaveText('١ من ٥');
});

test('long names and long dhikr text save with no time', async ({ page }) => {
  await openApp(page);
  const name = 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير';
  const text = 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيمِ '.repeat(40).trim();
  await page.getByRole('button', { name: 'ورد جديد' }).click();
  await page.getByLabel('الاسم').fill(name);
  await page.getByLabel('العدد اليومي').fill('10');
  await page.getByLabel('نص الذكر').fill(text);
  await page.getByRole('button', { name: 'حفظ' }).click();
  await expect(page.getByRole('heading', { name: 'ورد جديد' })).toHaveCount(0);
  await page.getByRole('button', { name: new RegExp('^' + name) }).click();
  await expect(page.locator('.c-text')).toHaveText(text);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await expect(page.getByRole('button', { name: new RegExp('^' + name + '، ٠ من ١٠$') })).toBeVisible();
});
