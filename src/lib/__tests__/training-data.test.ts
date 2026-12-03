import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EXERCISES, TEMPLATES, defaultTemplateFor, weeklySets, type Muscle, type TemplateId } from '../training';
import type { PhysiqueGoal } from '../anime';
import { buildExercisesSql } from '../../../scripts/build-exercises-sql';

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
const RULE = {
  compound: { repMin: 8, repMax: 12, restSec: 120 },
  isolation: { repMin: 10, repMax: 15, restSec: 90 },
  bodyweight: { repMin: 8, repMax: 20, restSec: 60 },
} as const;
const REQUIRED = [
  'barbell_back_squat', 'barbell_bench_press', 'barbell_row', 'romanian_deadlift', 'conventional_deadlift',
  'overhead_press', 'lat_pulldown', 'seated_cable_row', 'incline_dumbbell_press', 'dumbbell_lateral_raise',
  'leg_press', 'leg_curl', 'leg_extension', 'standing_calf_raise', 'barbell_curl', 'dumbbell_curl',
  'triceps_pushdown', 'overhead_triceps_extension', 'face_pull', 'hip_thrust', 'goblet_squat', 'dumbbell_row',
  'dumbbell_bench_press', 'dumbbell_shoulder_press', 'dumbbell_romanian_deadlift', 'bulgarian_split_squat',
  'plank', 'knee_push_up', 'push_up', 'decline_push_up', 'pike_push_up', 'inverted_row', 'glute_bridge',
  'bodyweight_squat', 'reverse_lunge', 'chin_up', 'assisted_pull_up', 'hanging_knee_raise', 'dead_bug',
  'single_leg_calf_raise',
];

describe('exercise library', () => {
  it('has 55 to 65 exercises with unique, well-formed ids', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(55);
    expect(EXERCISES.length).toBeLessThanOrEqual(65);
    expect(byId.size).toBe(EXERCISES.length);
    for (const e of EXERCISES) expect(e.id).toMatch(/^[a-z0-9_]+$/);
  });

  it('includes every required id', () => {
    for (const id of REQUIRED) expect(byId.has(id), id).toBe(true);
  });

  it('links harder/easier ids that exist, are mutual and acyclic', () => {
    for (const e of EXERCISES) {
      if (e.harderId !== null) {
        expect(byId.has(e.harderId), `${e.id} harder`).toBe(true);
        expect(byId.get(e.harderId)?.easierId, `${e.id} mutual harder`).toBe(e.id);
      }
      if (e.easierId !== null) {
        expect(byId.has(e.easierId), `${e.id} easier`).toBe(true);
        expect(byId.get(e.easierId)?.harderId, `${e.id} mutual easier`).toBe(e.id);
      }
      const seen = new Set<string>();
      let cur: string | null = e.id;
      while (cur !== null) {
        expect(seen.has(cur), `cycle at ${e.id}`).toBe(false);
        seen.add(cur);
        cur = byId.get(cur)?.harderId ?? null;
      }
    }
  });

  it('keeps the bodyweight ladders from the card', () => {
    expect(byId.get('knee_push_up')?.harderId).toBe('push_up');
    expect(byId.get('push_up')?.harderId).toBe('decline_push_up');
    expect(byId.get('assisted_pull_up')?.harderId).toBe('chin_up');
    expect(byId.get('bodyweight_squat')?.harderId).toBe('reverse_lunge');
    expect(byId.get('reverse_lunge')?.harderId).toBe('bulgarian_split_squat');
    expect(byId.get('glute_bridge')?.harderId).toBeNull();
  });

  it('has valid text fields', () => {
    for (const e of EXERCISES) {
      expect(e.description.length, e.id).toBeGreaterThan(0);
      expect(e.description.length, e.id).toBeLessThanOrEqual(240);
      expect(e.cues.length, e.id).toBeGreaterThanOrEqual(2);
      expect(e.cues.length, e.id).toBeLessThanOrEqual(4);
      expect(e.primary.length, e.id).toBeGreaterThanOrEqual(1);
      expect(e.primary.length, e.id).toBeLessThanOrEqual(3);
      const text = `${e.name} ${e.description} ${e.cues.join(' ')}`.toLowerCase();
      for (const bad of ['wger', 'cure', 'guarantee']) expect(text, e.id).not.toContain(bad);
    }
  });
});

