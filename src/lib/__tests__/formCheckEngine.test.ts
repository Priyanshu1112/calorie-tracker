import { describe, expect, it } from 'vitest';
import { angleDeg, initialState, step, visibleSide, type FcState, type Pt, type Rule } from '../formCheck';
import { armsFrame, blank, legFrame, pushUpFrame, setJoints } from './fixtures/landmarks';

// Synthetic generic rules (real per-exercise data is T-62d). Thresholds from fitness-science "Form check (T-62)".
const squatLike: Rule = {
  tier: 'A',
  view: 'side',
  mode: 'reps',
  drive: { a: 'hip', b: 'knee', c: 'ankle' },
  top: 160,
  bottom: 120,
  bilateral: 'one_side',
  cues: [
    { id: 'depth_parallel', kind: 'hip_below_knee', value: 1, source: 'IPF' },
    { id: 'depth_above_parallel', kind: 'hip_below_knee', value: 0, source: 'IPF' },
  ],
  countingNote: 'counting threshold, not a form standard',
};

const pushUpLike: Rule = {
  tier: 'A',
  view: 'side',
  mode: 'reps',
  drive: { a: 'shoulder', b: 'elbow', c: 'wrist' },
  top: 160,
  bottom: 90,
  bilateral: 'one_side',
  cues: [
    { id: 'full_range', kind: 'min_angle_le', angle: { a: 'shoulder', b: 'elbow', c: 'wrist' }, value: 90, source: 'ACSM' },
    { id: 'partial_range', kind: 'min_angle_gt', angle: { a: 'shoulder', b: 'elbow', c: 'wrist' }, value: 90, source: 'ACSM' },
    { id: 'body_line', kind: 'min_line_lt', angle: { a: 'shoulder', b: 'hip', c: 'ankle' }, value: 160, source: 'ACSM' },
  ],
  countingNote: 'counting threshold, not a form standard',
};

const holdLike: Rule = {
  tier: 'A',
  view: 'side',
  mode: 'hold',
  drive: { a: 'shoulder', b: 'hip', c: 'ankle' },
  top: 170,
  bottom: null,
  bilateral: 'one_side',
  cues: [{ id: 'body_line', kind: 'min_line_lt', angle: { a: 'shoulder', b: 'hip', c: 'ankle' }, value: 160, source: 'synthetic' }],
  countingNote: 'counting threshold, not a form standard',
};

const frontArms: Rule = {
  tier: 'B',
  view: 'front',
  mode: 'reps',
  drive: { a: 'shoulder', b: 'elbow', c: 'wrist' },
  top: 150,
  bottom: 100,
  bilateral: 'both_mean',
  cues: [],
  countingNote: 'counting threshold, not a form standard',
};

const tierB = (r: Rule): Rule => ({ ...r, tier: 'B' });
const tierC = (r: Rule): Rule => ({ ...r, tier: 'C' });

function run(rule: Rule, frames: Pt[][], dt = 33): { s: FcState; reps: { counted: boolean; cues: string[] }[] } {
  let s = initialState();
  const reps: { counted: boolean; cues: string[] }[] = [];
  for (const f of frames) {
    const prev = s.lastRep;
    s = step(rule, s, f, dt);
    if (s.lastRep !== prev && s.lastRep !== null) reps.push({ counted: s.lastRep.counted, cues: s.lastRep.cues });
  }
  return { s, reps };
}

