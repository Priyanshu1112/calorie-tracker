---
name: fitness-science
description: The ONLY allowed nutrition and training numbers, formulas and safety limits for this app. Load for any task computing calories, macros, weight trend, adaptive adjustment, progression, or showing health advice.
---

# Fitness Science (source of truth; PLAN.md §5–§6 match this file)

Never use numbers not on this page. If you need one that is missing, STOP and ask.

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

## Training (v0.2)
- Double progression: when all sets hit top of rep range → suggest +2.5 kg. Suggestion only.
- Volume 10–20 hard sets per muscle per week; beginners 10–12.
- Deload: suggest −40% sets every 6th week or after 2 stalled sessions.

## Wording rules
- Say "suggestion", never "prescription". Always show "Not medical advice."
- Never mention medications, supplements dosing beyond "creatine 3–5 g/day is widely studied" (Phase 2 only).
