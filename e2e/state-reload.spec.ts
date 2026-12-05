import { test, expect } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { addDays, localToday } from '../src/lib/dates';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';

// ui-ux "State survives reload": open a dialog, type, reload, the dialog is still open with the
// draft restored. Health values must never show up in the URL.
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
type Admin = ReturnType<typeof adminClient>;

async function seedUser(admin: Admin, withProfile = true) {
  const today = localToday(tz);
  const email = `reload-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  if (withProfile) {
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
  }
  return { userId, email };
}

test('reload keeps open sheets and drafts: add food, recipe editor, weight', async ({ page }) => {
  const admin = adminClient();
  const u = await seedUser(admin);
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(u.email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);

    // Add food: sheet, tab and search text come back after a reload; Back closes the sheet.
    await page.getByRole('button', { name: '+ Add to Lunch' }).click();
    await expect(page).toHaveURL(/add=lunch/);
    await page.getByLabel('Search food').fill('dal');
    await expect(page).toHaveURL(/q=dal/);
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Add to Lunch' })).toBeVisible();
    await expect(page.getByLabel('Search food')).toHaveValue('dal');
    await page.getByRole('tab', { name: 'Recent' }).click();
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Recent' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Add to Lunch' })).toHaveCount(0);
    await expect(page).toHaveURL(/\/today$/);
    // A bogus meal opens nothing.
    await page.goto('/today?add=brunch');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Recipe editor: open, type a name and cooked weight, reload, both are back.
    await page.goto('/foods?tab=recipes');
    await page.getByRole('button', { name: 'New recipe' }).click();
    await expect(page).toHaveURL(/recipe=new/);
    await page.getByLabel('Name').fill('Aloo reload');
    await page.getByLabel('Cooked weight in grams (optional)').fill('450');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'New recipe' })).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('Aloo reload');
    await expect(page.getByLabel('Cooked weight in grams (optional)')).toHaveValue('450');
    expect(page.url()).not.toContain('450');
    // Back to recipes clears the draft: a fresh editor starts empty.
    await page.getByRole('button', { name: 'Back to recipes' }).click();
    await page.getByRole('button', { name: 'New recipe' }).click();
    await expect(page.getByLabel('Name')).toHaveValue('');
    await page.getByRole('button', { name: 'Back to recipes' }).click();

    // Custom food sheet keeps its draft.
    await page.goto('/foods');
    await page.getByRole('button', { name: 'Add custom food' }).click();
    await expect(page).toHaveURL(/sheet=custom-food/);
    await page.getByLabel('Name').fill('Reload laddoo');
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Add custom food' })).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('Reload laddoo');

    // Weight: typed kg survives a reload and is not in the URL.
    await page.goto('/weight');
    await page
      .getByLabel(/Today's weight|Weight \(kg\)/)
      .first()
      .fill('71.4');
    await page.reload();
    await expect(page.getByLabel(/Today's weight|Weight \(kg\)/).first()).toHaveValue('71.4');
    expect(page.url()).not.toContain('71.4');
  } finally {
    await admin.auth.admin.deleteUser(u.userId);
  }
});

test('reload keeps the onboarding step and answers', async ({ page }) => {
  const admin = adminClient();
  const u = await seedUser(admin, false);
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(u.email, callbackUrl()));
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel('I am 18 or older and agree').check();
    await page.getByRole('button', { name: 'Agree and continue' }).click();
    await expect(page).toHaveURL(/step=1/);
    await page.getByLabel('Date of birth').fill('1995-03-10');
    await page.getByLabel('Height (cm)').fill('176');
    await page.getByLabel('Weight (kg)').fill('70');
    await page.reload();
    await expect(page.getByLabel('Date of birth')).toHaveValue('1995-03-10');
    await expect(page.getByLabel('Height (cm)')).toHaveValue('176');
    await expect(page.getByLabel('Weight (kg)')).toHaveValue('70');
    // Health values stay out of the URL.
    expect(page.url()).not.toMatch(/1995|176|=70/);
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page).toHaveURL(/step=2/);
    await page.reload();
    await expect(page).toHaveURL(/step=2/);
    await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
    // A step past invalid data falls back to the last valid one.
    await page.evaluate('window.sessionStorage.clear()');
    await page.goto('/onboarding?step=4');
    await expect(page.getByLabel('I am 18 or older and agree')).toBeVisible();
  } finally {
    await admin.auth.admin.deleteUser(u.userId);
  }
});

test('reload keeps the comment draft and the open report sheet', async ({ page }) => {
  const admin = adminClient();
  const author = await seedUser(admin);
  const u = await seedUser(admin);
  const tag = `qxreload${Date.now()}`;
  const dish = await admin
    .from('community_dishes')
    .insert({
      author_id: author.userId,
      show_author: false,
      name: `Reload dish ${tag}`,
      normalized_name: `reload dish ${tag}`,
      ingredients_hash: tag,
      servings: 2,
      kcal_100g: 64,
      protein_100g: 2,
      fat_100g: 1,
      carbs_100g: 10,
      fiber_100g: 0,
      diet_tags: ['veg', 'egg', 'nonveg'],
    })
    .select('id')
    .single<{ id: string }>();
  if (dish.error) throw dish.error;
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(u.email, callbackUrl()));
    await expect(page).toHaveURL(/\/today$/);
    await page.goto(`/community/${dish.data.id}`);

    await page.getByLabel('Add a comment').fill('Half typed comment');
    await page.reload();
    await expect(page.getByLabel('Add a comment')).toHaveValue('Half typed comment');
    expect(page.url()).not.toContain('Half');

    await page.getByRole('button', { name: 'Report this dish' }).click();
    await expect(page).toHaveURL(new RegExp(`report=dish(%3A|:)${dish.data.id}`));
    await page.getByRole('radio', { name: 'Spam' }).check();
    await page.getByLabel('Note (optional)').fill('Looks copied');
    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Report' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Spam' })).toBeChecked();
    await expect(page.getByLabel('Note (optional)')).toHaveValue('Looks copied');
    // Back closes the sheet.
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Report' })).toHaveCount(0);
  } finally {
    await admin.from('community_dishes').delete().eq('id', dish.data.id);
    await admin.auth.admin.deleteUser(u.userId);
    await admin.auth.admin.deleteUser(author.userId);
  }
});
