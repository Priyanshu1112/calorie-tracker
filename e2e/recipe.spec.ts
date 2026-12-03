import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

type Admin = ReturnType<typeof adminClient>;

async function seedUser(admin: Admin, tag: string, opts: { flags?: string[] } = {}) {
  const today = localToday(tz);
  const email = `recipe-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const mk = (name: string, kcal: number, portions: { unit: string; grams: number }[]) => ({
    name: `${name} ${tag}`,
    kcal_100g: kcal,
    protein_100g: 2,
    fat_100g: 1,
    carbs_100g: 10,
    portions,
    diet_tags: ['veg', 'egg', 'nonveg'],
    source: 'e2e test food',
    source_type: 'curated',
    verified: true,
  });
  const f = await admin
    .from('foods')
    .insert([
      mk('Potato', 77, []),
      mk('Cauliflower', 25, []),
      mk('Mustard oil', 884, [{ unit: 'tbsp', grams: 13.5 }]),
    ]);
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
    safety_flags: opts.flags ?? [],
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
  return { userId, email };
}

async function cleanup(admin: Admin, userId: string, tag: string) {
  await admin.from('food_logs').delete().eq('user_id', userId);
  // Deleting the user removes recipes and recipe items (on delete cascade); shared test foods go by tag.
  await admin.from('foods').delete().like('name', `% ${tag}`);
  await admin.auth.admin.deleteUser(userId);
}

async function addIngredient(page: Page, search: string, unit: string, plus: number) {
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  await page.getByLabel('Search food').fill(search);
  await page
    .getByRole('list', { name: 'Search results' })
    .getByRole('button', { name: new RegExp(search, 'i') })
    .first()
    .click();
  await page.getByLabel('Unit').selectOption(unit);
  for (let i = 0; i < plus; i++)
    await page.getByRole('dialog').getByRole('button', { name: 'Increase' }).click();
  await page.getByRole('button', { name: 'Add ingredient', exact: true }).click();
}

test('recipe builder: Aloo gobi, 2 servings, logged at dinner equals the per-serving value', async ({
  page,
}) => {
  const admin = adminClient();
  const tag = `qxrecipe${Date.now()}`;
  const { userId, email } = await seedUser(admin, tag);
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.getByRole('button', { name: 'Foods' }).click();
    await page.getByRole('tab', { name: 'My recipes' }).click();
    await page.getByRole('button', { name: 'New recipe' }).click();

    await page.getByLabel('Name').fill(`Aloo gobi ${tag}`);
    await expect(page.getByRole('button', { name: 'Save recipe' })).toBeDisabled();

    // Potato 200 g (100 g + 10 x 10 g), cauliflower 150 g (100 g + 5 x 10 g).
    await addIngredient(page, `Potato ${tag}`, 'g', 10);
    await addIngredient(page, `Cauliflower ${tag}`, 'g', 5);
    await expect(page.getByRole('button', { name: 'Save recipe' })).toBeDisabled();

    // Oil: the search starts with "oil"; tbsp is the unit; 2 tbsp = 27 g.
    await page.getByRole('button', { name: 'Yes, add it' }).click();
    await expect(page.getByLabel('Search food')).toHaveValue('oil');
    await page.getByLabel('Search food').fill(`Mustard oil ${tag}`);
    await page
      .getByRole('list', { name: 'Search results' })
      .getByRole('button', { name: new RegExp(`Mustard oil ${tag}`) })
      .click();
    await expect(page.getByLabel('Unit')).toHaveValue('tbsp');
    await page.getByRole('dialog').getByRole('button', { name: 'Increase' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Increase' }).click();
    await page.getByRole('button', { name: 'Add ingredient', exact: true }).click();

    // 200 g x 77 + 150 g x 25 + 27 g x 884 = 154 + 37.5 + 238.68 = 430 kcal; 215 per serving.
    const summary = page.getByRole('region', { name: 'Recipe summary' });
    await expect(summary).toContainText('Total: 430 kcal');
    await expect(summary).toContainText('Per serving: 215 kcal');

    await page.getByRole('button', { name: 'Save recipe' }).click();
    await expect(page.getByText('Recipe saved')).toBeVisible();
    await expect(
      page.getByRole('list', { name: 'Recipe list' }).getByText(`Aloo gobi ${tag}`),
    ).toBeVisible();

    // Log 1 serving at dinner: search shows the Recipe badge; kcal equals the per-serving value.
    await page.getByRole('button', { name: 'Today' }).click();
    await page.getByRole('button', { name: '+ Add to Dinner' }).click();
    await page.getByLabel('Search food').fill(`Aloo gobi ${tag}`);
    const row = page
      .getByRole('list', { name: 'Search results' })
      .getByRole('button', { name: new RegExp(`Aloo gobi ${tag}`) });
    await expect(row).toContainText('Recipe');
    await row.click();
    await expect(page.getByLabel('Unit')).toHaveValue('serving');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Dinner' }).getByText('215 kcal').first(),
    ).toBeVisible();
  } finally {
    await cleanup(admin, userId, tag);
  }
});

test('recipe builder: no kcal numbers for a safety-flagged user', async ({ page }) => {
  const admin = adminClient();
  const tag = `qxrecipeflag${Date.now()}`;
  const { userId, email } = await seedUser(admin, tag, { flags: ['eating_disorder'] });
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.getByRole('button', { name: 'Foods' }).click();
    await page.getByRole('tab', { name: 'My recipes' }).click();
    await page.getByRole('button', { name: 'New recipe' }).click();
    await page.getByLabel('Name').fill(`Aloo gobi ${tag}`);
    await addIngredient(page, `Potato ${tag}`, 'g', 10);
    await page.getByRole('button', { name: 'No oil' }).click();
    const summary = page.getByRole('region', { name: 'Recipe summary' });
    await expect(summary).toContainText('Per serving');
    await expect(page.locator('main')).not.toContainText(/kcal/i);
    await page.getByRole('button', { name: 'Save recipe' }).click();
    await expect(page.getByText('Recipe saved')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/kcal/i);
  } finally {
    await cleanup(admin, userId, tag);
  }
});
