import { defineConfig, type PlaywrightTestConfig } from '@playwright/test'

const deployment = process.env.GAME_TEST_URL
const baseURL = deployment ?? 'http://127.0.0.1:2581'
const webServer: PlaywrightTestConfig['webServer'] = deployment
  ? undefined
  : [
      {
        command: 'pnpm build && pnpm start',
        url: baseURL + '/health',
        env: {
          NODE_ENV: 'production',
          PORT: '2581',
          ROOM_DB_PATH: '.data/e2e.sqlite',
          ALLOWED_ORIGINS: baseURL,
        },
        timeout: 60000,
      },
    ]
export default defineConfig({
  testDir: 'tests/browser',
  timeout: 85000,
  expect: { timeout: 12000 },
  workers: 1,
  reporter: 'line',
  webServer,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'off',
    actionTimeout: 10000,
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', ...(process.env.GAME_CHROME ? { channel: 'chrome' } : {}) },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
})
