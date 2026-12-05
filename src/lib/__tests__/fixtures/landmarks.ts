// T-62a: synthetic MediaPipe Pose landmark frames built from target joint angles (no real people's data).
import { LANDMARK_INDEX, type Joint, type Pt, type Side } from '../../formCheck';

const toRad = (d: number): number => (d * Math.PI) / 180;

/** Point at distance len from origin, direction dirDeg (0 = +x, 90 = +y / down in image coords). */
export function polar(o: Pt, dirDeg: number, len: number): Pt {
  return { x: o.x + len * Math.cos(toRad(dirDeg)), y: o.y + len * Math.sin(toRad(dirDeg)) };
}

/** 33 landmarks, all at (0,0) with the given visibility. */
export function blank(visibility = 1): Pt[] {
  return Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility }));
}

export function setJoints(lm: Pt[], side: Side, joints: Partial<Record<Joint, Pt>>, visibility = 1): Pt[] {
  const out = lm.map((p) => ({ ...p }));
  for (const [j, p] of Object.entries(joints) as [Joint, Pt][]) {
    out[LANDMARK_INDEX[side][j]] = { ...p, visibility };
  }
  return out;
}

/**
 * Leg with knee angle `kneeDeg` (hip–knee–ankle), thigh and shank length 0.2, knee at (0.5, 0.6).
 * If `hipY` is given the thigh is tilted so hip.y equals it (y grows downward, like MediaPipe).
 */
export function legFrame(kneeDeg: number, hipY?: number, side: Side = 'left', vis = 1): Pt[] {
  const knee = { x: 0.5, y: 0.6 };
  const thighDir = hipY === undefined ? 90 - kneeDeg : (Math.asin((hipY - knee.y) / 0.2) * 180) / Math.PI;
  const hip = polar(knee, thighDir, 0.2);
  const ankle = polar(knee, thighDir + kneeDeg, 0.2);
  const shoulder = polar(hip, -90, 0.3);
  return setJoints(blank(0.1), side, { shoulder, hip, knee, ankle }, vis);
}

/**
 * Push-up: elbow angle `elbowDeg` (shoulder–elbow–wrist) and body line angle `lineDeg`
 * (shoulder–hip–ankle) for the given side.
 */
export function pushUpFrame(elbowDeg: number, lineDeg = 180, side: Side = 'left', vis = 1): Pt[] {
  const shoulder = { x: 0.3, y: 0.5 };
  const elbow = polar(shoulder, 90, 0.12);
  const wrist = polar(elbow, 90 + 180 - elbowDeg, 0.12);
  const hip = polar(shoulder, 0, 0.3);
  // Shoulder lies at 180° from the hip, so the ankle at (180 − lineDeg)° makes the line angle exact.
  const ankle = polar(hip, 180 - lineDeg, 0.3);
  return setJoints(blank(0.1), side, { shoulder, elbow, wrist, hip, ankle }, vis);
}

/** Same arm angle on both sides (front view), with separate angles per side. */
export function armsFrame(leftDeg: number, rightDeg: number): Pt[] {
  let lm = blank(0.1);
  for (const [side, deg, x] of [
    ['left', leftDeg, 0.6],
    ['right', rightDeg, 0.4],
  ] as const) {
    const shoulder = { x, y: 0.3 };
    const elbow = polar(shoulder, 90, 0.15);
    const wrist = polar(elbow, 90 + 180 - deg, 0.15);
    lm = setJoints(lm, side, { shoulder, elbow, wrist });
  }
  return lm;
}
