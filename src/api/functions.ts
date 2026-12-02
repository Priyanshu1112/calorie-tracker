import { supabase } from './client';
import type { Adjustment } from './adjustments';
import type { Target } from './targets';

// Computes and stores a new target (optionally a manual kcal override, which is still safety-limited).
export async function computeTarget(overrideKcal?: number) {
  return supabase.functions.invoke<{ target: Target; clampedBy: string[] }>('targets', {
    body: overrideKcal === undefined ? {} : { overrideKcal },
  });
}

// Runs this week's adaptive check-in; returns the stored adjustment (same row if already run this week).
export async function runWeeklyAdjust() {
  return supabase.functions.invoke<Adjustment>('weekly-adjust', { body: {} });
}
