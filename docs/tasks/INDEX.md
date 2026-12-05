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


## Release v0.15 (Anime mode)
PLAN.md §4 "Release v0.15". Optional, default off. T-28/T-29 (v0.1 deploy + release check) stay ON HOLD by the Author's decision; v0.15 work does not wait for them.

| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-40 | DB + settings: anime_profiles, consent bump, export | AI | T-22, T-23 | DONE (Anime mode DB + settings, consent v2; merge bba7407) |
| T-41 | Vendor Sakuga VFX controls (lazy, reduced-motion safe) + About page | AI | T-40 | DONE (button/tabs/toast/progress vendored lazy, excluded from precache, toggle dropped; merge 367e95f) |
| T-42 | Logic: progress → avatar body, ranks, aura (pure, shared) | AI | T-11 | DONE (merge bbc3dbf) |
| T-43 | Parametric SVG avatar + avatar editor | AI | T-40, T-42 | DONE (SVG avatar + editor, muscle params exaggerated 2x for distinct bodies; merge b22d467) |
| T-46 | Avatar art upgrade: real anime face (big eyes, strand hair, shading) + body stages clearly distinct | AI | T-43 | DEFERRED (Author: after main features) |
| T-44 | Selfie → avatar features on-device (MediaPipe; allowlist step) | AI | T-46 | DEFERRED (after art upgrade) |
| T-45 | Anime on Today + weekly training arc, ranks, aura, power-ups | AI | T-41, T-42, T-46 | DEFERRED (after art upgrade) |

## Release v0.2 (Training)
PLAN.md §4 "Release v0.2". Numbers only from `fitness-science` → "Training (v0.2)".

| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-50 | DB: training schema (exercises, PAR-Q, programs, sessions, sets, suggestions) | AI | T-40 | DONE — training schema, API, export, consent v3 (merge ac0b4b3) |
| T-51 | PAR-Q style screen (gate before training) | AI | T-50 | DONE — PAR-Q screen + training gate, grants hardening 0014/0015 (f0c1c23) |
| T-52 | Exercise library (~60, own words) + 4 fixed templates | AI | T-50, T-42 | DONE — 63 exercises, 4 templates, volume rules, seed 0016 (398e9b3) |
| T-53 | Logic: double progression, deload, PRs, start loads | AI | T-52 | DONE — progression, deload, Epley PRs, start loads (b9fb87e) |
| T-54 | Pick template + workout logger + rest timer + last session | AI | T-51, T-52, T-53 | DONE (merge 9bc84ab: pick template, logger, rest timer, last session) |
| T-55 | Progression/deload suggestions (Accept), PRs, measurements progress | AI | T-54, T-19 | DONE (d6896fd): suggestions never applied without Accept, PRs (work sets, no PR on first session), Progress page |
| T-56 | Anime × training: PR burst + training consistency | AI | T-45, T-55 | DEFERRED (with T-45) |

## Next: former "ideas" (cards written 2026-12-04)
Author decision 2026-12-04: build after v0.2, before deployment.
Migration numbers assume merge order T-60 (0017), T-61b (0018) (T-63 dropped); if the order changes, take the next free number. Consent bumps: T-60 → v4.
| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-60 | Barcode scanning: ZXing on-device, OFF lookup from browser, `off_products` (RPC-only writes), ODbL attribution, consent v4 | AI | T-17, T-18, T-25 | DONE (merge 27ce2c6) |
| T-61a | Logic: deterministic meal plan generator, swaps, grocery list (pure, _shared) | AI | T-18, T-31 | DONE (merge 240e38f) |
| T-61b | Meal plan screen: 7-day plan, swaps, grocery list, log from plan; meal_plans tables; disabled for flagged/hidden targets | AI | T-61a, T-32 | DONE (cb995d2: 7-day meal plan, swaps, grocery list, log from plan; flagged/hidden target disabled; useExercises persist fix) |
| T-62a | Form check engine: MediaPipe Pose self-hosted (allowlist tasks-vision 1.3.0) + generic data-driven rules engine (tiers A/B/C, reps + hold) | AI | T-54 | DONE 56fc26f (engine + self-hosted Pose; hip strictly below knee) |
| T-62d | Form check rule table: all 63 exercises (A 7 / B 41 / C 15), data only, completeness tests | AI | T-62a | DONE (664744b) |
| T-62b | Live camera form check screen (lazy, opt-in, tier-honest links, no frames uploaded, prefill only) | AI | T-62d | TODO |
| T-62c | Form check from a recorded video, on-device only (object URL, 200 MB / 3 min, 15 fps sampling, network test) | AI | T-62b | TODO |
| T-63 | Strava sync: activity:read, Vault tokens, 7-day cache + purge, deauth webhook, kcal info only (Author: register app, secrets, capacity request) | AI + Author | T-54, T-22, T-26 | DROPPED — Author decision 2026-12-04 ("leave this") |
| T-64 | Fitbit / Google Health sync | Author | Author decision | DROPPED (Author decision 2026-12-04: Google Health API restricted scopes need paid yearly CASA assessment; breaks free rule) |

