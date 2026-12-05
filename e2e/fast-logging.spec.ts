import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { adminClient, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

type Admin = ReturnType<typeof adminClient>;

async function seedUser(
  admin: Admin,
  tag: string,
  opts: { flags?: string[]; hiddenTarget?: boolean } = {},
) {
  const today = localToday(tz);
  const email = `fast-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const mk = (name: string, kcal: number, unit: string, grams: number) => ({
    name: `${name} ${tag}`,
    kcal_100g: kcal,
    protein_100g: 5,
    fat_100g: 2,
    carbs_100g: 20,
    portions: [{ unit, grams }],
    diet_tags: ['veg', 'egg', 'nonveg'],
    source: 'e2e test food',
    source_type: 'curated',
    verified: true,
  });
  const f = await admin
    .from('foods')
    .insert([
      mk('Dal', 88, 'katori', 150),
      mk('Rice', 130, 'katori', 150),
      mk('Roti', 266, 'roti', 40),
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
  const t = await admin.from('targets').insert(
    opts.hiddenTarget
      ? {
          user_id: userId,
          date_from: addDays(today, -30),
          kcal: null,
          protein_g: null,
          fat_g: null,
          carbs_g: null,
          hidden: true,
          source: 'manual',
        }
      : {
          user_id: userId,
          date_from: addDays(today, -30),
          kcal: 2000,
          protein_g: 120,
          fat_g: 60,
          carbs_g: 250,
          source: 'manual',
        },
  );
  if (t.error) throw t.error;
  return { userId, email, today };
}

async function cleanup(admin: Admin, userId: string, tag: string) {
  await admin.from('food_logs').delete().eq('user_id', userId);
  await admin.from('foods').delete().like('name', `% ${tag}`);
  await admin.auth.admin.deleteUser(userId);
}

async function addFood(page: Page, meal: string, search: string, unit: string, plus: number) {
  await page.getByRole('button', { name: `+ Add to ${meal}` }).click();
  await page.getByLabel('Search food').fill(search);
  await page
    .getByRole('list', { name: 'Search results' })
    .getByRole('button', { name: new RegExp(search, 'i') })
    .first()
    .click();
  await page.getByLabel('Unit').selectOption(unit);
  for (let i = 0; i < plus; i++) await page.getByRole('button', { name: 'Increase' }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
}

async function applyTemplate(page: Page, meal: string, template: string) {
  await page.getByRole('button', { name: `+ Add to ${meal}` }).click();
  await page.getByRole('tab', { name: 'Templates' }).click();
  await page
    .getByRole('list', { name: 'Templates' })
    .getByRole('button', { name: template })
    .click();
}

test('fast logging: template, copy yesterday, recent, favourites, quick add, custom food, day complete', async ({
  page,
  baseURL,
}) => {
  const admin = adminClient();
  const tag = `qxfast${Date.now()}`;
  const { userId, email } = await seedUser(admin, tag);
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, `${baseURL}/auth/callback`));
    await expect(page).toHaveURL(/\/today$/);

    // Yesterday: log Dal 1.5 katori + Rice 1 katori into Lunch and save the meal as a template.
    await page.getByRole('button', { name: 'Previous day' }).click();
    await addFood(page, 'Lunch', `Dal ${tag}`, 'katori', 1);
    await addFood(page, 'Lunch', `Rice ${tag}`, 'katori', 0);
    const lunch = page.getByRole('region', { name: 'Lunch' });
    await expect(lunch.getByText('1.5 katori')).toBeVisible();
    await expect(lunch.getByText(/Rice/)).toBeVisible();
    await page.getByRole('button', { name: 'Lunch options' }).click();
    await page.getByRole('button', { name: 'Save as template' }).click();
    await page.getByLabel('Template name').fill('Lunch combo');
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Template saved.')).toBeVisible();

    // Today: apply the template to all four meals (timed: a full day via templates).
    await page.getByRole('button', { name: 'Next day' }).click();
    await expect(page.getByTestId('today-date')).toContainText('Today');
    const started = Date.now();
    for (const meal of ['Lunch', 'Breakfast', 'Snacks', 'Dinner']) {
      await applyTemplate(page, meal, 'Lunch combo');
      const region = page.getByRole('region', { name: meal });
      await expect(region.getByText('1.5 katori')).toBeVisible();
      await expect(region.getByText(/Rice/)).toBeVisible();
    }
    const elapsedMs = Date.now() - started;
    test
      .info()
      .annotations.push({ type: 'full-day-via-template-ms', description: String(elapsedMs) });
    // eslint-disable-next-line no-console -- E2E timing report, not app code
    console.log(`FULL_DAY_VIA_TEMPLATE_MS=${elapsedMs}`);
    expect(elapsedMs).toBeLessThan(60_000);
    // 4 x (Dal 198 + Rice 195) = 1572 eaten of 2000.
    await expect(page.getByRole('img', { name: /kcal left/ })).toHaveAttribute(
      'aria-label',
      '428 kcal left',
    );

    // Copy yesterday: today already has food, so a confirmation comes first.
    await page.getByRole('button', { name: 'Copy yesterday' }).click();
    await expect(page.getByRole('dialog', { name: 'Copy yesterday?' })).toBeVisible();
    await page.getByRole('button', { name: 'Copy anyway' }).click();
    await expect(lunch.getByText('1.5 katori')).toHaveCount(2);

    // Recent tab: one tap opens the quantity form prefilled with the last qty and unit.
    await page.getByRole('button', { name: '+ Add to Snacks' }).click();
    await page.getByRole('tab', { name: 'Recent' }).click();
    const recent = page.getByRole('list', { name: 'Recent foods' });
    await expect(recent.getByRole('button', { name: new RegExp(`Rice ${tag}`) })).toBeVisible();
    await recent.getByRole('button', { name: new RegExp(`Dal ${tag}`) }).click();
    await expect(page.getByLabel('Unit')).toHaveValue('katori');
    await expect(page.getByRole('group', { name: 'Quantity' })).toContainText('1.5');
    await page.getByRole('button', { name: 'Back' }).click();

    // Favourites: star a food, see it in the Favourites tab, and keep it after a reload.
    await page.getByRole('tab', { name: 'Search' }).click();
    await page.getByLabel('Search food').fill(`Roti ${tag}`);
    await page
      .getByRole('list', { name: 'Search results' })
      .getByRole('button', { name: 'Favourite' })
      .click();
    await page.getByRole('tab', { name: 'Favourites' }).click();
    await expect(
      page.getByRole('list', { name: 'Favourite foods' }).getByText(new RegExp(`Roti ${tag}`)),
    ).toBeVisible();
    // T-74: the sheet and its tab stay open across the reload (state lives in the URL).
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Favourites' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      page.getByRole('list', { name: 'Favourite foods' }).getByText(new RegExp(`Roti ${tag}`)),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // Quick add calories.
    await page.getByRole('button', { name: 'Dinner options' }).click();
    await page.getByRole('button', { name: 'Quick add calories' }).click();
    await page.getByLabel('Calories').fill('300');
    await page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Dinner' }).getByText('Quick add')).toBeVisible();

    // Custom food: a calorie number that does not match the macros is refused.
    await page.getByRole('button', { name: 'Foods' }).click();
    await page.getByRole('button', { name: 'Add custom food' }).click();
    await page.getByLabel('Name').fill(`Custom ${tag}`);
    await page.getByLabel('Calories (kcal)').fill('500');
    await page.getByLabel('Protein (g)').fill('10');
    await page.getByLabel('Fat (g)').fill('0');
    await page.getByLabel('Carbs (g)').fill('10');
    await page.getByRole('button', { name: 'Save food' }).click();
    await expect(page.getByRole('alert')).toContainText("Calories don't match");
    await page.getByLabel('Calories (kcal)').fill('80');
    await page.getByRole('button', { name: 'Save food' }).click();
    await expect(
      page.getByRole('list', { name: 'My food list' }).getByText(`Custom ${tag}`),
    ).toBeVisible();
    // The template made on Today shows on the Foods page too.
    await expect(
      page.getByRole('list', { name: 'Template list' }).getByText('Lunch combo'),
    ).toBeVisible();

    // The custom food is found in the Today search.
    await page.getByRole('button', { name: 'Today' }).click();
    await page.getByRole('button', { name: '+ Add to Snacks' }).click();
    await page.getByLabel('Search food').fill(`Custom ${tag}`);
    await expect(
      page.getByRole('list', { name: 'Search results' }).getByText(`Custom ${tag}`),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // Day complete persists after a reload (and turning it off persists too).
    const done = page.getByRole('switch', { name: 'Day complete' });
    const saved = () =>
      page.waitForResponse(
        (r) =>
          r.url().includes('/rest/v1/day_status') &&
          ['POST', 'PATCH'].includes(r.request().method()) &&
          r.ok(),
      );
    await expect(done).not.toBeChecked();
    const first = saved();
    await done.click();
    await first;
    await expect(done).toBeChecked();
    await page.reload();
    await expect(done).toBeChecked();
    const second = saved();
    await done.click();
    await second;
    await page.reload();
    await expect(done).not.toBeChecked();
  } finally {
    await cleanup(admin, userId, tag);
  }
});

test('safety-flagged user: Today shows no calorie numbers anywhere', async ({ page, baseURL }) => {
  const admin = adminClient();
  const tag = `qxflag${Date.now()}`;
  const { userId, email, today } = await seedUser(admin, tag, {
    flags: ['eating_disorder'],
    hiddenTarget: true,
  });
  try {
    const { data: food } = await admin
      .from('foods')
      .select('id')
      .like('name', `Dal ${tag}`)
      .single();
    const log = await admin.from('food_logs').insert({
      user_id: userId,
      date: today,
      meal: 'lunch',
      food_id: (food as { id: string }).id,
      name_snapshot: `Dal ${tag}`,
      qty: 1,
      unit: 'katori',
      grams: 150,
      kcal: 132,
      protein_g: 7,
      fat_g: 3,
      carbs_g: 30,
    });
    if (log.error) throw log.error;

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, `${baseURL}/auth/callback`));
    await expect(page.getByTestId('logged-summary')).toHaveText('1 food logged');
    await expect(page.getByText(`Dal ${tag}`)).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/kcal|calori/i);

    // The food search and the quantity form show no calories either.
    await page.getByRole('button', { name: '+ Add to Dinner' }).click();
    await page.getByLabel('Search food').fill(`Rice ${tag}`);
    await page
      .getByRole('list', { name: 'Search results' })
      .getByRole('button', { name: new RegExp(`Rice ${tag}`) })
      .first()
      .click();
    await expect(page.getByRole('button', { name: 'Add', exact: true })).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/kcal|calori/i);
  } finally {
    await cleanup(admin, userId, tag);
  }
});
