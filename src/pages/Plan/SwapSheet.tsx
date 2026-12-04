import { BottomSheet } from '../../components/BottomSheet';
import type { PlanItem } from '../../lib/mealPlan';

export const NO_SWAP = 'No close swap found among your foods.';

export function SwapSheet({
  item,
  options,
  hideKcal,
  onPick,
  onClose,
}: {
  item: PlanItem | null;
  options: PlanItem[];
  hideKcal: boolean;
  onPick: (option: PlanItem) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={item !== null} onClose={onClose} title={item ? `Swap ${item.name}` : 'Swap'}>
      {options.length === 0 ? (
        <p className="text-muted dark:text-muted-dark">{NO_SWAP}</p>
      ) : (
        <ul aria-label="Swap options" className="flex flex-col">
          {options.map((o) => (
            <li key={o.foodKey} className="border-t border-muted/20 first:border-t-0">
              <button
                type="button"
                aria-label={`Use ${o.name}`}
                onClick={() => onPick(o)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="min-w-0">
                  <span className="block truncate">{o.name}</span>
                  <span className="block text-sm text-muted dark:text-muted-dark">
                    {o.qty} {o.unit}
                  </span>
                </span>
                <span className="whitespace-nowrap text-sm tabular-nums text-muted dark:text-muted-dark">
                  {hideKcal ? '' : `${Math.round(o.kcal)} kcal · `}
                  {o.protein_g} g protein
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </BottomSheet>
  );
}
