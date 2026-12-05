# Physique Coach — project rules

Source of truth for scope: `PLAN.md`. Do not build features outside the current phase.

## Product rules
- Web app (PWA) only. Completely free for users. No paid features, no ads, never sell data.
- Be brutally honest about scope, feasibility and whether a feature will stand out.
- Fitness/nutrition logic must use established formulas (Mifflin-St Jeor, double progression, etc.) and cite them in code comments. No invented science.
- Safety: 18+ only; calorie floors (never below max(BMR, 1500 men / 1200 women)); safety screen blocks deficits for flagged users; disclaimer visible.
- User can override every suggestion; the system suggests, the user decides. Auto-adjustments need user "Accept".

## Code rules
- Stack: Vite + React + TypeScript + Tailwind + Supabase. Strict TS, no `any`.
- All business logic as pure functions in `src/lib/` with Vitest tests using known values.
- Every user table: `user_id` + RLS `user_id = auth.uid()`. Add a two-user RLS test for every new table.
- Never put the Supabase `service_role` key or any secret in client code or git.
- Store dates as user-local `date`; never derive the day from UTC timestamps.
- Food entries record their data source; only verified items get the ✓ badge.
- Respect licences: USDA (public domain), Open Food Facts (ODbL, attribute), wger (CC-BY-SA, attribute). Check IFCT permission before use.
- Camera features: process video on-device only; never upload frames.

## How work is done
- Implementers: pick the next task in `docs/tasks/INDEX.md` and follow the `task-runner` skill exactly. One task at a time.
- Reviewer: follow `docs/tasks/REVIEW.md`. Only the reviewer marks DONE.
- Project skills in `.claude/skills/`: task-runner, coding-standards, supabase-db, fitness-science, ui-ux, product-business.

- Coordinator (Opus) never writes code itself: it delegates every task to agents/sessions and only coordinates.
- After every task: remove all extra files; everything stays in this one folder (see task-runner "Clean-up").

## Workflow
- Before "done": run `npm run lint && npm run typecheck && npm test && npm run build` and read the output.
- UI changes: check at 360 px width and in the browser before claiming done.
- Every screen, sheet, dialog and form keeps its state across reload (ui-ux skill "State survives reload"): UI state in the URL, form drafts in sessionStorage, never health data in URLs.
- Small commits per feature; credit Priyanshu and Claude (see global rules).
