# Physique Coach — Web App Plan (v4, after review rounds 1–3)

> **Positioning:** "Free MacroFactor for Indian food." Log Indian meals fast; the app learns your real metabolism and adjusts your calories every week. Plus a simple gym plan for your body goal.
> Status: PLANNING. No development until all 3 reviews pass and the pre-work in §0 is done.

---

## 0. Pre-work before Week 1 (blockers)
| # | Task | Owner |
|---|---|---|
| P1 | (Author declined 2026-12-03, no sensitive data) Rotate the Supabase account password stored in plaintext in `fix_db.js`, then delete `fix_db.js` (untracked, never committed, but on disk). | Author |
| P2 | Run `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not relrowsecurity;` on live DB; fix any table with RLS off. | Author + Claude |
| P3 | Take a `pg_dump` of the current database (migration test copy + backup). | Author |
| P4 | (Optional, any time before public beta) 5 short interviews with Indian gym-goers (15 min each): what they use now (HealthifyMe? nothing?), would they switch for free adaptive calories? Kill or adjust plan based on answers. | Author |
| P5 | Check current Supabase free-tier limits and DPDP Rules dates on official pages; update §10/§11 if different. | Claude |
| P6 | Licence decisions recorded (see §11.4). | Author |

## 1. Who it is for
Indian gym-goers aged 18–35 who want to gain muscle, lose fat, or maintain.
**Not for (v1):** under-18s, pregnant/breastfeeding users, people with medical conditions or eating-disorder history (they get a "see a doctor" screen and maintenance-only mode with no calorie number shown).

## 2. What makes it stand out (ordered by strength)
1. **Free weekly adaptive calories** — MacroFactor has this but is paid; HealthifyMe free does not.
2. **Indian food logging that is fast and accurate** — katori/roti/piece portions, meal templates, copy yesterday, and a recipe builder for any home-cooked dish (oil/ghee always asked).
3. **Weekly check-in** — one screen: weight trend, average intake, what changes and why.
4. **Physique goal** (V-taper etc.) — sets calorie direction now; custom training emphasis in Phase 2.

Honest note: the workout logger is NOT a differentiator (Hevy/Strong/wger are free and better). Keep it simple.

## 3. Constraints
- Web app only (installable PWA). Completely free. No ads. Never sell data.
- Solo, part-time (~15 h/week). Not a coach → established formulas and standard training principles only.
- Costs: see §10 (budget for Supabase Pro once database > ~300 MB).

## 4. Scope

### Release v0.1 — Nutrition (target end of Week 9)
| # | Feature | Details |
|---|---|---|
| 1 | Account | Supabase magic link + Google login. |
| 2 | Age gate | Date of birth required; under-18 blocked by DB check constraint/trigger, not just UI. Under-18 data deleted if discovered. |
| 3 | Onboarding | DOB, sex, height, weight, activity, goal (gain/lose/maintain), physique goal, diet type, allergies, timezone (auto-detected). |
| 4 | Safety screen | Medical conditions, pregnancy, eating-disorder history. Any "yes" → doctor message + Tele-MANAS 14416 + maintenance-only, no calorie number shown, no auto-adjust. BMI < 18.5 → "lose" goal blocked. |
| 5 | Consent | Standalone, itemised DPDP consent notice (plain English); withdraw as easily as given. |
| 6 | Targets | See §6 (formulas, floors, caps). User can override within safety limits. |
| 7 | Food log | Search, recent, favourites, meal templates, copy yesterday, custom food, quick-add kcal, "day complete" tick. Units: g, ml, katori, roti, piece, tbsp, cup. |
| 8 | Food database | **150 author-verified Indian cooked dishes** + **USDA SR Legacy raw ingredients** (imported offline, public domain, ~6–7k items). Grows via user custom foods and recipes. Each entry stores source. |
| 8b | Recipe builder | User builds any home dish from ingredients; oil/ghee question is mandatory; optional cooked weight; saved as a food with per-serving and per-100 g values. |
| 9 | Weight log | Upsert per day; EMA trend line. |
| 10 | Weekly adaptive adjust | Algorithm in §6.4. User must tap Accept. |
| 11 | Weekly check-in screen | Trend, avg intake, adherence, suggestion. |
| 12 | Daily reminder | One web push reminder (Android + iOS 16.4+ installed PWA; requested on user tap). Fallback: none, shown honestly in settings. |
| 13 | Data rights | Export (JSON/CSV); delete account via Edge Function (`auth.admin.deleteUser`, cascades). |
| 14 | Legal pages | Privacy policy, Terms of Service (limitation of liability), disclaimer (not medical advice, not a medical device, not from a registered dietitian), grievance contact. |
| 15 | PWA | Installable; cached reads offline; **writes need connection** (clear message). Update prompt on new version. |

