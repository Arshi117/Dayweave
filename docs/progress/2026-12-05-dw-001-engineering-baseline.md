# DW-001 Engineering baseline

Date: 2026-12-05 · Branch: `refactor/engineering` (from `master` at 596aa09) ·
Status: done locally, not pushed

## Goal (confirmed by owner)

Make the project more engineered, traceable and robust without changing
user-visible behaviour. Owner chose: commit the in-progress source-names work
separately first, then "engineering + low-risk hardening"; splitting
`focus-window.ts` was explicitly left out.

## Changes

| Commit | Scope |
| --- | --- |
| 596aa09 (master) | Owner's in-progress work: source renaming, removal of macOS outside-click relay |
| 33bd378 | Redacted JSON-lines log, crash capture, provider failure logging |
| c0d2b8a | Shared IPC contract, guarded `handle()`/`listen()`, atomic settings write |
| ed4d336 | `npm run check`, CI workflow, PR template, `.gitattributes`, `.gitignore` cleanup |
| this commit | `AGENTS.md`, `CLAUDE.md`, `docs/` tree, ADR 0001–0003, profile, README/CHANGELOG |

## Behaviour changes

- An uncaught main-process exception is logged instead of showing Electron's
  modal error dialog (ADR 0003).
- `focus-window.json` is written via `*.tmp` + rename.
- Everything else, including IPC channel names and argument limits, is unchanged.

## Evidence

- Baseline before changes: typecheck clean, 52/52 tests.
- After: `npm run check` → typecheck clean, 64/64 tests, build succeeded
  (`docs/evidence/2026-12-05-dw-001-check.txt`).
- Preload bundle still requires only `electron` (checked `out/preload/index.js`).

## Not run

- Electron UI verifiers (`npm run test:imports-ui`, `scripts/verify-*.cjs`) and
  a manual run of the app: drag/dock/tray behaviour not exercised in a real
  window this session.
- CI workflow has not run on GitHub (branch not pushed).
- macOS real-device checks from `MAC_TESTING.md`.

## Next

- Launch `npm run dev:desktop`, exercise strip drag/dock, calendar, a feed
  refresh, then read `%APPDATA%/dayweave-dev/logs/main.log`.
- Push the branch and open a PR to run the CI gate (needs owner approval).
- Candidate DW-002: split `src/main/focus-window.ts` (IPC registration,
  layout, drag gestures) now that the contract test guards the IPC surface.
