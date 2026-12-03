import { BottomSheet } from '../../components/BottomSheet';
import type { Exercise } from '../../lib/training';

const label = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

export function ExerciseInfo({
  exercise,
  onClose,
}: {
  exercise: Exercise | null;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={exercise !== null} onClose={onClose} title={exercise?.name ?? ''}>
      {exercise && (
        <div className="flex flex-col gap-3">
          <p>{exercise.description}</p>
          <div>
            <h3 className="font-semibold">Cues</h3>
            <ul className="list-disc pl-5">
              {exercise.cues.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          <p className="text-sm">
            <span className="font-semibold">Main muscles: </span>
            {exercise.primary.map(label).join(', ')}
            {exercise.secondary.length > 0 && (
              <>
                <br />
                <span className="font-semibold">Also works: </span>
                {exercise.secondary.map(label).join(', ')}
              </>
            )}
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
