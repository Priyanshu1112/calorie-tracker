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
STATUS: proposed by the card author 2026-12-04; the Author must confirm before T-61a starts (INDEX note).
The planner only redistributes the user's OWN current `targets` row (already limited by the hard safety limits above). It adds no new calorie or macro numbers.
- Meal kcal shares: the user's own average share per meal over the last 28 days when ≥ 7 logged days exist; otherwise equal shares (25% each of breakfast, lunch, snacks, dinner). Equal split is a neutral default, not advice.
- A day "fits" when: kcal within ±5% of target kcal, protein ≥ 90% of target protein, fat and carbs each within ±15% of target grams.
- Swaps "keep macros close": same kcal (qty scaled to match), protein difference ≤ 5 g.
- safety_flags non-empty → planner disabled (it is a diet change; doctor message applies). Target hidden or missing → planner disabled.
- Copy (word for word, on the plan screen): "A suggested day built from foods you eat. Swap anything. Not medical advice."

## Form check (T-62) — counting and range cues only
STATUS: proposed 2026-12-04; Author must confirm before T-62a starts.
- Squat depth (IPF Technical Rules, squat: "top surface of the legs at the hip joint lower than the top of the knees"): a rep "reached parallel" when the hip landmark is at or below the knee landmark (image y) at the bottom of the rep. Below-parallel is NOT required: the cue is information only ("Depth: above parallel"), never "wrong".
- Push-up range: top = elbow angle ≥ 160°; bottom = elbow angle ≤ 90° (ACSM's Guidelines for Exercise Testing and Prescription, push-up test: lower until the elbows reach ~90°). Body line (shoulder–hip–ankle angle) < 160° → cue "Keep your body in a straight line".
- Rep counted on bottom → top transition only.
- No injury, pain, posture-diagnosis or "risk" claims. Copy (word for word): "Camera form check counts reps and shows range. It can't judge safety. Stop if you feel pain or dizziness."

## Wording rules
- Say "suggestion", never "prescription". Always show "Not medical advice."
- Never mention medications, supplements dosing beyond "creatine 3–5 g/day is widely studied" (Phase 2 only).
