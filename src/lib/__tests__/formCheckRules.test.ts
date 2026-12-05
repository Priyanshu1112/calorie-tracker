import { describe, expect, it } from 'vitest';
import { LANDMARK_INDEX, initialState, step, type Pt, type Rule } from '../formCheck';
import { FORM_RULES, formSupport } from '../../../supabase/functions/_shared/formCheck/rules.ts';
import { EXERCISES } from '../training';
import { blank, legFrame, polar, pushUpFrame, setJoints } from './fixtures/landmarks';

function run(rule: Rule, frames: Pt[][]): { reps: number; last: { counted: boolean; cues: string[] }[] } {
  let s = initialState();
  const last: { counted: boolean; cues: string[] }[] = [];
  for (const f of frames) {
    const prev = s.lastRep;
    s = step(rule, s, f, 33);
    if (s.lastRep !== prev && s.lastRep !== null) last.push({ counted: s.lastRep.counted, cues: s.lastRep.cues });
  }
  return { reps: s.reps, last };
}

const rule = (id: string): Rule => {
  const r = FORM_RULES[id];
  if (!r) throw new Error(`no rule for ${id}`);
  return r;
};

/** Knee push-up: line is shoulder–hip–knee, so put the knee where pushUpFrame puts the ankle. */
function kneePushUpFrame(elbowDeg: number, lineDeg = 180): Pt[] {
  const f = pushUpFrame(elbowDeg, lineDeg);
  const ankle = f[LANDMARK_INDEX.left.ankle] ?? { x: 0, y: 0 };
  return setJoints(f, 'left', { knee: { x: ankle.x, y: ankle.y } });
}

/** Hip angle (shoulder–hip–knee) of `deg`. */
function hipFrame(deg: number): Pt[] {
  const hip = { x: 0.5, y: 0.5 };
  return setJoints(blank(0.1), 'left', { hip, shoulder: polar(hip, 180, 0.3), knee: polar(hip, 180 - deg, 0.3) });
}

describe('FORM_RULES completeness', () => {
  const ids = EXERCISES.map((e) => e.id).sort();
  it('has exactly one rule per EXERCISES id (63), no extras', () => {
    expect(ids).toHaveLength(63);
    expect(Object.keys(FORM_RULES).sort()).toEqual(ids);
  });
  it('tier counts match the skill table: A 7, B 41, C 15', () => {
    const count = (t: string): number => Object.values(FORM_RULES).filter((r) => r.tier === t).length;
    expect([count('A'), count('B'), count('C')]).toEqual([7, 41, 15]);
  });
});

describe('FORM_RULES invariants', () => {
  const entries = Object.entries(FORM_RULES);
  it('every tier-A cue has a non-empty source and only allowed ids', () => {
    const allowed = ['depth_parallel', 'depth_above_parallel', 'full_range', 'partial_range', 'body_line'];
    for (const [, r] of entries.filter(([, r]) => r.tier === 'A')) {
      expect(r.cues.length).toBeGreaterThan(0);
      for (const c of r.cues) {
        expect(c.source.trim()).not.toBe('');
        expect(allowed).toContain(c.id);
      }
    }
  });
  it('tier B has no cues; tier C has no drive/view/mode', () => {
    for (const [, r] of entries) {
      if (r.tier === 'B') expect(r.cues).toHaveLength(0);
      if (r.tier === 'C') expect([r.drive, r.view, r.mode]).toEqual([null, null, null]);
    }
  });
  it('every reps rule has top > bottom', () => {
    for (const [id, r] of entries.filter(([, r]) => r.mode === 'reps')) {
      expect(r.top !== null && r.bottom !== null && r.top > r.bottom, id).toBe(true);
    }
  });
  it('plank is tier B hold with no cues', () => {
    expect(rule('plank')).toMatchObject({ tier: 'B', mode: 'hold', cues: [] });
  });
});

