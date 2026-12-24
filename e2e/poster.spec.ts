// Clean app screenshots for the installation poster (no emulated status bar). Run on demand.
import { test } from '@playwright/test';
import { resolve } from 'node:path';
import { DESIGN_DAY, openApp, seedDesignMonth } from './helpers';

const OUT = resolve('../poster/shots');
test.skip(({ browserName }) => browserName !== 'webkit', 'Safari engine only');
test.skip(!process.env.POSTER, 'set POSTER=1 to capture poster shots');

test('poster shots', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(DESIGN_DAY);
  await openApp(page);
  await seedDesignMonth(page);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/today.png` });
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/counting.png` });
  await page.locator('.nav-back:visible').first().click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'السجل', exact: true }).click();
  await page.waitForTimeout(400);
  await page.locator('.r-steady').scrollIntoViewIfNeeded();
  await page.locator('.scroll').evaluate((el) => el.scrollBy(0, -120));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/record.png` });
  await ctx.close();
});
