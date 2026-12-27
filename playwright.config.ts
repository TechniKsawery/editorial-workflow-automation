import { defineConfig, devices } from '@playwright/test';

// Testy klikają wersję demo, czyli dokładnie to, co trafia na GitHub Pages.
const BASE = '/editorial-workflow-automation/';
const PORT = 4182;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}${BASE}`,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npm run build --workspace=frontend -- --base=${BASE} && npm run preview --workspace=frontend -- --base=${BASE} --port=${PORT} --strictPort`,
    url: `http://localhost:${PORT}${BASE}`,
    env: { VITE_DEMO: 'true' },
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
});