describe('tier-A fixtures through step()', () => {
  for (const id of ['barbell_back_squat', 'front_squat', 'goblet_squat', 'bodyweight_squat']) {
    it(`${id}: 1 rep, depth_parallel when hip below knee`, () => {
      const out = run(rule(id), [legFrame(175), legFrame(90, 0.62), legFrame(170)]);
      expect(out.reps).toBe(1);
      expect(out.last).toEqual([{ counted: true, cues: ['depth_parallel'] }]);
    });
  }
  for (const id of ['push_up', 'decline_push_up']) {
    it(`${id}: 1 rep, full_range at 85°`, () => {
      const out = run(rule(id), [pushUpFrame(170), pushUpFrame(85), pushUpFrame(170)]);
      expect(out.reps).toBe(1);
      expect(out.last).toEqual([{ counted: true, cues: ['full_range'] }]);
    });
  }
  it('knee_push_up: 1 rep, full_range + body_line using shoulder–hip–knee', () => {
    const out = run(rule('knee_push_up'), [kneePushUpFrame(170), kneePushUpFrame(85, 150), kneePushUpFrame(170)]);
    expect(out.reps).toBe(1);
    expect(out.last).toEqual([{ counted: true, cues: ['full_range', 'body_line'] }]);
  });
});

describe('tier-B fixtures through step()', () => {
  it('dumbbell_curl (elbow): 1 rep, no cue', () => {
    const out = run(rule('dumbbell_curl'), [pushUpFrame(170), pushUpFrame(60), pushUpFrame(170)]);
    expect(out).toEqual({ reps: 1, last: [{ counted: true, cues: [] }] });
  });
  it('reverse_lunge (knee): 1 rep, no cue', () => {
    const out = run(rule('reverse_lunge'), [legFrame(175), legFrame(90, 0.62), legFrame(170)]);
    expect(out).toEqual({ reps: 1, last: [{ counted: true, cues: [] }] });
  });
  it('glute_bridge (hip): 1 rep, no cue', () => {
    const out = run(rule('glute_bridge'), [hipFrame(175), hipFrame(110), hipFrame(170)]);
    expect(out).toEqual({ reps: 1, last: [{ counted: true, cues: [] }] });
  });
});

/** Front view: shoulders 0.2 apart, wrists `ratio` × shoulder width apart. */
function pullApartFrame(ratio: number, vis = 1): Pt[] {
  let lm = blank(0.1);
  lm = setJoints(lm, 'left', { shoulder: { x: 0.6, y: 0.3 }, wrist: { x: 0.5 + 0.1 * ratio, y: 0.3 } }, vis);
  return setJoints(lm, 'right', { shoulder: { x: 0.4, y: 0.3 }, wrist: { x: 0.5 - 0.1 * ratio, y: 0.3 } });
}

/** Lunge side view: left (more visible) knee at `leftDeg`, right knee at `rightDeg` with lower visibility. */
function lungeFrame(leftDeg: number, rightDeg: number): Pt[] {
  const right = legFrame(rightDeg, undefined, 'right', 0.7);
  const left = legFrame(leftDeg, undefined, 'left', 1);
  return right.map((p, i) => ((left[i]?.visibility ?? 0) > 0.5 ? (left[i] ?? p) : p));
}

describe('band_pull_apart ratio drive (regression: never counted with drive null)', () => {
  it('counts 2 reps over 1.2 → 1.8 → 1.2 → 1.8, no cue', () => {
    const f = [1.0, 1.9, 1.1, 1.85].map((r) => pullApartFrame(r));
    expect(run(rule('band_pull_apart'), f)).toEqual({
      reps: 2,
      last: [
        { counted: true, cues: [] },
        { counted: true, cues: [] },
      ],
    });
  });
  it('no count when one side is not visible', () => {
    const f = [1.0, 1.9, 1.1, 1.85].map((r) => pullApartFrame(r, 0.2));
    expect(run(rule('band_pull_apart'), f).reps).toBe(0);
  });
});

describe('lunges / step-up use the more flexed (front) knee', () => {
  const frames = [lungeFrame(175, 175), lungeFrame(170, 90), lungeFrame(175, 175)];
  for (const id of ['reverse_lunge', 'bulgarian_split_squat', 'dumbbell_step_up']) {
    it(`${id}: counts when only the less visible knee flexes`, () => {
      expect(run(rule(id), frames).reps).toBe(1);
    });
  }
  it('one_side would miss it (regression)', () => {
    expect(run({ ...rule('reverse_lunge'), bilateral: 'one_side' }, frames).reps).toBe(0);
  });
});

describe('formSupport', () => {
  it('leg_press is C, unknown id is C, squat is A, curl is B', () => {
    expect(formSupport('leg_press')).toBe('C');
    expect(formSupport('not_an_exercise')).toBe('C');
    expect(formSupport('toString')).toBe('C');
    expect(formSupport('barbell_back_squat')).toBe('A');
    expect(formSupport('dumbbell_curl')).toBe('B');
  });
});
