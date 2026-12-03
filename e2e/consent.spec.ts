import { test, expect } from '@playwright/test';
import { adminClient, loginLink } from './support/supabaseAdmin';
import { CONSENT_VERSION } from '../src/legal/version';

const SHOT = 'docs/tasks/reports/screens/T-23';

async function signUp(): Promise<{ email: string; id: string }> {
  const email = `consent-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await adminClient().auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  return { email, id: data.user.id };
}

test.describe('consent and legal pages', () => {
  test('legal pages show the draft banner and are public', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: 'light' });
    for (const [path, heading] of [
      ['/privacy', 'Privacy policy'],
      ['/terms', 'Terms of use'],
      ['/disclaimer', 'Disclaimer'],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      await expect(page.getByText('Draft — not reviewed by a lawyer')).toBeVisible();
    }
    await page.goto('/privacy');
    await page.screenshot({ path: `${SHOT}-privacy-360-light.png`, fullPage: true });
  });

  test('onboarding asks for consent first and the button needs the checkbox', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    const { email, id } = await signUp();
    try {
      await page.goto(await loginLink(email, 'http://localhost:4173/auth/callback'));
      await expect(page).toHaveURL(/\/onboarding$/);
      await expect(page.getByRole('heading', { name: 'Your data and consent' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Agree and continue' })).toBeDisabled();
      await page.screenshot({ path: `${SHOT}-consent-360-dark.png`, fullPage: true });
      await page.getByLabel('I am 18 or older and agree').check();
      await page.getByRole('button', { name: 'Agree and continue' }).click();
      await expect(page.getByRole('heading', { name: 'About you' })).toBeVisible();
    } finally {
      await adminClient().auth.admin.deleteUser(id);
    }
  });

  test('an older consent version is asked again, then saved', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const { email, id } = await signUp();
    try {
      const admin = adminClient();
      const { error } = await admin.from('profiles').insert({
        user_id: id,
        dob: '1995-01-15',
        sex: 'male',
        height_cm: 180,
        activity: 'moderate',
        goal: 'maintain',
        physique_goal: 'general',
        diet_type: 'veg',
        consent_version: '2020-01-v0',
        consent_at: new Date().toISOString(),
      });
      if (error) throw error;
      await page.goto(await loginLink(email, 'http://localhost:4173/auth/callback'));
      await expect(page.getByRole('heading', { name: 'Your data and consent' })).toBeVisible();
      await page.getByLabel('I am 18 or older and agree').check();
      await page.getByRole('button', { name: 'Agree and continue' }).click();
      await expect(page.getByRole('heading', { name: 'Your data and consent' })).toHaveCount(0);
      await expect(page).toHaveURL(/\/today$/);
      const { data } = await admin
        .from('profiles')
        .select('consent_version')
        .eq('user_id', id)
        .single();
      expect(data?.consent_version).toBe(CONSENT_VERSION);

      await page.goto('/settings');
      await page.getByRole('link', { name: 'Withdraw consent' }).click();
      await expect(page).toHaveURL(/\/settings\/delete-account$/);
    } finally {
      await adminClient().auth.admin.deleteUser(id);
    }
  });
});
