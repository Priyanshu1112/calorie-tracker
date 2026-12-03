// Weekly hard sets per muscle for a template.
// Counting rule (fitness-science; Schoenfeld 2017): each slot adds its `sets`
// to every PRIMARY muscle of its exercise. Secondary muscles are not counted.

import { EXERCISES, type Muscle } from './exercises.ts';
import type { Template } from './templates.ts';

const MUSCLES: readonly Muscle[] = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core',
];

export function weeklySets(t: Template): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const day of t.days) {
    for (const slot of day.slots) {
      const e = EXERCISES.find((x) => x.id === slot.exerciseId);
      if (!e) continue;
      for (const m of e.primary) out[m] += slot.sets;
    }
  }
  return out;
}
