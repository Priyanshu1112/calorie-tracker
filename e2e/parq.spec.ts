import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { shot } from './support/shot';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { localToday } from '../src/lib/dates';

const CLEARANCE = 'Please get clearance from a doctor before starting this training plan.';

function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

async function onboard(page: Page): Promise<string> {
  const email = `parq-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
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
  await page.getByRole('button', { name: 'See my targets' }).click();
  await page.getByRole('button', { name: 'Start logging' }).click();
  await expect(page).toHaveURL(/\/today$/);
  return data.user.id;
}

async function answer(page: Page, yesQuestion: number | null) {
  for (let i = 1; i <= 7; i++) {
    await page
      .getByRole('button', { name: `${i === yesQuestion ? 'Yes' : 'No'}, question ${i}` })
      .click();
  }
}

test.describe('parq', () => {
  test('all No opens training home; one Yes needs doctor confirmation', async ({ browser }) => {
    const ids: string[] = [];
    try {
      const ctxA = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const a = await ctxA.newPage();
      ids.push(await onboard(a));
      await a.getByRole('button', { name: /Train/ }).click();
      await expect(a).toHaveURL(/\/training\/parq$/);
      await shot(a, { path: 'docs/tasks/reports/screens/T-51-parq-360-light.png', fullPage: true });
      await a.emulateMedia({ colorScheme: 'dark' });
      await shot(a, { path: 'docs/tasks/reports/screens/T-51-parq-360-dark.png', fullPage: true });
      await a.emulateMedia({ colorScheme: 'light' });
      await expect(a.getByRole('button', { name: 'Save' })).toBeDisabled();
      await answer(a, null);
      await a.getByRole('button', { name: 'Save' }).click();
      await expect(a).toHaveURL(/\/training$/);
      await expect(a.getByRole('heading', { name: 'Training' })).toBeVisible();
      await expect(a.getByText(CLEARANCE)).toHaveCount(0);
      await ctxA.close();

      const ctxB = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const b = await ctxB.newPage();
      ids.push(await onboard(b));
      await b.goto('/training');
      await expect(b).toHaveURL(/\/training\/parq$/);
      await answer(b, 2);
      await b.getByRole('button', { name: 'Save' }).click();
      await expect(b.getByRole('alert')).toHaveText(CLEARANCE);
      await shot(b, {
        path: 'docs/tasks/reports/screens/T-51-clearance-360-light.png',
        fullPage: true,
      });
      await b.emulateMedia({ colorScheme: 'dark' });
      await shot(b, { path: 'docs/tasks/reports/screens/T-51-clearance-360-dark.png', fullPage: true });
      await b.emulateMedia({ colorScheme: 'light' });
      await b.getByRole('button', { name: 'My doctor has cleared me' }).click();
      await expect(b.getByText('Only tap this if a doctor has said you can train.')).toBeVisible();
      await b.getByRole('button', { name: 'Yes, my doctor said I can train' }).click();
      await expect(b.getByRole('heading', { name: 'Training' })).toBeVisible();
      await expect(b.getByText(CLEARANCE)).toHaveCount(0);
      await expect(b.getByText('Your training plans are coming soon.')).toBeVisible();
      await ctxB.close();
    } finally {
      for (const id of ids) await adminClient().auth.admin.deleteUser(id);
    }
  });
});
