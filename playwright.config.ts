import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 2,
  use: {
    baseURL: process.env.PW_BASE_URL || 'http://127.0.0.1:4183',
    channel: process.env.PW_CHANNEL || undefined,
    screenshot: 'only-on-failure',
  },
  globalSetup: process.env.PW_BASE_URL ? undefined : './tests/preview.ts',
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
})
