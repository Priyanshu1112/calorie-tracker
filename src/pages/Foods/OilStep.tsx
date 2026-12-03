import { Button } from '../../components/Button';

/** Required question: oil, ghee and butter change calories a lot, so every recipe answers it. */
export function OilStep({
  answered,
  hasOilItem,
  onNoOil,
  onAddOil,
}: {
  answered: boolean;
  /** An oil/ghee/butter ingredient is already in the list. */
  hasOilItem: boolean;
  onNoOil: () => void;
  onAddOil: () => void;
}) {
  return (
    <section aria-label="Oil and ghee" className="flex flex-col gap-2">
      <h2 className="text-xl">Oil / ghee</h2>
      <p>Did you use oil, ghee or butter?</p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          aria-pressed={answered && !hasOilItem}
          onClick={onNoOil}
        >
          No oil
        </Button>
        <Button variant="secondary" className="flex-1" aria-pressed={hasOilItem} onClick={onAddOil}>
          Yes, add it
        </Button>
      </div>
      <p className="text-sm text-muted dark:text-muted-dark">
        {answered
          ? hasOilItem
            ? 'Oil or ghee is in your ingredients.'
            : 'No oil or ghee in this recipe.'
          : 'Oil and ghee change calories a lot, so we always ask.'}
      </p>
    </section>
  );
}
