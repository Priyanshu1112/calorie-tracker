# Task index — Release v0.1 (Nutrition)

| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-00 | Author tasks (checklist, each item due before a later card) | Author | — | ONGOING |
| T-01 | Scaffold app + tooling — Vite+React+TS+Tailwind scaffold, old app in legacy/ (merge 7f9a917) | AI | — | DONE |
| T-02 | CI pipeline (needs GitHub repo from T-00) | AI | T-01 | DONE (CI green: https://github.com/Priyanshu1112/calorie-tracker/actions/runs/46983185983) — ci.yml web/db/e2e + check-secrets.sh; merge f9624ef |
| T-03 | Local Supabase + DB helpers — local stack, set_updated_at, pgTAP helpers via \ir, supabase client + e2e admin (merge 27d65a0) | AI | T-01 | DONE |
| T-04 | Date utilities | AI | T-01 | DONE — pure shared date utils + TZ tests (45ee4b8) |
| T-05 | UI component kit | AI | T-01 | DONE — 13 UI components + dev page, tests, screenshots spec; muted light #5B6774 (d68e0b1) |
| T-06 | DB: profiles + age gate | AI | T-03 | DONE — profiles table, 18+ age gate (user tz, +1d), timezone check, 4 RLS policies, pgTAP tests (9b63159) |
| T-07 | DB: foods + logs + templates — foods (tsvector+GIN, read-only), user_foods, food_logs, day_status, meal_templates(+items), composite FKs, RLS + two-user pgTAP (merge 6256d6c) | AI | T-06 | DONE |
| T-08 | DB: weights + measurements | AI | T-06 | DONE — weights (skill template) + measurements, partial unique (user_id,date), soft-delete re-insert, two-user RLS pgTAP, api (merge baa1647) |
| T-09 | DB: targets + adjustments + RPCs | AI | T-06 | DONE — targets+adjustments SELECT-only RLS, respond_adjustment RPC (definer, tz date_from, newMacros), api helpers (merge a8c027d) |
| T-10 | Logic: targets + safety | AI | T-04 | DONE — BMR/TDEE/goal offsets/macros + hard safety limits, exact-value tests (merge 06b2164) |
| T-11 | Logic: trend + adaptive | AI | T-04, T-10 | DONE — EMA trend, LSQ slope, weeklyAdjust steps 0-12 + 11b (merge 8b97af9) |
| T-12 | Logic: portion units (UNITS, toGrams, nutritionFor, availableUnits) | AI | T-01 | DONE (d3623c0) |
| T-13 | Auth + routing | AI | T-05, T-06 | DONE — magic-link + Google login, session/profile guards, AppShell+BottomNav routing, touchActive once/day, DEV-only /dev/components, playwright loads .env.local (merge 50053bc) |
| T-14 | Edge Functions: targets + weekly-adjust | AI | T-09, T-10, T-11 | DONE — targets (override, hidden=nulls) + weekly-adjust (idempotent per weekStart) Edge Functions, 0011 nullable hidden targets (merge 30cba58) |
| T-15 | Onboarding + safety screen | AI | T-13, T-14 | DONE — onboarding 5 steps (default goal per physique, auto timezone), safety screen hides kcal for flags, under-18 block incl. DB AGE_UNDER_18; 3 E2E cases (merge a630c9a) |
| T-16 | Indian dishes (150, estimated from USDA recipes) | AI | T-07, T-12, T-30, T-31 | DONE — 150 dishes from USDA recipes (data/recipes, estimated, verified=false); merge 33499c5 |
| T-17 | Today page + add food | AI | T-15, T-16 | DONE — Today page, add-food sheet, tiered search ranking, Estimated label (merge 3786061) |
| T-18 | Fast logging (templates, copy, recent, custom, day complete) | AI | T-17 | DONE — Recent, favourites, templates, copy yesterday, custom food, day complete, quick add; kcal hidden for flagged/hidden-target users (merge f750d60) |
| T-19 | Weight page + chart | AI | T-08, T-11, T-13 | DONE — weight input, 30/90-day uPlot chart + EMA, weekly trend, measurements; merge 44b87b3 |
| T-20 | Weekly check-in screen | AI | T-14, T-18, T-19 | DONE (ff3bc29) |
| T-21 | Settings + target override | AI | T-15 | DONE |
| T-22 | Export + delete account | AI | T-21 | DONE — export-data + delete-account Edge Functions (JWT-identified, service role server-only), deletion_log (sha256 hash only), CSV/JSON export UI, goodbye page (merge 45c3e26) |
| T-23 | Consent + legal pages (draft, no lawyer) | AI | T-15 | DONE |
| T-24 | Daily push reminder | AI | T-21 | DONE — send-reminders Edge Function (secret-checked, local-tz 15-min window incl. midnight wrap, 410 soft-delete), push_subscriptions + cron, Reminders page, sw-push; manual Android push check pending T-25/T-28 (merge 43a6172) |
| T-25 | PWA + offline read | AI | T-17 | DONE — injectManifest SW (one SW, imports sw-push, offline navigation fallback), update prompt, RQ cache in IndexedDB (7 d, cleared on sign-out, nulls not persisted), OfflineChip + needsInternet buttons, manifest; Lighthouse installable passes (merge 6712fe0) |
| T-26 | DPDP jobs + encrypted backups | AI + Author | T-22, T-24, T-31 | DONE — purge_soft_deleted cron (30 d, FK-safe), inactivity function (notice then erase after 48 h, needs RESEND key), age-encrypted weekly backup, breach + retention docs. Author steps pending (Vault URL, deploy, RESEND key, backup secrets): docs/author-steps.md (merge 4098da9) |
| T-27 | Migrate old data | — | — | SKIPPED (start fresh) |
| T-28 | Deploy + CSP + Sentry | AI + Author | T-25 | TODO |
| T-30 | USDA ingredient import | AI | T-07 | DONE — SR Legacy seed (6637 foods), source_type + usda_fdc_id; merge 45236cf |
| T-31 | DB + logic: recipes | AI | T-07, T-12 | DONE |
| T-32 | Recipe builder UI | AI | T-17, T-30, T-31 | DONE — recipe builder UI: editor, oil step, My recipes tab, USDA/Recipe badges (merge ec75b3f) |
| T-29 | Release check (E2E, Lighthouse, parity) | Reviewer | all (incl. T-30–T-32) | TODO |

v0.2 (Training) cards will be written after v0.1 ships, from PLAN.md §4 v0.2.
