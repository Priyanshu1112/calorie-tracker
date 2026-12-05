// T-62a: form check engine types. Rule DATA (per exercise) lives in T-62d; the engine knows no exercise names.
// Source: fitness-science skill "Form check (T-62)" (tiers A/B/C, counting thresholds, cue sources).

export interface Pt {
  x: number;
  y: number;
  visibility?: number;
}
export type Joint = 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle';
export type Side = 'left' | 'right';
export type View = 'side' | 'front';
export type Tier = 'A' | 'B' | 'C';

/** Angle measured at joint `b`. */
export interface AngleSpec {
  a: Joint;
  b: Joint;
  c: Joint;
}

/**
 * Tier A only. Evaluated over the extreme seen while away from the top:
 * - min_angle_le: fires when min angle <= value
 * - min_angle_gt: fires when min angle > value
 * - hip_below_knee: value 1 (or omitted) fires when hip y > knee y (strictly below) at some point; value 0 fires when it never was
 * - min_line_lt: fires when min line angle < value
 */
export interface CueSpec {
  id: string;
  kind: 'min_angle_le' | 'min_angle_gt' | 'hip_below_knee' | 'min_line_lt';
  angle?: AngleSpec;
  value?: number;
  source: string;
}

/**
 * Ratio drive (T-62d, band_pull_apart): distance between the left and right `num` landmarks
 * divided by the distance between the left and right `den` landmarks. Needs both sides visible.
 */
export interface RatioSpec {
  kind: 'ratio';
  num: Joint;
  den: Joint;
}

export type DriveSpec = AngleSpec | RatioSpec;

export interface Rule {
  tier: Tier;
  view: View | null;
  mode: 'reps' | 'hold' | null;
  /** Angle whose travel counts reps (reps) or that is held (hold). */
  drive: DriveSpec | null;
  /** Hysteresis thresholds (degrees, or a plain number for a ratio drive); top > bottom. */
  top: number | null;
  bottom: number | null;
  /**
   * one_side: the more visible side. both_mean: front view, mean of both sides.
   * both_min: smallest drive angle of the visible sides (lunge/step-up "front knee" = the more flexed knee).
   */
  bilateral: 'one_side' | 'both_mean' | 'both_min';
  cues: CueSpec[];
  /** "counting threshold, not a form standard" */
  countingNote: string;
}

export interface RepResult {
  reps: number;
  counted: boolean;
  /** Cue ids fired for that rep. */
  cues: string[];
}

export interface FcState {
  phase: 'top' | 'bottom' | 'unknown';
  reps: number;
  holdMs: number;
  lastRep: RepResult | null;
  track: Record<string, number>;
}
