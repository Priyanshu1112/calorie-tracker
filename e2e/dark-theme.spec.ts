import { test, expect } from '@playwright/test';

// Regression: with a light OS/browser theme the page canvas rendered white while text and inputs
// used dark-theme colours, making headings and labels unreadable. The app is dark-only.
for (const colorScheme of ['light', 'dark'] as const) {
  test(`page is dark with readable text in ${colorScheme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme });
    await page.goto('/privacy');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 15, 20)');
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    await expect(h1).toHaveCSS('color', 'rgb(230, 237, 243)');
  });
}
