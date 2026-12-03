import { Button } from '../../components/Button';
import { NumberStepper } from '../../components/NumberStepper';

export interface SetRowState {
  id: string;
  /** Fixed 1-based position stored as set_index. */
  index: number;
  kg: string;
  reps: number;
  warmup: boolean;
  /** True once this exact content is saved. Editing makes it dirty again. */
  saved: boolean;
  /** True when saving this set beat a personal record. */
  pr?: boolean;
}

export interface SetRowProps {
  row: SetRowState;
  position: number;
  bodyweight: boolean;
  perHand: boolean;
  repsLabel: string;
  onChange: (patch: Partial<Pick<SetRowState, 'kg' | 'reps' | 'warmup'>>) => void;
  onDone: () => void;
  onRemove: () => void;
}

export function SetRow({
  row,
  position,
  bodyweight,
  perHand,
  repsLabel,
  onChange,
  onDone,
  onRemove,
}: SetRowProps) {
  const kgNumber = Number(row.kg);
  const kgOk = bodyweight || (row.kg.trim() !== '' && kgNumber >= 0 && kgNumber <= 500);
  const n = `set ${position}`;
  return (
    <li className="flex flex-col gap-2 border-t border-muted/30 pt-2">
      <div className="flex flex-wrap items-end gap-3">
        <span className="min-w-[3.5rem] pb-3 text-sm text-muted dark:text-muted-dark">
          Set {position}
        </span>
        {row.pr && row.saved && (
          <span className="mb-3 rounded-full bg-primary px-2 py-1 text-xs font-semibold text-[#0B0F14]">
            New PR!
          </span>
        )}
        {bodyweight ? (
          <span className="pb-3">Bodyweight</span>
        ) : (
          <label className="flex flex-col text-sm">
            {perHand ? 'kg per hand' : 'kg'}
            <input
              type="number"
              inputMode="decimal"
              step={0.5}
              min={0}
              max={500}
              placeholder="kg"
              aria-label={`${perHand ? 'kg per hand' : 'kg'}, ${n}`}
              value={row.kg}
              onChange={(e) => onChange({ kg: e.target.value })}
              className="min-h-[44px] w-24 rounded-card border border-muted/40 bg-bg px-3 text-base text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-bg-dark dark:text-text-dark"
            />
          </label>
        )}
        <NumberStepper
          label={`${repsLabel}, ${n}`}
          value={row.reps}
          min={0}
          max={100}
          step={1}
          onChange={(reps) => onChange({ reps })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={row.warmup}
            onChange={(e) => onChange({ warmup: e.target.checked })}
            className="h-5 w-5"
          />
          Warm-up
        </label>
        <Button
          variant={row.saved ? 'secondary' : 'primary'}
          needsInternet
          disabled={!kgOk}
          aria-label={`Done, ${n}`}
          onClick={onDone}
        >
          {row.saved ? '✓ Done' : 'Done'}
        </Button>
        <Button
          variant="ghost"
          aria-label={`Remove ${n}`}
          needsInternet={row.saved}
          onClick={onRemove}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}
