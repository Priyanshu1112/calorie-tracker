# Moderation: shared recipes, comments, display names

The Author is the only moderator. Everything below is done in Supabase Studio (SQL editor) with the
service role. Clients can never change `hidden`, `report_count`, `user_bans` or `moderation_words`.

## What the system does by itself
- Word filter (`moderation_words`, English + romanised Hindi) on dish names, comments and display
  names; whole words only. Add or remove words with `insert into moderation_words (word) values ('x')`
  (lower-case).
- Limits: 5 shares, 20 comments (1 per 30 s) and 20 reports per user per 24 h.
- 3 distinct reporters hide a dish or a comment (`hidden = true`, dishes get `hidden_reason = 'reports'`).
  A hidden dish stays visible to its author, with the reason, and invisible to everyone else.

## Review queue (hidden by reports)
```sql
-- Hidden dishes waiting for review
select id, name, report_count, created_at from community_dishes
where hidden and deleted_at is null order by created_at;
-- Why they were reported
select dish_id, reason, note, created_at from community_reports where dish_id = '<dish id>';

-- Hidden comments
select id, dish_id, body, report_count from community_comments where hidden and deleted_at is null;
```

### Un-hide (report was wrong)
Delete the old report rows too, otherwise those reporters can never report it again and the next
3 reports would be counted from zero with the old reporters locked out.
```sql
delete from community_reports where dish_id = '<dish id>';
update community_dishes set hidden = false, hidden_reason = null, report_count = 0 where id = '<dish id>';
-- comments:
delete from community_reports where comment_id = '<comment id>';
update community_comments set hidden = false, report_count = 0 where id = '<comment id>';
```

### Keep hidden or remove
- Keep hidden: do nothing (the dish is no longer shown; the duplicate check still blocks a re-post).
- Remove: `update community_dishes set deleted_at = now() where id = '<dish id>';` (purged after 30 days
  by `purge_soft_deleted`). Comments: `update community_comments set deleted_at = now() where id = ...`.

### Wrong nutrition reports
Nutrition is computed from the ingredient foods, so a wrong value means a wrong food row or wrong
grams. Fix the `foods` row (curated data) and ask the author to share again, or remove the dish.

## Ban a repeat offender
```sql
insert into user_bans (user_id, reason) values ('<user id>', 'repeated abuse');
-- lift: delete from user_bans where user_id = '<user id>';
```
A banned user cannot share, rate, comment, report, copy or set a display name, and their dishes and
comments stop being visible to others. Nothing else about their account changes.

## Account deletion
Shared dishes stay but become anonymous (`author_id` set to null). The user's ratings, comments,
reports, copies and display name are deleted, and dish rating totals are corrected automatically.
