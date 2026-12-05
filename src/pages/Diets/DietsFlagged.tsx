import { Card } from '../../components/Card';
import { DOCTOR_MESSAGE, HELPLINE_MESSAGE } from '../../lib/safety';

/** The only thing a safety-flagged user sees on any diet route: no list, no hint of hidden content. */
export function DietsFlagged() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-8 pt-4 text-text dark:text-text-dark">
      <Card className="flex flex-col gap-3">
        <p role="status">{DOCTOR_MESSAGE}</p>
        <p>{HELPLINE_MESSAGE}</p>
      </Card>
    </main>
  );
}
