import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { addDays, localToday, weekStartMonday } from '../src/lib/dates';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../src/lib/safety';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { shot } from './support/shot';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
type Admin = ReturnType<typeof adminClient>;

async function modes(page: Page, name: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await shot(page, {
      path: `docs/tasks/reports/screens/T-67c-${name}-360-${scheme}.png`,
      fullPage: true,
    });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

async function seedUser(admin: Admin, label: string, opts: { flags?: string[] } = {}) {
  const today = localToday(tz);
  const email = `${label}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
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
    safety_flags: opts.flags ?? [],
    timezone: tz,
    consent_version: CONSENT_VERSION,
    consent_at: new Date().toISOString(),
  });
  if (p.error) throw p.error;
  const t = await admin.from('targets').insert({
    user_id: userId,
    date_from: addDays(today, -30),
    kcal: 2600,
    protein_g: 130,
    fat_g: 70,
    carbs_g: 330,
    source: 'manual',
  });
  if (t.error) throw t.error;
  const w = await admin.from('weights').insert({ user_id: userId, date: today, kg: 80 });
  if (w.error) throw w.error;
  return { userId, email };
}

// One live plan for this week: 3 meals a day of the same dense food; `lowDay` has only 1000 kcal.
async function seedPlan(
  admin: Admin,
  userId: string,
  food: { id: string; name: string },
  lowDay: number | null,
) {
  const planId = crypto.randomUUID();
  const mp = await admin.from('meal_plans').insert({
    id: planId,
    user_id: userId,
    week_start: weekStartMonday(localToday(tz)),
    target_kcal: 2600,
    target_protein_g: 130,
    target_fat_g: 70,
    target_carbs_g: 330,
    diet_type: 'veg',
  });
  if (mp.error) throw mp.error;
  const items = [0, 1, 2, 3, 4, 5, 6].flatMap((d) =>
    (
      [
        ['breakfast', d === lowDay ? 100 : 200],
        ['lunch', d === lowDay ? 100 : 250],
        ['dinner', d === lowDay ? 50 : 200],
      ] as const
    ).map(([meal, grams]) => ({
      user_id: userId,
      plan_id: planId,
      day_index: d,
      meal,
      food_id: food.id,
      name_snapshot: food.name,
      qty: grams,
      unit: 'g',
      grams,
      kcal: grams * 4,
      protein_g: grams * 0.2,
      fat_g: grams * 0.1,
      carbs_g: grams * 0.5,
    })),
  );
  const it = await admin.from('meal_plan_items').insert(items);
  if (it.error) throw it.error;
  return planId;
}

test('posted diets: publish, follow feed, rate, comment, copy, floor block, flagged sees nothing', async ({
  browser,
  page,
}) => {
  const admin = adminClient();
  const tag = `qxdiet${Date.now()}`;
  const a = await seedUser(admin, 'diet-a');
  const b = await seedUser(admin, 'diet-b');
  const c = await seedUser(admin, 'diet-c', { flags: ['medical'] });
  const coach = `Coach${Math.floor(Math.random() * 1e8)}`;
  const title = `Lean veg week ${tag}`;
  const baseURL = test.info().project.use.baseURL ?? '';
  const ctxB = await browser.newContext({ viewport: { width: 360, height: 800 }, baseURL });
  const ctxC = await browser.newContext({ viewport: { width: 360, height: 800 }, baseURL });
  try {
    const food = await admin
      .from('foods')
      .insert({
        name: `Oats mix ${tag}`,
        kcal_100g: 400,
        protein_100g: 20,
        fat_100g: 10,
        carbs_100g: 50,
        portions: [{ unit: 'katori', grams: 50 }],
        diet_tags: ['veg', 'egg', 'nonveg', 'jain'],
        source: 'e2e test food',
        source_type: 'curated',
        verified: true,
      })
      .select('id, name')
      .single();
    if (food.error) throw food.error;
    const prof = await admin.from('public_profiles').insert({
      user_id: a.userId,
      display_name: coach,
      mode: 'public',
      role: 'trainer',
      public_consent_at: new Date().toISOString(),
    });
    if (prof.error) throw prof.error;
    const planA = await seedPlan(admin, a.userId, food.data, null);
    const fol = await admin
      .from('follows')
      .insert({ follower_id: b.userId, followee_id: a.userId });
    if (fol.error) throw fol.error;

    // ---- A (trainer): publishes the plan from /plan ----
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(a.email, callbackUrl()));
    await expect(page).toHaveURL(/\/today/);
    await page.goto('/plan');
    await page.getByRole('button', { name: 'Publish this plan' }).click();
    await page.getByLabel('Title').fill(title);
    await modes(page, 'publish-sheet');
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText('Trainer · not verified')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Unpublish' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Usefulness stars' })).toHaveCount(0);
    const dietUrl = page.url();

    // ---- B follows A: sees it in Following, rates, comments, copies ----
    const pb = await ctxB.newPage();
    await pb.goto(await loginLink(b.email, callbackUrl()));
    await expect(pb).toHaveURL(/\/today/);
    await pb.goto('/diets');
    await pb.getByRole('tab', { name: 'Following' }).click();
    const list = pb.getByRole('list', { name: 'Diet list' });
    await expect(list).toContainText(title);
    await expect(list).toContainText(coach);
    await modes(pb, 'diets-list');
    await list.getByRole('link', { name: title }).click();
    await expect(pb.getByRole('heading', { name: title })).toBeVisible();
    await expect(pb.getByText('Trainer · not verified')).toBeVisible();
    await expect(pb.getByText('Not reviewed by Physique Coach')).toBeVisible();
    await expect(pb.getByRole('link', { name: coach })).toBeVisible();
    await expect(pb.getByRole('button', { name: 'Copy to my plan' })).toBeEnabled();
    await modes(pb, 'diet-page');
    await pb.getByRole('button', { name: '4 stars' }).click();
    await expect(pb.getByRole('button', { name: '4 stars' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await pb.getByLabel('Add a comment').fill('Great structure');
    await pb.getByRole('button', { name: 'Post comment' }).click();
    await expect(pb.getByRole('list', { name: 'Comment list' })).toContainText('Great structure');
    await pb.getByRole('button', { name: 'Report this plan' }).click();
    await pb.getByLabel('Spam').check();
    await pb.getByRole('button', { name: 'Send report' }).click();
    await expect(pb.getByText('Thanks, we will review it')).toBeVisible();
    await pb.getByRole('button', { name: 'Copy to my plan' }).click();
    await expect(pb).toHaveURL(/\/plan$/);
    await expect(pb.getByText(`Oats mix ${tag}`).first()).toBeVisible();
    // nothing was logged
    const logs = await admin.from('food_logs').select('id').eq('user_id', b.userId);
    expect(logs.data ?? []).toHaveLength(0);
    // a second copy asks before replacing the week's plan
    await pb.goto(dietUrl.replace(baseURL, ''));
    await pb.getByRole('button', { name: 'Copy to my plan' }).click();
    await expect(pb.getByText("This replaces this week's plan.")).toBeVisible();

    // ---- C (flagged): only the doctor message and the helpline ----
    const pc = await ctxC.newPage();
    await pc.goto(await loginLink(c.email, callbackUrl()));
    await expect(pc).toHaveURL(/\/today/);
    await pc.goto(dietUrl.replace(baseURL, ''));
    await expect(pc.getByText(DOCTOR_MESSAGE)).toBeVisible();
    await expect(pc.getByText(HELPLINE_MESSAGE)).toBeVisible();
    await expect(pc.getByRole('heading', { name: title })).toHaveCount(0);
    await modes(pc, 'flagged');
    await pc.goto('/diets');
    await expect(pc.getByText(DOCTOR_MESSAGE)).toBeVisible();
    await expect(pc.getByRole('tab')).toHaveCount(0);

    // ---- A again: a plan with a day below the floor cannot be published ----
    await admin.from('meal_plans').update({ deleted_at: new Date().toISOString() }).eq('id', planA);
    await seedPlan(admin, a.userId, food.data, 3);
    await page.goto('/plan');
    await page.getByRole('button', { name: 'Publish this plan' }).click();
    await page.getByLabel('Title').fill(`Low week ${tag}`);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(
      page.getByText(
        "Day 4 is below the safe minimum of 1500 kcal. Plans below this can't be published.",
      ),
    ).toBeVisible();
  } finally {
    await ctxB.close();
    await ctxC.close();
    await admin.from('food_logs').delete().in('user_id', [a.userId, b.userId]);
    for (const id of [a.userId, b.userId, c.userId]) await admin.auth.admin.deleteUser(id);
    await admin.from('foods').delete().like('name', `% ${tag}`);
  }
});
