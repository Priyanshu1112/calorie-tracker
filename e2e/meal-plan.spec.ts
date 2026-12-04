import { test, expect } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { shot } from './support/shot';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOTS = 'docs/tasks/reports/screens/T-61b';
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

type Admin = ReturnType<typeof adminClient>;

// A veg user with 10 days of logs (roti, dal, paneer, poha) and one non-veg food that must never be planned.
async function seedUser(admin: Admin, tag: string, opts: { flags?: string[] } = {}) {
  const today = localToday(tz);
  const email = `plan-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const mk = (
    name: string,
    kcal: number,
    p: number,
    f: number,
    c: number,
    portion: { unit: string; grams: number },
    tags: string[],
  ) => ({
    name: `${name} ${tag}`,
    kcal_100g: kcal,
    protein_100g: p,
    fat_100g: f,
    carbs_100g: c,
    portions: [portion],
    diet_tags: tags,
    source: 'e2e test food',
    source_type: 'curated',
    verified: true,
  });
  const veg = ['veg', 'egg', 'nonveg'];
  const foods = await admin
    .from('foods')
    .insert([
      mk('Roti', 300, 9, 5, 55, { unit: 'roti', grams: 40 }, veg),
      mk('Dal', 100, 7, 2, 14, { unit: 'katori', grams: 150 }, veg),
      mk('Paneer', 265, 18, 20, 3, { unit: 'piece', grams: 30 }, veg),
      mk('Poha', 130, 3, 3, 24, { unit: 'katori', grams: 120 }, veg),
      mk('Chicken curry', 150, 14, 8, 5, { unit: 'katori', grams: 150 }, ['nonveg']),
    ])
    .select('id, name, kcal_100g, protein_100g, fat_100g, carbs_100g');
  if (foods.error) throw foods.error;
  const byName = (n: string) => {
    const f = foods.data.find((x) => x.name === `${n} ${tag}`);
    if (!f) throw new Error(`seed food ${n}`);
    return f;
  };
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

  const meals: [string, string, number][] = [
    ['breakfast', 'Roti', 3],
    ['breakfast', 'Poha', 2],
    ['snacks', 'Poha', 1],
    ['snacks', 'Roti', 1],
    ['lunch', 'Dal', 2],
    ['lunch', 'Paneer', 3],
    ['lunch', 'Roti', 2],
    ['dinner', 'Dal', 2],
    ['dinner', 'Paneer', 3],
    ['dinner', 'Roti', 2],
    ['dinner', 'Chicken curry', 1],
  ];
  const logs = [];
  for (let d = 1; d <= 10; d++) {
    for (const [meal, name, qty] of meals) {
      const f = byName(name);
      const portionG =
        { Roti: 40, Dal: 150, Paneer: 30, Poha: 120, 'Chicken curry': 150 }[name] ?? 100;
      const grams = portionG * qty;
      logs.push({
        user_id: userId,
        date: addDays(today, -d),
        meal,
        food_id: String(f.id),
        name_snapshot: name,
        qty,
        unit: 'g',
        grams,
        kcal: Math.round((f.kcal_100g * grams) / 100),
        protein_g: Math.round((f.protein_100g * grams) / 10) / 10,
        fat_g: Math.round((f.fat_100g * grams) / 10) / 10,
        carbs_g: Math.round((f.carbs_100g * grams) / 10) / 10,
        unverified: false,
      });
    }
  }
  const l = await admin.from('food_logs').insert(logs);
  if (l.error) throw l.error;
  return { userId, email };
}

async function cleanup(admin: Admin, userId: string, tag: string) {
  await admin.from('food_logs').delete().eq('user_id', userId);
  // Deleting the user removes plans and items (on delete cascade); shared test foods go by tag.
  await admin.auth.admin.deleteUser(userId);
  await admin.from('foods').delete().like('name', `% ${tag}`);
}

test('meal plan: make plan, veg only, swap, log a meal, Today shows it, grocery list', async ({
  page,
}) => {
  const admin = adminClient();
  const tag = `qxplan${Date.now()}`;
  const { userId, email } = await seedUser(admin, tag);
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.goto('/plan');
    await page.getByRole('button', { name: "Make this week's plan" }).click();
    await expect(page.getByRole('tablist', { name: 'Plan days' })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(7);

    // Diet filter: the logged chicken curry is never planned on any day.
    for (const name of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
      await page.getByRole('tab', { name }).click();
      await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('list', { name: /items$/ }).first()).toBeVisible();
      await expect(page.locator('main')).not.toContainText(/chicken/i);
    }

    // Back to today's tab (the page opens on it).
    await page.reload();
    await expect(page.getByRole('tab', { selected: true })).toBeVisible();
    await shot(page, { path: `${SHOTS}-day-360-light.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOTS}-day-360-dark.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'light' });

    // Swap: which items have a close swap depends on the generated plan, so try today's tab first,
    // then the other days, until one item has an option; then reload to go back to today's tab.
    let swapped = false;
    const dayTabs = ['today', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    for (const dayTab of dayTabs) {
      if (swapped) break;
      if (dayTab !== 'today') await page.getByRole('tab', { name: dayTab }).click();
      const swapButtons = page.getByRole('button', { name: /^Swap / });
      const total = await swapButtons.count();
      for (let i = 0; i < total && !swapped; i++) {
        const button = swapButtons.nth(i);
        const label = (await button.getAttribute('aria-label')) ?? '';
        await button.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        const options = dialog.getByRole('list', { name: 'Swap options' }).getByRole('button');
        if ((await options.count()) > 0) {
          await shot(page, { path: `${SHOTS}-swap-360-light.png`, fullPage: true });
          await page.emulateMedia({ colorScheme: 'dark' });
          await shot(page, { path: `${SHOTS}-swap-360-dark.png`, fullPage: true });
          await page.emulateMedia({ colorScheme: 'light' });
          const picked = ((await options.first().getAttribute('aria-label')) ?? '').replace(
            'Use ',
            '',
          );
          const before = await page.getByRole('button', { name: label, exact: true }).count();
          await options.first().click();
          await expect(dialog).toBeHidden();
          // The old item is gone once the saved swap is read back (waits on the real change).
          await expect(page.getByRole('button', { name: label, exact: true })).toHaveCount(
            before - 1,
          );
          await expect(page.getByRole('button', { name: `Swap ${picked}` }).first()).toBeVisible();
          swapped = true;
        } else {
          await dialog.getByRole('button', { name: 'Close' }).click();
          await expect(dialog).toBeHidden();
        }
      }
    }
    if (swapped) {
      await page.reload();
      await expect(page.getByRole('tab', { selected: true })).toBeVisible();
    }
    expect(swapped).toBe(true);

    // Log the first meal of today; nothing was logged before this tap.
    const meal = page
      .getByRole('region')
      .filter({ has: page.getByRole('button', { name: /^Log all / }) })
      .first();
    const mealName = (await meal.getByRole('heading').first().textContent()) ?? '';
    const itemName =
      (
        await meal
          .getByRole('button', { name: /^Swap / })
          .first()
          .getAttribute('aria-label')
      )?.replace('Swap ', '') ?? '';
    await meal.getByRole('button', { name: /^Log all / }).click();
    await expect(page.getByText(/^Logged /)).toBeVisible();
    await page.getByRole('button', { name: 'Today' }).click();
    await expect(page).toHaveURL(/\/today$/);
    await expect(
      page.getByRole('region', { name: mealName }).getByText(itemName).first(),
    ).toBeVisible();

    // Grocery list.
    await page.goto('/plan');
    await page.getByRole('link', { name: 'Grocery list' }).click();
    await expect(page).toHaveURL(/\/plan\/grocery$/);
    await expect(
      page.getByRole('list', { name: 'Grocery items' }).getByText(/Dal/).first(),
    ).toBeVisible();
    await shot(page, { path: `${SHOTS}-grocery-360-light.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOTS}-grocery-360-dark.png`, fullPage: true });
  } finally {
    await cleanup(admin, userId, tag);
  }
});

test('meal plan: disabled for a safety-flagged user (fixed texts only)', async ({ page }) => {
  const admin = adminClient();
  const tag = `qxplanflag${Date.now()}`;
  const { userId, email } = await seedUser(admin, tag, { flags: ['eating_disorder'] });
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.goto('/plan');
    await expect(
      page.getByText(
        "Based on your answers, please talk to a doctor before changing your diet or training. We won't show calorie targets, but you can still log food and weight.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText('Need someone to talk to? Tele-MANAS helpline: 14416'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: /make/i })).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/kcal/i);
    await shot(page, { path: `${SHOTS}-flagged-360-light.png`, fullPage: true });
    await page.emulateMedia({ colorScheme: 'dark' });
    await shot(page, { path: `${SHOTS}-flagged-360-dark.png`, fullPage: true });
  } finally {
    await cleanup(admin, userId, tag);
  }
});
