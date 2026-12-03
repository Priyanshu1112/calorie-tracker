import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import type { TrainingSuggestion } from '../../api/trainingSuggestions';
import { formatKg } from '../../hooks/useWorkout';

export const SUGGESTIONS_HEADER = 'Suggestions only. You decide.';
export const DELOAD_WEEK6 =
  'Week 6: a lighter week helps you recover. Suggestion: about 40% fewer sets this week, same weights.';
export const DELOAD_STALLED =
  'Two sessions without progress. Suggestion: a lighter week — about 40% fewer sets, same weights.';

export interface SuggestionCardProps {
  suggestion: TrainingSuggestion;
  exerciseName: string;
  /** Name of the harder variant (harder_variant only). */
  toName?: string;
  /** Top of the rep range the user reached (load_up / harder_variant). */
  repMax?: number;
  /** Sets after accepting (add_set only). */
  toSets?: number;
  deloadReason?: 'week6' | 'stalled';
  busy?: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}

export function suggestionText(
  p: Omit<SuggestionCardProps, 'onAccept' | 'onDismiss' | 'busy'>,
): string {
  const s = p.suggestion;
  const reached = p.repMax ? `${p.repMax} reps` : 'the top of the rep range';
  if (s.kind === 'load_up') {
    const from = s.from_kg !== null ? ` at ${formatKg(s.from_kg)} kg` : '';
    const to = s.to_kg !== null ? `${formatKg(s.to_kg)} kg` : 'a little more';
    return `You hit ${reached} on every set of ${p.exerciseName}${from}. Suggestion: ${to} next time.`;
  }
  if (s.kind === 'harder_variant') {
    return `You hit ${reached} on every set of ${p.exerciseName}. Suggestion: try ${p.toName ?? 'a harder variant'}.`;
  }
  if (s.kind === 'add_set') {
    return `Suggestion: add one set of ${p.exerciseName}${p.toSets ? ` (${p.toSets} sets)` : ''}.`;
  }
  return p.deloadReason === 'stalled' ? DELOAD_STALLED : DELOAD_WEEK6;
}

export function SuggestionCard(props: SuggestionCardProps) {
  const { suggestion, exerciseName, busy, onAccept, onDismiss } = props;
  const title = suggestion.kind === 'deload' ? 'Deload week' : exerciseName;
  return (
    <Card className="flex flex-col gap-3" role="group" aria-label={`Suggestion: ${title}`}>
      <p>{suggestionText(props)}</p>
      <div className="flex gap-3">
        <Button onClick={onAccept} loading={busy} needsInternet className="flex-1">
          Accept
        </Button>
        <Button
          variant="secondary"
          onClick={onDismiss}
          disabled={busy}
          needsInternet
          className="flex-1"
        >
          Not now
        </Button>
      </div>
    </Card>
  );
}
