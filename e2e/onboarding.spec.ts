import { test, expect } from '@playwright/test';
import { shot } from './support/shot';
import type { Page } from '@playwright/test';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { localToday } from '../src/lib/dates';

const SHOT = 'docs/tasks/reports/screens/T-15';

// Today's local date minus `years`, same month/day (29 Feb -> 28 Feb).
function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

async function signUp(page: Page): Promise<string> {
  const email = `onb-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await adminClient().auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  await page.goto(await loginLink(email, callbackUrl()));
  await expect(page).toHaveURL(/\/onboarding(\?step=\d)?$/);
  return data.user.id;
}

async function fillBasics(page: Page, dob: string) {
  await page.getByLabel('I am 18 or older and agree').check();
  await page.getByRole('button', { name: 'Agree and continue' }).click();
  await page.getByLabel('Date of birth').fill(dob);
  await page.getByLabel('Sex').selectOption('male');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Weight (kg)').fill('65');
  await page.getByLabel('Activity level').selectOption('moderate');
}

test.describe('onboarding', () => {
  test('full flow shows 2815 kcal and lands on /today', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: 'light' });
    const userId = await signUp(page);
    try {
      await fillBasics(page, dobYearsAgo(25));
      await shot(page, { path: `${SHOT}-basics-360-light.png`, fullPage: true });
      await page.getByRole('button', { name: 'Next' }).click();

      await page.getByRole('radio', { name: /V-taper/ }).click();
      await expect(page.getByRole('radio', { name: 'Gain' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      await shot(page, { path: `${SHOT}-goal-360-light.png`, fullPage: true });
      await page.getByRole('button', { name: 'Next' }).click();

      await shot(page, { path: `${SHOT}-diet-360-light.png`, fullPage: true });
      await page.getByRole('button', { name: 'Next' }).click();

      await shot(page, { path: `${SHOT}-safety-360-light.png`, fullPage: true });
      await page.getByRole('button', { name: 'See my targets' }).click();

      await expect(page.getByTestId('kcal')).toHaveText('2815');
      await expect(page.getByText('Not medical advice.')).toBeVisible();
      await shot(page, { path: `${SHOT}-result-360-light.png`, fullPage: true });
      await page.getByRole('button', { name: 'Start logging' }).click();
      await expect(page).toHaveURL(/\/today$/);
    } finally {
      await adminClient().auth.admin.deleteUser(userId);
    }
  });

  test('under 18 is blocked', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: 'light' });
    const userId = await signUp(page);
    try {
      await fillBasics(page, dobYearsAgo(17));
      await page.getByRole('button', { name: 'Next' }).click();
      await expect(page.getByText('This app is for people aged 18 and over.')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
      await shot(page, { path: `${SHOT}-under18-360-light.png`, fullPage: true });
      await expect(page).toHaveURL(/\/onboarding(\?step=\d)?$/);
    } finally {
      await adminClient().auth.admin.deleteUser(userId);
    }
  });

  test('safety flag hides every number', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const userId = await signUp(page);
    try {
      await fillBasics(page, dobYearsAgo(25));
      await page.getByRole('button', { name: 'Next' }).click();
      await page.getByRole('button', { name: 'Next' }).click();
      await page.getByRole('button', { name: 'Next' }).click();
      await page.getByLabel('I have a medical condition affecting diet/exercise').check();
      await page.getByRole('button', { name: 'See my targets' }).click();

      await expect(
        page.getByText(
          "Based on your answers, please talk to a doctor before changing your diet or training. We won't show calorie targets, but you can still log food and weight.",
        ),
      ).toBeVisible();
      await expect(
        page.getByText('Need someone to talk to? Tele-MANAS helpline: 14416'),
      ).toBeVisible();
      await expect(page.getByText(/kcal/i)).toHaveCount(0);
      await expect(page.getByTestId('kcal')).toHaveCount(0);
      await shot(page, { path: `${SHOT}-result-flagged-360-light.png`, fullPage: true });
    } finally {
      await adminClient().auth.admin.deleteUser(userId);
    }
  });
});
