import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Disclaimer } from '../../components/Disclaimer';
import { useParq } from '../../hooks/useParq';
import { useProfile } from '../../hooks/useProfile';
import { useSession } from '../../hooks/useSession';
import { PARQ_CLEARANCE_MESSAGE, PARQ_QUESTIONS, PARQ_VERSION } from '../../lib/parq';

type Answer = boolean | null;

export default function Parq() {
  const navigate = useNavigate();
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: profile } = useProfile(userId);
  const { row, isPending, save } = useParq(userId, profile?.safety_flags ?? []);
  // null = not answered yet. Starts from the saved answers when they match the current questions.
  const [draft, setDraft] = useState<Answer[] | null>(null);
  if (isPending) return <p className="p-4">Loading…</p>;

  const saved: Answer[] | null = row && row.version === PARQ_VERSION ? row.answers : null;
  const answers: Answer[] = draft ?? saved ?? PARQ_QUESTIONS.map(() => null);
  const complete = answers.every((a) => a !== null);
  const anyYes = answers.some((a) => a === true);

  function set(i: number, value: boolean) {
    setDraft(answers.map((a, j) => (j === i ? value : a)));
  }

  async function onSave() {
    // Changed answers must be re-confirmed by a doctor, so doctor_cleared starts false again.
    const res = await save
      .mutateAsync({ answers: answers as boolean[], doctorCleared: false })
      .catch(() => null);
    if (res) navigate('/training');
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Health questions</h1>
      <p>
        A few health questions before you start training. Answer honestly; this is for your safety.
      </p>
      <ol className="flex flex-col gap-3">
        {PARQ_QUESTIONS.map((q, i) => (
          <li key={q}>
            <Card>
              <fieldset className="flex flex-col gap-3">
                <legend className="text-base">
                  {i + 1}. {q}
                </legend>
                <div className="flex gap-3">
                  {([true, false] as const).map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={answers[i] === v}
                      aria-label={`${v ? 'Yes' : 'No'}, question ${i + 1}`}
                      onClick={() => set(i, v)}
                      className={`min-h-[44px] flex-1 rounded-card border font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${answers[i] === v ? 'border-primary bg-primary text-[#0B0F14]' : 'border-muted/40 bg-surface text-text dark:bg-surface-dark dark:text-text-dark'}`}
                    >
                      {v ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </fieldset>
            </Card>
          </li>
        ))}
      </ol>
      {complete && anyYes && (
        <p role="status" className="text-warn">
          {PARQ_CLEARANCE_MESSAGE}
        </p>
      )}
      <Button
        onClick={() => void onSave()}
        disabled={!complete}
        loading={save.isPending}
        needsInternet
      >
        Save
      </Button>
      <Disclaimer />
    </main>
  );
}
