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

## State survives reload (MANDATORY rule, every screen)
Every bit of UI state must survive a reload, the back button and a shared link. Nothing the user did is lost.
- **In the URL** (search params, defaults omitted, values validated with `src/lib/urlParams.ts`): which tab, filter, sort, search text, step of a multi-step flow, selected item, and **which sheet/dialog/modal is open** (e.g. `?sheet=add-food&tab=search&q=dal`). Closing a dialog removes its params. Back closes the dialog.
- **Form field values are NOT put in the URL** when they are personal or health data (weight, DOB, kcal, measurements, food amounts, comments, display names). URLs end up in history, logs and shared links. Instead, autosave the draft to sessionStorage keyed by route + form id, restore it on load, and clear it on submit or cancel. Use one shared hook (`useDraft`) for this.
- Non-sensitive form values (search text, filter choices) may go in the URL.
- Every new screen, sheet or form must follow this. Reviewers reject work that loses state on reload.
- Each screen's e2e includes a reload check: open the dialog, type, reload, and assert the dialog is still open with the draft restored.

## Copy rules
- Indian English, units metric, food names with common Hindi name in brackets when known: "Dal (arhar)".
- Errors say what to do: "Couldn't save. Check internet and try again."
- Every screen with numbers shows small footer: "Not medical advice."

## Accessibility
Labels on every input, focus visible, works with keyboard, `aria-live` on toast, images have alt.

## Check before done
Run app, open at 360 px and 1280 px, light + dark, take screenshots into the task report.
