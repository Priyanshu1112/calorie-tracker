import { test, expect } from '@playwright/test';
import { shot } from './support/shot';
import { CONSENT_VERSION } from '../src/legal/version';
import { adminClient, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOT = 'docs/tasks/reports/screens/T-25';

test('offline: Today reloads from cache, Add is disabled with a message', async ({
  page,
  context,
  baseURL,
}) => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const admin = adminClient();
  const tag = `qxoff${Date.now()}`;
  const email = `offline-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  try {
    const f = await admin
      .from('foods')
      .insert({
        name: `Dal ${tag}`,
        kcal_100g: 88,
        protein_100g: 5,
        fat_100g: 2,
        carbs_100g: 20,
        portions: [{ unit: 'katori', grams: 150 }],
        diet_tags: ['veg', 'egg', 'nonveg'],
        source: 'e2e test food',
        source_type: 'curated',
        verified: true,
      })
      .select('id')
      .single();
    if (f.error) throw f.error;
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
    await page.goto(await loginLink(email, `${baseURL}/auth/callback`));
    await expect(page).toHaveURL(/\/today$/);
    const ring = page.getByRole('img', { name: /kcal left/ });
    await expect(ring).toHaveAttribute('aria-label', '2000 kcal left');

    // Service worker must control the page so the shell is served offline.
    await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
    await page.reload();
    await expect
      .poll(() => page.evaluate('navigator.serviceWorker.controller !== null'))
      .toBe(true);
    await expect(ring).toHaveAttribute('aria-label', '2000 kcal left');
    // The query cache is persisted on a short throttle.
    await page.waitForTimeout(2000);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('img', { name: /kcal left/ })).toHaveAttribute(
      'aria-label',
      '2000 kcal left',
    );
    await expect(page.getByRole('status').getByText('Offline')).toBeVisible();
    const add = page.getByRole('button', { name: 'Needs internet' }).first();
    await expect(add).toBeDisabled();
    await shot(page, { path: `${SHOT}-offline-today-360.png`, fullPage: true });

    await context.setOffline(false);
    await expect(page.getByRole('button', { name: '+ Add to Breakfast' })).toBeEnabled();
  } finally {
    await context.setOffline(false);
    await admin.from('foods').delete().like('name', `% ${tag}`);
    await admin.auth.admin.deleteUser(userId);
  }
});
