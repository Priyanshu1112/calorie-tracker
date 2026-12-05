import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { communityErrorCode } from '../../api/community';
import type { ReportReason } from '../../api/community';
import { postedDietErrorText } from '../../api/postedDiets';
import { useCommunityMutations } from '../../hooks/useCommunityDish';
import { usePostedDietMutations } from '../../hooks/usePostedDiets';
import { REPORT_NOTE_MAX, communityMessage } from '../../lib/community';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'wrong_nutrition', label: 'Wrong nutrition' },
  { value: 'spam', label: 'Spam' },
  { value: 'abuse', label: 'Abuse' },
  { value: 'other', label: 'Other' },
];

export type ReportTarget =
  { dishId: string } | { commentId: string } | { dietId: string } | { dietCommentId: string };

function ReportForm({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const toast = useToast();
  const community = useCommunityMutations();
  const diets = usePostedDietMutations();
  const isDiet = 'dietId' in target || 'dietCommentId' in target;
  const report = isDiet ? diets.report : community.report;
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return;
        setError(null);
        const trimmed = note.trim() === '' ? undefined : note.trim();
        const done = {
          onSuccess: () => {
            toast.show('Thanks, we will review it', 'success');
            onClose();
          },
        };
        if ('dietId' in target || 'dietCommentId' in target) {
          diets.report.mutate(
            { target, reason, note: trimmed },
            { ...done, onError: (err) => setError(postedDietErrorText(err)) },
          );
        } else {
          community.report.mutate(
            { target, reason, note: trimmed },
            {
              ...done,
              onError: (err) => setError(communityMessage(communityErrorCode(err.message))),
            },
          );
        }
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm">Why are you reporting this?</legend>
        {REASONS.map((r) => (
          <label key={r.value} className="flex min-h-[44px] items-center gap-3">
            <input
              type="radio"
              name="report-reason"
              className="h-5 w-5 accent-primary"
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
            />
            <span>{r.label}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor="report-note" className="text-sm">
          Note (optional)
        </label>
        <textarea
          id="report-note"
          value={note}
          maxLength={REPORT_NOTE_MAX}
          rows={3}
          onChange={(e) => setNote(e.target.value)}
          className="rounded-card border border-muted/40 bg-surface p-3 text-base text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-surface-dark dark:text-text-dark"
        />
        <span className="text-xs text-muted dark:text-muted-dark">
          {note.length}/{REPORT_NOTE_MAX}
        </span>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" needsInternet disabled={reason === null} loading={report.isPending}>
        Send report
      </Button>
    </form>
  );
}

/** Report a dish or a comment: reason (required) and an optional note of up to 300 characters. */
export function ReportSheet({
  target,
  onClose,
}: {
  target: ReportTarget | null;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={target !== null} onClose={onClose} title="Report">
      {target && <ReportForm target={target} onClose={onClose} />}
    </BottomSheet>
  );
}
