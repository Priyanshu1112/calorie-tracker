import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { shot } from './support/shot';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOTS = 'docs/tasks/reports/screens/T-54';

function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

// New user, onboarded as V-taper (suggested template: Upper / lower, 4 days), PAR-Q all No.
async function onboardWithParq(page: Page): Promise<string> {
  const email = `workout-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await adminClient().auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  await page.goto(await loginLink(email, callbackUrl()));
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel('I am 18 or older and agree').check();
  await page.getByRole('button', { name: 'Agree and continue' }).click();
  await page.getByLabel('Date of birth').fill(dobYearsAgo(25));
  await page.getByLabel('Sex').selectOption('male');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Weight (kg)').fill('65');
  await page.getByLabel('Activity level').selectOption('moderate');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /V-taper/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'See my targets' }).click();
  await page.getByRole('button', { name: 'Start logging' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.getByRole('button', { name: /Train/ }).click();
  await expect(page).toHaveURL(/\/training\/parq$/);
  for (let i = 1; i <= 7; i++)
    await page.getByRole('button', { name: `No, question ${i}` }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/training\/pick$/);
  return data.user.id;
}

test.describe('workout', () => {
  test('pick the suggested plan, log 3 sets, finish; sets are in the DB', async ({ browser }) => {
    let userId = '';
    try {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      userId = await onboardWithParq(page);

      await expect(page.getByText('Stop if you feel pain or dizziness.')).toBeVisible();
      const suggested = page.getByRole('group', { name: 'Upper / lower, 4 days' });
      await expect(suggested.getByText('Suggested for V-taper')).toBeVisible();
      await expect(page.getByRole('group').filter({ hasText: 'Suggested for' })).toHaveCount(1);
      await shot(page, { path: `${SHOTS}-pick-360-light.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'dark' });
      await shot(page, { path: `${SHOTS}-pick-360-dark.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'light' });
      await page.getByRole('button', { name: 'Start Upper / lower, 4 days' }).click();

      await expect(page).toHaveURL(/\/training$/);
      await expect(page.getByText('Stop if you feel pain or dizziness.')).toBeVisible();
      await expect(page.getByText('Week 1')).toBeVisible();
      await expect(
        page.getByText('Start light. Use the first two weeks to learn the movement.'),
      ).toBeVisible();
      await shot(page, { path: `${SHOTS}-home-360-light.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'dark' });
      await shot(page, { path: `${SHOTS}-home-360-dark.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'light' });
      await page.getByRole('button', { name: 'Start Upper 1' }).click();

      await expect(page).toHaveURL(/\/training\/workout\/[0-9a-f-]+$/);
      await expect(page.getByText('Stop if you feel pain or dizziness.')).toBeVisible();
      const bench = page.getByRole('group', { name: 'Barbell bench press' });
      await expect(bench.getByText('First time')).toBeVisible();
      for (const n of [1, 2, 3]) {
        await bench.getByRole('button', { name: `Done, set ${n}` }).click();
        await expect(bench.getByRole('button', { name: `Done, set ${n}` })).toHaveText('✓ Done');
      }
      await expect(page.getByRole('timer')).toBeVisible();
      await shot(page, { path: `${SHOTS}-logger-360-light.png` });
      await page.emulateMedia({ colorScheme: 'dark' });
      await shot(page, { path: `${SHOTS}-logger-360-dark.png` });
      await page.emulateMedia({ colorScheme: 'light' });

      await page.getByRole('button', { name: 'Finish workout' }).click();
      await expect(page.getByRole('heading', { name: 'Workout done' })).toBeVisible();
      await expect(page.getByText('3 sets done')).toBeVisible();

      const sets = await adminClient()
        .from('workout_sets')
        .select('exercise_id, set_index, kg, reps, warmup')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .order('set_index')
        .returns<
          { exercise_id: string; set_index: number; kg: number; reps: number; warmup: boolean }[]
        >();
      if (sets.error) throw sets.error;
      expect(sets.data).toHaveLength(3);
      expect(sets.data.map((s) => s.exercise_id)).toEqual(Array(3).fill('barbell_bench_press'));
      expect(sets.data.map((s) => s.set_index)).toEqual([1, 2, 3]);
      expect(sets.data.every((s) => Number(s.kg) === 20 && s.warmup === false)).toBe(true);
      const sess = await adminClient()
        .from('workout_sessions')
        .select('finished_at, day_key')
        .eq('user_id', userId);
      if (sess.error) throw sess.error;
      expect(sess.data).toHaveLength(1);
      expect(sess.data[0]?.day_key).toBe('upper_1');
      expect(sess.data[0]?.finished_at).not.toBeNull();
      await ctx.close();
    } finally {
      if (userId) await adminClient().auth.admin.deleteUser(userId);
    }
  });

  test('last session is shown on the card and prefills the kg', async ({ browser }) => {
    let userId = '';
    try {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      userId = await onboardWithParq(page);
      const admin = adminClient();
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const today = localToday(tz);
      const past = addDays(today, -3);
      const program = await admin
        .from('training_programs')
        .insert({ user_id: userId, template_id: 'upper_lower_4', start_date: past, active: true })
        .select('id')
        .single();
      if (program.error) throw program.error;
      // Finished on the last day of the plan, so the next workout is Upper 1 (wraps).
      const old = await admin
        .from('workout_sessions')
        .insert({
          user_id: userId,
          program_id: program.data.id,
          date: past,
          day_key: 'lower_2',
          finished_at: new Date(Date.now() - 3 * 86400000).toISOString(),
        })
        .select('id')
        .single();
      if (old.error) throw old.error;
      const oldId: string = String(old.data.id);
      const ins = await admin.from('workout_sets').insert(
        [12, 12, 11].map((reps, i) => ({
          user_id: userId,
          session_id: oldId,
          exercise_id: 'barbell_bench_press',
          set_index: i + 1,
          kg: 60,
          reps,
        })),
      );
      if (ins.error) throw ins.error;

      await page.goto('/training');
      await page.getByRole('button', { name: 'Start Upper 1' }).click();
      await expect(page).toHaveURL(/\/training\/workout\/[0-9a-f-]+$/);
      const bench = page.getByRole('group', { name: 'Barbell bench press' });
      await expect(
        bench.getByText(/^Last time: 60 kg × 12, 12, 11 \(\d{1,2} [A-Z][a-z]{2}\)$/),
      ).toBeVisible();
      await expect(bench.getByLabel('kg, set 1')).toHaveValue('60');
      await ctx.close();
    } finally {
      if (userId) await adminClient().auth.admin.deleteUser(userId);
    }
  });
});
