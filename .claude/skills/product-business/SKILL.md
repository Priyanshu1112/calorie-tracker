---
name: product-business
description: Product, business, legal and scope guardrails for Physique Coach. Load when deciding whether a feature belongs, writing legal/marketing copy, or reviewing scope.
---

# Product & Business Guardrails

## Identity
"Free MacroFactor for Indian food." Fast Indian food logging + free weekly adaptive calories + simple gym plan by physique goal.

## Scope gate (ask before building anything)
1. Is it in the current release in PLAN.md §4? If no → do not build. Add to "Ideas parking lot" only.
2. Does it cost money to run per user? If yes → not allowed (app is free).
3. Does it give health advice not in `fitness-science`? If yes → not allowed.

## Never
- Paid tiers, ads, selling or sharing data, dark patterns, streak guilt messages.
- Under-18 users. Medical claims ("cures", "guaranteed").
- Copying text, images, programs or data from other apps (HealthifyMe, MyFitnessPal, MacroFactor, Hevy).

## Legal pages (texts live in `src/pages/Legal/`; reviewed by author)
Privacy policy (DPDP: purposes, data list, processors Supabase Mumbai/Cloudflare/Sentry/Resend (account emails), retention, deleted items purged after 30 days, 3-year inactivity erase, backups 30 days, rights, grievance contact, breach notice), Terms (18+, self-declared DOB, limitation of liability, not medical device, not a dietitian), Disclaimer.

## Data licences
USDA FoodData Central: public domain, cite "USDA FoodData Central". IFCT: not used unless written permission. Open Food Facts: Phase 2, separate table, ODbL attribution. wger: not used. Free Exercise DB: allowed (Unlicense).

## Metrics we track (privacy-friendly, no third-party analytics in v0.1)
Count in DB only: daily active loggers, days-complete per week, week-4 retention of beta cohort.

## Costs
Target ₹0/month during private beta. Supabase Pro ($25/mo) before public launch or DB > 300 MB. Author pays; donations optional.
