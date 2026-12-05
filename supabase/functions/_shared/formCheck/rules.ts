// T-62d: per-exercise form check rules (data only). Copied from fitness-science skill
// "Form check (T-62)" (confirmed by Author 2026-12-04): tier A = 7, B = 41, C = 15.
// Counting thresholds for tier B are engineering values for counting only, not form standards; they are never shown as advice.
// Cue sources (tier A only):
// - [IPF] IPF Technical Rules 2024, squat: top surface of the legs at the hip joint lower than the top of the knees
//   → 2D proxy: hip landmark strictly below knee landmark.
// - [ACSM] ACSM's Guidelines for Exercise Testing and Prescription, push-up test: body kept straight, lower until elbows ~90°.
// Tier-A drive top/bottom values are also counting thresholds (hysteresis), not form standards.
// Angles: knee = hip–knee–ankle; elbow = shoulder–elbow–wrist; hip = shoulder–hip–knee;
// line = shoulder–hip–ankle; shoulder = hip–shoulder–elbow.
import type { AngleSpec, CueSpec, DriveSpec, Rule, Tier, View } from './types.ts';

export const COUNTING_NOTE = 'counting threshold, not a form standard';
const IPF = 'IPF Technical Rules 2024, squat';
const ACSM = "ACSM's Guidelines for Exercise Testing and Prescription, push-up test";

const KNEE: AngleSpec = { a: 'hip', b: 'knee', c: 'ankle' };
const ELBOW: AngleSpec = { a: 'shoulder', b: 'elbow', c: 'wrist' };
const HIP: AngleSpec = { a: 'shoulder', b: 'hip', c: 'knee' };
const LINE: AngleSpec = { a: 'shoulder', b: 'hip', c: 'ankle' };
const KNEE_LINE: AngleSpec = { a: 'shoulder', b: 'hip', c: 'knee' };
const SHOULDER: AngleSpec = { a: 'hip', b: 'shoulder', c: 'elbow' };

function reps(
  tier: 'A' | 'B',
  view: View,
  drive: DriveSpec | null,
  top: number,
  bottom: number,
  cues: CueSpec[] = [],
  bilateral: Rule['bilateral'] = 'one_side',
): Rule {
  return { tier, view, mode: 'reps', drive, top, bottom, bilateral, cues, countingNote: COUNTING_NOTE };
}

function hold(view: View, top: number): Rule {
  return { tier: 'B', view, mode: 'hold', drive: LINE, top, bottom: null, bilateral: 'one_side', cues: [], countingNote: COUNTING_NOTE };
}

const NOT_OFFERED: Rule = {
  tier: 'C',
  view: null,
  mode: null,
  drive: null,
  top: null,
  bottom: null,
  bilateral: 'one_side',
  cues: [],
  countingNote: COUNTING_NOTE,
};

// [IPF] depth cues. value 1 = hip strictly below knee at some point; value 0 = never was.
const SQUAT_CUES: CueSpec[] = [
  { id: 'depth_parallel', kind: 'hip_below_knee', value: 1, source: IPF },
  { id: 'depth_above_parallel', kind: 'hip_below_knee', value: 0, source: IPF },
];

// [ACSM] push-up test: elbows ~90° at the bottom, body kept straight (line < 160° = not straight).
// partial_range is emitted by the engine only on uncounted reps (160 → >90 → 160).
function pushUpCues(line: AngleSpec): CueSpec[] {
  return [
    { id: 'full_range', kind: 'min_angle_le', angle: ELBOW, value: 90, source: ACSM },
    { id: 'partial_range', kind: 'min_angle_gt', angle: ELBOW, value: 90, source: ACSM },
    { id: 'body_line', kind: 'min_line_lt', angle: line, value: 160, source: ACSM },
  ];
}

