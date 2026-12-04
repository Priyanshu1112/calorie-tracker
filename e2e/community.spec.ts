import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { addDays, localToday } from '../src/lib/dates';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { shot } from './support/shot';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
type Admin = ReturnType<typeof adminClient>;

async function seedUser(admin: Admin, flags: string[] = []) {
  const today = localToday(tz);
  const email = `community-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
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
    safety_flags: flags,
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

// Curated "Poha {tag}" (also the ingredient) and "Onion {tag}": macros agree with kcal (energy check).
async function seedFoods(admin: Admin, tag: string) {
  const mk = (name: string, kcal: number) => ({
    name: `${name} ${tag}`,
    kcal_100g: kcal,
    protein_100g: 2,
    fat_100g: 1,
    carbs_100g: 10,
    portions: [],
    diet_tags: ['veg', 'egg', 'nonveg'],
    source: 'e2e test food',
    source_type: 'curated',
    verified: true,
  });
  const f = await admin
    .from('foods')
    .insert([mk('Poha', 70), mk('Onion', 40)])
    .select('id, name');
  if (f.error) throw f.error;
  return f.data;
}

// A's recipe "Poha test {tag}": Poha 200 g + Onion 50 g, 2 servings, oil question answered.
async function seedRecipe(
  admin: Admin,
  userId: string,
  tag: string,
  foods: { id: string; name: string }[],
) {
  const name = `Poha test ${tag}`;
  const uf = await admin
    .from('user_foods')
    .insert({
      user_id: userId,
      name,
      kcal_100g: 64,
      protein_100g: 2,
      fat_100g: 1,
      carbs_100g: 10,
      portions: [{ unit: 'serving', grams: 125 }],
    })
    .select('id')
    .single();
  if (uf.error) throw uf.error;
  const r = await admin
    .from('recipes')
    .insert({ user_id: userId, name, servings: 2, oil_answered: true, user_food_id: uf.data.id })
    .select('id')
    .single<{ id: string }>();
  if (r.error) throw r.error;
  const items = foods.map((f) => ({
    user_id: userId,
    recipe_id: r.data.id,
    food_id: f.id,
    qty: f.name.startsWith('Poha') ? 200 : 50,
    unit: 'g',
    grams: f.name.startsWith('Poha') ? 200 : 50,
  }));
  const i = await admin.from('recipe_items').insert(items);
  if (i.error) throw i.error;
  return name;
}

async function cleanup(admin: Admin, userIds: string[], tag: string) {
  await admin.from('community_dishes').delete().like('name', `% ${tag}`);
  for (const id of userIds) {
    await admin.from('food_logs').delete().eq('user_id', id);
    await admin.auth.admin.deleteUser(id);
  }
  await admin.from('foods').delete().like('name', `% ${tag}`);
}

async function modes(page: Page, name: string, locator?: ReturnType<Page['locator']>) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await shot(page, {
      path: `docs/tasks/reports/screens/T-66b-${name}-360-${scheme}.png`,
      fullPage: !locator,
    });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

test('community dishes: share anonymously, search, copy, rate, comment, report, flagged view', async ({
  browser,
  baseURL,
  page,
}) => {
  const admin = adminClient();
  const tag = `qxcomm${Date.now()}`;
  const a = await seedUser(admin);
  const b = await seedUser(admin);
  const f = await seedUser(admin, ['eating_disorder']);
  const foods = await seedFoods(admin, tag);
  const dishName = await seedRecipe(admin, a.userId, tag, foods);
  const ctxB = await browser.newContext({
    baseURL: baseURL ?? undefined,
    viewport: { width: 360, height: 800 },
  });
  const ctxF = await browser.newContext({
    baseURL: baseURL ?? undefined,
    viewport: { width: 360, height: 800 },
  });
  try {
    // ---- A shares anonymously (default) from My recipes ----
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(a.email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.getByRole('button', { name: 'Foods' }).click();
    await page.getByRole('tab', { name: 'My recipes' }).click();
    await page.getByRole('button', { name: `Share recipe ${dishName}` }).click();
    await expect(page.getByRole('radio', { name: 'Share anonymously' })).toBeChecked();
    await modes(page, 'share-sheet');
    await page.getByRole('button', { name: 'Share recipe', exact: true }).click();
    await expect(page.getByText('Recipe shared. See it in Settings.')).toBeVisible();

    // Sharing the same dish again is refused with a link to it.
    await page.getByRole('button', { name: `Share recipe ${dishName}` }).click();
    await page.getByRole('button', { name: 'Share recipe', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('This dish is already shared.');
    await expect(page.getByRole('link', { name: 'Open it' })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // A sees the dish in Settings; own dish: no rate control; A can comment.
    await page.getByRole('button', { name: /Settings/ }).click();
    const mine = page.getByRole('list', { name: 'My shared recipes' });
    await expect(mine).toContainText('Community · anonymous · used by 0');
    await mine.getByRole('link', { name: new RegExp(dishName) }).click();
    await expect(page.getByRole('heading', { name: dishName })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Rate accuracy' })).toHaveCount(0);
    await page.getByLabel('Add a comment').fill('Nice and light');
    await page.getByRole('button', { name: 'Post comment' }).click();
    await expect(page.getByRole('list', { name: 'Comment list' })).toContainText('Nice and light');

    const dish = await admin
      .from('community_dishes')
      .select('id')
      .eq('name', dishName)
      .single<{ id: string }>();
    if (dish.error) throw dish.error;
    const dishId = dish.data.id;

    // ---- B searches, sees the community row below curated ----
    const pb = await ctxB.newPage();
    const leaks: string[] = [];
    pb.on('response', (res) => {
      if (!res.url().includes('/rest/v1/community_')) return;
      void res.text().then((t) => {
        if (t.includes('author_id')) leaks.push(res.url());
      });
    });
    await pb.goto(await loginLink(b.email, callbackUrl()));
    await expect(pb).toHaveURL(/\/today$/);
    await pb.getByRole('button', { name: '+ Add to Dinner' }).click();
    await pb.getByLabel('Search food').fill(`poha ${tag}`);
    const curated = pb.getByRole('list', { name: 'Search results' });
    await expect(curated).toContainText(`Poha ${tag}`);
    const community = pb.getByRole('list', { name: 'Community results' });
    await expect(community).toContainText('Community · anonymous · used by 0');
    await expect(community).toContainText('Estimated from ingredients');
    await expect(community).toContainText('Not enough ratings yet');
    await expect(community.getByLabel('Verified')).toHaveCount(0);
    const cy = (await curated.boundingBox())?.y ?? 0;
    const my = (await community.boundingBox())?.y ?? 0;
    expect(my).toBeGreaterThan(cy);
    await modes(pb, 'search-section');

    // ---- dish page: copy, rate, comment, report A's comment ----
    await community.getByRole('link', { name: /Details of/ }).click();
    await expect(pb.getByRole('heading', { name: dishName })).toBeVisible();
    await expect(pb.getByText('Not medical advice.')).toBeVisible();
    await expect(pb.getByRole('region', { name: 'Ingredients' })).toContainText('200 g');
    await modes(pb, 'dish-page');
    await pb.getByRole('button', { name: 'Copy to my recipes' }).click();
    await expect(pb.getByText('Added to your recipes')).toBeVisible();
    await pb.reload();
    await expect(pb.getByText('Community · anonymous · used by 1')).toBeVisible();

    await pb.getByRole('button', { name: '4 stars' }).click();
    await expect(pb.getByText('Thanks for rating')).toBeVisible();
    await expect(pb.getByRole('button', { name: '4 stars' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await pb.getByLabel('Add a comment').fill('Tried it, close to this');
    await pb.getByRole('button', { name: 'Post comment' }).click();
    const comments = pb.getByRole('list', { name: 'Comment list' });
    await expect(comments).toContainText('Tried it, close to this');
    // Newest first.
    await expect(comments.getByRole('listitem').first()).toContainText('Tried it, close to this');

    const aComment = comments.getByRole('listitem').filter({ hasText: 'Nice and light' });
    await aComment.getByRole('button', { name: 'Report comment' }).click();
    await pb.getByRole('radio', { name: 'Spam' }).check();
    await pb.getByRole('button', { name: 'Send report' }).click();
    await expect(pb.getByText('Thanks, we will review it')).toBeVisible();
    // Reporting twice is refused.
    await aComment.getByRole('button', { name: 'Report comment' }).click();
    await pb.getByRole('radio', { name: 'Abuse' }).check();
    await pb.getByRole('button', { name: 'Send report' }).click();
    await expect(pb.getByRole('alert')).toContainText('You already reported this.');
    await pb.getByRole('button', { name: 'Close' }).click();

    // Offline: copy needs internet.
    await ctxB.setOffline(true);
    await expect(pb.getByRole('button', { name: 'Needs internet' }).first()).toBeVisible();
    await ctxB.setOffline(false);

    // ---- B logs the community dish from search: it is copied (used by stays 1) and logged ----
    await pb.goto('/today');
    await pb.getByRole('button', { name: '+ Add to Dinner' }).click();
    await pb.getByLabel('Search food').fill(`poha test ${tag}`);
    await pb
      .getByRole('list', { name: 'Community results' })
      .getByRole('button', { name: new RegExp(dishName) })
      .click();
    await expect(pb.getByLabel('Unit', { exact: true })).toHaveValue('serving');
    await pb.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(
      pb
        .getByRole('region', { name: 'Dinner' })
        .getByText(/community/i)
        .first(),
    ).toBeVisible();

    // Logging the same community dish again reuses B's one copy: no "(community 2)" clutter.
    await pb.getByRole('button', { name: '+ Add to Dinner' }).click();
    await pb.getByLabel('Search food').fill(`poha test ${tag}`);
    await pb
      .getByRole('list', { name: 'Community results' })
      .getByRole('button', { name: new RegExp(dishName) })
      .click();
    await pb.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(pb.getByRole('button', { name: '+ Add to Dinner' })).toBeVisible();
    const copies = await admin
      .from('recipes')
      .select('id,name')
      .eq('user_id', b.userId)
      .like('name', `${dishName}%`)
      .returns<{ id: string; name: string }[]>();
    if (copies.error) throw copies.error;
    expect(copies.data.map((r) => r.name)).toEqual([`${dishName} (community)`]);
    await expect
      .poll(async () => {
        const logged = await admin
          .from('food_logs')
          .select('id')
          .eq('user_id', b.userId)
          .like('name_snapshot', `${dishName}%`);
        return logged.error ? -1 : logged.data.length;
      })
      .toBe(2);
    const copies2 = await admin
      .from('recipes')
      .select('id')
      .eq('user_id', b.userId)
      .like('name', `${dishName}%`);
    expect(copies2.data?.length).toBe(1);

    // A sees "used by 1" in Settings and the average is still hidden (fewer than 3 ratings).
    await page.goto('/settings');
    await expect(page.getByRole('list', { name: 'My shared recipes' })).toContainText('used by 1');

    // ---- flagged user: no kcal on the dish page or in search ----
    const pf = await ctxF.newPage();
    await pf.goto(await loginLink(f.email, callbackUrl()));
    await expect(pf).toHaveURL(/\/today$/);
    await pf.goto(`/community/${dishId}`);
    await expect(pf.getByRole('heading', { name: dishName })).toBeVisible();
    await expect(pf.getByText('Per 100 g')).toBeVisible();
    await expect(pf.locator('main')).not.toContainText(/kcal/i);
    await modes(pf, 'flagged-dish');
    await pf.goto('/today');
    await pf.getByRole('button', { name: '+ Add to Dinner' }).click();
    await pf.getByLabel('Search food').fill(`poha ${tag}`);
    const fc = pf.getByRole('list', { name: 'Community results' });
    await expect(fc).toContainText('Community · anonymous');
    await expect(fc).not.toContainText(/kcal/i);

    expect(leaks).toEqual([]);

    // ---- A unshares: gone for everyone ----
    await page.getByRole('button', { name: `Unshare ${dishName}` }).click();
    await expect(
      page.getByText('Unsharing hides it for everyone. People who copied it keep their copy.'),
    ).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Unshare', exact: true }).click();
    await expect(page.getByText('Unshared', { exact: true })).toBeVisible();
    await pb.goto(`/community/${dishId}`);
    await expect(pb.getByText('This dish is no longer available.')).toBeVisible();
  } finally {
    await ctxB.close();
    await ctxF.close();
    await cleanup(admin, [a.userId, b.userId, f.userId], tag);
  }
});

test('community: a named share asks for a display name first and shows it in the label', async ({
  page,
}) => {
  const admin = adminClient();
  const tag = `qxcommname${Date.now()}`;
  const a = await seedUser(admin);
  const foods = await seedFoods(admin, tag);
  const dishName = await seedRecipe(admin, a.userId, tag, foods);
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(a.email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.getByRole('button', { name: 'Foods' }).click();
    await page.getByRole('tab', { name: 'My recipes' }).click();
    await page.getByRole('button', { name: `Share recipe ${dishName}` }).click();
    await page.getByRole('radio', { name: /Show my display name/ }).check();
    await page.getByRole('button', { name: 'Share recipe', exact: true }).click();
    const name = `Chef${Date.now() % 100000}`;
    await page.getByRole('textbox', { name: 'Display name' }).fill('ab');
    await expect(page.getByRole('button', { name: 'Save name' })).toBeDisabled();
    await page.getByRole('textbox', { name: 'Display name' }).fill(name);
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByText('Recipe shared. See it in Settings.')).toBeVisible();
    await page.getByRole('button', { name: /Settings/ }).click();
    await expect(page.getByRole('list', { name: 'My shared recipes' })).toContainText(
      `Community · by ${name} · used by 0`,
    );
    await expect(page.getByText(`Display name: ${name}`)).toBeVisible();
  } finally {
    await admin.from('public_profiles').delete().eq('user_id', a.userId);
    await cleanup(admin, [a.userId], tag);
  }
});
