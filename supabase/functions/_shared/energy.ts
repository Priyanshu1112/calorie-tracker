// Energy consistency check shared by custom foods and Open Food Facts imports.

export const ENERGY_WARN = 0.2;
export const ENERGY_ERROR = 0.35;

/**
 * Same energy rule as scripts/validate-foods.ts (T-16): calc = 4 x protein + 4 x carbs + 9 x fat
 * (Atwater factors). A gap above 35 % of the entered kcal is an error; above 20 % only a warning.
 */
export function energyGap(kcal: number, protein: number, fat: number, carbs: number): number {
  const calc = 4 * protein + 4 * carbs + 9 * fat;
  return kcal > 0 ? Math.abs(kcal - calc) / kcal : calc > 0 ? 1 : 0;
}