describe('angleDeg', () => {
  it('right angle is 90', () => {
    expect(angleDeg({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90, 6);
  });
  it('straight line is 180', () => {
    expect(angleDeg({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeCloseTo(180, 6);
  });
  it('degenerate (zero-length arm) is 0, never NaN', () => {
    const r = angleDeg({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 1 });
    expect(r).toBe(0);
    expect(Number.isNaN(r)).toBe(false);
  });
  it('fixture builder produces the requested angle', () => {
    const lm = pushUpFrame(85, 150);
    expect(angleDeg(lm[11]!, lm[13]!, lm[15]!)).toBeCloseTo(85, 6);
    expect(angleDeg(lm[11]!, lm[23]!, lm[27]!)).toBeCloseTo(150, 6);
  });
});

describe('visibleSide', () => {
  it('0.9 vs 0.3 → left', () => {
    let lm = setJoints(blank(), 'left', { hip: { x: 0, y: 0 }, knee: { x: 0, y: 1 }, ankle: { x: 0, y: 2 } }, 0.9);
    lm = setJoints(lm, 'right', { hip: { x: 0, y: 0 }, knee: { x: 0, y: 1 }, ankle: { x: 0, y: 2 } }, 0.3);
    expect(visibleSide(lm, ['hip', 'knee', 'ankle'])).toBe('left');
  });
  it('all 0.2 → null', () => {
    expect(visibleSide(blank(0.2), ['hip', 'knee', 'ankle'])).toBeNull();
  });
  it('only the needed joints are counted', () => {
    // Right legs visible, right arm invisible; left everything 0.4.
    let lm = blank(0.4);
    lm = setJoints(lm, 'right', { hip: { x: 0, y: 0 }, knee: { x: 0, y: 1 }, ankle: { x: 0, y: 2 } }, 0.9);
    lm = setJoints(lm, 'right', { shoulder: { x: 0, y: 0 }, elbow: { x: 0, y: 1 }, wrist: { x: 0, y: 2 } }, 0);
    expect(visibleSide(lm, ['hip', 'knee', 'ankle'])).toBe('right');
    expect(visibleSide(lm, ['shoulder', 'elbow', 'wrist'])).toBeNull();
  });
});

describe('initialState', () => {
  it('starts with zero reps and hold time', () => {
    expect(initialState()).toMatchObject({ reps: 0, holdMs: 0, lastRep: null });
  });
  it('starts in unknown phase with empty tracking', () => {
    const s = initialState();
    expect(s.phase).toBe('unknown');
    expect(s.track).toEqual({});
  });
  it('returns a fresh object each call', () => {
    const a = initialState();
    a.track.x = 1;
    expect(initialState().track).toEqual({});
  });
});

describe('step: squat-like (tier A, hip_below_knee)', () => {
  it('175→90 (hip below knee)→170 ⇒ 1 rep, depth_parallel', () => {
    const { s, reps } = run(squatLike, [legFrame(175), legFrame(90, 0.62), legFrame(170)]);
    expect(s.reps).toBe(1);
    expect(reps).toEqual([{ counted: true, cues: ['depth_parallel'] }]);
  });
  it('hip.y 0.55 at the bottom ⇒ depth_above_parallel', () => {
    const { s, reps } = run(squatLike, [legFrame(175), legFrame(90, 0.55), legFrame(170)]);
    expect(s.reps).toBe(1);
    expect(reps).toEqual([{ counted: true, cues: ['depth_above_parallel'] }]);
  });
  it('hip level with knee (0.60 = 0.60) is not below ⇒ depth_above_parallel', () => {
    const { reps } = run(squatLike, [legFrame(175), legFrame(90, 0.6), legFrame(170)]);
    expect(reps).toEqual([{ counted: true, cues: ['depth_above_parallel'] }]);
  });
  it('175→140→175 ⇒ 0 reps (no partial_range cue in this rule)', () => {
    const { s, reps } = run(squatLike, [legFrame(175), legFrame(140), legFrame(175)]);
    expect(s.reps).toBe(0);
    expect(reps).toEqual([{ counted: false, cues: [] }]);
  });
  it('tier-B copy ⇒ same count, no cues', () => {
    const { s, reps } = run(tierB(squatLike), [legFrame(175), legFrame(90, 0.62), legFrame(170)]);
    expect(s.reps).toBe(1);
    expect(reps).toEqual([{ counted: true, cues: [] }]);
  });
  it('counts multiple reps with hysteresis (130° between thresholds does not change phase)', () => {
    const { s } = run(squatLike, [
      legFrame(175), legFrame(110), legFrame(130), legFrame(115), legFrame(170),
      legFrame(100), legFrame(165),
    ]);
    expect(s.reps).toBe(2);
  });
});

describe('step: push-up-like (tier A)', () => {
  it('170→85→170 ⇒ full_range', () => {
    const { s, reps } = run(pushUpLike, [pushUpFrame(170), pushUpFrame(85), pushUpFrame(170)]);
    expect(s.reps).toBe(1);
    expect(reps).toEqual([{ counted: true, cues: ['full_range'] }]);
  });
  it('170→110→170 ⇒ not counted + partial_range', () => {
    const { s, reps } = run(pushUpLike, [pushUpFrame(170), pushUpFrame(110), pushUpFrame(170)]);
    expect(s.reps).toBe(0);
    expect(reps).toEqual([{ counted: false, cues: ['partial_range'] }]);
  });
  it('line 150° ⇒ body_line', () => {
    const { reps } = run(pushUpLike, [pushUpFrame(170), pushUpFrame(85, 150), pushUpFrame(170)]);
    expect(reps).toEqual([{ counted: true, cues: ['full_range', 'body_line'] }]);
  });
  it('tier-B copy ⇒ same counts, cues always empty', () => {
    const r = tierB(pushUpLike);
    expect(run(r, [pushUpFrame(170), pushUpFrame(85, 150), pushUpFrame(170)]).reps).toEqual([{ counted: true, cues: [] }]);
    const p = run(r, [pushUpFrame(170), pushUpFrame(110), pushUpFrame(170)]);
    expect(p.s.reps).toBe(0);
    expect(p.reps).toEqual([{ counted: false, cues: [] }]);
  });
});

describe('step: tier C and visibility', () => {
  it('tier C ⇒ state unchanged', () => {
    const s0 = initialState();
    const s1 = step(tierC(squatLike), s0, legFrame(175), 33);
    expect(s1).toBe(s0);
  });
  it('tier C over a whole rep ⇒ 0 reps', () => {
    expect(run(tierC(squatLike), [legFrame(175), legFrame(90, 0.62), legFrame(170)]).s).toEqual(initialState());
  });
  it('no visible side ⇒ state unchanged', () => {
    const s0 = initialState();
    expect(step(squatLike, s0, legFrame(175, undefined, 'left', 0.2), 33)).toBe(s0);
  });
  it('uses the visible right side', () => {
    const f = (d: number, y?: number): Pt[] => legFrame(d, y, 'right');
    expect(run(squatLike, [f(175), f(90, 0.62), f(170)]).s.reps).toBe(1);
  });
});

describe('step: hold mode', () => {
  it('3 frames × 1000 ms at 178° ⇒ holdMs 3000', () => {
    const { s } = run(holdLike, [pushUpFrame(170, 178), pushUpFrame(170, 178), pushUpFrame(170, 178)], 1000);
    expect(s.holdMs).toBe(3000);
    expect(s.lastRep).toBeNull();
  });
  it('line 150° ⇒ body_line cue fires, no hold time added below top', () => {
    // Hold threshold 140 so a 150° line still counts as holding, and the 160° line cue fires.
    const s1 = step({ ...holdLike, top: 140 }, initialState(), pushUpFrame(170, 150), 1000);
    expect(s1.lastRep?.cues).toEqual(['body_line']);
    expect(s1.holdMs).toBe(1000);
    // With the 170° threshold the same frame is below the hold: no time added.
    expect(step(holdLike, initialState(), pushUpFrame(170, 150), 1000).holdMs).toBe(0);
  });
  it('tier-B hold ⇒ time counts, never cues', () => {
    const r: Rule = { ...holdLike, tier: 'B', top: 140 };
    const { s } = run(r, [pushUpFrame(170, 150), pushUpFrame(170, 150)], 1000);
    expect(s.holdMs).toBe(2000);
    expect(s.lastRep).toBeNull();
  });
});

describe('step: both_mean front view', () => {
  it('counts using the mean of left and right', () => {
    // Means: 165 (top) → (80+100)/2 = 90 (bottom) → 160 (top).
    const { s } = run(frontArms, [armsFrame(165, 165), armsFrame(80, 100), armsFrame(150, 170)]);
    expect(s.reps).toBe(1);
  });
  it('one side at the bottom but mean above bottom ⇒ no rep', () => {
    // Means: 165 → (60+170)/2 = 115 (> 100) → 165.
    const { s } = run(frontArms, [armsFrame(165, 165), armsFrame(60, 170), armsFrame(165, 165)]);
    expect(s.reps).toBe(0);
  });
  it('mean of 90° arms is the bottom phase', () => {
    const s = step(frontArms, initialState(), armsFrame(90, 90), 33);
    expect(s.phase).toBe('bottom');
  });
});
