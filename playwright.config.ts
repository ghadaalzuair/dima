import { defineConfig, devices } from '@playwright/test';

// Runs against the production build (vite preview), so the service worker is real.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4791',
    locale: 'ar-SA',
    timezoneId: 'Asia/Riyadh',
    trace: 'off',
  },
  webServer: {
    command: 'npx vite preview --port 4791 --strictPort',
    url: 'http://localhost:4791',
    reuseExistingServer: false,
  },
  projects: [
    { name: 'iphone-webkit', use: { ...devices['iPhone 13'] } }, // 390 × 844, WebKit (Safari engine)
    { name: 'android-chromium', use: { ...devices['Pixel 7'] } }, // 412 × 915, Chromium
  ],
});
