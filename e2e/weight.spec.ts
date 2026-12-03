import { CONSENT_VERSION } from '../src/legal/version';
import { shot } from './support/shot';
import { test, expect } from '@playwright/test';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOT = 'docs/tasks/reports/screens/T-19';

test('weight: add 3, edit one, delete one, chart renders', async ({ page }) => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const admin = adminClient();
  const email = `wt-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  try {
    const p = await admin.from('profiles').insert({
      user_id: userId,
      dob: '1998-01-01',
      sex: 'male',
      height_cm: 180,
      activity: 'moderate',
      goal: 'maintain',
      physique_goal: 'general',
      diet_type: 'veg',
      timezone: tz,
      consent_version: CONSENT_VERSION,
      consent_at: new Date().toISOString(),
    });
    if (p.error) throw p.error;
    const w = await admin.from('weights').insert([
      { user_id: userId, date: addDays(today, -2), kg: 70 },
      { user_id: userId, date: addDays(today, -1), kg: 70.5 },
    ]);
    if (w.error) throw w.error;

    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.goto('/weight');

    await page.getByLabel("Today's weight (kg)").fill('71.2');
    await page.getByRole('button', { name: 'Save weight' }).click();
    const list = page.getByRole('list', { name: 'Weigh-ins' });
    await expect(list.getByRole('listitem')).toHaveCount(3);
    await expect(list.getByText('71.2 kg')).toBeVisible();
    await expect(page.getByTestId('weight-chart').locator('canvas')).toBeVisible();

    await page.getByRole('button', { name: `Edit weight for ${addDays(today, -2)}` }).click();
    await page.getByLabel(`Weight for ${addDays(today, -2)} (kg)`).fill('69.5');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(list.getByText('69.5 kg')).toBeVisible();
    await expect(list.getByText('70.0 kg')).toHaveCount(0);

    await page.getByRole('button', { name: `Delete weight for ${addDays(today, -1)}` }).click();
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await expect(list.getByText('70.5 kg')).toHaveCount(0);
    await expect(page.getByTestId('weight-chart').locator('canvas')).toBeVisible();
    await expect(page.getByText('Not medical advice.')).toBeVisible();

    await page.getByRole('button', { name: '90 days' }).click();
    await expect(page.getByRole('button', { name: '90 days' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.getByLabel('Waist (cm)').fill('82.5');
    await page.getByRole('button', { name: 'Save measurements' }).click();
    await expect(page.getByText('Measurements saved.')).toBeVisible();

    for (const [w, h, scheme] of [
      [360, 800, 'light'],
      [360, 800, 'dark'],
      [1280, 900, 'light'],
      [1280, 900, 'dark'],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.emulateMedia({ colorScheme: scheme });
      await expect(page.getByTestId('weight-chart').locator('canvas')).toBeVisible();
      await shot(page, { path: `${SHOT}-weight-${w}-${scheme}.png`, fullPage: true });
    }
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});
