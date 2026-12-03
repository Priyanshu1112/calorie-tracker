// Four fixed program templates (PLAN section 5).
// Rep range and rest come from the exercise kind (fitness-science; ACSM 2009, Schoenfeld 2016):
// compound 8-12 reps / 120 s, isolation 10-15 / 90 s, bodyweight 8-20 / 60 s.
// Weekly volume targets 10-20 hard sets per muscle (Schoenfeld 2017); beginner templates stay at 10-12.

import { EXERCISES, type Exercise } from './exercises.ts';
import type { PhysiqueGoal } from '../anime.ts';

export type TemplateId = 'full_body_3' | 'upper_lower_4' | 'ppl_6' | 'home_3';
export interface TemplateSlot {
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
}
export interface TemplateDay {
  key: string;
  name: string;
  slots: TemplateSlot[];
}
export interface Template {
  id: TemplateId;
  name: string;
  daysPerWeek: number;
  days: TemplateDay[];
  beginner: boolean;
}

const RULE: Record<Exercise['kind'], { repMin: number; repMax: number; restSec: number }> = {
  compound: { repMin: 8, repMax: 12, restSec: 120 },
  isolation: { repMin: 10, repMax: 15, restSec: 90 },
  bodyweight: { repMin: 8, repMax: 20, restSec: 60 },
};

function slot(exerciseId: string, sets: number): TemplateSlot {
  const e = EXERCISES.find((x) => x.id === exerciseId);
  if (!e) throw new Error(`Unknown exercise ${exerciseId}`);
  return { exerciseId, sets, ...RULE[e.kind] };
}

function day(key: string, name: string, slots: [string, number][]): TemplateDay {
  return { key, name, slots: slots.map(([id, sets]) => slot(id, sets)) };
}

export const TEMPLATES: Record<TemplateId, Template> = {
  full_body_3: {
    id: 'full_body_3',
    name: 'Full body, 3 days',
    daysPerWeek: 3,
    beginner: true,
    days: [
      day('fb_a', 'Full body A', [
        ['barbell_back_squat', 3], ['barbell_bench_press', 3], ['barbell_row', 3],
        ['leg_curl', 3], ['dumbbell_lateral_raise', 3], ['plank', 2],
      ]),
      day('fb_b', 'Full body B', [
        ['romanian_deadlift', 3], ['overhead_press', 3], ['lat_pulldown', 3],
        ['incline_dumbbell_press', 3], ['leg_extension', 3], ['barbell_curl', 2],
      ]),
      day('fb_c', 'Full body C', [
        ['leg_press', 4], ['dumbbell_bench_press', 4], ['seated_cable_row', 4],
        ['dumbbell_shoulder_press', 4], ['leg_curl', 4], ['triceps_pushdown', 3],
      ]),
    ],
  },
  upper_lower_4: {
    id: 'upper_lower_4',
    name: 'Upper / lower, 4 days',
    daysPerWeek: 4,
    beginner: false,
    days: [
      day('upper_1', 'Upper 1', [
        ['barbell_bench_press', 4], ['barbell_row', 4], ['overhead_press', 3],
        ['lat_pulldown', 3], ['dumbbell_lateral_raise', 3], ['triceps_pushdown', 3],
      ]),
      day('lower_1', 'Lower 1', [
        ['barbell_back_squat', 4], ['romanian_deadlift', 3], ['leg_extension', 3],
        ['leg_curl', 3], ['standing_calf_raise', 3], ['plank', 3],
      ]),
      day('upper_2', 'Upper 2', [
        ['incline_dumbbell_press', 4], ['seated_cable_row', 3], ['dumbbell_shoulder_press', 3],
        ['cable_fly', 3], ['face_pull', 3], ['dumbbell_curl', 3],
      ]),
      day('lower_2', 'Lower 2', [
        ['leg_press', 4], ['dumbbell_romanian_deadlift', 3], ['hip_thrust', 3],
        ['leg_curl', 3], ['seated_calf_raise', 3], ['hanging_knee_raise', 3],
      ]),
    ],
  },
  ppl_6: {
    id: 'ppl_6',
    name: 'Push / pull / legs, 6 days',
    daysPerWeek: 6,
    beginner: false,
    days: [
      day('push_1', 'Push 1', [
        ['barbell_bench_press', 4], ['overhead_press', 3], ['incline_dumbbell_press', 3],
        ['dumbbell_lateral_raise', 4], ['triceps_pushdown', 3], ['overhead_triceps_extension', 3],
      ]),
      day('pull_1', 'Pull 1', [
        ['barbell_row', 4], ['lat_pulldown', 3], ['face_pull', 3],
        ['barbell_curl', 3], ['hammer_curl', 3],
      ]),
      day('legs_1', 'Legs 1', [
        ['barbell_back_squat', 4], ['romanian_deadlift', 3], ['leg_extension', 3],
        ['leg_curl', 3], ['standing_calf_raise', 4], ['plank', 3],
      ]),
      day('push_2', 'Push 2', [
        ['dumbbell_bench_press', 3], ['dumbbell_shoulder_press', 3], ['cable_fly', 3],
        ['dumbbell_lateral_raise', 3], ['close_grip_bench_press', 3], ['overhead_triceps_extension', 3],
      ]),
      day('pull_2', 'Pull 2', [
        ['seated_cable_row', 3], ['dumbbell_row', 3], ['dumbbell_rear_delt_fly', 3],
        ['cable_curl', 3], ['dumbbell_curl', 3],
      ]),
      day('legs_2', 'Legs 2', [
        ['leg_press', 4], ['dumbbell_romanian_deadlift', 3], ['bulgarian_split_squat', 3],
        ['leg_curl', 3], ['seated_calf_raise', 3], ['hanging_knee_raise', 3],
      ]),
    ],
  },
  home_3: {
    id: 'home_3',
    name: 'Home, 3 days',
    daysPerWeek: 3,
    beginner: true,
    days: [
      day('home_a', 'Home A', [
        ['goblet_squat', 4], ['push_up', 3], ['dumbbell_row', 3],
        ['dumbbell_romanian_deadlift', 4], ['dumbbell_shoulder_press', 3], ['plank', 2],
      ]),
      day('home_b', 'Home B', [
        ['bodyweight_squat', 3], ['band_chest_press', 3], ['inverted_row', 3],
        ['single_leg_rdl', 3], ['dumbbell_lateral_raise', 3], ['dead_bug', 2],
      ]),
      day('home_c', 'Home C', [
        ['goblet_squat', 3], ['decline_push_up', 4], ['band_row', 4],
        ['dumbbell_romanian_deadlift', 3], ['pike_push_up', 4], ['side_plank', 2],
      ]),
    ],
  },
};

// PLAN section 5: v_taper, aesthetic, strength, lean -> upper/lower; mass -> PPL; athletic, general -> full body.
export function defaultTemplateFor(physique: PhysiqueGoal): TemplateId {
  switch (physique) {
    case 'mass':
      return 'ppl_6';
    case 'athletic':
    case 'general':
      return 'full_body_3';
    case 'v_taper':
    case 'aesthetic':
    case 'strength':
    case 'lean':
      return 'upper_lower_4';
  }
}
