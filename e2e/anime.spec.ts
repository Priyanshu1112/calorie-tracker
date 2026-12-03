import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOT = 'docs/tasks/reports/screens/T-41';

// A user with a profile, a target and one food, logged in on Today. Returns what the test needs.
async function setupUser(page: Page) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const admin = adminClient();
  const tag = `qxanime${Date.now()}`;
  const email = `anime-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const f = await admin.from('foods').insert({
    name: `Dal ${tag}`,
    kcal_100g: 88,
    protein_100g: 5,
    fat_100g: 2,
    carbs_100g: 12,
    portions: [{ unit: 'katori', grams: 150 }],
    diet_tags: ['veg', 'egg', 'nonveg'],
    source: 'e2e test food',
    source_type: 'curated',
    verified: true,
  });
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
  await page.goto(await loginLink(email, callbackUrl()));
  await expect(page).toHaveURL(/\/today$/);
  return { userId, tag, admin };
}

async function enableAnime(page: Page) {
  await page.goto('/settings/anime');
  const sw = page.getByRole('switch', { name: 'Anime mode' });
  await sw.click();
  await expect(sw).toBeChecked();
  await expect(page.getByText('SFX words')).toBeVisible();
}

test('anime mode: sakuga controls, LOGGED! word, no outside requests', async ({
  page,
  baseURL,
}) => {
  const allowed = new Set([
    new URL(baseURL ?? '').origin,
    new URL(process.env.VITE_SUPABASE_URL ?? '').origin,
  ]);
  const outside: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && !allowed.has(u.origin)) outside.push(r.url());
  });

  const { userId, tag, admin } = await setupUser(page);
  try {
    // Off by default: plain controls, Sakuga never loaded.
    await expect(page.getByRole('switch', { name: 'Day complete' })).toBeVisible();
    expect(await page.locator('sakuga-toggle').count()).toBe(0);
    expect(await page.evaluate('"SakugaFX" in window')).toBe(false);

    await enableAnime(page);
    await page.getByRole('button', { name: /Today/ }).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(page.locator('sakuga-toggle')).toHaveCount(1);
    await expect(page.locator('sakuga-progress')).toHaveCount(1);
    expect(await page.evaluate('"SakugaFX" in window')).toBe(true);
    await page.screenshot({ path: `${SHOT}-today-360-light.png`, fullPage: true });

    // Primary buttons (the Add button in the sheet) are sakuga-button.
    await page.getByRole('button', { name: '+ Add to Lunch' }).click();
    await page.getByLabel('Search food').fill(`Dal ${tag}`);
    await page
      .getByRole('button', { name: new RegExp(`Dal ${tag}`) })
      .first()
      .click();
    await expect(page.locator('sakuga-button')).toHaveCount(1);
    await page.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(page.getByTestId('sfx-word')).toContainText('LOGGED!');
    await expect(page.getByTestId('sfx-word')).toHaveCount(0, { timeout: 3000 });

    // Foods tabs.
    await page.getByRole('button', { name: /Foods/ }).click();
    await expect(page.locator('sakuga-tabs')).toHaveCount(1);
    await page.getByRole('tab', { name: 'My recipes' }).click();
    await expect(page.getByRole('tab', { name: 'My recipes' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.waitForTimeout(900); // let the tab animation settle for the screenshot
    await page.screenshot({ path: `${SHOT}-foods-360-light.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.screenshot({ path: `${SHOT}-foods-360-dark.png`, fullPage: true });
    await page.getByRole('button', { name: /Today/ }).click();
    await page.screenshot({ path: `${SHOT}-today-360-dark.png`, fullPage: true });

    // Day complete via the Sakuga switch saves.
    await page.getByRole('switch', { name: 'Day complete' }).click();
    await expect
      .poll(async () => {
        const r = await admin.from('day_status').select('complete').eq('user_id', userId);
        const rows = (r.data ?? []) as { complete: boolean }[];
        return rows[0]?.complete ?? null;
      })
      .toBe(true);

    expect(outside).toEqual([]);
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});

test('reduced motion: no sakuga elements, nothing loaded, no SFX', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { userId, tag, admin } = await setupUser(page);
  try {
    await enableAnime(page);
    await page.getByRole('button', { name: /Today/ }).click();
    await expect(page.getByRole('switch', { name: 'Day complete' })).toBeVisible();
    await page.getByRole('button', { name: '+ Add to Lunch' }).click();
    await page.getByLabel('Search food').fill(`Dal ${tag}`);
    await page
      .getByRole('button', { name: new RegExp(`Dal ${tag}`) })
      .first()
      .click();
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Lunch' }).getByText(/Dal/)).toBeVisible();
    expect(
      await page
        .locator(
          '[class*="sakuga"], sakuga-button, sakuga-toggle, sakuga-tabs, sakuga-toast, sakuga-progress',
        )
        .count(),
    ).toBe(0);
    await expect(page.getByTestId('sfx-word')).toHaveCount(0);
    expect(await page.evaluate('"SakugaFX" in window')).toBe(false);
    await page.screenshot({ path: `${SHOT}-today-reduced-360-light.png`, fullPage: true });
  } finally {
    await admin.auth.admin.deleteUser(userId);
  }
});
