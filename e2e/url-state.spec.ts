import { test, expect } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { addDays, localToday } from '../src/lib/dates';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

test('url state: tabs and people filters survive a reload', async ({ page }) => {
  const admin = adminClient();
  const today = localToday(tz);
  const email = `url-state-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const p = await admin.from('profiles').insert({
    user_id: userId,
    dob: '1998-01-01',
    sex: 'male',
    height_cm: 180,
    activity: 'moderate',
    goal: 'maintain',
    physique_goal: 'general',
    diet_type: 'veg',
    safety_flags: [],
    timezone: tz,
    consent_version: CONSENT_VERSION,
    consent_at: new Date().toISOString(),
  });
  if (p.error) throw p.error;
  const t = await admin.from('targets').insert({
    user_id: userId,
    date_from: addDays(today, -30),
    kcal: 2000,
    protein_g: 120,
    fat_g: 60,
    carbs_g: 250,
    source: 'manual',
  });
  if (t.error) throw t.error;

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(await loginLink(email, callbackUrl()));
  await expect(page).toHaveURL(/\/today/);

  // Foods: default tab keeps the URL clean; picking recipes is kept on reload.
  await page.goto('/foods');
  await expect(page).toHaveURL(/\/foods$/);
  await page.getByRole('tab', { name: 'My recipes' }).click();
  await expect(page).toHaveURL(/\/foods\?tab=recipes$/);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'My recipes' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // Invalid value falls back to the default.
  await page.goto('/foods?tab=bogus');
  await expect(page.getByRole('tab', { name: 'My foods' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // Diets: following tab is kept on reload.
  await page.goto('/diets');
  await page.getByRole('tab', { name: 'Following' }).click();
  await expect(page).toHaveURL(/\/diets\?tab=following$/);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Following' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // People: search text (debounced) and role are kept on reload.
  await page.goto('/people');
  await page.getByLabel('Search by name').fill('Zed');
  await page.getByRole('button', { name: 'Trainer', exact: true }).click();
  await expect(page).toHaveURL(/q=Zed/);
  await expect(page).toHaveURL(/role=trainer/);
  await page.reload();
  await expect(page.getByLabel('Search by name')).toHaveValue('Zed');
  await expect(page.getByRole('button', { name: 'Trainer', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // A role outside the allowed list is ignored.
  await page.goto('/people?role=admin');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await admin.auth.admin.deleteUser(userId);
});
