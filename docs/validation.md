# Validation

`npm run check` is the one gate: run it before reporting any change as done,
locally and in CI (`.github/workflows/check.yml` runs the same command). It
must stay green; a check that cannot pass yet is listed below, not added.

## Inside `npm run check`

| Step | Command | Proves |
| --- | --- | --- |
| Docs | `npm run check:docs` | `AGENTS.md` ≤ 90 lines, thin `CLAUDE.md`, profile ≤ 60 lines with `verified:`, every progress record in `docs/progress/task-index.md`, ADR numbers unique and indexed, relative Markdown links resolve |
| Types | `npm run typecheck` | `tsc --noEmit`, strict |
| Tests | `npm test` | `node:test` suites in `tests/`, pure logic from `src/shared/` and `scripts/` |
| Build | `npm run build` | electron-vite bundles main, preload and renderer |

## Outside `npm run check`, and why

| Check | Command | Why not in the gate | Run it when |
| --- | --- | --- | --- |
| Calendar imports UI | `npm run test:imports-ui` | Opens real Electron windows | Changing connections, imports or source names |
| Renderer CSP | `npm run test:csp-ui` | Opens a real Electron window | Changing `src/shared/csp.ts`, the Vite config or loading remote content |
| Calendar drawer UI | `npm run test:calendar-ui` | Opens a real Electron window | Changing the card, the calendar drawer or resize edges |
| Taskbar dock | `electron scripts/verify-bottom-dock.cjs` after `npm run build` | Windows only; moves a real window across the taskbar | Changing docking, placement or panel switching |
| Dock recovery | `electron scripts/verify-dock-visibility.cjs` after `npm run build` | Windows only; depends on free taskbar space and z-order on the machine | Changing dock visibility recovery |
| Mac smoke | `node scripts/run-macos-smoke.cjs` | macOS only | Any Mac-facing change, plus `docs/MAC_TESTING.md` by hand |

Report every check you did not run, with the reason. Electron verifiers use
throwaway profiles in the temp folder; they never touch the installed app's data.

## Evidence

Paste the decisive output (pass lines, counts, failures) into
`docs/evidence/YYYY-MM-DD-dw-NNN-<what>.txt` and cite it from the progress
record. A verifier that could not run is "not tested", never a pass or a fail
of the change.
