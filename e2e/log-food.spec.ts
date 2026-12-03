import { test, expect } from '@playwright/test';
import { shot } from './support/shot';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { adminClient, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOT = 'docs/tasks/reports/screens/T-17';

async function addFood(page: Page, meal: string, search: string, unit: string, plus: number) {
  await page.getByRole('button', { name: `+ Add to ${meal}` }).click();
  await page.getByLabel('Search food').fill(search);
  await page
    .getByRole('button', { name: new RegExp(search, 'i') })
    .first()
    .click();
  await page.getByLabel('Unit').selectOption(unit);
  for (let i = 0; i < plus; i++) await page.getByRole('button', { name: 'Increase' }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
}

test('today: add 3 foods, edit qty, delete, change day', async ({ page, baseURL }) => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const admin = adminClient();
  const tag = `qxe2e${Date.now()}`;
  const email = `food-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const mk = (name: string, kcal: number, unit: string, grams: number, verified: boolean) => ({
    name: `${name} ${tag}`,
    kcal_100g: kcal,
    protein_100g: 5,
    fat_100g: 2,
    carbs_100g: 20,
    portions: [{ unit, grams }],
    diet_tags: ['veg', 'egg', 'nonveg'],
    source: verified ? 'e2e test food' : 'Estimated: e2e test dish',
    source_type: 'curated',
    verified,
  });
  try {
    // Shared foods: Dal = 88 kcal/100 g, 150 g per katori (1.5 katori = 198 kcal).
    const f = await admin
      .from('foods')
      .insert([
        mk('Dal', 88, 'katori', 150, false),
        mk('Roti', 266, 'roti', 40, true),
        mk('Rice', 130, 'katori', 150, false),
      ]);
    if (f.error) throw f.error;
    // A non-veg-only food must not be offered to this veg user.
    const nv = await admin
      .from('foods')
      .insert([{ ...mk('Dalchicken', 150, 'piece', 100, false), diet_tags: ['nonveg'] }]);
    if (nv.error) throw nv.error;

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
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(await loginLink(email, `${baseURL}/auth/callback`));
    await expect(page).toHaveURL(/\/today$/);
    const ring = page.getByRole('img', { name: /kcal left/ });
    await expect(ring).toHaveAttribute('aria-label', '2000 kcal left');
    await expect(page.getByText('Not medical advice.')).toBeVisible();

    // Diet filter: the non-veg food is never listed for a veg user.
    await page.getByRole('button', { name: '+ Add to Lunch' }).click();
    await expect(page.getByLabel('Search food')).toBeFocused();
    await page.getByLabel('Search food').fill(`Dal ${tag}`);
    const results = page.getByRole('list', { name: 'Search results' });
    await expect(results.getByRole('listitem')).toHaveCount(1);
    await expect(results.getByText(/Dalchicken/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Close' }).click();

    // Log 3 foods and time it (from opening the sheet to the third row visible).
    const started = Date.now();
    await addFood(page, 'Lunch', `Dal ${tag}`, 'katori', 1); // 1 -> 1.5 katori
    const lunch = page.getByRole('region', { name: 'Lunch' });
    await expect(lunch.getByText('1.5 katori')).toBeVisible();
    await expect(ring).toHaveAttribute('aria-label', '1802 kcal left');
    await addFood(page, 'Lunch', `Rice ${tag}`, 'katori', 0);
    await addFood(page, 'Breakfast', `Roti ${tag}`, 'roti', 1);
    await expect(page.getByRole('region', { name: 'Breakfast' }).getByText(/Roti/)).toBeVisible();
    const elapsedMs = Date.now() - started;
    test.info().annotations.push({ type: 'log-3-foods-ms', description: String(elapsedMs) });
    // eslint-disable-next-line no-console -- E2E timing report, not app code
    console.log(`LOG_3_FOODS_MS=${elapsedMs}`);

    // Dal 198 + Rice 195 + Roti 1.5 x 40 g x 2.66 = 160 kcal => 553 eaten.
    await expect(ring).toHaveAttribute('aria-label', '1447 kcal left');
    await expect(page.getByRole('progressbar', { name: 'Protein' })).toBeVisible();
    await shot(page, { path: `${SHOT}-today-360-light.png`, fullPage: true });

    // Edit qty: Dal 1.5 -> 2 katori = 264 kcal (+66).
    await page.getByRole('button', { name: `Options for Dal ${tag}` }).click();
    await page.getByRole('button', { name: 'Edit qty' }).click();
    await page.getByRole('button', { name: 'Increase' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(lunch.getByText('2 katori')).toBeVisible();
    await expect(ring).toHaveAttribute('aria-label', '1381 kcal left');

    // Persisted: survives a reload.
    await page.reload();
    await expect(page.getByRole('region', { name: 'Lunch' }).getByText('2 katori')).toBeVisible();
    await expect(ring).toHaveAttribute('aria-label', '1381 kcal left');

    // Delete Rice (195 kcal).
    await page.getByRole('button', { name: `Options for Rice ${tag}` }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText(`Rice ${tag}`)).toHaveCount(0);
    await expect(ring).toHaveAttribute('aria-label', '1576 kcal left');

    // Previous day is empty; next day is disabled on today.
    await expect(page.getByRole('button', { name: 'Next day' })).toBeDisabled();
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page.getByTestId('today-date')).toHaveText(addDays(today, -1));
    await expect(page.getByText(`Dal ${tag}`)).toHaveCount(0);
    await expect(ring).toHaveAttribute('aria-label', '2000 kcal left');
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByText(`Dal ${tag}`)).toBeVisible();

    for (const [w, h, scheme] of [
      [360, 800, 'dark'],
      [1280, 900, 'light'],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.emulateMedia({ colorScheme: scheme });
      await shot(page, { path: `${SHOT}-today-${w}-${scheme}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByRole('button', { name: '+ Add to Snacks' }).click();
    await page.getByLabel('Search food').fill(`Roti ${tag}`);
    await expect(
      page.getByRole('list', { name: 'Search results' }).getByLabel('Verified'),
    ).toBeVisible();
    // Estimated dishes get a label, never the verified tick.
    await page.getByLabel('Search food').fill(`Rice ${tag}`);
    const riceRow = page.getByRole('button', { name: new RegExp(`Rice ${tag}`) });
    await expect(riceRow.getByText('Estimated')).toBeVisible();
    await expect(riceRow.getByLabel('Verified')).toHaveCount(0);
    await page.getByLabel('Search food').fill(`Roti ${tag}`);
    await expect(
      page.getByRole('list', { name: 'Search results' }).getByLabel('Verified'),
    ).toBeVisible();
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOT}-add-360-dark.png` });
    await page.emulateMedia({ colorScheme: 'light' });
    await shot(page, { path: `${SHOT}-add-360-light.png` });
  } finally {
    await admin.from('food_logs').delete().eq('user_id', userId);
    await admin.from('foods').delete().like('name', `% ${tag}`);
    await admin.auth.admin.deleteUser(userId);
  }
});