### Release v0.2 — Training (target end of Week 15)
| # | Feature | Details |
|---|---|---|
| 1 | PAR-Q+ style screen | Before any training plan; "yes" answers → doctor clearance message. |
| 2 | Fixed templates | 3-day full body, 4-day upper/lower, 6-day PPL, home (bodyweight/dumbbell) version. ~60 exercises written by us. |
| 3 | Workout logger | Sets × reps × weight, rest timer, last session shown. |
| 4 | Progression suggestion | Double progression; suggests +2.5 kg (upper and lower) when top of rep range hit on all sets. **Suggestion only, never auto-applied.** Conservative beginner start loads. |
| 5 | Deload | Suggest ~40% fewer sets every 6th week or after 2 stalled sessions. |
| 6 | Safety copy | "Stop if you feel pain or dizziness." |
| 7 | Progress | Measurements (waist, chest, arm, shoulder), personal records. |

### Release v0.15 — Anime mode (after v0.1 ships, before v0.2; ~4 tasks)
Optional look, switched on in Settings (default off). Original art only — no characters, names or art from any existing anime. Motion style inspired by Sakuga VFX (github.com/finktheartist/sakuga-vfx, MIT — attribute in About).

| # | Feature | Details |
|---|---|---|
| 1 | Anime controls | Buttons, toggles, sliders, tabs, toasts, progress ring/bars react like anime: squash/overshoot springs, impact bursts, speed lines, manga SFX words ("LOGGED!", "TARGET HIT!"). Honour `prefers-reduced-motion` (static fallback). No new runtime deps beyond the allowlist; vendor the MIT files with licence header. |
| 2 | Avatar from selfie (on-device) | Optional. Camera/photo runs **only in the browser** (MediaPipe Face Landmarker); extracts features only: skin tone, hair colour/length, face shape, beard, glasses. **The photo is never uploaded or stored**; only the chosen feature values are saved. User can edit every feature by hand or skip the selfie. Not a photo filter: the face is drawn from our own layered SVG parts, so no AI image model, no cost, no copyright-trained style. |
| 3 | Body that follows real progress | Parametric SVG body (shoulder width, waist, arm/chest size, body-fat look). Driven by real data only: weight trend (EMA) vs start, logged measurements (waist, chest, arm, shoulder), physique goal (sets the target silhouette), and in v0.2 training consistency/PRs. Changes are gradual (max one step per weekly check-in), shown as "direction", never as a promise of the user's real body. |
| 4 | Personal selections | Outfit, colour theme, aura colour, pose, SFX on/off, intensity (calm / normal / hype). |
| 5 | Goal theme | Physique goal picks the default symbol, palette and target silhouette (V-taper, Mass, Lean, …); gain/lose/maintain sets the direction of change. |
| 6 | Ranks + arcs | Rank E→D→C→B→A→S from logging consistency (complete days) and trend moving toward goal at a safe rate — never from eating less. Weekly check-in shown as a short "training arc" scene. Outfits/auras unlock with rank. |
| 7 | Extras | Streak aura (glow grows with consecutive complete days, resets gently), protein "power-up" when protein target hit, rest/recovery pose, PR burst (v0.2). |

Safety (hard rules): if any safety flag is set, Anime mode shows controls only — no body changes, no ranks, no calorie celebrations. Never reward a deficit beyond limits or "losing too fast". No before/after body comparison sharing. Avatar feature values are personal data: included in export and deletion; consent item added (consent version bumped).

Risks: art quality of AI-drawn SVG (mitigate: review screenshots at 360 px, keep style simple/flat); bundle size (lazy-load Anime mode + MediaPipe model only when enabled); battery (cap animation frame work).

### Release v0.4 — Social engagement (after v0.3 Community and the form-check cards T-62a/d/b/c)
Cards T-70a–T-73b in `docs/tasks/INDEX.md`. Streaks (food logged, workouts; planned rest days and up to 2 freezes/month bridge gaps; never reward eating less), friends leaderboard (opt-in, weekly workouts / days logged / PRs only), progress posts to followers (workout summary, PR, meal name + optional macros; never weight, measurements or photos), challenges (workouts or logged days per week; no weight-loss challenges, enforced in DB). Safety-flagged users see no leaderboards, challenges or meal/kcal posts. Consent bumps v7–v9. Free, no ads, no data selling.

