import { useState } from 'react';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { useToast } from '../../components/Toast';
import { useUserFoodMutations } from '../../hooks/useUserFoods';
import { validateCustomFood } from '../../lib/fastLog';
import type { CustomFoodErrors } from '../../lib/fastLog';
import { UNITS } from '../../lib/units';
import type { Portion } from '../../lib/units';

const PORTION_UNITS = UNITS.filter((u) => u !== 'g' && u !== 'ml');
const MAX_PORTIONS = 3;

interface PortionRow {
  unit: string;
  grams: string;
}

/** Empty text is "not entered" (null); anything else is parsed (NaN also counts as not entered). */
function num(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export interface CustomFoodInitial {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

const round1 = (n: number) => String(Math.round(n * 10) / 10);

export function CustomFoodForm({
  onDone,
  initial,
  hint,
}: {
  onDone: () => void;
  /** Pre-filled values (scanned product the user wants to correct). */
  initial?: CustomFoodInitial;
  /** Short note above the form (the scanned barcode digits). */
  hint?: string;
}) {
  const toast = useToast();
  const { add } = useUserFoodMutations();
  const [name, setName] = useState(initial?.name ?? '');
  const [kcal, setKcal] = useState(initial ? round1(initial.kcal) : '');
  const [protein, setProtein] = useState(initial ? round1(initial.protein) : '');
  const [fat, setFat] = useState(initial ? round1(initial.fat) : '');
  const [carbs, setCarbs] = useState(initial ? round1(initial.carbs) : '');
  const [portions, setPortions] = useState<PortionRow[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const parsedPortions: Portion[] = [];
  let portionError: string | null = null;
  for (const p of portions) {
    const g = num(p.grams);
    if (g === null || g <= 0 || g > 5000)
      portionError = 'Enter grams for each portion (1 to 5000).';
    else parsedPortions.push({ unit: p.unit, grams: g });
  }
  if (new Set(portions.map((p) => p.unit)).size !== portions.length) {
    portionError = 'Each portion unit can be used once.';
  }

  const { errors, warning } = validateCustomFood({
    name,
    kcal_100g: num(kcal),
    protein_100g: num(protein),
    fat_100g: num(fat),
    carbs_100g: num(carbs),
    portions: parsedPortions,
  });
  const show = (k: keyof CustomFoodErrors) => (submitted ? errors[k] : undefined);
  const valid = Object.keys(errors).length === 0 && portionError === null;

  const submit = () => {
    setSubmitted(true);
    if (!valid) return;
    add.mutate(
      {
        id: crypto.randomUUID(),
        name: name.trim(),
        kcal_100g: num(kcal) ?? 0,
        protein_100g: num(protein) ?? 0,
        fat_100g: num(fat) ?? 0,
        carbs_100g: num(carbs) ?? 0,
        portions: parsedPortions.map((p) => ({ unit: p.unit, grams: p.grams })),
      },
      {
        onSuccess: () => {
          toast.show('Food saved.', 'success');
          onDone();
        },
        onError: (e) =>
          toast.show(
            'code' in e && e.code === '23505'
              ? 'You already have a food with this name.'
              : "Couldn't save. Check internet and try again.",
            'error',
          ),
      },
    );
  };

  return (
    <form
      className="flex flex-col gap-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {hint && <p className="text-sm text-muted dark:text-muted-dark">{hint}</p>}
      <Input
        label="Name"
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={show('name')}
      />
      <p className="text-sm text-muted dark:text-muted-dark">Numbers per 100 g, from the label.</p>
      <Input
        label="Calories (kcal)"
        inputMode="decimal"
        value={kcal}
        onChange={(e) => setKcal(e.target.value)}
        error={show('kcal_100g')}
      />
      <div className="grid grid-cols-3 gap-2">
        <Input
          label="Protein (g)"
          inputMode="decimal"
          value={protein}
          onChange={(e) => setProtein(e.target.value)}
          error={show('protein_100g')}
        />
        <Input
          label="Fat (g)"
          inputMode="decimal"
          value={fat}
          onChange={(e) => setFat(e.target.value)}
          error={show('fat_100g')}
        />
        <Input
          label="Carbs (g)"
          inputMode="decimal"
          value={carbs}
          onChange={(e) => setCarbs(e.target.value)}
          error={show('carbs_100g')}
        />
      </div>
      {show('energy') && (
        <p role="alert" className="text-sm text-danger">
          {errors.energy}
        </p>
      )}
      {submitted && warning && <p className="text-sm text-muted dark:text-muted-dark">{warning}</p>}

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm">Portions (optional)</legend>
        {portions.map((p, i) => (
          <div key={i} className="flex items-end gap-2">
            <Select
              label="Unit"
              value={p.unit}
              onChange={(e) =>
                setPortions((all) =>
                  all.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)),
                )
              }
              options={PORTION_UNITS.map((u) => ({ value: u, label: u }))}
            />
            <Input
              label="Grams"
              inputMode="decimal"
              value={p.grams}
              onChange={(e) =>
                setPortions((all) =>
                  all.map((x, j) => (j === i ? { ...x, grams: e.target.value } : x)),
                )
              }
            />
            <Button
              variant="ghost"
              aria-label="Remove portion"
              onClick={() => setPortions((all) => all.filter((_, j) => j !== i))}
            >
              ✕
            </Button>
          </div>
        ))}
        {submitted && portionError && <p className="text-sm text-danger">{portionError}</p>}
        {portions.length < MAX_PORTIONS && (
          <Button
            variant="secondary"
            onClick={() =>
              setPortions((all) => [
                ...all,
                {
                  unit: PORTION_UNITS.find((u) => !all.some((p) => p.unit === u)) ?? 'katori',
                  grams: '',
                },
              ])
            }
          >
            Add portion
          </Button>
        )}
      </fieldset>

      <Button type="submit" loading={add.isPending}>
        Save food
      </Button>
    </form>
  );
}
