import { test, expect } from '@playwright/test';

test('app loads with the right title', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Physique Coach');
});