const squat = (): Rule => reps('A', 'side', KNEE, 160, 120, SQUAT_CUES);
const pushUp = (line: AngleSpec): Rule => reps('A', 'side', ELBOW, 160, 90, pushUpCues(line));
const press = (): Rule => reps('B', 'side', ELBOW, 150, 100);
const curl = (): Rule => reps('B', 'side', ELBOW, 150, 70);
const hinge = (): Rule => reps('B', 'side', HIP, 160, 120);
// "Front knee": the more flexed knee of the visible sides (both_min); the engine no longer just takes the more visible side.
const lunge = (): Rule => reps('B', 'side', KNEE, 160, 120, [], 'both_min');
const pull = (): Rule => reps('B', 'front', ELBOW, 150, 100, [], 'both_mean');

export const FORM_RULES: Readonly<Record<string, Rule>> = {
  // Tier A (7)
  barbell_back_squat: squat(),
  front_squat: squat(),
  goblet_squat: squat(),
  bodyweight_squat: squat(),
  push_up: pushUp(LINE),
  decline_push_up: pushUp(LINE),
  knee_push_up: pushUp(KNEE_LINE),

  // Tier B (41): count / hold only, no cues
  barbell_bench_press: press(),
  close_grip_bench_press: press(),
  dumbbell_bench_press: press(),
  incline_dumbbell_press: press(),
  band_chest_press: press(),
  overhead_press: press(),
  dumbbell_shoulder_press: press(),
  band_shoulder_press: press(),
  pike_push_up: press(),
  barbell_row: press(), // top = arm straight
  dumbbell_row: press(),
  band_row: press(),
  inverted_row: press(),
  seated_cable_row: press(),
  lat_pulldown: pull(),
  chin_up: pull(),
  assisted_pull_up: pull(),
  barbell_curl: curl(),
  dumbbell_curl: curl(),
  hammer_curl: curl(),
  cable_curl: curl(),
  band_curl: curl(),
  triceps_pushdown: press(),
  band_triceps_pushdown: press(),
  overhead_triceps_extension: press(),
  face_pull: press(),
  // Skill: wrist distance / shoulder width 1.8 / 1.2 (ratio drive, counting threshold only).
  band_pull_apart: reps('B', 'front', { kind: 'ratio', num: 'wrist', den: 'shoulder' }, 1.8, 1.2, [], 'both_mean'),
  // Shoulder abduction 70 / 30; top = arms up.
  dumbbell_lateral_raise: reps('B', 'front', SHOULDER, 70, 30, [], 'both_mean'),
  conventional_deadlift: hinge(),
  romanian_deadlift: hinge(),
  dumbbell_romanian_deadlift: hinge(),
  single_leg_rdl: hinge(),
  hip_thrust: reps('B', 'side', HIP, 160, 130),
  glute_bridge: reps('B', 'side', HIP, 160, 130),
  hanging_knee_raise: reps('B', 'side', HIP, 160, 110),
  reverse_lunge: lunge(),
  bulgarian_split_squat: lunge(),
  dumbbell_step_up: lunge(),
  leg_extension: reps('B', 'side', KNEE, 150, 110), // top = knee straight
  plank: hold('side', 160), // hold timer only, no body-line cue (Author 2026-12-04)
  side_plank: hold('front', 160),

  // Tier C (15): not offered
  leg_press: NOT_OFFERED,
  leg_curl: NOT_OFFERED,
  chest_press_machine: NOT_OFFERED,
  machine_shoulder_press: NOT_OFFERED,
  pec_deck: NOT_OFFERED,
  cable_fly: NOT_OFFERED,
  dumbbell_fly: NOT_OFFERED,
  dumbbell_rear_delt_fly: NOT_OFFERED,
  cable_crunch: NOT_OFFERED,
  standing_calf_raise: NOT_OFFERED,
  seated_calf_raise: NOT_OFFERED,
  single_leg_calf_raise: NOT_OFFERED,
  dumbbell_walking_lunge: NOT_OFFERED,
  dead_bug: NOT_OFFERED,
  bird_dog: NOT_OFFERED,
};

/** Tier for an exercise id; unknown id → 'C' (not offered). */
export function formSupport(id: string): Tier {
  return Object.prototype.hasOwnProperty.call(FORM_RULES, id) ? (FORM_RULES[id]?.tier ?? 'C') : 'C';
}
