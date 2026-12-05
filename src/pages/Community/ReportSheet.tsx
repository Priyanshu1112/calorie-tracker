import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { communityErrorCode } from '../../api/community';
import type { ReportReason } from '../../api/community';
import { postedDietErrorText } from '../../api/postedDiets';
import { useCommunityMutations } from '../../hooks/useCommunityDish';
import { draftKey, removeDraft, useDraft } from '../../hooks/useDraft';
import { useUrlDialog } from '../../hooks/useUrlDialog';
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

type ReportKind = 'dish' | 'comment' | 'diet' | 'dietcomment';

function targetParam(t: ReportTarget): string {
  if ('dishId' in t) return `dish:${t.dishId}`;
  if ('commentId' in t) return `comment:${t.commentId}`;
  if ('dietId' in t) return `diet:${t.dietId}`;
  return `dietcomment:${t.dietCommentId}`;
}

const ID_RE = /^[0-9a-fA-F-]{1,64}$/;

/** Parse ?report=<kind>:<id>; only kinds this caller handles, ids that look like uuids. */
export function parseReportParam(
  raw: string | null,
  kinds: readonly ReportKind[],
): ReportTarget | null {
  if (raw === null) return null;
  const i = raw.indexOf(':');
  const kind = raw.slice(0, i);
  const id = raw.slice(i + 1);
  if (i < 0 || !ID_RE.test(id) || !(kinds as readonly string[]).includes(kind)) return null;
  if (kind === 'dish') return { dishId: id };
  if (kind === 'comment') return { commentId: id };
  if (kind === 'diet') return { dietId: id };
  return { dietCommentId: id };
}

/** Which report sheet is open lives in ?report= (Back closes it, a reload keeps it). */
export function useReportParam(kinds: readonly ReportKind[]) {
  const url = useUrlDialog();
  const target = parseReportParam(url.params.get('report'), kinds);
  return {
    target,
    open: (t: ReportTarget) => url.open({ report: targetParam(t) }),
    close: () => url.close(['report']),
  };
}

const reportFormId = (t: ReportTarget) => `report:${targetParam(t)}`;

function ReportForm({ target, onClose }: { target: ReportTarget; onClose: () => void }) {
  const toast = useToast();
  const community = useCommunityMutations();
  const diets = usePostedDietMutations();
  const isDiet = 'dietId' in target || 'dietCommentId' in target;
  const report = isDiet ? diets.report : community.report;
  // Draft (reason + note) survives a reload; cleared on send or cancel.
  const [draft, setDraft, clearDraft] = useDraft(reportFormId(target), { reason: '', note: '' });
  const reason = REASONS.find((r) => r.value === draft.reason)?.value ?? null;
  const note = draft.note;
  const setReason = (v: ReportReason) => setDraft((d) => ({ ...d, reason: v }));
  const setNote = (v: string) => setDraft((d) => ({ ...d, note: v }));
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
            clearDraft();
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
  const { pathname } = useLocation();
  const cancel = () => {
    if (target) removeDraft(draftKey(pathname, reportFormId(target)));
    onClose();
  };
  return (
    <BottomSheet open={target !== null} onClose={cancel} title="Report">
      {target && <ReportForm target={target} onClose={onClose} />}
    </BottomSheet>
  );
}
