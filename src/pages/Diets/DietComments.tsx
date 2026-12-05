import { useState } from 'react';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { postedDietErrorText } from '../../api/postedDiets';
import { usePostedDietComments, usePostedDietMutations } from '../../hooks/usePostedDiets';
import { COMMENT_MAX } from '../../lib/community';
import { useDraft } from '../../hooks/useDraft';
import { ReportSheet, useReportParam } from '../Community/ReportSheet';
import type { ReportTarget } from '../Community/ReportSheet';

const PAGE = 20;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Comments of a posted diet (newest first, 20 at a time) with the comment box. */
export function DietComments({ dietId, canComment }: { dietId: string; canComment: boolean }) {
  const toast = useToast();
  const comments = usePostedDietComments(dietId, true);
  const { comment, removeComment } = usePostedDietMutations();
  // Unsent comment is a session draft so a reload keeps it; cleared once posted.
  const [body, setBody, clearBody] = useDraft(`diet-comment:${dietId}`, '');
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const report = useReportParam(['dietcomment']);
  const reporting = report.target;
  const setReporting = (t: ReportTarget | null) => (t ? report.open(t) : report.close());
  const all = comments.data ?? [];
  const rows = all.slice(0, shown);
  const trimmed = body.trim();

  return (
    <section aria-label="Comments" className="flex flex-col gap-3">
      <h2 className="text-xl">Comments</h2>
      {canComment && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed === '') return;
            setError(null);
            comment.mutate(
              { id: dietId, body: trimmed },
              {
                onSuccess: () => {
                  clearBody();
                  toast.show('Comment posted', 'success');
                },
                onError: (err) => setError(postedDietErrorText(err)),
              },
            );
          }}
        >
          <label htmlFor="diet-comment-body" className="text-sm">
            Add a comment
          </label>
          <textarea
            id="diet-comment-body"
            value={body}
            maxLength={COMMENT_MAX}
            rows={3}
            onChange={(e) => setBody(e.target.value)}
            className="rounded-card border border-muted/40 bg-surface p-3 text-base text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary dark:bg-surface-dark dark:text-text-dark"
          />
          <span className="text-xs tabular-nums text-muted dark:text-muted-dark">
            {body.length}/{COMMENT_MAX}
          </span>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" needsInternet disabled={trimmed === ''} loading={comment.isPending}>
            Post comment
          </Button>
        </form>
      )}
      {comments.isError && (
        <p className="text-sm text-danger">Couldn't load comments. Check internet and refresh.</p>
      )}
      {comments.data && rows.length === 0 && (
        <p className="text-sm text-muted dark:text-muted-dark">No comments yet.</p>
      )}
      <ul aria-label="Comment list" className="flex flex-col gap-2">
        {rows.map((c) => (
          <li key={c.id} className="rounded-card bg-surface p-3 dark:bg-surface-dark">
            <p className="whitespace-pre-wrap break-words">{c.body}</p>
            <div className="mt-1 flex items-center justify-between text-sm text-muted dark:text-muted-dark">
              <span>
                {c.is_mine ? 'You · ' : ''}
                {formatDate(c.created_at)}
                {c.hidden ? ' · Hidden pending review' : ''}
              </span>
              {c.is_mine ? (
                <Button
                  variant="ghost"
                  needsInternet
                  aria-label="Delete your comment"
                  onClick={() =>
                    removeComment.mutate(
                      { commentId: c.id, id: dietId },
                      {
                        onError: () =>
                          toast.show("Couldn't delete. Check internet and try again.", 'error'),
                      },
                    )
                  }
                >
                  Delete
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  aria-label="Report comment"
                  onClick={() => setReporting({ dietCommentId: c.id })}
                >
                  Report
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {all.length > shown && (
        <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
          Load more
        </Button>
      )}
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </section>
  );
}
