# Reviewer protocol (for the monitor model)

Run for every task in status REVIEW. Never trust the report alone — re-run everything.

1. `git fetch && git checkout task/T-xx-*`
2. Re-run every `Verify` command from the card. Read the output. Any failure → CHANGES.
3. `git diff master --stat` — only files listed in the card changed? Extra files → CHANGES (unless justified in report).
4. Read the full diff. Check:
   - Matches each Step and each Done-when item.
   - Numbers/formulas match `fitness-science` exactly (line by line for T-10, T-11, T-14).
   - No `any`, `ts-ignore`, `innerHTML`, `console.log`, `toISOString().slice`, `new Date('YYYY-MM-DD')`.
   - No secrets; `bash scripts/check-secrets.sh` passes.
   - New user tables: RLS on + two-user tests present.
   - Tests actually assert behaviour (not just "renders"); no skipped tests.
5. UI tasks: open the app at 360 px and 1280 px, light + dark; try the main flow by hand.
6. Write verdict at the bottom of `docs/tasks/reports/T-xx.md`:
   `Review: DONE | CHANGES — <list of exact fixes>` and update INDEX.md.
7. DONE → merge to master with `git merge --no-ff`, delete the branch, then clean up: delete `docs/tasks/reports/T-xx.md` and its screenshots, put a one-line summary + merge commit sha in the INDEX.md row, check `git status` is clean and no extra folders/worktrees exist. Commit the clean-up, then `git push origin master` (approved by the Author). Never push task branches.
9. Coordinator rule: the coordinator (Opus) never implements. It starts one implementer agent per task (or parallel agents for independent tasks touching different files), then runs this review through a separate reviewer agent, and only coordinates and reports.
8. Same task back in CHANGES twice → reviewer fixes it or rewrites the card (the card was unclear).
