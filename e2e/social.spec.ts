import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CONSENT_VERSION } from '../src/legal/version';
import { addDays, localToday } from '../src/lib/dates';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { shot } from './support/shot';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
type Admin = ReturnType<typeof adminClient>;

async function seedUser(admin: Admin, label: string) {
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
  return { userId, email };
}

async function modes(page: Page, name: string) {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await shot(page, {
      path: `docs/tasks/reports/screens/T-67a-${name}-360-${scheme}.png`,
      fullPage: true,
    });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

test('social: public trainer profile, search, follow, then anonymous hides it', async ({
  browser,
  page,
}) => {
  const admin = adminClient();
  const a = await seedUser(admin, 'social-a');
  const b = await seedUser(admin, 'social-b');
  const name = `Coach${Math.floor(Math.random() * 1e8)}`;
  const baseURL = test.info().project.use.baseURL ?? '';
  const ctxB = await browser.newContext({
    viewport: { width: 360, height: 800 },
    baseURL,
  });
  try {
    // ---- A: public profile as Trainer (consent sheet needs the checkbox) ----
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(await loginLink(a.email, callbackUrl()));
    await expect(page).toHaveURL(/\/today/);
    await page.goto('/settings/profile');
    await page.getByLabel('Display name').fill(name);
    await expect(page.getByText('Anonymous mode hides your profile.')).toBeVisible();
    await expect(
      page.getByText("Roles are self-declared. They show as 'not verified'."),
    ).toBeVisible();
    await modes(page, 'profile-edit');
    await page.getByRole('switch', { name: 'Public profile' }).click();
    const makePublic = page.getByRole('button', { name: 'Make public' });
    await expect(makePublic).toBeDisabled();
    await modes(page, 'public-consent');
    await page.getByLabel('I agree to make my profile public').check();
    await makePublic.click();
    await page.getByLabel('Role').selectOption('trainer');
    await page.getByLabel(/Short bio/).fill('Strength coach');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile saved')).toBeVisible();

    // ---- B: search by name + role, sees "Trainer · not verified", follows ----
    const pb = await ctxB.newPage();
    await pb.goto(await loginLink(b.email, callbackUrl()));
    await expect(pb).toHaveURL(/\/today/);
    await pb.goto('/people');
    await pb.getByLabel('Search by name').fill('C');
    await expect(pb.getByText('Type at least 2 letters')).toBeVisible();
    await pb.getByLabel('Search by name').fill(name);
    await pb.getByRole('button', { name: 'Trainer', exact: true }).click();
    const results = pb.getByRole('list', { name: 'Search results' });
    await expect(results).toContainText(name);
    await expect(results).toContainText('Trainer · not verified');
    await modes(pb, 'people-search');
    await results.getByRole('button', { name: `Follow ${name}` }).click();
    await expect(results.getByRole('button', { name: `Unfollow ${name}` })).toBeVisible();

    // ---- A: counts show 1 follower ----
    await page.goto(`/u/${a.userId}`);
    await expect(page.getByRole('heading', { name })).toBeVisible();
    await expect(page.getByLabel('Followers')).toContainText('1');
    await modes(page, 'profile');

    // ---- B: profile page, then A switches to anonymous ----
    await pb.goto(`/u/${a.userId}`);
    await expect(pb.getByText('Trainer · not verified')).toBeVisible();
    await page.goto('/settings/profile');
    await page.getByRole('switch', { name: 'Public profile' }).click();
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile saved')).toBeVisible();

    await pb.goto(`/u/${a.userId}`);
    await expect(pb.getByText('This profile is not public.')).toBeVisible();
    await modes(pb, 'not-public');
    // anonymous profiles are not in search either
    await pb.goto('/people');
    await pb.getByLabel('Search by name').fill(name);
    await expect(pb.getByText('No one found')).toBeVisible();
  } finally {
    await ctxB.close();
    for (const id of [a.userId, b.userId]) await admin.auth.admin.deleteUser(id);
  }
});
