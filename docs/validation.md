# Validation

`npm run check` is the one gate: run it before reporting any change as done,
locally and in CI (`.github/workflows/check.yml` runs the same command). It
must stay green; a check that cannot pass yet is listed below, not added.

## Inside `npm run check`

| Step | Command | Proves |
| --- | --- | --- |
| Docs | `npm run check:docs` | `AGENTS.md` ≤ 90 lines, thin `CLAUDE.md`, profile ≤ 60 lines with `verified:`, every progress record in `docs/progress/task-index.md`, ADR numbers unique and indexed, relative Markdown links resolve |
| Doc frontmatter | `npm run check:docs` | Intent, product, ADR, experiment and progress documents start with the frontmatter in `docs/README.md` (Frontmatter): keys, type per folder, status per type, date, task in the index, supersedes targets, record heading; files in `FRONTMATTER_BASELINE` skipped |
| Format | `npm run format:check` | Prettier style (`.prettierrc.json`); fix with `npm run format` |
| Lint | `npm run lint` | ESLint correctness rules (`eslint.config.mjs`), incl. no `console.*` in `src/main/` |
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

## Not yet in the gate

| Check | Why not yet | Add when |
| --- | --- | --- |
| `@typescript-eslint/no-explicit-any` | Google and Microsoft JSON is parsed through `any` in 7 places | Those parsers get typed readers in `src/shared/` |
| `react-hooks/exhaustive-deps` | Many effects intentionally run once (`[]`) and would need review one by one | A renderer task touches those effects anyway |
| Type-aware lint rules | Slower; no finding yet that needs them | A bug class shows up that they would catch |

Report every check you did not run, with the reason. Electron verifiers use
throwaway profiles in the temp folder; they never touch the installed app's data.

## Evidence

Paste the decisive output (pass lines, counts, failures) into
`docs/evidence/YYYY-MM-DD-dw-NNN-<what>.txt` and cite it from the progress
record. A verifier that could not run is "not tested", never a pass or a fail
of the change.
