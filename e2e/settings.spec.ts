import { test, expect } from '@playwright/test';
import { shot } from './support/shot';
import type { Page } from '@playwright/test';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { localToday } from '../src/lib/dates';

// Today's local date minus `years`, same month/day (29 Feb -> 28 Feb).
function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

// Signs up, completes onboarding (male, 25 y, 180 cm, 65 kg, moderate, V-taper -> 2815 kcal), opens Settings.
async function onboardAndOpenSettings(page: Page, flag?: string): Promise<string> {
  const email = `set-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await adminClient().auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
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
  if (flag) await page.getByLabel(flag).check();
  await page.getByRole('button', { name: 'See my targets' }).click();
  await page.getByRole('button', { name: 'Start logging' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.getByRole('button', { name: /Settings/ }).click();
  await expect(page).toHaveURL(/\/settings$/);
  return data.user.id;
}

test.describe('settings', () => {
  test('override 1000 kcal is clamped by the 25% deficit cap and the limit is shown', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const userId = await onboardAndOpenSettings(page);
    try {
      await expect(page.getByTestId('settings-kcal')).toHaveText('2815');
      await page.getByLabel('Your own calories (kcal a day)').fill('1000');
      await page.getByRole('button', { name: 'Set my own calories' }).click();
      await expect(page.getByTestId('clamp-message')).toContainText(
        'The biggest safe calorie cut for you gives 1,924.',
      );
      // applyLimits: ceil(TDEE 2565 x 0.75 = 1923.75) = 1924, above the floor max(BMR 1655, 1500).
      await expect(page.getByTestId('clamp-message')).toContainText('maximum 25% deficit');
      await expect(page.getByTestId('settings-kcal')).toHaveText('1924');
      await expect(page.getByText('Source: Set by you')).toBeVisible();
      await shot(page, {
        path: 'docs/tasks/reports/screens/T-21-targets-360-light.png',
        fullPage: true,
      });
    } finally {
      await adminClient().auth.admin.deleteUser(userId);
    }
  });

  test('changing activity gives a new target', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const userId = await onboardAndOpenSettings(page);
    try {
      await expect(page.getByTestId('settings-kcal')).toHaveText('2815');
      await page.getByLabel('Activity level').selectOption('very');
      await page.getByRole('button', { name: 'Save profile' }).click();
      // 1655 x 1.725 = 2854.875 -> 2855, plus 250 for a V-taper gain.
      await expect(page.getByTestId('settings-kcal')).toHaveText('3105');
    } finally {
      await adminClient().auth.admin.deleteUser(userId);
    }
  });

  test('a safety-flagged user sees the doctor message and no override', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const userId = await onboardAndOpenSettings(
      page,
      'I have a medical condition affecting diet/exercise',
    );
    try {
      await expect(page.getByText(/please talk to a doctor/)).toBeVisible();
      await expect(
        page.getByText('Need someone to talk to? Tele-MANAS helpline: 14416'),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: 'Set my own calories' })).toHaveCount(0);
      await expect(page.getByTestId('settings-kcal')).toHaveCount(0);
    } finally {
      await adminClient().auth.admin.deleteUser(userId);
    }
  });
});
