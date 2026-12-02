---
name: ui-ux
description: UI/UX rules, design tokens and screen patterns for the Physique Coach web app. Load for any task that creates or changes a page or component.
---

# UI / UX Rules

## Principles
1. Mobile first: design at 360 px wide; must also work at 1280 px. No horizontal scroll.
2. Logging a full day in < 60 s: max 2 taps to re-log a recent food; "Copy yesterday" and templates always visible on Today page.
3. One primary action per screen (big bottom button).
4. Plain English, short. Numbers big, labels small.
5. Thumb reach: primary buttons at bottom; tap targets ≥ 44×44 px.
6. Never block on network: show cached data with "offline" chip; disable save with message "Needs internet".

## Tokens (Tailwind config, set in T-01)
- Colours: `bg` #0B0F14 / light #FFFFFF, `surface` #151B23 / #F4F6F8, `text` #E6EDF3 / #0B0F14, `muted` #8B98A5 (dark) / #5B6774 (light), `primary` #22C55E, `warn` #F59E0B, `danger` #EF4444. Support `prefers-color-scheme` dark + light.
- Font: system UI stack. Sizes: 12/14/16/20/28/40.
- Radius 12 px cards, 999 px chips. Spacing scale 4 px.
- Contrast ≥ 4.5:1 for text (WCAG AA).

## Components (build once in T-05, reuse)
Button (primary/secondary/ghost, loading state), Card, Input (label + error), Select, NumberStepper (− value +), Modal/BottomSheet, Toast, ProgressRing (kcal), MacroBar, EmptyState, OfflineChip.

## Screens (v0.1)
Bottom nav: Today · Foods · Weight · Check-in · Settings.
- Today: ProgressRing kcal left, MacroBars P/F/C, meals list (Breakfast/Lunch/Snacks/Dinner), "+ Add" per meal, "Copy yesterday", "Day complete" toggle.
- Add food sheet: search box autofocus, Recent tab, Favourites tab, Templates tab; tap food → qty stepper + unit select (g, katori, roti, piece, tbsp, cup, ml) → Add.
- Weight: input today's weight, chart (raw dots + trend line), list.
- Check-in: weekly card: trend change, avg intake, days complete, suggestion with Accept / Dismiss and plain reason.
- Settings: profile, targets (override within limits), reminders, export, delete account, legal links.

## Copy rules
- Indian English, units metric, food names with common Hindi name in brackets when known: "Dal (arhar)".
- Errors say what to do: "Couldn't save. Check internet and try again."
- Every screen with numbers shows small footer: "Not medical advice."

## Accessibility
Labels on every input, focus visible, works with keyboard, `aria-live` on toast, images have alt.

## Check before done
Run app, open at 360 px and 1280 px, light + dark, take screenshots into the task report.
