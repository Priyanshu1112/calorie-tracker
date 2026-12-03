// Path builders for the parametric avatar. All numbers are cosmetic, not a body measurement.
import type { BodyParams } from '../../lib/anime';

export type FaceShape = 'oval' | 'round' | 'square' | 'long' | 'heart';
export type HairLength = 'bald' | 'buzz' | 'short' | 'medium' | 'long';
export type Pose = 'stand' | 'flex' | 'rest';
export type Side = 'l' | 'r';

export const CX = 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

// Body params -> geometry (cosmetic, not a body measurement). Linear, rounded to 0.1.
export const shoulderHalfWidth = (shoulder: number) => r1(38 + 4 * shoulder);
export const chestWidth = (chest: number) => r1(30 + 3 * chest);
export const armWidth = (arm: number) => r1(11 + 1.5 * arm);
export const waistHalfWidth = (waist: number) => r1(28 + 3 * waist);
export const torsoRoundness = (fat: number) => r1(Math.max(0, 6 + 2 * fat));
export const bellyOffset = (fat: number) => r1(Math.max(0, fat) * 2);

export interface Geometry {
  sw: number;
  cw: number;
  aw: number;
  ww: number;
  round: number;
  belly: number;
}

// Review deviation: the per-step formulas above are the card's, but across the 7 physique targets
// (shoulder/chest/arm 1..3) they differ by only a few px, so the drawing exaggerates the muscle
// params by this factor (cosmetic) to keep the bodies visibly distinct.
export const MUSCLE_EXAGGERATION = 2;

export function geometry(raw: BodyParams): Geometry {
  const b = {
    ...raw,
    shoulder: raw.shoulder * MUSCLE_EXAGGERATION,
    chest: raw.chest * MUSCLE_EXAGGERATION,
    arm: raw.arm * MUSCLE_EXAGGERATION,
  };
  const sw = shoulderHalfWidth(b.shoulder);
  return {
    sw,
    // The chest never pokes out past the shoulder line.
    cw: r1(Math.min(chestWidth(b.chest), sw + 2)),
    aw: armWidth(b.arm),
    ww: waistHalfWidth(b.waist),
    round: torsoRoundness(b.fat),
    belly: bellyOffset(b.fat),
  };
}

const P = (x: number, y: number) => `${r1(x)} ${r1(y)}`;

export const TORSO_TOP = 112;
export const TORSO_BOTTOM = 206;

// Torso: neck base, sloped shoulders, V-taper to waist, belly bulge, rounded hem.
export function torsoPath(g: Geometry, grow = 0): string {
  const sw = g.sw + grow;
  const cw = g.cw + grow;
  const wx = g.ww + g.belly + grow;
  const bottom = TORSO_BOTTOM + grow;
  const r = Math.min(g.round + 3, wx);
  const ctrlY = 172;
  return [
    `M${P(CX - 9, TORSO_TOP - grow)}`,
    `Q${P(CX - sw + 8, TORSO_TOP + 2 - grow)} ${P(CX - sw, 130)}`,
    `L${P(CX - cw, 156)}`,
    `Q${P(CX - g.ww - g.belly * 0.4 - grow, ctrlY)} ${P(CX - wx, 186)}`,
    `L${P(CX - wx, bottom - r)}`,
    `Q${P(CX - wx, bottom)} ${P(CX - wx + r, bottom)}`,
    `L${P(CX + wx - r, bottom)}`,
    `Q${P(CX + wx, bottom)} ${P(CX + wx, bottom - r)}`,
    `L${P(CX + wx, 186)}`,
    `Q${P(CX + g.ww + g.belly * 0.4 + grow, ctrlY)} ${P(CX + cw, 156)}`,
    `L${P(CX + sw, 130)}`,
    `Q${P(CX + sw - 8, TORSO_TOP + 2 - grow)} ${P(CX + 9, TORSO_TOP - grow)}`,
    'Z',
  ].join(' ');
}

export interface Pt {
  x: number;
  y: number;
}
export interface ArmPoints {
  shoulder: Pt;
  elbow: Pt;
  hand: Pt;
}