### Phase 2 (only if ≥30% of beta users still logging at week 4, with ≥20 non-friend beta users)
Physique-goal custom training emphasis; offline writes with sync; barcode scan (ZXing primary — BarcodeDetector unsupported on iOS); meal plan generator + swaps; grocery list; water/sleep.

### Ideas parking lot (not planned)
Camera form check (MediaPipe), Strava/Fitbit import (API terms + Fitbit→Google migration must be verified), food photo AI, AI coach chat, social/leaderboards.

### Not doing
Apple Health / Health Connect (impossible from web), Google Fit (shut down), Garmin (business approval), camera calorie burn (false precision), native app stores.

## 5. Physique goals
The user's goal (gain / lose / maintain) sets the direction; the physique goal sets the size and the training emphasis. The calorie column below is the default when the default goal is chosen (lean → lose, athletic/general → maintain, others → gain). Exact rules: `.claude/skills/fitness-science/SKILL.md`.

| Goal | Calories | v0.2 template | Phase 2 emphasis |
|---|---|---|---|
| V-taper | +250 (maintain if waist-to-height > 0.5) | upper/lower | side delts, lats, upper chest |
| Aesthetic | +250 | upper/lower | arms, calves, rear delts |
| Mass | +350 (cap) | PPL | volume |
| Strength | +250–350 | upper/lower | low reps on main lifts |
| Lean | −20% TDEE max | upper/lower | steps 8–10k |
| Athletic | maintenance | full body | conditioning |
| General | maintenance | full body | — |

## 6. Formulas and algorithm (all in `src/lib/`, unit-tested)
### 6.1 BMR / TDEE
Mifflin-St Jeor: men 10W + 6.25H − 5A + 5; women 10W + 6.25H − 5A − 161. Activity 1.2 / 1.375 / 1.55 / 1.725.

### 6.2 Macros
Protein 1.6–2.2 g/kg (default 1.8). Fat ≥ 20% of kcal and ≥ 0.6 g/kg (larger wins). Carbs = remainder.

### 6.3 Safety limits (hard, cannot be overridden)
- Floor: kcal ≥ max(BMR, 1,500 men / 1,200 women).
- Max deficit: 25% of TDEE. Max loss rate: min(1% bodyweight, 1 kg)/week.
- Max surplus: +500. Gain-rate target 0.25–0.5 kg/week.
- BMI < 18.5 → no deficit allowed. Safety-flagged users → no targets shown.

### 6.4 Weekly adaptive adjustment (pseudocode)
```
trend[t] = trend[t-1] + 0.15 * (weight[t] - trend[t-1])     # EMA α=0.15 (display); missing day → carry forward
every 7 days per user (user-local Monday):
  complete_days = days the user ticked "day complete" AND logged kcal ≥ 50% of target
  if complete_days < 5 or weigh_ins_last_14d < 6: show "not enough data", no change
  if max(raw weigh-ins this week) - min(...) > 2.0 kg: ignore week (water/salt/illness), no change
  weekly_change = slope of linear regression over last 14 days of raw weigh-ins × 7
  avg_intake = mean kcal over complete_days only
  observed_tdee = avg_intake - weekly_change * 7700 / 7          # 7700 kcal/kg is an approximation
  weeks_data = full weeks of data
  blend = min(weeks_data / 4, 1)
  tdee = (1-blend)*formula_tdee + blend*clamp(observed_tdee, formula_tdee*0.85, formula_tdee*1.15)
  new_target = tdee + goal_offset
  delta = clamp(new_target - current_target, -150, +150)
  if goal is lose and weekly_change < -min(1% bodyweight, 1 kg): delta = +150   # rate cap overrides maths (runs BEFORE the small-delta check)
  if |delta| < 50: no change
  apply §6.3 limits → suggestion; user Accepts or Dismisses; log to `adjustments`
  (server recomputes from raw logs; never trusts client-edited `adjustments`/snapshots for maths)
```
Edge cases tested: rate cap with small delta, all days missing, one huge holiday day, travel timezone change, first 2 weeks, safety-flagged user, goal change mid-week.

### Example (author: 65 kg, 180 cm, ~25 y, moderate)
BMR ≈ 1,655 → TDEE ≈ 2,565 → target ≈ 2,815 (+250 V-taper) → protein 104–143 g (default 117 g @1.8), fat ≥ 63 g.

