import { useQuery } from '@tanstack/react-query';
import { listExercises } from '../api/exercises';
import type { Exercise as ExerciseRow } from '../api/exercises';
import type { Equipment, Exercise, Muscle } from '../lib/training';

// The query cache is persisted to IndexedDB as JSON, and a Map does not survive that (it comes back
// as `{}`, so `.get` crashed the workout page after a reload). The cache therefore holds an array
// and the Map is built in `select`. The key changed so an old persisted `{}` entry is never read.
const toMap = (list: Exercise[]): Map<string, Exercise> => new Map(list.map((e) => [e.id, e]));

/** The exercise catalogue from the database, as a map by id. */
export function useExercises() {
  return useQuery({
    queryKey: ['exercises', 'list'],
    staleTime: 60 * 60 * 1000,
    select: toMap,
    queryFn: async (): Promise<Exercise[]> => {
      const { data, error } = await listExercises();
      if (error) throw error;
      return (data as ExerciseRow[]).map((r): Exercise => ({
        id: r.id,
        name: r.name,
        primary: r.primary_muscles as Muscle[],
        secondary: r.secondary_muscles as Muscle[],
        equipment: r.equipment as Equipment,
        kind: r.kind as Exercise['kind'],
        harderId: r.harder_id,
        easierId: r.easier_id,
        description: r.description,
        cues: r.cues,
        source: r.source as Exercise['source'],
      }));
    },
  });
}
