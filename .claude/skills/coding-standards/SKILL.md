---
name: coding-standards
description: Code style, folder layout, dependencies, testing and verification rules for the Physique Coach web app (Vite + React + TypeScript + Tailwind + Supabase). Load for any coding task.
---

# Coding Standards

## Allowed dependencies (install ONLY these; exact-pin with `npm config set save-exact true`)
Runtime: `react@18`, `react-dom@18`, `react-router-dom@6`, `@supabase/supabase-js@2`, `@tanstack/react-query@5`, `@tanstack/react-query-persist-client@5`, `@tanstack/query-async-storage-persister@5`, `idb-keyval@6`, `uplot@1`, `@sentry/react@8`.
Dev: `@types/react@18`, `@types/react-dom@18`, `@types/node@22` (only if a config file needs it), `vite@5`, `@vitejs/plugin-react@4`, `typescript@5`, `tailwindcss@3`, `postcss@8`, `autoprefixer@10`, `vitest@2`, `jsdom@25`, `@testing-library/react@16`, `@testing-library/jest-dom@6`, `@testing-library/user-event@14`, `@playwright/test@1`, `eslint@9`, `typescript-eslint@8`, `eslint-plugin-react-hooks@5`, `eslint-config-prettier@9`, `prettier@3`, `vite-plugin-pwa@0.21`, `supabase@2` (CLI), `tsx@4`, `csv-parse@5`, `workbox-precaching@7`.
Phase 2 (T-60): runtime `@zxing/browser@0.2.1` + its peer `@zxing/library@0.23.0` (Apache-2.0). Loaded only by dynamic `import()` in the scan sheet.
Phase 2 (T-62, reused by T-44): runtime `@mediapipe/tasks-vision@1.3.0` (Apache-2.0). Loaded only by dynamic `import()`; WASM and model self-hosted under `public/mediapipe/`, never from a CDN.
Tools run only with npx (never installed): `lighthouse@12` (T-29), `web-push@3` (VAPID key generation, Author).
Install with the major shown (e.g. `npm i react@18`); npm picks the latest minor and save-exact pins it. Write the resulting versions in the task report. Anything else → STOP and ask.
Deno (Edge Functions only): Deno 2.x; imports `jsr:@supabase/supabase-js@2`, `npm:web-push@3.6.7`.

## Folders
```
src/
  lib/            re-exports of shared logic + browser-only helpers
  lib/__tests__/  unit tests
  api/            Supabase calls only (one file per table)
  hooks/          React Query hooks wrapping api/
  components/     reusable UI
  pages/          one folder per screen
  types/          db.ts (generated), domain.ts
supabase/
  migrations/     NNNN_name.sql
  tests/          pgTAP tests (+ _helpers.psql)
  functions/_shared/   PURE shared logic (dates, targets, safety, trend, adaptive, units)
  functions/<name>/index.ts   Edge Functions (Deno)
  functions/tests/     Deno tests
e2e/              Playwright specs, e2e/support helpers
scripts/          node/tsx scripts
docs/tasks/       task cards and reports
```

## Shared logic rule (`supabase/functions/_shared/*.ts`)
- Plain TypeScript only: no `Deno.*`, no `window`, no npm/jsr imports. Import siblings with the `.ts` extension (`import { addDays } from './dates.ts'`).
- `src/lib/x.ts` is one line: `export * from '../../supabase/functions/_shared/x.ts';`
- `tsconfig.app.json` (set in T-01): `"allowImportingTsExtensions": true`, `"noEmit": true`, `include: ["src", "supabase/functions/_shared"]`. Never include other `supabase/functions/*` folders in tsc (they are Deno).

## Rules
- Pure functions take plain inputs, return plain outputs; each exported function has ≥3 unit tests (normal, edge, invalid).
- Components never call Supabase directly; use hooks.
- Maths functions have a comment naming the source (e.g. `// Mifflin-St Jeor 1990`).
- Files: camelCase.ts, components PascalCase.tsx, DB snake_case.
- No `any`, no `@ts-ignore`, no `console.log`, no `innerHTML`/`dangerouslySetInnerHTML`.
- Display: kcal integer, grams integer, kg 1 decimal.
- Every api call handles `error`; UI shows a toast with a plain message.

## npm scripts (must exist after T-01)
`dev`, `build` (`tsc -b && vite build`), `preview`, `lint`, `typecheck` (`tsc -b --noEmit` or `tsc -p tsconfig.app.json --noEmit`), `test` (`vitest run`), `test:e2e` (`playwright test`), `test:db` (`supabase test db`).

## Screenshots
Save to `docs/tasks/reports/screens/T-xx-<name>-<360|1280>-<light|dark>.png` using Playwright (`page.setViewportSize`, `page.emulateMedia({colorScheme})`, `page.screenshot`). Link them in the report.

## Verify before "done" (every task)
```
npm run lint && npm run typecheck && npm test && npm run build
```
Plus `npm run test:db` if the task touched `supabase/migrations` or `supabase/tests`; `deno test --allow-env --allow-net supabase/functions/tests` if it touched `supabase/functions`; `npm run test:e2e` if it touched a page.
