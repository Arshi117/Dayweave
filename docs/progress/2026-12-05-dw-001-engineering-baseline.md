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
| f7f7640 | `AGENTS.md`, `CLAUDE.md`, `docs/` tree, ADR 0001–0003, profile, README/CHANGELOG |
| next commit | Fix: caller fields could overwrite a log record's `level`; UI verifier evidence |

## Behaviour changes

- An uncaught main-process exception is logged instead of showing Electron's
  modal error dialog (ADR 0003).
- `focus-window.json` is written via `*.tmp` + rename.
- Everything else, including IPC channel names and argument limits, is unchanged.

## Evidence

- Baseline before changes: typecheck clean, 52/52 tests.
- After: `npm run check` → typecheck clean, 65/65 tests, build succeeded
  (`docs/evidence/2026-12-05-dw-001-check.txt`).
- `npx electron scripts/verify-calendar-imports.cjs` (built app, isolated
  temporary profile): passed all 14 UI checks, including ICS/PDF import,
  safeStorage persistence, link errors and source renaming
  (`docs/evidence/2026-12-05-dw-001-ui-verify.txt`). Its log showed a field
  named `level` overwriting the record level; fixed and covered by a test.
- `scripts/verify-dock-visibility.cjs` on the build: passed (5 checks: no
  z-order fight, restore after Explorer covers dock, hit test, focus kept,
  explicit hide kept).
- `scripts/verify-bottom-dock.cjs` on the build: fails with "Native dock check
  timed out". It fails identically on 596aa09 without any DW-001 change: the
  script still sends `focus:outside-click`, which 596aa09 removed. Pre-existing;
  the owner must decide what that verifier should now expect.
- Preload bundle still requires only `electron` (checked `out/preload/index.js`).

## Not run

- A manual run of the app (tray, real pointer drags, Mac menu bar).
- CI workflow has not run on GitHub (branch not pushed).
- macOS real-device checks from `MAC_TESTING.md`.

## Findings for later

- Electron warns that the renderer has no Content-Security-Policy (logged as
  `renderer.console` in unpackaged runs). Adding one needs care for PDF.js
  workers/wasm and inline styles; candidate task.
- `app.start` reports Electron's version when launched through a verifier
  script instead of the app's `package.json`; packaged builds are unaffected.

## Next

- Launch `npm run dev:desktop`, exercise strip drag/dock, calendar, a feed
  refresh, then read `%APPDATA%/dayweave-dev/logs/main.log`.
- Push the branch and open a PR to run the CI gate (needs owner approval).
- Candidate DW-002: split `src/main/focus-window.ts` (IPC registration,
  layout, drag gestures) now that the contract test guards the IPC surface.
