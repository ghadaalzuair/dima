import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

const LIVE = process.env.LIVE_URL ?? 'https://ghadaalzuair.github.io/dima/';
test.skip(!process.env.LIVE_URL, 'set LIVE_URL to verify the deployed site');

test('live site: fonts, service worker, installable, offline', async ({ page, context, browserName }, info) => {
  await page.goto(LIVE);
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok', null, { timeout: 20000 });
  await expect(page.locator('#splash')).toHaveCount(0, { timeout: 9000 });
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated', null, { timeout: 20000 });
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return { scope: reg.scope, state: reg.active?.state, secure: isSecureContext };
  });
  expect(sw.secure).toBe(true);
  expect(sw.scope).toBe(LIVE);
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state), { timeout: 20000 }).toBe('activated');
  if (browserName === 'chromium') {
    const m = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]') as HTMLLinkElement;
      return (await fetch(link.href)).json();
    });
    expect(m.display).toBe('standalone');
  }
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  // Fully offline from here on
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.fonts === 'ok', null, { timeout: 20000 });
  await page.getByRole('button', { name: /^(ورد جديد|أضف وردك الأول)$/ }).first().click();
  await page.getByLabel('الاسم').fill('الاستغفار');
  await page.getByLabel('العدد اليومي').fill('100');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.getByRole('button', { name: /^الاستغفار،/ }).click();
  await page.locator('.c-stage').click();
  await expect(page.getByRole('button', { name: /^عُدّ مرّة/ })).toHaveAttribute('aria-label', /^عُدّ مرّة، ١ /);
  await page.reload();
  await expect(page.getByRole('button', { name: /^الاستغفار، ١ من ١٠٠/ })).toBeVisible();
  await page.getByRole('button', { name: 'السجل', exact: true }).click();
  await page.getByRole('button', { name: 'اليوم', exact: true }).click();
  await page.screenshot({ path: resolve(`../screenshots/live-offline-${info.project.name}.png`) });
  await context.setOffline(false);
});