## 7. Tech stack
| Part | Choice |
|---|---|
| Frontend | Vite + React + TypeScript (strict) + Tailwind |
| Data | Supabase JS + TanStack Query |
| Backend | Supabase Postgres + Auth + RLS + Edge Functions (delete account, push sender) + pg_cron |
| Region | Mumbai (ap-south-1) |
| PWA | vite-plugin-pwa, precache revisioning, "new version — reload" prompt |
| Dates | Store user-local `date` + IANA timezone in profile; helper `localToday(tz)`; never `toISOString().slice(0,10)` or `new Date('YYYY-MM-DD')` |
| IDs | Client-generated UUIDs; upserts idempotent |
| Rows | `created_at`, `updated_at` trigger, soft-delete `deleted_at` |
| Tests | Vitest (logic, date utils with IST/UTC/US zones), Playwright (flows), pgTAP or two-JWT RLS tests against `supabase start` in CI |
| Hosting | Cloudflare Pages + CSP header (`connect-src` must include the Supabase project URL) |
| CI | GitHub Actions: lint, typecheck, unit, RLS tests, build, secret grep |
| Errors | Sentry free (no personal/health data in events; region noted in privacy policy) |
| Backups | Weekly `pg_dump` via GitHub Action, encrypted (age/gpg), private storage, kept 30 days (stated in privacy policy). Key owner: author; key copy in password manager — a lost key means lost backups |

## 8. Migration from current app
Current: vanilla `app.js` (1,264 lines), tables `foods`, `templates`, `logs`, `weights`, `settings`. Known bugs to not carry over: UTC "today" (`app.js:145`), UTC date parsing (`app.js:441,1050,1082`), `innerHTML` with user data (`app.js:846`), cache-first SW with fixed cache name (`sw.js:45-58`), `[UNCHECKED] ` name prefix (`app.js:1077`).

Mapping (idempotent SQL, dry-run on dump, compare row counts + daily kcal totals):
- `logs` → `food_logs`: copy macros as snapshot from joined `foods`; `[UNCHECKED] ` prefix → `unverified boolean`; `qty` → `qty` + `unit='g'`.
- Date shift: only logs whose `created_at` (IST) is 00:00–05:30 AND whose `created_at` IST date is exactly `date + 1` → move +1 day (backfilled rows excluded; review list before applying).
- `templates` → `meal_templates` + items; `weights` → `weights` (dedupe per day, keep latest); `settings` key/value → `profiles` + `targets`.
- Old app stays live until new app passes parity checklist.

## 9. Database
Every user table: `id uuid pk default gen_random_uuid()`, `user_id uuid not null default auth.uid() references auth.users on delete cascade`, RLS enabled, separate select/insert/update/delete policies `USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())`. Public tables (`foods`, `exercises`): select-only for `authenticated`.
- Exception: `profiles` has no `id`; `profiles.user_id` is the primary key (one row per user).
- Exception: `adjustments` and `targets` get a SELECT policy only (no client insert/update/delete); writes go through the RPC below.
- Migration SQL sets `user_id` explicitly (the `auth.uid()` default is NULL for admin runs).
- Unique rules with soft delete use partial indexes, e.g. `unique(user_id, date) where deleted_at is null`; queries/views filter deleted rows (not RLS).
- Age check: trigger uses `(now() at time zone profiles.timezone)::date` (not `current_date`) with 1-day tolerance; DOB is self-declared (stated in Terms).
- `adjustments` and `targets` rows are written only by an Edge Function / `security definer` RPC; clients can SELECT and set `accepted` only via that RPC. The adaptive algorithm reads intake from `food_logs` but target history only from server-written `adjustments`/`targets`.
- `push_subscriptions` under RLS; push sender secret in Supabase Vault.
- `access_logs` (or Supabase logs export) kept 1 year.
Tables: `profiles` (dob, sex, height_cm, activity, goal, physique_goal, diet_type, allergies[], timezone, safety_flags, consent_version, consent_at), `targets`, `foods`, `user_foods`, `food_logs`, `meal_templates`, `meal_template_items`, `weights` (partial unique index `(user_id, date) where deleted_at is null`), `measurements`, `adjustments`, `push_subscriptions`; v0.2: `exercises`, `programs`, `program_days`, `program_exercises`, `workout_sessions`, `workout_sets`.

## 10. Costs (honest)
| Users (active) | Monthly cost |
|---|---|
| ≤ 1,000 | ~₹0 (Supabase free: 500 MB DB, 5 GB egress, no backups, pauses after 7 days idle) |
| ~10,000 | ~₹2,500–4,000 (Supabase Pro $25 + usage) |
| ~50,000 | ~₹6,000–12,000 |
Plus domain ~₹1,000/year. Growth estimate: `food_logs` ~1–2 KB/user/day → free DB fills within months at a few thousand active users.
- **No keep-alive tricks**; accept pause during private testing; move to Pro before public launch or when DB > 300 MB.
- **Owner pays costs.** Donations (check tax treatment of personal UPI donations). **Sunset plan:** 30 days notice + export.

