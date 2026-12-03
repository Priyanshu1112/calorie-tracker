import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { shot } from './support/shot';
import { adminClient, callbackUrl, loginLink } from './support/supabaseAdmin';
import { addDays, localToday } from '../src/lib/dates';

const SHOTS = 'docs/tasks/reports/screens/T-55';

function dobYearsAgo(years: number): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = localToday(tz);
  const year = String(Number(today.slice(0, 4)) - years).padStart(4, '0');
  const rest = today.slice(4) === '-02-29' ? '-02-28' : today.slice(4);
  return year + rest;
}

// New user, onboarded as V-taper (suggested template: Upper / lower, 4 days), PAR-Q all No.
async function onboardWithParq(page: Page): Promise<string> {
  const email = `progress-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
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

test.describe('progression', () => {
  test('finish at the top -> pending suggestion -> Accept -> next workout prefilled 62.5', async ({
    browser,
  }) => {
    let userId = '';
    try {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      userId = await onboardWithParq(page);
      const admin = adminClient();
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const today = localToday(tz);
      const program = await admin
        .from('training_programs')
        .insert({
          user_id: userId,
          template_id: 'upper_lower_4',
          start_date: addDays(today, -3),
          active: true,
        })
        .select('id')
        .single();
      if (program.error) throw program.error;
      const programId: string = String(program.data.id);
      // A workout in progress with the bench at the top of the 8-12 range: 60 kg x 12, 12, 12, 12 (4-set slot).
      const open = await admin
        .from('workout_sessions')
        .insert({ user_id: userId, program_id: programId, date: today, day_key: 'upper_1' })
        .select('id')
        .single();
      if (open.error) throw open.error;
      const openId: string = String(open.data.id);
      const ins = await admin.from('workout_sets').insert(
        [1, 2, 3, 4].map((i) => ({
          user_id: userId,
          session_id: openId,
          exercise_id: 'barbell_bench_press',
          set_index: i,
          kg: 60,
          reps: 12,
        })),
      );
      if (ins.error) throw ins.error;

      await page.goto(`/training/workout/${openId}`);
      await page.getByRole('button', { name: 'Finish workout' }).click();
      await expect(page.getByRole('heading', { name: 'Workout done' })).toBeVisible();

      // Exactly one pending row; nothing is applied yet.
      // The row is saved right after the session finishes, so wait for it.
      const fetchRows = async () => {
        const res = await admin
          .from('training_suggestions')
          .select('kind, exercise_id, from_kg, to_kg, status')
          .eq('user_id', userId);
        if (res.error) throw res.error;
        return res.data;
      };
      await expect.poll(async () => (await fetchRows()).length).toBe(1);
      const rows = { data: await fetchRows() };
      expect(rows.data[0]).toMatchObject({
        kind: 'load_up',
        exercise_id: 'barbell_bench_press',
        status: 'pending',
      });
      expect(Number(rows.data[0]?.to_kg)).toBe(62.5);

      await page.goto('/training');
      await expect(page.getByText('Suggestions only. You decide.')).toBeVisible();
      await expect(page.getByText(/Suggestion: 62\.5 kg next time\./)).toBeVisible();
      await shot(page, { path: `${SHOTS}-home-360-light.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'dark' });
      await shot(page, { path: `${SHOTS}-home-360-dark.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'light' });
      await page.getByRole('button', { name: 'Accept' }).click();
      await expect(page.getByText('Suggestions only. You decide.')).toBeHidden();
      const after = await admin
        .from('training_suggestions')
        .select('status')
        .eq('user_id', userId)
        .single();
      if (after.error) throw after.error;
      expect(after.data.status).toBe('accepted');

      // Make Upper 1 the next workout again (last finished day = lower_2).
      const wrap = await admin.from('workout_sessions').insert({
        user_id: userId,
        program_id: programId,
        date: today,
        day_key: 'lower_2',
        finished_at: new Date(Date.now() + 60000).toISOString(),
      });
      if (wrap.error) throw wrap.error;
      await page.goto('/training');
      await page.getByRole('button', { name: 'Start Upper 1' }).click();
      await expect(page).toHaveURL(/\/training\/workout\/[0-9a-f-]+$/);
      const bench = page.getByRole('group', { name: 'Barbell bench press' });
      await expect(bench.getByLabel('kg, set 1')).toHaveValue('62.5');

      // Progress page: Epley for 60 x 12 is not counted (reps > 10); heaviest is 60 kg.
      await admin.from('measurements').insert([
        { user_id: userId, date: addDays(today, -10), waist_cm: 82 },
        { user_id: userId, date: today, waist_cm: 80.5 },
      ]);
      await page.goto('/training/progress');
      const card = page.getByRole('group', { name: 'Barbell bench press' });
      await expect(card.getByText(/Heaviest: 60 kg/)).toBeVisible();
      await expect(page.getByText('80.5 cm')).toBeVisible();
      await expect(page.getByText('(−1.5 cm since first entry)')).toBeVisible();
      await shot(page, { path: `${SHOTS}-progress-360-light.png`, fullPage: true });
      await page.emulateMedia({ colorScheme: 'dark' });
      await shot(page, { path: `${SHOTS}-progress-360-dark.png`, fullPage: true });
      await ctx.close();
    } finally {
      if (userId) await adminClient().auth.admin.deleteUser(userId);
    }
  });
});
