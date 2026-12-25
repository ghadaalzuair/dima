// Screenshots of the real app (production build, Safari engine). Not assertions — a visual record.
// Status-bar / home-indicator insets cannot be produced by a desktop browser, so the "iPhone" shots
// set the same CSS variables the app reads from env(safe-area-inset-*) to iPhone values (47 / 34 px)
// and print a clock where the system bar would be. Real-device appearance still needs a phone.

import { test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { DESIGN_DAY, openApp, seedDesignMonth, addWird } from './helpers';

const OUT = resolve('../screenshots');

test.skip(({ browserName }) => browserName !== 'webkit', 'screenshots from the Safari engine only');
test.setTimeout(180_000);

async function iphoneInsets(page: Page) {
  await page.addStyleTag({
    content: `:root{--safe-top:47px!important;--safe-bottom:34px!important}
      body::after{content:'9:41';position:fixed;z-index:99;top:0;left:0;right:0;height:47px;display:flex;align-items:center;padding:0 34px;
      font:600 16px -apple-system,system-ui;color:#fff;pointer-events:none;direction:ltr;justify-content:flex-start}`,
  });
}

async function seeded(page: Page) {
  await page.clock.setFixedTime(DESIGN_DAY);
  await openApp(page);
  await seedDesignMonth(page);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
}

test('main screens with sample data', async ({ page }) => {
  await seeded(page);
  await iphoneInsets(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/01-today.png` });
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/02-counting.png` });
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/03-manual-entry.png` });
  await page.getByRole('button', { name: 'تصفير' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/04-reset-confirm.png` });
  await page.getByRole('button', { name: 'إبقاء العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('100');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/05-counting-complete.png` });
  await page.locator('.nav-back:visible').first().click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'السجل', exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/06-record.png` });
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/07-record-thirty-days.png` });
  await page.getByRole('button', { name: 'اليوم', exact: true }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'ترتيب وتعديل' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/08-edit-list.png` });
  await page.getByRole('button', { name: 'تعديل الاستغفار' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/09-edit-wird.png` });
  await page.getByRole('button', { name: 'حذف الورد' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/10-delete-confirm.png` });
  await page.getByRole('button', { name: 'إبقاء' }).click();
  await page.locator('.nav-back:visible').first().click();
  await page.waitForTimeout(400);
  await page.locator('.nav-back:visible').first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'الخيارات' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/11-options.png` });
});

test('first launch: splash, empty state, new wird', async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
  await page.goto('/');
  await iphoneInsets(page);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/00a-splash-drops.png` });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/00b-splash.png` });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${OUT}/12-empty-today.png` });
  await page.getByRole('button', { name: 'أضف وردك الأول' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/13-new-wird.png` });
});

test('long dhikr, long name, 1000 target', async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
  await openApp(page);
  await iphoneInsets(page);
  await addWird(page, {
    name: 'لا إله إلا الله وحده لا شريك له',
    target: '100',
    meta: 'بعد الفجر',
    text: 'لَا إِلَٰهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
  });
  await addWird(page, { name: 'سبحان الله', target: '1000' });
  await page.getByRole('button', { name: /^لا إله إلا الله/ }).click();
  await page.waitForTimeout(400);
  for (let i = 0; i < 23; i++) {
    await page.locator('.c-stage').click();
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/14-counting-long-text.png` });
  await page.locator('.nav-back:visible').first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /^سبحان الله،/ }).click();
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('436');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/15-counting-1000.png` });
});

for (const [name, w, h] of [['320', 320, 568], ['se', 375, 667], ['promax', 440, 956]] as const) {
  test(`sizes: ${name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' });
    const page = await ctx.newPage();
    await seeded(page);
    await page.screenshot({ path: `${OUT}/size-${name}-today.png` });
    await page.getByRole('button', { name: /^الاستغفار،/ }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/size-${name}-counting.png` });
    await page.locator('.nav-back:visible').first().click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'السجل', exact: true }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/size-${name}-record.png` });
    await ctx.close();
  });
}

test('light theme', async ({ page }) => {
  await seeded(page);
  await page.evaluate(() => localStorage.setItem('dima.theme', 'light'));
  await page.getByRole('button', { name: 'الخيارات' }).click();
  await page.getByRole('radio', { name: 'فاتح' }).click();
  await page.locator('.nav-back:visible').first().click();
  await iphoneInsets(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/light-01-today.png` });
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/light-02-counting.png` });
  await page.locator('.nav-back:visible').first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'السجل', exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/light-03-record.png` });
  await page.locator('.scroll').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/light-04-record-weeks.png` });
});
