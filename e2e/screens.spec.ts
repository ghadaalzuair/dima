import { test } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { DESIGN_DAY, openApp, seedDesignMonth, addWird } from './helpers';

const OUT = resolve('../screenshots');
const PREVIEWS = resolve('../handoff/dima-handoff/design/screens');

test.skip(({ browserName }) => browserName !== 'webkit', 'screenshots from the Safari engine only');

test('design previews (reference)', async ({ page }) => {
  for (const f of ['01-splash', '02-today', '03-counting', '04-calendar']) {
    await page.goto(pathToFileURL(`${PREVIEWS}/${f}.html`).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    const frame = page.locator('#root > div').first();
    await frame.screenshot({ path: `${OUT}/design-${f}.png` });
  }
});

test('app screens with the design sample data', async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
  await openApp(page);
  await seedDesignMonth(page);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await page.screenshot({ path: `${OUT}/app-02-today.png` });
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/app-03-counting.png` });
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.screenshot({ path: `${OUT}/app-03b-counting-manual.png` });
  await page.getByRole('button', { name: 'إلغاء' }).click();
  await page.getByRole('button', { name: 'اليوم' }).first().click();
  await page.getByRole('button', { name: 'السجل' }).click();
  await page.screenshot({ path: `${OUT}/app-04-record.png` });
  await page.getByRole('button', { name: 'تأمّل' }).click();
  await page.screenshot({ path: `${OUT}/app-05-reflect.png` });
  await page.getByRole('button', { name: 'اليوم' }).click();
  await page.getByRole('button', { name: 'تعديل', exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/app-06-edit-list.png` });
  await page.getByRole('button', { name: 'تعديل الاستغفار' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/app-07-edit-wird.png` });
});

test('first launch, splash and add form', async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
  await page.goto('/');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/app-01-splash.png` });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${OUT}/app-08-empty-today.png` });
  await page.getByRole('button', { name: 'ورد جديد' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/app-09-new-wird.png` });
});

for (const [name, w, h] of [['se', 375, 667], ['promax', 440, 956]] as const) {
  test(`sizes: ${name}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(DESIGN_DAY);
    await openApp(page);
    await seedDesignMonth(page);
    await page.reload();
    await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
    await page.screenshot({ path: `${OUT}/size-${name}-today.png` });
    await page.getByRole('button', { name: /^الاستغفار،/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/size-${name}-counting.png` });
    await page.getByRole('button', { name: 'اليوم' }).first().click();
    await page.getByRole('button', { name: 'السجل' }).click();
    await page.screenshot({ path: `${OUT}/size-${name}-record.png` });
    await ctx.close();
  });
}

test('large target (1000) shows the current hundred', async ({ page }) => {
  await page.clock.setFixedTime(DESIGN_DAY);
  await openApp(page);
  await addWird(page, { name: 'سبحان الله', target: '1000' });
  await page.getByRole('button', { name: /^سبحان الله،/ }).click();
  await page.getByRole('button', { name: 'إدخال العدد' }).click();
  await page.getByLabel('العدد المنجز').fill('136');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.screenshot({ path: `${OUT}/app-10-counting-1000.png` });
});
