import { test, expect } from '@playwright/test';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { localToday } from '../src/lib/dates';

function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

test('picks a face, saves it and keeps it after a reload', async ({ page }) => {
  const email = `avatar-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  try {
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/onboarding$/);
    await page.getByLabel('I am 18 or older and agree').check();
    await page.getByRole('button', { name: 'Agree and continue' }).click();
    await page.getByLabel('Date of birth').fill(dobYearsAgo(25));
    await page.getByLabel('Sex').selectOption('male');
    await page.getByLabel('Height (cm)').fill('180');
    await page.getByLabel('Weight (kg)').fill('65');
    await page.getByLabel('Activity level').selectOption('moderate');
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('radio', { name: /V-taper/ }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'See my targets' }).click();
    await page.getByRole('button', { name: 'Start logging' }).click();
    await expect(page).toHaveURL(/\/today$/);

    await page.getByRole('button', { name: /Settings/ }).click();
    await page.goto('/settings/anime');
    await page.getByRole('switch', { name: 'Anime mode' }).click();
    await page.getByRole('link', { name: 'Edit face' }).click();
    await expect(page).toHaveURL(/\/settings\/anime\/avatar$/);

    await page.getByRole('radio', { name: 'Skin tone 6' }).click();
    await page.getByRole('radio', { name: 'Blonde' }).click();
    await page
      .getByRole('group', { name: 'Hair length' })
      .getByRole('button', { name: 'Long' })
      .click();
    await page.getByRole('switch', { name: 'Glasses' }).check();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('radio', { name: 'Skin tone 6' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('radio', { name: 'Blonde' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('switch', { name: 'Glasses' })).toBeChecked();
    await expect(page.getByRole('img', { name: 'Your avatar preview' })).toBeVisible();
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});
