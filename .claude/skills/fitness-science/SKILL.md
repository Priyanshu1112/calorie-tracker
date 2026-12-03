---
name: fitness-science
description: The ONLY allowed nutrition and training numbers, formulas and safety limits for this app. Load for any task computing calories, macros, weight trend, adaptive adjustment, progression, or showing health advice.
---

# Fitness Science (source of truth; PLAN.md §5–§6 match this file)

Never use numbers not on this page. (Anime-mode cosmetic numbers live in task cards T-42/T-45; they may use only the safety limits on this page.) If you need one that is missing, STOP and ask.

## BMR — Mifflin-St Jeor (1990)
- male: `10*kg + 6.25*cm - 5*age + 5`
- female: `10*kg + 6.25*cm - 5*age - 161`
Test: male 65 kg, 180 cm, 25 y → 1655.

## Activity factors
sedentary 1.2, light 1.375, moderate 1.55, very 1.725. TDEE = BMR × factor. Test: 1655 × 1.55 = 2565.25 → 2565.

## Goal offsets (kcal/day) — `goal` decides the direction, `physique_goal` the size
| goal | physique_goal | offset |
|---|---|---|
| maintain | any | 0 |
| lose | any | round(−0.20 × TDEE) (then limits apply) |
| gain | v_taper | +250, but 0 if waistCm is not null AND waistCm/heightCm > 0.5 |
| gain | aesthetic | +250 |
| gain | mass | +350 |
| gain | strength | +300 |
| gain | lean, athletic, general | +250 |
waistCm null → treated as "not high" (no reduction).
Onboarding suggests a default goal per physique (lean → lose, athletic/general → maintain, others → gain) but the user's chosen `goal` always wins.

## Macros
- Protein default 1.8 g/kg (allowed range 1.6–2.2).
- Fat = max(0.6 g/kg, 20% of kcal / 9). 
- Carbs = (kcal − protein×4 − fat×9) / 4, floor 0.
Round grams to whole numbers.

## Hard safety limits (cannot be overridden by user or algorithm)
- kcal ≥ max(BMR, 1500 male / 1200 female)
- deficit ≤ 25% of TDEE
- surplus ≤ +500
- BMI = kg / (m²); BMI < 18.5 → no deficit (goal "lose" not allowed)
- safety_flags (allowed values: `medical`, `pregnancy`, `eating_disorder`) non-empty → no kcal number stored or shown, no adaptive adjust; show the doctor message below.

## Fixed safety texts (use word for word)
- Doctor message: "Based on your answers, please talk to a doctor before changing your diet or training. We won't show calorie targets, but you can still log food and weight."
- Helpline (always shown with the doctor message): "Need someone to talk to? Tele-MANAS helpline: 14416"
- Under 18: "This app is for people aged 18 and over."
- Footer: "Not medical advice."
- age < 18 → blocked

## Food data energy check (Atwater 4/4/9)
`calc = 4×protein + 4×carbs + 9×fat` per 100 g. `|kcal − calc| > 20% of kcal` → warning; `> 35%` → error.

## Weight trend
EMA α = 0.15 for display: `t = t_prev + 0.15*(w - t_prev)`; missing day → carry forward.

## Weekly adaptive adjustment — implement EXACTLY PLAN.md §6.4
Constants: min complete days 5; min weigh-ins in 14 d 6; raw weekly spread limit 2.0 kg; 7700 kcal/kg; blend weeks 4; observed TDEE clamp ±15% of formula; step clamp ±150; no-change if |delta| < 50; loss-rate cap min(1% bodyweight, 1 kg)/week → delta = +150 (checked BEFORE the <50 rule). weekly_change = least-squares slope of last 14 days raw weigh-ins × 7.

