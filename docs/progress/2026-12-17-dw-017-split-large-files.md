# DW-017 Split the largest source files

Date: 2026-12-17 · Branch: `refactor/notes-engineering` · Status: done
locally, not pushed

## Request

Owner, 2026-12-17: chose "代码拆分". Goal: move decision logic out of the
three largest UI and main files into pure modules that `node --test` can
reach. No behaviour change.

## Changes

| File | Before | After | Moved to |
| --- | --- | --- | --- |
| `src/renderer/src/FocusBar.tsx` | 721 | 505 | `components/FocusCard.tsx` (front face, press and resize), `components/FocusSummary.tsx` (back face and footer), `src/shared/focus-tasks.ts` (pending order, featured task), `src/shared/focus-labels.ts` (next and overlap labels) |
| `src/main/google-calendar.ts` | 542 | 471 | `src/main/google-events.ts` (event mapping, merge, fetch windows; main-only because it hashes with `node:crypto`) |
| `src/renderer/src/components/ImportConnections.tsx` | 667 | 592 | `src/shared/connection-rows.ts` (source rows, order, names, backup mark) |

New tests: `focus-tasks`, `focus-labels`, `google-events`,
`connection-rows` (16 cases).

Left whole on purpose: `src/main/focus-window.ts` (574 lines). ADR 0004
A-04 keeps its gesture and placement state together until the Mac checks
can run on demand.

## Evidence

- `npm run check`: docs check passed, Prettier clean, ESLint clean,
  typecheck clean, 123/123 tests, build ok.
- Electron verifiers on the split build:
  `docs/evidence/2026-12-17-dw-017-ui-verify.txt`. Imports (16 checks), CSP,
  calendar drawer (11) and bottom dock (15) passed.

## Not run

- `verify-dock-visibility.cjs` times out at the recovery raise. It fails
  the same way on an unmodified master build on this machine (DW-014
  record), so the taskbar state here is the cause, not this change.
- Real Mac checks (`docs/MAC_TESTING.md`): no Mac available.
