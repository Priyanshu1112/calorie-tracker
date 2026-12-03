import { useQuery } from '@tanstack/react-query';
import { listExercises } from '../api/exercises';
import type { Exercise as ExerciseRow } from '../api/exercises';
import type { Equipment, Exercise, Muscle } from '../lib/training';

/** The exercise catalogue from the database, as a map by id. */
export function useExercises() {
  return useQuery({
    queryKey: ['exercises'],
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<Map<string, Exercise>> => {
      const { data, error } = await listExercises();
      if (error) throw error;
      return new Map(
        (data as ExerciseRow[]).map((r): [string, Exercise] => [
          r.id,
          {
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
          },
        ]),
      );
    },
  });
}