## Training (v0.2) — exact rules (sources cited; code comments must name them)
Sources: ACSM Position Stand "Progression models in resistance training for healthy adults" (Med Sci Sports Exerc 2009;41:687-708) = ACSM 2009; Schoenfeld et al. 2016 "Longer interindividual rest periods…" (J Strength Cond Res 30:1805) = Schoenfeld 2016; Schoenfeld, Ogborn & Krieger 2017 dose-response of weekly sets (J Sports Sci 35:1073) = Schoenfeld 2017; Helms et al. 2016 RIR-based RPE scale (Strength Cond J 38:42) = Helms 2016; Epley 1985 1RM formula. Deload practice: Bell et al. 2023 Delphi consensus on deloading (Sports Med Open 9:87) = Bell 2023.
- Rep ranges (ACSM 2009, novice/intermediate hypertrophy 8–12): compound lifts 8–12; isolation lifts 10–15; bodyweight lifts 8–20.
- Effort: work sets end with 1–3 reps in reserve (Helms 2016). Copy: "Stop each set when you could do 1–3 more good reps."
- Volume (Schoenfeld 2017): 10–20 hard sets per muscle per week; every template gives chest, back, shoulders, quads, hamstrings, glutes 10–20 sets/week; the 3-day full body and home templates (beginner) stay at 10–12. Warm-up sets never count. Counting: a set counts 1 for each primary muscle of the exercise only.
- Rest timer defaults (ACSM 2009; Schoenfeld 2016): compound 120 s, isolation 90 s, bodyweight 60 s. User can change 30–300 s.
- Double progression (ACSM 2009: increase load 2–10% once the current load can be done for 1–2 reps over the target; we use the fixed +2.5 kg step from PLAN §4): an exercise is "progressed" when EVERY work set of the last session reached the top of its rep range at the same load → suggest +2.5 kg on the logged load (dumbbell loads are logged per hand). Suggestion only; user Accepts or ignores. Bodyweight exercises: suggest the next harder variant listed in the exercise (`harder_id`) instead of load; if none, suggest +1 set up to the template max.
- Start load (conservative, beginner): barbell compounds start at the empty bar 20 kg; dumbbell lifts 5 kg each hand; machines/cables the lowest stack setting (no default number; the user types the kg shown on the stack); bodyweight = 0. Copy: "Start light. Use the first two weeks to learn the movement."
- Stalled session (per exercise): same load as the previous session AND total reps across work sets not higher than the previous session.
- Deload (Bell 2023; volume reduced ~40%, load kept): suggest a deload week when (a) the program is in its 6th, 12th, 18th… week since start (week index from the program start date, user-local Monday weeks), OR (b) any exercise has 2 stalled sessions in a row. Deload week: sets per exercise = max(1, floor(sets × 0.6)); load unchanged. Suggestion only; user Accepts.
- Personal record (PR): per exercise, (1) heaviest load lifted for ≥1 rep, and (2) best estimated 1RM by Epley 1985 `e1rm = kg × (1 + reps/30)` using only sets with reps ≤ 10; round to 0.5 kg. Bodyweight lifts: PR = most reps in one set. Test: 60 kg × 8 → 60 × (1 + 8/30) = 76.0.
- Safety copy (word for word, shown on every workout screen): "Stop if you feel pain or dizziness."
- PAR-Q screen: any "yes" → doctor clearance text: "Please get clearance from a doctor before starting this training plan." Training stays locked until the user confirms "My doctor has cleared me" (user decides; we store the answer only).

## Meal planner (T-61) — matching tolerances, not new health targets
STATUS: Confirmed by Author 2026-12-04.
The planner only redistributes the user's OWN current `targets` row (already limited by the hard safety limits above). It adds no new calorie or macro numbers.
- Meal kcal shares: the user's own average share per meal over the last 28 days when ≥ 7 logged days exist; otherwise equal shares (25% each of breakfast, lunch, snacks, dinner). Equal split is a neutral default, not advice.
- A day "fits" when: kcal within ±5% of target kcal, protein ≥ 90% of target protein, fat and carbs each within ±15% of target grams.
- Swaps "keep macros close": same kcal (qty scaled to match), protein difference ≤ 5 g.
- safety_flags non-empty → planner disabled (it is a diet change; doctor message applies). Target hidden or missing → planner disabled.
- Copy (word for word, on the plan screen): "A suggested day built from foods you eat. Swap anything. Not medical advice."

