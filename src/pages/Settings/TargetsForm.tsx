import { useState } from 'react';
import { useDraft } from '../../hooks/useDraft';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { computeTarget } from '../../api/functions';
import type { Profile } from '../../api/profiles';
import { currentTarget } from '../../api/targets';
import type { Target } from '../../api/targets';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { useToast } from '../../components/Toast';
import { localToday } from '../../lib/dates';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../lib/safety';

const fmt = (n: number) => Math.round(n).toLocaleString('en-IN');

// Plain-English text for the limit the function applied. The last code in clampedBy is the one
// that decided the final number (floor and BMI rule only raise kcal), so it names the sentence.
const LIMIT_NAMES: Record<string, string> = {
  FLOOR: 'minimum safe calories',
  MAX_DEFICIT: 'maximum 25% deficit',
  MAX_SURPLUS: 'maximum +500 surplus',
  LOW_BMI_NO_DEFICIT: 'no deficit below BMI 18.5',
};

export function clampMessage(kcal: number, clampedBy: readonly string[]): string | null {
  const last = clampedBy[clampedBy.length - 1];
  if (last === undefined) return null;
  const k = fmt(kcal);
  const text =
    last === 'FLOOR'
      ? `Minimum safe calories for you is ${k}.`
      : last === 'MAX_DEFICIT'
        ? `The biggest safe calorie cut for you gives ${k}.`
        : last === 'MAX_SURPLUS'
          ? `The biggest safe calorie surplus for you gives ${k}.`
          : last === 'LOW_BMI_NO_DEFICIT'
            ? `Your BMI is under 18.5, so we won't go below your maintenance calories (${k}).`
            : `We adjusted your number to ${k}.`;
  return `${text} Limit applied: ${clampedBy.map((c) => LIMIT_NAMES[c] ?? 'safety limit').join(', ')}.`;
}

// Whole kcal number above 0; the targets function then applies the hard safety limits.
export function parseOverride(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

function sourceText(source: string): string {
  return source === 'manual' ? 'Set by you' : 'Worked out from your profile';
}

export default function TargetsForm({ profile, userId }: { profile: Profile; userId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const flagged = profile.safety_flags.length > 0;
  // Typed kcal override is a session draft (never in the URL); cleared once applied.
  const [text, setText, clearText] = useDraft('targets-kcal', '');
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [clamp, setClamp] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['target', userId],
    enabled: !flagged,
    queryFn: async (): Promise<Target | null> => {
      const { data, error: err } = await currentTarget(localToday(profile.timezone));
      if (err) throw err;
      return data;
    },
  });

  if (flagged) {
    return (
      <Card className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Your targets</h2>
        <p role="status">{DOCTOR_MESSAGE}</p>
        <p>{HELPLINE_MESSAGE}</p>
      </Card>
    );
  }

  async function apply(override?: number) {
    setSaving(true);
    setClamp(null);
    try {
      const res = await computeTarget(override);
      if (res.error || !res.data) {
        toast.show("Couldn't update your targets. Check internet and try again.", 'error');
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ['target', userId] });
      const kcal = res.data.target.kcal;
      if (kcal !== null) setClamp(clampMessage(kcal, res.data.clampedBy));
      clearText();
    } finally {
      setSaving(false);
    }
  }

  function submit() {
    const n = parseOverride(text);
    if (n === null) {
      setError('Enter your calories as a whole number, like 2200.');
      return;
    }
    setError(undefined);
    void apply(n);
  }

  const target = query.data;
  const hasNumbers = target && !target.hidden && target.kcal !== null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Your targets</h2>
      {query.isError ? (
        <p role="alert">Couldn't load your targets. Check internet and refresh.</p>
      ) : hasNumbers ? (
        <>
          <p>
            <span data-testid="settings-kcal" className="text-[40px] font-semibold">
              {Math.round(target.kcal ?? 0)}
            </span>{' '}
            <span className="text-sm text-muted dark:text-muted-dark">kcal a day</span>
          </p>
          <p>
            Protein {Math.round(target.protein_g ?? 0)} g · Fat {Math.round(target.fat_g ?? 0)} g ·
            Carbs {Math.round(target.carbs_g ?? 0)} g
          </p>
          <p className="text-sm text-muted dark:text-muted-dark">
            Source: {sourceText(target.source)}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted dark:text-muted-dark">
          {query.isPending ? 'Loading…' : 'No target yet. Save your profile to work one out.'}
        </p>
      )}
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input
          label="Your own calories (kcal a day)"
          type="number"
          inputMode="numeric"
          value={text}
          error={error}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" loading={saving} needsInternet>
          Set my own calories
        </Button>
      </form>
      {clamp && (
        <p role="status" data-testid="clamp-message" className="border-l-4 border-warn pl-3">
          {clamp}
        </p>
      )}
      {target?.source === 'manual' && (
        <Button variant="secondary" loading={saving} needsInternet onClick={() => void apply()}>
          Use the calculated target
        </Button>
      )}
      <p className="text-sm text-muted dark:text-muted-dark">
        This is a suggestion. Safety limits always apply to the number you set.
      </p>
    </Card>
  );
}
