// Anime mode pure logic (cosmetic only). No Deno/browser APIs.
// Safety limits come from the fitness-science skill: loss-rate cap
// min(1% bodyweight, 1 kg)/week; gain target 0.25-0.5 kg/week.
// Nothing here rewards eating less: no input carries deficit size.

export type PhysiqueGoal =
  | 'v_taper'
  | 'aesthetic'
  | 'mass'
  | 'strength'
  | 'lean'
  | 'athletic'
  | 'general';
export type Goal = 'gain' | 'lose' | 'maintain';
export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type BodyParams = { shoulder: number; chest: number; arm: number; waist: number; fat: number };
export type MeasureDelta = {
  waist: number | null;
  chest: number | null;
  arm: number | null;
  shoulder: number | null;
};
export interface BodyStepInput {
  prev: BodyParams;
  physique: PhysiqueGoal;
  goal: Goal;
  flagged: boolean;
  weightKg: number;
  weeklyChangeKg: number | null;
  measure: MeasureDelta;
  alreadySteppedThisWeek: boolean;
}

const P = (shoulder: number, chest: number, arm: number, waist: number, fat: number): BodyParams => ({
  shoulder,
  chest,
  arm,
  waist,
  fat,
});

export const BODY_TARGETS: Record<PhysiqueGoal, BodyParams> = {
  v_taper: P(3, 2, 2, -2, -2),
  aesthetic: P(2, 2, 3, -1, -2),
  mass: P(3, 3, 3, 1, 1),
  strength: P(2, 3, 2, 1, 0),
  lean: P(1, 1, 1, -3, -3),
  athletic: P(2, 2, 2, -1, -1),
  general: P(1, 1, 1, -1, -1),
};

// limits: fitness-science (loss cap min(1% bw, 1 kg)/wk; gain 0.25–0.5 kg/wk)
export function onSafeTrack(goal: Goal, weeklyChangeKg: number | null, weightKg: number): boolean {
  if (weeklyChangeKg === null) return false;
  if (goal === 'lose') {
    const cap = Math.min(0.01 * weightKg, 1);
    return weeklyChangeKg >= -cap && weeklyChangeKg <= -0.1;
  }
  if (goal === 'gain') return weeklyChangeKg >= 0.1 && weeklyChangeKg <= 0.5;
  return Math.abs(weeklyChangeKg) <= 0.25;
}

const STEP_ORDER = ['fat', 'waist', 'shoulder', 'chest', 'arm'] as const;

export function nextBody(input: BodyStepInput): { body: BodyParams; stepped: boolean } {
  const { prev, flagged, alreadySteppedThisWeek, measure } = input;
  const unchanged = { body: prev, stepped: false };
  if (flagged || alreadySteppedThisWeek || !onSafeTrack(input.goal, input.weeklyChangeKg, input.weightKg)) {
    return unchanged;
  }
  const target = BODY_TARGETS[input.physique];
  for (const p of STEP_ORDER) {
    if (prev[p] === target[p]) continue;
    const direction = Math.sign(target[p] - prev[p]);
    const m = p === 'fat' ? null : measure[p];
    if (m !== null && ((direction < 0 && m > 1) || (direction > 0 && m < -1))) continue;
    return { body: { ...prev, [p]: prev[p] + direction }, stepped: true };
  }
  return unchanged;
}

export function rankFor(input: {
  completeDaysLast28: number;
  safeWeeksLast4: number;
  flagged: boolean;
}): Rank | null {
  if (input.flagged) return null;
  const days = Math.min(28, Math.max(0, input.completeDaysLast28));
  const weeks = Math.min(4, Math.max(0, input.safeWeeksLast4));
  const score = days + 7 * weeks;
  if (score < 14) return 'E';
  if (score < 24) return 'D';
  if (score < 34) return 'C';
  if (score < 44) return 'B';
  if (score < 52) return 'A';
  return 'S';
}

export function auraLevel(completeFlags: boolean[]): 0 | 1 | 2 | 3 | 4 {
  let s = 0;
  for (const c of completeFlags) s = c ? s + 1 : Math.floor(s / 2);
  if (s === 0) return 0;
  if (s <= 2) return 1;
  if (s <= 6) return 2;
  if (s <= 13) return 3;
  return 4;
}

export function proteinPowerUp(proteinG: number, targetG: number | null, flagged: boolean): boolean {
  if (flagged || targetG === null) return false;
  return proteinG >= targetG;
}

// Far under target is NOT a hit.
export function targetHit(kcal: number, targetKcal: number | null, flagged: boolean): boolean {
  if (flagged || targetKcal === null) return false;
  return Math.abs(kcal - targetKcal) <= 0.1 * targetKcal;
}

const RANK_ORDER: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
const OUTFITS: string[] = ['tee', 'hoodie', 'gi', 'jacket', 'armor', 'cape'];
const rankIdx = (r: Rank | null): number => (r === null ? 0 : RANK_ORDER.indexOf(r));

export function unlockedOutfits(rank: Rank | null): string[] {
  return OUTFITS.slice(0, rankIdx(rank) + 1);
}

export function unlockedAuras(rank: Rank | null): string[] {
  const i = rankIdx(rank);
  const out = ['goal'];
  if (i >= 2) out.push('blue', 'green');
  if (i >= 4) out.push('gold', 'red');
  if (i >= 5) out.push('violet');
  return out;
}