## Form check (T-62) — per-exercise tiers, counting and range cues only
STATUS: Confirmed by Author 2026-12-04 (all 63 exercises, live + recorded video). Changes at confirmation: plank moved from tier A to tier B (hold timer only, no body-line cue); counts A=7, B=41, C=15; tier-B angles are counting-only engineering values, never shown as advice; upload limits 200 MB / 3 min / 15 fps; default camera view side-on (implementer also tests front/diagonal and reports); E2E uses implementer-made synthetic test clips (no real people's videos).
- One phone camera, 2D landmarks (MediaPipe Pose Landmarker lite). Tiers: **A** = rep count + range cues (key joints visible from the stated view and a published standard exists); **B** = rep count (or hold time) only, no cues; **C** = not offered (body occluded by machine/bench, out of frame, or motion too small vs landmark noise).
- Rule: a cue needs a published source. No source → tier B. Tier-B top/bottom angles are engineering counting thresholds (hysteresis), not form standards, never shown as advice; tune them only with fixtures.
- Sources: [IPF] IPF Technical Rules, squat: hip crease below top of knee ("top surface of the legs at the hip joint lower than the top of the knees") → 2D proxy hip landmark y ≥ knee landmark y. [ACSM] ACSM's Guidelines for Exercise Testing and Prescription, push-up test: body kept straight, lower until elbows ~90° (modified test from knees). Cues are information, never "wrong".
- Camera evidence: front/diagonal views beat side views for squat/push-up counting in a smartphone study (JMIR mHealth 2026, e82412); default camera view is side-on (Author decision 2026-12-04); the implementer also tests front/diagonal views in T-62b and reports the results. E2E uses implementer-made synthetic test clips, never real people's videos.
- Angles: knee = hip–knee–ankle; elbow = shoulder–elbow–wrist; hip = shoulder–hip–knee; line = shoulder–hip–ankle; shoulder = hip–shoulder–elbow.

### Tier A (7) — reps/hold + cues
| id | view | drive (top / bottom) | cues (threshold, source) |
|---|---|---|---|
| barbell_back_squat, front_squat, goblet_squat, bodyweight_squat | side | knee 160 / 120 | depth_parallel if hip y ≥ knee y at bottom, else depth_above_parallel [IPF] |
| push_up, decline_push_up, knee_push_up (knee: line = shoulder–hip–knee) | side | elbow 160 / 90 | full_range on bottom ≤ 90°; partial_range if 160→>90→160 (not counted); body_line if min line < 160° [ACSM] |

### Tier B (41) — count only (no cues)
| id | view | drive top / bottom |
|---|---|---|
| barbell_bench_press, close_grip_bench_press, dumbbell_bench_press, incline_dumbbell_press, band_chest_press | side | elbow 150 / 100 |
| overhead_press, dumbbell_shoulder_press, band_shoulder_press, pike_push_up | side (pike: side) | elbow 150 / 100 |
| barbell_row, dumbbell_row, band_row, inverted_row, seated_cable_row | side | elbow 150 / 100 (top = arm straight) |
| lat_pulldown, chin_up, assisted_pull_up | front (both_mean) | elbow 150 / 100 |
| barbell_curl, dumbbell_curl, hammer_curl, cable_curl, band_curl | side | elbow 150 / 70 |
| triceps_pushdown, band_triceps_pushdown, overhead_triceps_extension | side | elbow 150 / 100 |
| face_pull | side | elbow 150 / 100 |
| band_pull_apart | front | wrist distance / shoulder width 1.8 / 1.2 (ratio, not angle) |
| dumbbell_lateral_raise | front (both_mean) | shoulder abduction 70 / 30 (top = arms up; count low→high→low) |
| conventional_deadlift, romanian_deadlift, dumbbell_romanian_deadlift, single_leg_rdl | side | hip 160 / 120 |
| hip_thrust, glute_bridge | side | hip 160 / 130 |
| hanging_knee_raise | side | hip 160 / 110 |
| reverse_lunge, bulgarian_split_squat, dumbbell_step_up | side | front knee 160 / 120 |
| leg_extension | side | knee 150 / 110 (top = knee straight) |
| plank (hold) | side | line held ≥ 160 (hold timer only, no body-line cue) |
| side_plank (hold) | front | line held ≥ 160 (time only) |

### Tier C (15) — not offered
leg_press, leg_curl, chest_press_machine, machine_shoulder_press, pec_deck (machine occludes / body reclined); cable_fly, dumbbell_fly, dumbbell_rear_delt_fly (horizontal-plane arm motion, depth ambiguous in 2D); cable_crunch (spinal flexion not represented by landmarks); standing_calf_raise, seated_calf_raise, single_leg_calf_raise (few-cm ankle motion ≈ landmark jitter); dumbbell_walking_lunge (leaves frame); dead_bug, bird_dog (lying/kneeling, limbs overlap in 2D).

### Rules for both live and recorded video
- Same rules engine; recorded video processed on the device only (object URL, never uploaded or stored), max 200 MB / 3 min, sampled at 15 fps.
- Rep counted on bottom → top transition only. Prefill reps/hold seconds; user saves.
- No injury, pain, posture-diagnosis or "risk" claims. Copy (word for word): "Camera form check counts reps and shows range. It can't judge safety. Stop if you feel pain or dizziness." Tier B adds: "This exercise gets a rep count only, no form cues."
- Open-source reviewed (2026-12-04), no code adapted: yakupzengin/fitness-trainer-pose-estimation (MIT; idea of YAML per-exercise definitions only — its thresholds are unsourced, not used).

## Wording rules
- Say "suggestion", never "prescription". Always show "Not medical advice."
- Never mention medications, supplements dosing beyond "creatine 3–5 g/day is widely studied" (Phase 2 only).