## 11. Legal & safety
1. **DPDP Act 2023 + Rules 2025** (most duties apply ~May 2027 — verify): itemised consent notice; withdrawal; breach notice to Board and users within 72 h; grievance contact, reply ≤ 90 days; erase after 3 years inactivity with 48 h notice; keep access logs 1 year; state processors and cross-border transfers (Supabase Mumbai, Cloudflare, Sentry, Resend for account emails).
   **Build tasks (week 7):** access-log retention; breach-response runbook (`docs/breach.md`); pg_cron job for 3-year inactivity (48 h email notice → erase); consent withdrawal → stop processing + delete. Processors listed: Supabase (Mumbai `ap-south-1`), Cloudflare, Sentry, Resend (account emails). Soft-deleted rows are hard-deleted after 30 days (stated in privacy policy).
2. **Age:** DOB-based 18+ gate enforced in DB.
3. **Health safety:** §4 v0.1 #4, §6.3, PAR-Q+ in v0.2, disclaimers.
4. **Data licences:**
   - USDA FoodData Central: public domain — use, cite.
   - IFCT 2017 (NIN): copyright — **do not copy without written permission**; build own entries from labels/recipes.
   - Open Food Facts (ODbL): Phase 2 only, kept in a separate publishable table.
   - wger (CC-BY-SA): **avoid**; use Free Exercise DB (Unlicense) or own descriptions.
5. **Terms of Service** with limitation of liability.

## 12. Quality gates
- Unit tests for every formula + §6.4 edge cases + date utils.
- RLS: user A cannot select/insert/update/delete user B rows — automated, in CI.
- Playwright: onboarding (incl. under-18 block, safety screen), log food, 14 days of weights → suggestion, export, delete.
- CI fails on `service_role` or `eyJ...service` strings in client bundle.
- Lighthouse mobile ≥ 90; works at 360 px.

## 13. Timeline (solo, ~15 h/week ≈ 300 h total)
| Week | Work | Est. h |
|---|---|---|
| 0 | Pre-work §0 | 10 |
| 1–2 | Repo, stack, CI, schema + RLS + tests, date utils | 30 |
| 3 | Auth, age gate, onboarding, safety screen | 15 |
| 4–5 | 150 foods verified (~25 h), food log, templates | 30 |
| 6 | Weights, trend, adaptive algorithm + tests, check-in screen | 15 |
| 7 | Consent flow, push reminder, export/delete Edge Functions, legal pages, DPDP build tasks | 18 |
| 8 | USDA import (T-30), recipes DB + logic (T-31) | 15 |
| 9 | Recipe builder UI (T-32), migration dry-run, bug fixing → **v0.1 to author + 10 friends** | 20 |
| 10–15 | v0.2 training (PAR-Q, templates, ~60 exercises, logger, progression, deload, measurements) while beta runs | 90 |
| 16–21 | Bug fixing, wider beta (30 users), retention measurement, buffer | 80 |

## 14. Success measures
- Author logs ≥ 6/7 days for 4 weeks.
- Beta: ≥ 30% still logging at week 4.
- Full day logged in < 60 s (timed).
- RLS tests green; zero data-leak bugs.

## 15. Risks
| Risk | Plan |
|---|---|
| Users stop logging | Templates, copy yesterday, daily reminder, weekly check-in |
| Wrong food values | 150 verified items only; source shown; user reports |
| Harmful advice | Hard limits §6.3, safety screen, PAR-Q, suggestions never auto-applied |
| Data leak | RLS tests in CI, CSP, no service key on client |
| Costs grow | Pro budgeted, donations, sunset plan |
| Burnout / scope creep | v0.1 nutrition first; Phase 2 only on retention data |
| Nobody switches from HealthifyMe | P4 interviews before Week 1 |

## 16. References (check licence before reuse)
- wger (`wger-project/wger`), Free Exercise DB (`yuhonas/free-exercise-db`), Open Food Facts, USDA FoodData Central.
- Form-check repos (parking lot): REPSY (`kbhumik27/ai-gym-trainer`), FitFusion (`wasifsohail5/fitfusion`), GymBro (`BEASTSHRIRAM/GymBro`), FitMate (`syedalihn/FitMate`, MIT), `reevald/ai-workout-assistant`.
- Claude skills: NousResearch hermes-agent `fitness-nutrition` (MIT), `Jeffallan/Fitness-Tools`.
