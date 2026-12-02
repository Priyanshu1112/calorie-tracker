# How development works

- **Implementers** (smaller/cheaper AI models): take ONE task card at a time and follow the `task-runner` skill exactly.
- **Reviewer** (Claude Opus, the monitor): checks each finished task with `docs/tasks/REVIEW.md`, then sets it to DONE or sends it back.
- **Author** (Priyanshu): does tasks marked `Owner: Author` (real-world steps, secrets, approvals).

Order: follow `INDEX.md` top to bottom. A task can start only when all its `Depends on` are DONE.
Statuses: TODO → IN PROGRESS → REVIEW → DONE (or BLOCKED / CHANGES).

Shared logic rule: pure logic lives in `supabase/functions/_shared/` (no Deno or browser APIs) and `src/lib/` re-exports it, so the app and Edge Functions use the same code. Server writes targets/adjustments; client never computes trusted values.
