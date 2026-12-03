import { test } from '@playwright/test';
import { shot } from './support/shot';

const sizes = [
  { name: '360', width: 360, height: 800 },
  { name: '1280', width: 1280, height: 900 },
] as const;
const schemes = ['light', 'dark'] as const;

for (const size of sizes) {
  for (const scheme of schemes) {
    test(`components ${size.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/dev/components');
      await page.getByRole('heading', { name: 'Components' }).waitFor();
      await shot(page, {
        path: `docs/tasks/reports/screens/T-05-components-${size.name}-${scheme}.png`,
        fullPage: true,
      });
    });
  }
}