## Release v0.3 (Community)
Author decision 2026-12-05 (moves "social" out of the PLAN.md §4 ideas parking lot; product rules unchanged: free, no ads, no data selling).
Migration numbers: T-66a (0019), T-66b use_dish fix (0020), T-67a (0021, social), T-67b next free (0022); if the order changes, take the next free number. Consent bumps: T-66a → v5, T-67a → v6. T-16b has no migration (seed only).
| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-16b | ~200 more estimated Indian dishes (shakes, drinks, cheela, egg breakfasts, regional) via USDA recipe pipeline | AI | T-16 | DONE (201 dishes, 351 total; merge 06e7ae5) |
| T-66a | Community dishes DB: share/rate/comment/report RPCs, server-computed nutrition, moderation, bans, consent v5 (0019) | AI | T-31, T-32, T-16b | DONE (community tables + RPCs, view-only reads, anon dishes never leak author, display names normalised; merge a8d098d) |
| T-66b | Community dishes UI: share named/anonymous, search below curated, dish page, accuracy rating, comments, report, copy | AI | T-66a | DONE (community dishes UI, use_dish reuses copy via 0020; merge 6bf5497) |
| T-67a | Social profiles: public/anonymous, self-declared roles "· not verified", follow, search, consent v6 (0021) | AI | T-66a | DONE — f43067c: public/anonymous profiles with consent v6, self-declared roles "· not verified", follow + search, follow rate limit on follow_log |
| T-67b | Posted diets DB: publish RPC with hard calorie floor, viewer safety gate, flagged users see nothing (0022) | AI | T-67a, T-61b | DONE (merge 83393a3: publish floor gate + CHECK, viewer gate on stored and live kcal, flagged see nothing) |
| T-67c | Posted diets UI: publish from plan, feed, diet page, rate/comment/report, copy to my plan | AI | T-67b, T-66b | DONE (merge 160771c; publish floor gate, Following/All feed, diet page with viewer gate, flagged see doctor text only) |
| T-68 | Role verification (certificates / GST) — placeholder, needs Author decisions | Author | T-67a | TODO (not ready) |

## Release v0.4 (Social engagement)
Cards written 2026-12-05; queue after the form-check cards T-62a/d/b/c. Open questions for the Author sit at the bottom of each card.
Migration numbers: T-70a (0023), T-71a (0024), T-72a (0025), T-73a (0026); if the order changes, take the next free number. Consent bumps: T-71a → v7, T-72a → v8, T-73a → v9 (T-70a none). Every new table: supabase-db Grants, RLS, two-user pgTAP, export + delete (EXPORT_TABLES / export RPC).
| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-70a | Streaks logic + DB: pure `computeStreak` in `_shared`, rest days, ≤2 freezes/month (Author confirms), local dates, never rewards eating less | AI | T-54, T-12, T-04 | TODO |
| T-70b | Streaks UI: logging + workout chips, gentle reset copy, no kcal wording | AI | T-70a | TODO |
| T-71a | Friends leaderboard DB: opt-in, mutual follows (Author confirms), workouts/days logged/PRs only, no ids leaked, flagged excluded, consent v7 | AI | T-70a, T-67a, T-55 | TODO |
| T-71b | Friends leaderboard UI: opt-in sheet, weekly boards, flagged gate | AI | T-71a, T-70b | TODO |
| T-72a | Progress posts DB: workout/PR/meal posts to followers, server-built payload, likes/comments/reports/bans/rate limits, flagged no meal posts, consent v8 | AI | T-67a, T-66a, T-55 | TODO |
| T-72b | Progress posts UI: share sheets with preview, Progress feed, likes, comments, report | AI | T-72a, T-67c | TODO |
| T-73a | Challenges DB: workouts/log-days goals only, weight-loss blocked in DB, join by link/invite, progress from logs, consent v9 | AI | T-70a, T-71a, T-67a | TODO |
| T-73b | Challenges UI: create, share link, invite, join, progress board, flagged gate | AI | T-73a, T-71b | TODO |

## Rule retrofit: state survives reload (added 2026-12-05)
| ID | Title | Owner | Depends on | Status |
|---|---|---|---|---|
| T-74 | Retrofit ui-ux "State survives reload" to every existing screen: open sheets/dialogs/steps in URL params, form drafts via a shared `useDraft` (sessionStorage), never health data in URLs; reload e2e per screen. Run before T-62a. | AI | url-state (e852b19) | DONE (part 1, merge 45e1ef4) |
| T-74b | State survives reload, rest of T-74: Training pages (WorkoutLogger, ExerciseCard, RestTimer, PickTemplate, Parq, Progress), PlanDay/GroceryList, CheckIn/AdjustmentCard, Settings sub-pages (Reminders, Anime, AvatarEditor, ExportData, DeleteAccount), DisplayNameSheet and ShareRecipeSheet, MealSection quick-add/template panels, confirm sheets (Copy yesterday, Copy to plan), Login email field, picked-food restore in FoodPicker, template-editor nested Back (one Back closes the sheet). Reuse `useDraft`/`useUrlDialog`; reload e2e each. | AI | T-74 | TODO |
