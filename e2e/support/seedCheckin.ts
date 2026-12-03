// TEST ONLY. Seeds a user with 21 days of data and (optionally) this week's adjustment row.
import { CONSENT_VERSION } from '../../src/legal/version';
import { addDays, localToday, weekStartMonday } from '../../src/lib/dates';
import { adminClient } from './supabaseAdmin';

export interface CheckinSeed {
  /** Adjustment reason to insert for this week; null = insert none (the function computes it). */
  reason: string | null;
  status?: 'pending' | 'no_change';
  oldKcal?: number;
  newKcal?: number;
  flags?: string[];
  hiddenTarget?: boolean;
  /** Seed 21 days of weigh-ins, quick-add logs and complete days (default true). */
  withData?: boolean;
  goal?: 'lose' | 'maintain' | 'gain';
}

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function seedCheckin(seed: CheckinSeed) {
  const admin = adminClient();
  const today = localToday(tz);
  const weekStart = weekStartMonday(today);
  const email = `checkin-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const userId = data.user.id;
  const must = (r: { error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
  };

  must(
    await admin.from('profiles').insert({
      user_id: userId,
      dob: '1998-01-01',
      sex: 'male',
      height_cm: 180,
      activity: 'moderate',
      goal: seed.goal ?? 'maintain',
      physique_goal: 'general',
      diet_type: 'veg',
      safety_flags: seed.flags ?? [],
      timezone: tz,
      consent_version: CONSENT_VERSION,
      consent_at: new Date().toISOString(),
    }),
  );
  must(
    await admin.from('targets').insert(
      seed.hiddenTarget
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
            kcal: seed.oldKcal ?? 2500,
            protein_g: 140,
            fat_g: 70,
            carbs_g: 300,
            source: 'manual',
          },
    ),
  );

  if (seed.withData !== false) {
    const days = Array.from({ length: 21 }, (_, i) => addDays(today, -(i + 1)));
    must(
      await admin
        .from('weights')
        .insert(days.map((date, i) => ({ user_id: userId, date, kg: 70 + (i % 2) * 0.1 }))),
    );
    must(
      await admin.from('food_logs').insert(
        days.map((date) => ({
          user_id: userId,
          date,
          meal: 'lunch',
          quick_kcal: seed.oldKcal ?? 2500,
          name_snapshot: 'Quick add',
          qty: 1,
          unit: 'serving',
          grams: 0,
          kcal: seed.oldKcal ?? 2500,
          protein_g: 0,
          fat_g: 0,
          carbs_g: 0,
          unverified: true,
        })),
      ),
    );
    must(
      await admin
        .from('day_status')
        .insert(days.map((date) => ({ user_id: userId, date, complete: true }))),
    );
  }

  if (seed.reason !== null) {
    const pending = seed.status === 'pending';
    must(
      await admin.from('adjustments').insert({
        user_id: userId,
        week_start: weekStart,
        reason: seed.reason,
        status: seed.status ?? 'no_change',
        old_kcal: seed.reason === 'SAFETY' ? null : (seed.oldKcal ?? 2500),
        new_kcal: pending ? (seed.newKcal ?? null) : null,
        inputs: pending
          ? {
              completeDays: 6,
              weeklyChange: 0.1,
              avgIntake: seed.oldKcal ?? 2500,
              newMacros: { protein_g: 150, fat_g: 75, carbs_g: 330 },
            }
          : { completeDays: 6 },
      }),
    );
  }
  return { admin, userId, email };
}
