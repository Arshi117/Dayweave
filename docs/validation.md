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
| Lint | `npm run lint` | ESLint correctness rules (`eslint.config.mjs`), incl. that only `src/tauri/` calls Tauri |
| Types | `npm run typecheck` | `tsc --noEmit`, strict |
| Tests | `npm test` | `node:test` suites in `tests/`: pure logic from `src/shared/` and `scripts/`, and that page and Rust use the same messages |
| Build | `npm run build` | Vite bundles the page of the app |

## Outside `npm run check`, and why

Every check here that shows windows, takes the focus or moves the mouse gets in the way of whoever works at
this computer. Ask the owner first, say how long it takes, and run them together.

| Check | Command | Why not in the gate | Run it when |
| --- | --- | --- | --- |
| Rust tests | `node scripts/cargo.mjs test` | Needs Rust, which CI does not have | Changing `src-tauri/` |
| App against the mocks | `npm run verify:design` | About a minute; needs Edge; shows nothing. | Before each release, about once a month, and when `src/renderer/`, `src/tauri/` or the mocks change |
| Same, on the next engine | `node scripts/verify-design.mjs --keep r.json`, then `--engine beta --against r.json` | Two minutes; needs Edge Beta on the computer; shows nothing. The second run also says what the new engine changes in the app itself | Before each release and about once a month |
| The icon against the mocks | `node scripts/create-icon.mjs --check` | A few seconds; needs Edge; shows nothing | The icon of the mocks, `build/icon.*` or `src-tauri/icons/` change; without `--check` it writes them anew |
| At rest | `check_shell rest <app> [text] [minutes]` | About two and a half minutes, or `minutes` longer: it measures one minute, from 75 s after the start. Opens nothing, `text` shows the text in the taskbar. `NOT AT REST` (exit code 2): the taskbar changed meanwhile, which is neither a pass nor a fail; run it again and leave windows alone | Changing anything that runs while closed |
| Sources | `check_shell sources <app> [an https calendar]` | Half a minute; opens nothing; removes what it added | Changing `src-tauri/src/sources/`, `src-tauri/src/ipc.rs` or `src/tauri/` |
| Carry-over | `check_shell carry <app> <a copy of the Electron folder>` | Half a minute; opens nothing; prints names and numbers only | Changing `src-tauri/src/old/` or `carry-over.ts` |
| Installer | `node scripts/check-installer.mjs --throwaway <new> [0.1.2]` | **Installs and removes Dayweave and its data**: only on a Windows that can be thrown away; it refuses where Dayweave was used | Changing `installer.nsh`, `tauri.conf.json`, `scripts/dist.mjs` or the start at sign-in (`win/startup.rs`), and before each release |
| An update | `node scripts/trial.mjs build <older> <newer>`, then `serve <newer>` | **Installs** "Dayweave Trial" beside the real one, with a folder and a test key of its own, and shows its windows. Install the older, press 更新; remove it afterwards in Windows' settings | Changing `src-tauri/src/updates/`, its plugin or `plugins.updater` |
| File window | `check_shell file <app>` | About ten seconds; opens Windows' file window five times, without the mouse | Changing `src-tauri/src/sources/chooser.rs` |
| Window | `check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `text`, each `<app>` | **Takes the screen**, some also the mouse, up to 100 s each. For `text`, first quit the installed Dayweave: its own text stands in the same place | Changing `src-tauri/src/shell/`, `src/tauri/` or `src/shared/stage.ts` |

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

Report every check you did not run, with the reason.

## Evidence

Paste the decisive output (pass lines, counts, failures) into
`docs/evidence/YYYY-MM-DD-dw-NNN-<what>.txt` and cite it from the progress
record. A verifier that could not run is "not tested", never a pass or a fail
of the change.
