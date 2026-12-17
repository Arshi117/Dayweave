# DW-002 Module boundaries

Date: 2026-12-16 · Branch: `refactor/engineering` (from 441e957) ·
Status: done locally, not pushed

## Request

Owner, 2026-12-16: "帮我重构dayweave，我们的开发应该遵循我的那些skills"
(refactor Dayweave following the owner's skills). Handled with the
system-architecture skill: task sorted as a refactor with no product change,
so no intent or product-design step was needed.

## Approval

Owner, 2026-12-16: "批准 A-01 到 A-05" — ADR 0004 accepted; plan
`docs/plans/DW-002-module-boundaries.md` executed, one local commit per slice.

## Changes

| Commit | Scope |
| --- | --- |
| f52ff14 | ADR 0004, plan, this record |
| 0be37c5 | A-03 `atomic-file.ts`, `secure-store.ts`; fix non-atomic clears |
| 092735f | A-02 `sources.ts` owns the five providers |
| 349b020 | A-01 `ipc-routes.ts`; `validCalendarRange` → `src/shared/focus.ts`; ADR 0001, AGENTS.md, README updated |
| 39c4b1f | A-04 `focus-window.json` parse/serialize in `src/shared/focus-window-settings.ts`, I/O in `window-settings.ts` |
| 64ab43c | A-05 `src/shared/focus-storage.ts`, `renderer/src/storage.ts`, `useSources()` |

Sizes: `focus-window.ts` 439 → 348 lines (window behaviour only);
`FocusBar.tsx` 335 → 272. The 349b020 message says "54 routes"; the real
count is 45 (8 send + 37 invoke; the other 10 channels are push events).

## Behaviour changes

- Removing a subscription or an imported file now clears its files through
  `*.tmp` + rename (ADR 0002). If that write fails, the old file stays and the
  removal rejects, instead of the file being overwritten in place.
- Nothing else: IPC channel strings and limits, file names and formats,
  `*.v1` keys, UI text and log event names are unchanged.

## Evidence

- Baseline before changes: `npm run check` clean, 65/65 tests.
- After every slice `npm run check` was green; final: typecheck clean, 82/82
  tests, build ok (`docs/evidence/2026-12-16-dw-002-check.txt`).
- New tests: `atomic-file` (the clear test failed before the fix), `sources`,
  `window-settings`, `focus-storage`; the IPC contract test now reads
  `ipc-routes.ts`, `focus-window.ts` and `sources.ts`.
- On the built app (64ab43c): `verify-calendar-imports` 14/14,
  `verify-dock-visibility` 5/5, `verify-bottom-dock` 14/14; no
  `ipc.handler-failed` / `ipc.listener-failed` in their logs
  (`docs/evidence/2026-12-16-dw-002-ui-verify.txt`).

## Not run

- Real-Mac checks from `MAC_TESTING.md` (no Mac here); the macOS controller
  paths are covered only by `tests/focus-window-macos.test.mjs`.
- A manual run of the app with real accounts (Google, Microsoft).
- CI on GitHub (branch not pushed).

## Findings for later

- Unchanged from DW-001: no renderer Content-Security-Policy; marketing site
  still shows outside-click dismissal.
- `App.tsx`, `WeekCalendar.tsx`, `CalendarTaskSplit.tsx` and `TaskGroups.tsx`
  still read localStorage directly; they could use `storage.ts` (A-05 scoped
  to the focus strip).
- Working tree still holds the owner's uncommitted truncation of
  `docs/evidence/2026-12-05-dw-001-check.txt` and an untracked
  local review recording; untouched.

## Next

- Owner: decide on push/PR for `refactor/engineering` (DW-001 + DW-002).
