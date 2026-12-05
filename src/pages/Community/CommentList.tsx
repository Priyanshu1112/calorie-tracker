import { useState } from 'react';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { communityErrorCode } from '../../api/community';
import { useCommunityComments, useCommunityMutations } from '../../hooks/useCommunityDish';
import { COMMENT_MAX, communityMessage } from '../../lib/community';
import { useDraft } from '../../hooks/useDraft';
import { ReportSheet, useReportParam } from './ReportSheet';
import type { ReportTarget } from './ReportSheet';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Comments of a dish (newest first, 20 per page) with the comment box. */
export function CommentList({ dishId, canComment }: { dishId: string; canComment: boolean }) {
  const toast = useToast();
  const comments = useCommunityComments(dishId);
  const { comment, removeComment } = useCommunityMutations();
  // Unsent comment is a session draft so a reload keeps it; cleared once posted.
  const [body, setBody, clearBody] = useDraft(`comment:${dishId}`, '');
  const [error, setError] = useState<string | null>(null);
  const report = useReportParam(['comment']);
  const reporting = report.target;
  const setReporting = (t: ReportTarget | null) => (t ? report.open(t) : report.close());
  const rows = comments.data?.pages.flat() ?? [];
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
              { dishId, body: trimmed },
              {
                onSuccess: () => {
                  clearBody();
                  toast.show('Comment posted', 'success');
                },
                onError: (err) =>
                  setError(communityMessage(communityErrorCode(err.message), 'comment')),
              },
            );
          }}
        >
          <label htmlFor="comment-body" className="text-sm">
            Add a comment
          </label>
          <textarea
            id="comment-body"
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
                      { commentId: c.id, dishId },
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
                  onClick={() => setReporting({ commentId: c.id })}
                >
                  Report
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {comments.hasNextPage && (
        <Button
          variant="secondary"
          loading={comments.isFetchingNextPage}
          onClick={() => void comments.fetchNextPage()}
        >
          Load more
        </Button>
      )}
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </section>
  );
}
