import { Button } from '../../components/Button';
import { Card } from '../../components/Card';

export interface AdjustmentView {
  reason: string;
  oldKcal: number | null;
  newKcal: number | null;
}

/** "+150" / "-100" (never a bare number, so the direction is always clear). */
function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `-${Math.abs(n)}` : '0';
}

/**
 * Plain text for each reason code (task card T-20). Returns null for SAFETY (no card) and for
 * unknown codes. With `hideKcal` no calorie number is ever put into the text (safety rule);
 * those users never get a card, the guard is defence in depth.
 */
export function adjustmentText(a: AdjustmentView, hideKcal: boolean): string | null {
  const { reason, oldKcal, newKcal } = a;
  switch (reason) {
    case 'SAFETY':
      return null;
    case 'NOT_ENOUGH_DATA':
      return 'Log 5 complete days and 6 weigh-ins to get a suggestion.';
    case 'WEIGHT_SPIKE':
      return 'Your weight jumped a lot this week (water/salt). No change this week.';
    case 'ON_TRACK':
      return hideKcal || oldKcal === null
        ? "You're on track. Keep your calories where they are."
        : `You're on track. Keep your calories at ${oldKcal}.`;
  }
  if (hideKcal || oldKcal === null || newKcal === null) return null;
  const delta = signed(newKcal - oldKcal);
  switch (reason) {
    case 'GAIN_SLOW':
      return `You're gaining slower than planned. New target: ${newKcal} kcal (${delta} a day).`;
    case 'GAIN_FAST':
      return `You're gaining faster than planned. New target: ${newKcal} kcal (${delta} a day).`;
    case 'LOSE_SLOW':
      return `You're losing slower than planned. New target: ${newKcal} kcal (${delta} a day).`;
    case 'LOSE_FAST_DELTA':
      return `You're losing a bit faster than planned. New target: ${newKcal} kcal (${delta} a day).`;
    case 'LOSING_TOO_FAST':
      return `You're losing weight too fast. New target: ${newKcal} kcal (${delta} a day).`;
    case 'ADJUST':
      return `Your weight moved away from maintenance. New target: ${newKcal} kcal (${delta} a day).`;
    default:
      return null;
  }
}

export interface AdjustmentCardProps {
  adjustment: AdjustmentView & { status: string };
  hideKcal: boolean;
  busy: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}

export function AdjustmentCard({
  adjustment,
  hideKcal,
  busy,
  onAccept,
  onDismiss,
}: AdjustmentCardProps) {
  const text = adjustmentText(adjustment, hideKcal);
  if (text === null) return null;
  const pending = adjustment.status === 'pending';
  return (
    <Card className="flex flex-col gap-4" data-testid="adjustment-card">
      <h2 className="text-xl">This week's suggestion</h2>
      <p>{text}</p>
      {pending && (
        <div className="flex gap-2">
          <Button needsInternet loading={busy} onClick={onAccept} className="flex-1">
            Accept
          </Button>
          <Button
            variant="secondary"
            needsInternet
            disabled={busy}
            onClick={onDismiss}
            className="flex-1"
          >
            Dismiss
          </Button>
        </div>
      )}
      {adjustment.status === 'accepted' && (
        <p className="text-sm text-muted dark:text-muted-dark">You accepted this change.</p>
      )}
      {adjustment.status === 'dismissed' && (
        <p className="text-sm text-muted dark:text-muted-dark">
          You dismissed this. Your target stays the same.
        </p>
      )}
    </Card>
  );
}