// Arm joints per pose (mirrored for the left side). The hand is the fist centre.
export function armPoints(pose: Pose, g: Geometry, side: Side): ArmPoints {
  const s = side === 'l' ? -1 : 1;
  const sx = g.sw - g.aw / 2 + 1;
  const at = (dx: number, y: number): Pt => ({ x: r1(CX + s * dx), y });
  const shoulder = at(sx, 132);
  if (pose === 'flex') {
    return { shoulder, elbow: at(sx + 30, 140), hand: at(sx + 36, 102) };
  }
  if (pose === 'rest') {
    return { shoulder, elbow: at(sx + 2, 172), hand: at(sx - 4, 206) };
  }
  return { shoulder, elbow: at(sx + 6, 174), hand: at(sx + 10, 212) };
}

export function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: r1(a.x + (b.x - a.x) * t), y: r1(a.y + (b.y - a.y) * t) };
}

export const segment = (a: Pt, b: Pt) => `M${P(a.x, a.y)} L${P(b.x, b.y)}`;

export interface FaceMetrics {
  hw: number; // half width of the head
  top: number;
  chin: number;
}

const METRICS: Record<FaceShape, FaceMetrics> = {
  oval: { hw: 27, top: 29, chin: 96 },
  round: { hw: 31, top: 31, chin: 95 },
  square: { hw: 28, top: 30, chin: 96 },
  long: { hw: 25, top: 26, chin: 102 },
  heart: { hw: 29, top: 30, chin: 100 },
};
export const faceMetrics = (s: FaceShape): FaceMetrics => METRICS[s];

export function headPath(shape: FaceShape): string {
  switch (shape) {
    case 'round':
      return 'M100 31 C119 31 131 45 131 63 C131 82 118 95 100 95 C82 95 69 82 69 63 C69 45 81 31 100 31 Z';
    case 'square':
      return 'M82 30 H118 Q128 30 128 41 V74 Q128 96 108 96 H92 Q72 96 72 74 V41 Q72 30 82 30 Z';
    case 'long':
      return 'M100 26 C118 26 125 44 125 62 C125 86 114 102 100 102 C86 102 75 86 75 62 C75 44 82 26 100 26 Z';
    case 'heart':
      return 'M100 30 C124 30 129 46 129 60 C128 76 113 92 100 100 C87 92 72 76 71 60 C71 46 76 30 100 30 Z';
    default:
      return 'M100 29 C120 29 127 46 127 62 C127 82 115 96 100 96 C85 96 73 82 73 62 C73 46 80 29 100 29 Z';
  }
}

// Hair that sits in front of the head (cap + fringe). null for bald.
export function frontHairPath(len: HairLength, shape: FaceShape): string | null {
  if (len === 'bald') return null;
  const { hw, top } = faceMetrics(shape);
  const l = CX - hw;
  const r = CX + hw;
  if (len === 'buzz') {
    return [
      `M${P(l - 1, 60)} C${P(l - 3, 36)} ${P(l + 8, top - 3)} ${P(CX, top - 3)}`,
      `C${P(r - 8, top - 3)} ${P(r + 3, 36)} ${P(r + 1, 60)}`,
      `L${P(r - 2, 52)} Q${P(CX, 38)} ${P(l + 2, 52)} Z`,
    ].join(' ');
  }
  const sideDrop = len === 'short' ? 62 : 74;
  return [
    `M${P(l - 3, sideDrop)} C${P(l - 6, 30)} ${P(l + 6, top - 9)} ${P(CX, top - 9)}`,
    `C${P(r - 6, top - 9)} ${P(r + 6, 30)} ${P(r + 3, sideDrop)}`,
    `L${P(r - 2, 54)} Q${P(r - 8, 40)} ${P(CX + 6, 38)}`,
    `Q${P(CX - 8, 38)} ${P(CX - 12, 48)} Q${P(CX - 20, 52)} ${P(l + 2, 52)} Z`,
  ].join(' ');
}

// Hair behind the head and shoulders (medium and long only).
export function backHairPath(len: HairLength, shape: FaceShape): string | null {
  if (len !== 'medium' && len !== 'long') return null;
  const { hw } = faceMetrics(shape);
  const l = CX - hw - 6;
  const r = CX + hw + 6;
  if (len === 'medium') {
    return `M${P(l, 48)} L${P(l - 1, 90)} Q${P(l, 100)} ${P(l + 10, 100)} L${P(r - 10, 100)} Q${P(r, 100)} ${P(r + 1, 90)} L${P(r, 48)} Z`;
  }
  return `M${P(l, 44)} C${P(l - 8, 90)} ${P(l - 6, 140)} ${P(l + 2, 158)} L${P(r - 2, 158)} C${P(r + 6, 140)} ${P(r + 8, 90)} ${P(r, 44)} Z`;
}
