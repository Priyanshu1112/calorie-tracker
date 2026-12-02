import { defineConfig, devices } from '@playwright/test';

// @types/node is not an allowed dependency, so declare the bits of node used here.
interface NodeFs {
  existsSync(path: string): boolean;
  readFileSync(path: string, encoding: 'utf8'): string;
}
declare const process: {
  env: Record<string, string | undefined>;
  getBuiltinModule(id: 'node:fs'): NodeFs;
};

// Load .env.local (KEY=value lines) so e2e helpers get Supabase keys without a shell export.
function loadEnvLocal(path = '.env.local') {
  const fs = process.getBuiltinModule('node:fs');
  if (!fs.existsSync(path)) return;
  for (const raw of fs.readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).replace(/^export\s+/, '').trim();
    let value = line.slice(eq + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnvLocal();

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
