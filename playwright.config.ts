import { defineConfig, devices } from '@playwright/test';

// @types/node is not an allowed dependency, so declare the one global used here.
declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  testDir: 'e2e',
  testIgnore: /screens-.*\.spec\.ts/,
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
