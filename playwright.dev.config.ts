import { defineConfig, devices } from '@playwright/test';

// Dev-server config for screenshot specs (`screens-*.spec.ts`), which need `import.meta.env.DEV`.
export default defineConfig({
  testDir: 'e2e',
  testMatch: /screens-.*\.spec\.ts/,
  use: { baseURL: 'http://localhost:5173' },
  webServer: {
    command: 'npm run dev -- --port 5173',
    port: 5173,
    reuseExistingServer: true,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