describe('templates', () => {
  const ids = Object.keys(TEMPLATES) as TemplateId[];

  it('has the four templates with the right day keys', () => {
    expect(TEMPLATES.full_body_3.days.map((d) => d.key)).toEqual(['fb_a', 'fb_b', 'fb_c']);
    expect(TEMPLATES.upper_lower_4.days.map((d) => d.key)).toEqual(['upper_1', 'lower_1', 'upper_2', 'lower_2']);
    expect(TEMPLATES.ppl_6.days.map((d) => d.key)).toEqual(['push_1', 'pull_1', 'legs_1', 'push_2', 'pull_2', 'legs_2']);
    expect(TEMPLATES.home_3.days.map((d) => d.key)).toEqual(['home_a', 'home_b', 'home_c']);
    expect(TEMPLATES.full_body_3.beginner).toBe(true);
    expect(TEMPLATES.home_3.beginner).toBe(true);
    expect(TEMPLATES.upper_lower_4.beginner).toBe(false);
    expect(TEMPLATES.ppl_6.beginner).toBe(false);
    for (const id of ids) expect(TEMPLATES[id].daysPerWeek).toBe(TEMPLATES[id].days.length);
  });

  it('uses existing exercises with the kind rule for reps and rest', () => {
    for (const id of ids) {
      for (const d of TEMPLATES[id].days) {
        expect(d.slots.length, `${id}/${d.key}`).toBeGreaterThanOrEqual(4);
        expect(d.slots.length, `${id}/${d.key}`).toBeLessThanOrEqual(6);
        for (const s of d.slots) {
          const e = byId.get(s.exerciseId);
          expect(e, s.exerciseId).toBeDefined();
          if (!e) continue;
          expect(s.sets).toBeGreaterThanOrEqual(2);
          expect(s.sets).toBeLessThanOrEqual(4);
          expect({ repMin: s.repMin, repMax: s.repMax, restSec: s.restSec }).toEqual(RULE[e.kind]);
        }
      }
    }
  });

  it('home_3 uses only bodyweight, dumbbell and band equipment', () => {
    for (const d of TEMPLATES.home_3.days) {
      for (const s of d.slots) {
        expect(['bodyweight', 'dumbbell', 'band']).toContain(byId.get(s.exerciseId)?.equipment);
      }
    }
  });

  it('gives 10-20 weekly sets to the big six muscles (10-12 for beginner templates)', () => {
    const big: Muscle[] = ['chest', 'back', 'shoulders', 'quads', 'hamstrings', 'glutes'];
    for (const id of ids) {
      const w = weeklySets(TEMPLATES[id]);
      const max = TEMPLATES[id].beginner ? 12 : 20;
      for (const m of big) {
        expect(w[m], `${id} ${m}`).toBeGreaterThanOrEqual(10);
        expect(w[m], `${id} ${m}`).toBeLessThanOrEqual(max);
      }
    }
  });

  it('weeklySets counts primary muscles only', () => {
    // upper_lower_4 chest: bench 4 + incline 4 + cable fly 3 = 11 (triceps/shoulder secondaries not counted)
    expect(weeklySets(TEMPLATES.upper_lower_4).chest).toBe(11);
  });

  it('defaultTemplateFor covers all 7 physique goals', () => {
    const expected: Record<PhysiqueGoal, TemplateId> = {
      v_taper: 'upper_lower_4',
      aesthetic: 'upper_lower_4',
      strength: 'upper_lower_4',
      lean: 'upper_lower_4',
      mass: 'ppl_6',
      athletic: 'full_body_3',
      general: 'full_body_3',
    };
    for (const g of Object.keys(expected) as PhysiqueGoal[]) expect(defaultTemplateFor(g)).toBe(expected[g]);
  });
});

describe('seed SQL', () => {
  const sql = readFileSync(resolve(process.cwd(), 'supabase/migrations/0014_exercises_seed.sql'), 'utf8');

  it('matches what the build script generates from the TS source', () => {
    expect(sql).toBe(buildExercisesSql());
  });

  it('has one insert row per exercise and the pgTAP count literal matches', () => {
    expect(sql.match(/^\('/gm)?.length).toBe(EXERCISES.length);
    const pg = readFileSync(resolve(process.cwd(), 'supabase/tests/0014_exercises_seed.test.sql'), 'utf8');
    expect(pg).toContain(`public.exercises), ${EXERCISES.length},`);
  });
});
