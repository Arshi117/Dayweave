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

Every check here that shows windows, takes the focus or moves the mouse gets in the way of whoever works at
this computer. Ask the owner first, say how long it takes, and run them together.

| Check | Command | Why not in the gate | Run it when |
| --- | --- | --- | --- |
| Calendar imports UI | `npm run test:imports-ui` | Opens real Electron windows | Changing connections, imports or source names |
| Renderer CSP | `npm run test:csp-ui` | Opens a real Electron window | Changing `src/shared/csp.ts`, the Vite config or loading remote content |
| Windows of the app | `npm run test:windows-ui` | Shows the real panel and week for some seconds | Changing `src/main/panel-window.ts`, `src/shared/screen.ts`, `panel-place.ts`, dragging or keys |
| Taskbar text | `npm run test:taskbar-ui` | Windows 11 only; stands in the real taskbar and shows a full-screen window for a moment | Changing `taskbar-text.ts`, `taskbar-reader.ts` or `src/shared/taskbar-text.ts` |
| Tauri, Rust tests | `node scripts/cargo.mjs test` | Needs Rust, which CI does not have | Changing `src-tauri/` |
| App against the mocks | `npm run verify:design` | About a minute; needs Edge; shows nothing. Pictures that a written rule of the design overrules are put right first (`mend` in `scripts/design/states.mjs`, listed in the DW-035 record) | Before each release, about once a month, and when `src/renderer/`, `src/tauri/` or the mocks change |
| Same, on the next engine | `node scripts/verify-design.mjs --keep r.json`, then `--engine beta --against r.json` | Two minutes; needs Edge Beta on the computer; shows nothing. The second run also says what the new engine changes in the app itself | Before each release and about once a month |
| Tauri, at rest | `check_shell rest <app> [text] [minutes]` | One minute or more; opens nothing, `text` shows the text in the taskbar | Changing anything that runs while closed |
| Tauri, sources | `check_shell sources <app> [an https calendar]` | Half a minute; opens nothing; removes what it added | Changing `src-tauri/src/sources/`, `src-tauri/src/ipc.rs` or `src/tauri/` |
| Tauri, carry-over | `check_shell carry <app> <a copy of the Electron folder>` | Half a minute; opens nothing; prints names and numbers only | Changing `src-tauri/src/old/` or `carry-over.ts` |
| Tauri, window | `check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `text`, each `<app>` | **Takes the screen**, some also the mouse, up to 100 s each | Changing `src-tauri/src/shell/`, `src/tauri/` or `src/shared/stage.ts` |
| Mac smoke | `node scripts/run-macos-smoke.cjs` | macOS only; on Windows `EXPECTED_PLATFORM=win32` runs the same steps | Any Mac-facing change, plus `docs/MAC_TESTING.md` by hand |

## Not yet in the gate

| Check | Why not yet | Add when |
| --- | --- | --- |
| `@typescript-eslint/no-explicit-any` | Google and Microsoft JSON is parsed through `any` in 7 places | Those parsers get typed readers in `src/shared/` |
| `react-hooks/exhaustive-deps` | Many effects intentionally run once (`[]`) and would need review one by one | A renderer task touches those effects anyway |
| Type-aware lint rules | Slower; no finding yet that needs them | A bug class shows up that they would catch |

`check_shell` is `src-tauri/target/debug/examples/check_shell.exe`, built with
`node scripts/cargo.mjs build --example check_shell`; `<app>` is `src-tauri/target/release/dayweave.exe`, built with
`npm run build:tauri`. It starts the app with a folder of its own (`src-tauri/target/check`), never the user's.

For `check_shell rest` on the next engine, set for that one command `WEBVIEW2_BROWSER_EXECUTABLE_FOLDER` to the
folder with the version number in `Edge Beta\Application` and `WEBVIEW2_USER_DATA_FOLDER` to an empty folder.

Report every check you did not run, with the reason. Electron verifiers use
throwaway profiles in the temp folder; they never touch the installed app's data.
`DAYWEAVE_SHOTS=<folder>` keeps pictures of what they saw.

## Evidence

Paste the decisive output (pass lines, counts, failures) into
`docs/evidence/YYYY-MM-DD-dw-NNN-<what>.txt` and cite it from the progress
record. A verifier that could not run is "not tested", never a pass or a fail
of the change.
