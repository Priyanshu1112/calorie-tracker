import { test, expect } from '@playwright/test';
import { callbackUrl, loginLink } from './support/supabaseAdmin';
import { seedCheckin } from './support/seedCheckin';
import type { CheckinSeed } from './support/seedCheckin';

type Seeded = Awaited<ReturnType<typeof seedCheckin>>;

async function open(page: import('@playwright/test').Page, s: Seeded, path: string) {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(await loginLink(s.email, callbackUrl()));
  await expect(page).toHaveURL(/\/today$/);
  await page.goto(path);
}

async function withUser(seed: CheckinSeed, fn: (s: Seeded) => Promise<void>) {
  const s = await seedCheckin(seed);
  try {
    await fn(s);
  } finally {
    await s.admin.auth.admin.deleteUser(s.userId);
  }
}

const cases: { name: string; seed: CheckinSeed; text: string; buttons: boolean }[] = [
  {
    name: 'ON_TRACK',
    seed: { reason: 'ON_TRACK', oldKcal: 2500 },
    text: "You're on track. Keep your calories at 2500.",
    buttons: false,
  },
  {
    name: 'GAIN_SLOW (+150)',
    seed: { reason: 'GAIN_SLOW', status: 'pending', oldKcal: 2500, newKcal: 2650, goal: 'gain' },
    text: "You're gaining slower than planned. New target: 2650 kcal (+150 a day).",
    buttons: true,
  },
  {
    name: 'GAIN_FAST (-100)',
    seed: { reason: 'GAIN_FAST', status: 'pending', oldKcal: 2500, newKcal: 2400, goal: 'gain' },
    text: "You're gaining faster than planned. New target: 2400 kcal (-100 a day).",
    buttons: true,
  },
  {
    name: 'LOSE_SLOW',
    seed: { reason: 'LOSE_SLOW', status: 'pending', oldKcal: 2000, newKcal: 1900, goal: 'lose' },
    text: "You're losing slower than planned. New target: 1900 kcal (-100 a day).",
    buttons: true,
  },
  {
    name: 'LOSE_FAST_DELTA',
    seed: {
      reason: 'LOSE_FAST_DELTA',
      status: 'pending',
      oldKcal: 2000,
      newKcal: 2100,
      goal: 'lose',
    },
    text: "You're losing a bit faster than planned. New target: 2100 kcal (+100 a day).",
    buttons: true,
  },
  {
    name: 'LOSING_TOO_FAST',
    seed: {
      reason: 'LOSING_TOO_FAST',
      status: 'pending',
      oldKcal: 2000,
      newKcal: 2150,
      goal: 'lose',
    },
    text: "You're losing weight too fast. New target: 2150 kcal (+150 a day).",
    buttons: true,
  },
  {
    name: 'ADJUST',
    seed: { reason: 'ADJUST', status: 'pending', oldKcal: 2500, newKcal: 2450 },
    text: 'Your weight moved away from maintenance. New target: 2450 kcal (-50 a day).',
    buttons: true,
  },
  {
    name: 'NOT_ENOUGH_DATA',
    seed: { reason: 'NOT_ENOUGH_DATA', withData: false },
    text: 'Log 5 complete days and 6 weigh-ins to get a suggestion.',
    buttons: false,
  },
  {
    name: 'WEIGHT_SPIKE',
    seed: { reason: 'WEIGHT_SPIKE' },
    text: 'Your weight jumped a lot this week (water/salt). No change this week.',
    buttons: false,
  },
];

for (const c of cases) {
  test(`check-in card: ${c.name}`, async ({ page }) => {
    await withUser(c.seed, async (s) => {
      await open(page, s, '/checkin');
      await expect(page.getByText(c.text)).toBeVisible();
      await expect(page.getByTestId('week-summary')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(c.buttons ? 1 : 0);
      await expect(page.getByRole('button', { name: 'Dismiss' })).toHaveCount(c.buttons ? 1 : 0);
    });
  });
}

test('check-in: the function runs on open (no data -> NOT_ENOUGH_DATA)', async ({ page }) => {
  await withUser({ reason: null, withData: false }, async (s) => {
    await open(page, s, '/checkin');
    await expect(
      page.getByText('Log 5 complete days and 6 weigh-ins to get a suggestion.'),
    ).toBeVisible();
    const { data } = await s.admin
      .from('adjustments')
      .select('reason,status')
      .eq('user_id', s.userId);
    expect(data).toEqual([{ reason: 'NOT_ENOUGH_DATA', status: 'no_change' }]);
  });
});

test('check-in: 21 days of data on target -> function says ON_TRACK', async ({ page }) => {
  await withUser({ reason: null, oldKcal: 2500 }, async (s) => {
    await open(page, s, '/checkin');
    await expect(page.getByText("You're on track. Keep your calories at 2500.")).toBeVisible();
    await expect(page.getByText('7/7')).toHaveCount(2);
  });
});

test('Accept changes the target on Today and clears the nav badge', async ({ page }) => {
  await withUser(
    { reason: 'GAIN_SLOW', status: 'pending', oldKcal: 2500, newKcal: 2650, goal: 'gain' },
    async (s) => {
      await open(page, s, '/today');
      await expect(page.getByRole('img', { name: '2500 kcal left' })).toBeVisible();
      await expect(page.getByTestId('badge-checkin')).toBeVisible();
      await page.getByRole('button', { name: /Check-in/ }).click();
      await page.getByRole('button', { name: 'Accept' }).click();
      await expect(page.getByText(/Target updated/)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(0);
      await expect(page.getByTestId('badge-checkin')).toHaveCount(0);
      await page.getByRole('button', { name: /Today/ }).click();
      await expect(page.getByRole('img', { name: '2650 kcal left' })).toBeVisible();
      const { data } = await s.admin.from('adjustments').select('status').eq('user_id', s.userId);
      expect(data).toEqual([{ status: 'accepted' }]);
    },
  );
});

test('Dismiss keeps the target', async ({ page }) => {
  await withUser(
    { reason: 'GAIN_SLOW', status: 'pending', oldKcal: 2500, newKcal: 2650, goal: 'gain' },
    async (s) => {
      await open(page, s, '/checkin');
      await page.getByRole('button', { name: 'Dismiss' }).click();
      await expect(page.getByText(/Your target stays the same/).first()).toBeVisible();
      await expect(page.getByTestId('badge-checkin')).toHaveCount(0);
      await page.getByRole('button', { name: /Today/ }).click();
      await expect(page.getByRole('img', { name: '2500 kcal left' })).toBeVisible();
      const { data } = await s.admin.from('adjustments').select('status').eq('user_id', s.userId);
      expect(data).toEqual([{ status: 'dismissed' }]);
    },
  );
});

test('safety-flagged user: no card and no kcal numbers on the check-in', async ({ page }) => {
  await withUser({ reason: 'SAFETY', flags: ['ed_history'], hiddenTarget: true }, async (s) => {
    await open(page, s, '/checkin');
    await expect(page.getByText(/turned off for your profile/)).toBeVisible();
    await expect(page.getByTestId('adjustment-card')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/kcal/i);
  });
});

test('hidden-target user with the function run live: SAFETY, no kcal', async ({ page }) => {
  await withUser({ reason: null, hiddenTarget: true }, async (s) => {
    await open(page, s, '/checkin');
    await expect(page.getByText(/turned off for your profile/)).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/kcal/i);
  });
});
