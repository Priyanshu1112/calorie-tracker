import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { adminClient, loginLink } from './support/supabaseAdmin';
import { localToday } from '../src/lib/dates';

const SHOT = 'docs/tasks/reports/screens/T-22';

function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function onboard(page: Page, email: string) {
  await page.goto(await loginLink(email, 'http://localhost:4173/auth/callback'));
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
}

test.describe('data rights', () => {
  test('export contains the logged food; delete then sign in again gives a fresh empty account', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const email = `rights-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
    const { data, error } = await adminClient().auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (error) throw error;
    const oldId = data.user.id;
    let newId: string | null = null;
    try {
      await onboard(page, email);
      const { error: logError } = await adminClient()
        .from('food_logs')
        .insert({
          user_id: oldId,
          date: localToday(Intl.DateTimeFormat().resolvedOptions().timeZone),
          meal: 'snacks',
          quick_kcal: 321,
          name_snapshot: 'E2E export snack',
          qty: 1,
          unit: 'serving',
          grams: 0,
          kcal: 321,
          protein_g: 0,
          fat_g: 0,
          carbs_g: 0,
        });
      if (logError) throw logError;

      // Export
      await page.goto('/settings/export');
      await page.getByRole('button', { name: 'Prepare my data' }).click();
      await expect(page.getByRole('heading', { name: 'Your data is ready' })).toBeVisible();
      await page.screenshot({ path: `${SHOT}-export-360-light.png`, fullPage: true });
      const [jsonDownload] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Download JSON' }).click(),
      ]);
      const stream = await jsonDownload.createReadStream();
      let text = '';
      for await (const chunk of stream) text += String(chunk);
      const exported = JSON.parse(text) as {
        tables: Record<string, Array<Record<string, unknown>>>;
      };
      expect(exported.tables.food_logs.map((r) => r.name_snapshot)).toContain('E2E export snack');
      expect(exported.tables.profiles).toHaveLength(1);
      expect(exported.tables.targets.length).toBeGreaterThan(0);
      const [csvDownload] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Download food_logs CSV' }).click(),
      ]);
      const csvStream = await csvDownload.createReadStream();
      let csv = '';
      for await (const chunk of csvStream) csv += String(chunk);
      expect(csv).toContain('E2E export snack');

      // Delete
      await page.goto('/settings/delete-account');
      const deleteButton = page.getByRole('button', { name: 'Delete my account forever' });
      await expect(deleteButton).toBeDisabled();
      await page.getByLabel('Type DELETE to confirm').fill('DELETE');
      await page.screenshot({ path: `${SHOT}-delete-360-light.png`, fullPage: true });
      await deleteButton.click();
      await expect(page).toHaveURL(/\/goodbye$/);
      await expect(page.getByRole('heading', { name: 'Your account is deleted' })).toBeVisible();

      const admin = adminClient();
      const { count: logCount } = await admin
        .from('food_logs')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', oldId);
      expect(logCount).toBe(0);
      const { data: logged } = await admin
        .from('deletion_log')
        .select('user_hash')
        .eq('user_hash', await sha256Hex(oldId));
      expect(logged).toHaveLength(1);

      // Same email again: a brand-new, empty account that has to onboard.
      await page.goto(await loginLink(email, 'http://localhost:4173/auth/callback'));
      await expect(page).toHaveURL(/\/onboarding$/);
      const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const fresh = users.users.find((u) => u.email === email);
      expect(fresh).toBeDefined();
      newId = fresh?.id ?? null;
      expect(newId).not.toBe(oldId);
      const { count: freshLogs } = await admin
        .from('food_logs')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', newId ?? '');
      expect(freshLogs).toBe(0);
    } finally {
      await adminClient().auth.admin.deleteUser(oldId);
      if (newId) await adminClient().auth.admin.deleteUser(newId);
    }
  });
});
