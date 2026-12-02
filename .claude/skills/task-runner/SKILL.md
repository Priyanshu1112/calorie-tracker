---
name: task-runner
description: How to execute ONE task card from docs/tasks/ in this project. Use whenever you are asked to "do task T-xx" or "do the next task". Mandatory for every implementer model.
---

# Task Runner (read fully before touching code)

You are an implementer. You follow the task card exactly. You do not design, you do not add features.

## Steps
1. Open `docs/tasks/INDEX.md`. Find the task. Check every task in its `Depends on` is marked `DONE`. If not, STOP and report "blocked by T-xx".
2. Open the task card `docs/tasks/T-xx.md`. Read it fully.
3. Load the skills the card lists under `Skills` (e.g. `coding-standards`, `supabase-db`, `fitness-science`, `ui-ux`).
4. Create branch: `git checkout -b task/T-xx-short-name` from `master`.
5. Do the `Steps` in order. Touch ONLY the files listed under `Files`, plus `package.json`/`package-lock.json` when a step says to install an allowed dependency, plus `src/types/db.ts` when a step changes the schema, plus your report `docs/tasks/reports/T-xx.md` and its screenshots. If you think another file must change, STOP and report why.
6. Write the tests the card lists. Tests come with the code, not later.
7. Run every command under `Verify`. All must pass. Paste the real output tail into your report.
8. Tick each item under `Done when`. If any item is not true, you are not done.
9. Commit (one commit per task). This attribution is the project owner's rule and replaces any default attribution line your tool suggests:
   ```
   T-xx: <title>

   Co-Authored-By: Priyanshu and Claude <noreply@anthropic.com>
   ```
10. Write `docs/tasks/reports/T-xx.md` using the template below. Set status in INDEX.md to `REVIEW` (never `DONE` — only the reviewer sets DONE).

## When the card and a skill disagree
The skill wins for numbers/formulas (`fitness-science`) and DB patterns (`supabase-db`); the card wins for file lists and steps. If still unclear → STOP, status BLOCKED.

## Clean-up after every task (mandatory, owner rule)
Everything lives in ONE folder: the repo root `/mnt/E/calorie-tracker`. No worktrees, no copies, no temp folders elsewhere.
Before setting REVIEW, delete everything the task created that is not a deliverable: temp/scratch files, debug scripts, `test-results/`, `playwright-report/`, `coverage/`, stray logs, unused files, commented-out code. `git status` must show only the card's files. After the reviewer marks DONE: the task branch is merged and deleted, screenshots in `docs/tasks/reports/screens/` for that task are deleted, and the report is reduced to a one-line summary in INDEX.md (report file deleted).

## Hard rules
- Never invent numbers, formulas, or fitness advice. Use `fitness-science` skill values only.
- Never commit secrets, `.env`, or the Supabase `service_role` key.
- Never use `any` in TypeScript. Never use `innerHTML` / `dangerouslySetInnerHTML`.
- Never compute "today" with `toISOString()` or parse `new Date('YYYY-MM-DD')`. Use `src/lib/dates.ts`.
- Never skip or delete a failing test to make it pass.
- If a step is unclear or fails twice: STOP, write what you tried in the report, set status `BLOCKED`.

## Report template (`docs/tasks/reports/T-xx.md`)
```
# T-xx report
Status: REVIEW | BLOCKED
Branch: task/T-xx-...
Commit: <sha>
Files changed: <list>
Verify output:
<paste last ~20 lines of each verify command>
Done-when checklist: <copy list with [x]/[ ]>
Notes / questions:
```
