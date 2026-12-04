// Viewer safety gate for posted diets (T-67b). A posted diet has no single reader, so each viewer
// is checked against their OWN limits before they can copy it. Plain TypeScript only (shared by the
// web app and Deno). The SQL function copy_diet_to_plan re-checks the same rule on the server.
import { KCAL_FLOOR, MAX_DEFICIT_FRACTION, MAX_SURPLUS_KCAL } from './safety.ts';
import type { Sex } from './safety.ts';

export type PostedDietFit = 'ok' | 'below_floor' | 'over_deficit_cap' | 'over_surplus_cap';

export interface PostedDietViewer {
  /** Mifflin-St Jeor BMR (unrounded), see targets.ts bmr(). */
  bmr: number;
  /** TDEE in whole kcal, see targets.ts tdee(). */
  tdee: number;
  sex: Sex;
}

/**
 * fitness-science "Hard safety limits", applied per day of the diet for one viewer:
 *   kcal >= max(BMR, 1500 male / 1200 female)   -> else below_floor
 *   kcal >= TDEE x (1 - 0.25)  (deficit <= 25%)  -> else over_deficit_cap
 *   kcal <= TDEE + 500         (surplus <= +500) -> else over_surplus_cap
 * The worst failing day decides; priority below_floor > over_deficit_cap > over_surplus_cap.
 * Throws RangeError for an empty list or a non-finite / negative day, or an invalid viewer.
 */
export function postedDietFit(dayKcal: readonly number[], viewer: PostedDietViewer): PostedDietFit {
  if (dayKcal.length === 0) throw new RangeError('dayKcal must not be empty');
  if (dayKcal.some((k) => !Number.isFinite(k) || k < 0)) {
    throw new RangeError('dayKcal must be finite and not negative');
  }
  if (!Number.isFinite(viewer.bmr) || !Number.isFinite(viewer.tdee) || viewer.tdee <= 0) {
    throw new RangeError('viewer bmr and tdee must be finite, tdee positive');
  }
  const floor = Math.max(viewer.bmr, KCAL_FLOOR[viewer.sex]);
  const minByDeficit = viewer.tdee * (1 - MAX_DEFICIT_FRACTION);
  const maxBySurplus = viewer.tdee + MAX_SURPLUS_KCAL;
  if (dayKcal.some((k) => k < floor)) return 'below_floor';
  if (dayKcal.some((k) => k < minByDeficit)) return 'over_deficit_cap';
  if (dayKcal.some((k) => k > maxBySurplus)) return 'over_surplus_cap';
  return 'ok';
}

/** Copy for a non-ok result (fixed text from the T-67b card). */
export const POSTED_DIET_OUT_OF_RANGE =
  "This plan is outside your safe range, so you can't use it.";
export const POSTED_DIET_NO_TARGETS = 'Set your targets first.';
