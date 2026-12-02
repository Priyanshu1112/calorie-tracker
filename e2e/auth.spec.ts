import { test, expect } from '@playwright/test';
import { adminClient, loginLink } from './support/supabaseAdmin';

test('logged-out user is sent to /login', async ({ page }) => {
  await page.goto('/today');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
});

test('magic link without a profile lands on /onboarding', async ({ page }) => {
  const email = `auth-${Date.now()}@example.test`;
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  try {
    const link = await loginLink(email, 'http://localhost:4173/auth/callback');
    await page.goto(link);
    await expect(page).toHaveURL(/\/onboarding$/);
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
});
