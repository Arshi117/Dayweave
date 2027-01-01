# Project profile

verified: 646b701 (2026-12-27)

Facts only; rules live in `AGENTS.md`. Each fact names its source. Unknown
facts go under Unknowns instead of being guessed.

## Commands
- verify everything: `npm run check` — docs check, Prettier, ESLint,
  typecheck, tests, build of the page (source: package.json scripts.check)
- parts: `npm run check:docs`, `format` / `format:check`, `lint`, `typecheck`,
  `test` (source: package.json)
- open a task, see what is not merged: `npm run task-id -- claim --title … --slug …`, `npm run task-id -- status`
  (source: package.json, scripts/task-id.mjs)
- the interface in a browser, made-up data, hot reload: `npm run preview:ui` (source: package.json)
- Rust: `node scripts/cargo.mjs <cargo arguments>`, e.g. `test`; it finds cargo on
  PATH or the project's own toolchain (source: scripts/cargo.mjs)
- the app: `npm run build:tauri` → `src-tauri/target/release/dayweave.exe` (source: package.json)
- the app's page against the mocks: `npm run verify:design`; other checks of the
  built app: `docs/validation.md`
- the installer: `npm run dist:win` → `release/`; signing it is the owner's: `npm run sign:win` (source: docs/RELEASING.md)
- the licences inside it, after a change of dependencies: `node scripts/notices.mjs`

## Stack
- Tauri 2, Rust 2021 (source: src-tauri/Cargo.toml); React 19, TypeScript 5
  strict, Vite 7 (source: package.json, tsconfig.json)
- Node 24 in CI, Windows only; Rust is not in CI (source: .github/workflows/check.yml)
- pdfjs-dist reads timetables in the page (source: package.json)

## Layout
- `src-tauri/src/shell/` window, glass, tray, taskbar; `sources/` calendars,
  accounts, storage; `updates/` the app's next version (ADR 0009); `old/` what
  comes from version 0.1; `ipc.rs` every message
  from the page; `log.rs` (source: tree, ADR 0008 A-21)
- `src/tauri/` the page's side of Rust, the only place that calls Tauri
- `src/renderer/src/` React UI; `src/shared/` pure logic and contracts
- `src/shared/ipc.ts`, `shell-ipc.ts` names of all messages; `src-tauri/build.rs`
  makes Rust's names from them
- `vite.plugins.ts` fonts and tables of PDF.js, Content-Security-Policy (ADR 0005)
- `tests/*.test.mjs` node:test suites importing `.ts` directly; Rust tests stand
  beside their code; `src-tauri/tests/golden/` is read by both
- `scripts/` build, release and checks; `marketing/` website

## Runtime data
- `%APPDATA%\dayweave.windows`: sources, accounts, `panel-window.v1.json`,
  `shortcuts.v1.json`, `updates.v1.json`, `updates/`, `logs/main.log`; `%LOCALAPPDATA%\dayweave.windows`: the page's local storage,
  keys `dayweave.*.v1` (source: src-tauri/tauri.conf.json `identifier`)
- Another folder for tries: `DAYWEAVE_PROFILE` (source: src-tauri/src/main.rs)
- Version 0.1 kept `%APPDATA%\dayweave-desktop`; only read (source: src-tauri/src/old/)

## Unknowns
- The oldest Windows 10 it runs on.
