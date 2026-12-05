// T-62a: pure, data-driven form check engine (one frame at a time).
// Source: fitness-science skill "Form check (T-62)": tiers A (count + cues with a published source),
// B (count / hold only, never cues), C (not offered). top/bottom are hysteresis counting thresholds,
// not form standards. Cue sources: [IPF] Technical Rules (squat depth), [ACSM] push-up test.
// Landmark indices: MediaPipe Pose (33-point) model.
import type { AngleSpec, CueSpec, DriveSpec, FcState, Joint, Pt, RepResult, Rule, Side } from './types.ts';

export type { AngleSpec, CueSpec, DriveSpec, FcState, Joint, Pt, RepResult, Rule, Side, Tier, View, RatioSpec } from './types.ts';

export const LANDMARK_INDEX: Record<Side, Record<Joint, number>> = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
};

const MIN_VISIBILITY = 0.5;
const TRACK_ACTIVE = '__active';
const PARTIAL = 'partial_range';

/** Angle at b in degrees, 0–180. A zero-length arm gives 0, never NaN. */
export function angleDeg(a: Pt, b: Pt, c: Pt): number {
  const ux = a.x - b.x;
  const uy = a.y - b.y;
  const vx = c.x - b.x;
  const vy = c.y - b.y;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu === 0 || lv === 0 || !Number.isFinite(lu) || !Number.isFinite(lv)) return 0;
  const cos = Math.min(1, Math.max(-1, (ux * vx + uy * vy) / (lu * lv)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function sideVisibility(lm: Pt[], side: Side, joints: Joint[]): number {
  if (joints.length === 0) return 0;
  let sum = 0;
  for (const j of joints) {
    const p = lm[LANDMARK_INDEX[side][j]];
    sum += p === undefined ? 0 : (p.visibility ?? 1);
  }
  return sum / joints.length;
}

/** Side whose needed joints have mean visibility >= 0.5; the higher side wins (tie → left). */
export function visibleSide(lm: Pt[], joints: Joint[]): Side | null {
  const l = sideVisibility(lm, 'left', joints);
  const r = sideVisibility(lm, 'right', joints);
  if (l < MIN_VISIBILITY && r < MIN_VISIBILITY) return null;
  return l >= r ? 'left' : 'right';
}

function pt(lm: Pt[], side: Side, j: Joint): Pt {
  return lm[LANDMARK_INDEX[side][j]] ?? { x: 0, y: 0 };
}

function mean(sides: Side[], f: (s: Side) => number): number {
  return sides.reduce((acc, s) => acc + f(s), 0) / sides.length;
}

function specAngle(lm: Pt[], sides: Side[], spec: AngleSpec): number {
  return mean(sides, (s) => angleDeg(pt(lm, s, spec.a), pt(lm, s, spec.b), pt(lm, s, spec.c)));
}

function isRatio(d: DriveSpec): d is Extract<DriveSpec, { kind: 'ratio' }> {
  return 'kind' in d;
}

function dist(p: Pt, q: Pt): number {
  return Math.hypot(p.x - q.x, p.y - q.y);
}

/** Drive value: an angle (mean, or min for both_min), or a left–right distance ratio (0 if the denominator is 0). */
function driveValue(rule: Rule, drive: DriveSpec, lm: Pt[], sides: Side[]): number {
  if (isRatio(drive)) {
    const den = dist(pt(lm, 'left', drive.den), pt(lm, 'right', drive.den));
    return den === 0 ? 0 : dist(pt(lm, 'left', drive.num), pt(lm, 'right', drive.num)) / den;
  }
  if (rule.bilateral === 'both_min') {
    return Math.min(...sides.map((s) => angleDeg(pt(lm, s, drive.a), pt(lm, s, drive.b), pt(lm, s, drive.c))));
  }
  return specAngle(lm, sides, drive);
}

function neededJoints(rule: Rule): Joint[] {
  const set = new Set<Joint>();
  const add = (spec: DriveSpec | null | undefined): void => {
    if (!spec) return;
    if (isRatio(spec)) [spec.num, spec.den].forEach((j) => set.add(j));
    else [spec.a, spec.b, spec.c].forEach((j) => set.add(j));
  };
  add(rule.drive);
  for (const c of rule.cues) {
    add(c.angle);
    if (c.kind === 'hip_below_knee') {
      set.add('hip');
      set.add('knee');
    }
  }
  return [...set];
}

function usableSides(rule: Rule, lm: Pt[]): Side[] {
  const joints = neededJoints(rule);
  if (rule.bilateral !== 'one_side' || (rule.drive !== null && isRatio(rule.drive))) {
    const vis = (['left', 'right'] as const).filter((s) => sideVisibility(lm, s, joints) >= MIN_VISIBILITY);
    // A ratio drive spans both sides, so it needs both visible.
    return rule.drive !== null && isRatio(rule.drive) && vis.length < 2 ? [] : vis;
  }
  const s = visibleSide(lm, joints);
  return s === null ? [] : [s];
}

/** Per-frame value a cue tracks: an angle, or hip.y − knee.y for hip_below_knee. */
function cueMeasure(cue: CueSpec, lm: Pt[], sides: Side[]): number | undefined {
  if (cue.kind === 'hip_below_knee') return mean(sides, (s) => pt(lm, s, 'hip').y - pt(lm, s, 'knee').y);
  return cue.angle ? specAngle(lm, sides, cue.angle) : undefined;
}

function trackCues(rule: Rule, track: Record<string, number>, lm: Pt[], sides: Side[]): Record<string, number> {
  const next = { ...track };
  for (const cue of rule.cues) {
    const m = cueMeasure(cue, lm, sides);
    if (m === undefined) continue;
    const prev = next[cue.id];
    if (cue.kind === 'hip_below_knee') next[cue.id] = prev === undefined ? m : Math.max(prev, m);
    else next[cue.id] = prev === undefined ? m : Math.min(prev, m);
  }
  return next;
}

function cueFires(cue: CueSpec, extreme: number | undefined): boolean {
  if (extreme === undefined) return false;
  switch (cue.kind) {
    case 'min_angle_le':
      return cue.value !== undefined && extreme <= cue.value;
    case 'min_angle_gt':
      return cue.value !== undefined && extreme > cue.value;
    case 'min_line_lt':
      return cue.value !== undefined && extreme < cue.value;
    case 'hip_below_knee':
      return extreme > 0 === (cue.value !== 0); // strictly below (IPF: hip crease lower than top of knee)
  }
}

export function initialState(): FcState {
  return { phase: 'unknown', reps: 0, holdMs: 0, lastRep: null, track: {} };
}

/** Pure reducer: one frame of landmarks → next state. Tier C / no visible side → state unchanged. */
export function step(rule: Rule, s: FcState, lm: Pt[], dtMs: number): FcState {
  if (rule.tier === 'C' || rule.mode === null || rule.drive === null || rule.top === null) return s;
  const sides = usableSides(rule, lm);
  if (sides.length === 0) return s;
  const angle = driveValue(rule, rule.drive, lm, sides);
  const cuesOn = rule.tier === 'A';

  if (rule.mode === 'hold') {
    if (angle < rule.top) return { ...s, phase: 'bottom' };
    const fired = cuesOn
      ? rule.cues.filter((c) => c.kind === 'min_line_lt' && cueFires(c, cueMeasure(c, lm, sides))).map((c) => c.id)
      : [];
    return {
      ...s,
      phase: 'top',
      holdMs: s.holdMs + dtMs,
      lastRep: fired.length > 0 ? { reps: s.reps, counted: false, cues: fired } : s.lastRep,
    };
  }

  if (rule.bottom === null) return s;
  const active = s.track[TRACK_ACTIVE] === 1;

  if (angle >= rule.top) {
    let rep: RepResult | null = s.lastRep;
    let reps = s.reps;
    if (s.phase === 'bottom') {
      reps += 1;
      const cues = cuesOn
        ? rule.cues.filter((c) => c.id !== PARTIAL && cueFires(c, s.track[c.id])).map((c) => c.id)
        : [];
      rep = { reps, counted: true, cues };
    } else if (active) {
      const cues = cuesOn && rule.cues.some((c) => c.id === PARTIAL) ? [PARTIAL] : [];
      rep = { reps, counted: false, cues };
    }
    return { ...s, phase: 'top', reps, lastRep: rep, track: {} };
  }

  let phase: FcState['phase'] = s.phase;
  if (angle <= rule.bottom) phase = 'bottom';
  else if (s.phase === 'top') phase = 'unknown';
  // Track extremes once the movement has left the top (or started at the bottom).
  const tracking = s.phase === 'top' || active || phase === 'bottom';
  if (!tracking) return { ...s, phase };
  return { ...s, phase, track: { ...trackCues(rule, s.track, lm, sides), [TRACK_ACTIVE]: 1 } };
}
