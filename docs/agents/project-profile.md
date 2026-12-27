# Project profile

verified: c6e30e2 (2026-12-24)

Facts only; rules live in `AGENTS.md`. Each fact names its source. Unknown
facts go under Unknowns instead of being guessed.

## Commands
- verify everything: `npm run check` — docs check, Prettier, ESLint,
  typecheck, tests (205 on 2026-12-26), build (source: package.json scripts.check)
- parts: `npm run check:docs`, `format` / `format:check`, `lint`, `typecheck`
  (source: package.json)
- open a task, see what is not merged: `npm run task-id -- claim --title … --slug …`, `npm run task-id -- status`
  (source: package.json, scripts/task-id.mjs)
- tests only: `npm test` → `node --import ./tests/register.mjs --test tests/*.test.mjs`
  (source: package.json scripts.test)
- dev with hot reload: `npm run dev:desktop`, or double-click
  `scripts/Open Dayweave Dev.vbs` (source: package.json, README.md)
- browser UI preview: `npm run preview:ui` (source: package.json)
- Electron UI verification: `npm run test:imports-ui`, `test:csp-ui`,
  `test:windows-ui`, `test:taskbar-ui`, or `npx electron scripts/verify-*.cjs` after a build
  (source: package.json, docs/validation.md)
- Tauri app: `npm run build:tauri`, `node scripts/cargo.mjs test`; against the mocks: `npm run verify:design` (source: docs/validation.md)
- Renderer CSP: `src/shared/csp.ts`, injected as a meta tag by
  `electron.vite.config.ts` (source: ADR 0005)
- Windows installer: `npm run dist:win`; Mac zips: manual workflow
  `.github/workflows/macos-release.yml` (source: docs/RELEASING.md)

## Stack
- Electron 38, React 19, TypeScript 5 strict, electron-vite 5
  (source: package.json devDependencies, tsconfig.json)
- Node 24 in CI (source: .github/workflows/check.yml)
- node-ical, pdfjs-dist; koffi for reading the taskbar (source: package.json)

## Layout
- `src/main/` main process: windows, tray, taskbar text, providers, storage
  (source: tree, ADR 0007)
- `src/preload/index.ts` the only renderer bridge, `window.focusControls`
- `src/renderer/src/` React UI; `src/shared/` pure logic and contracts
- `src/shared/ipc.ts` IPC channel contract; registration and argument checks
  in `src/main/ipc-routes.ts` (source: ADR 0001, ADR 0004)
- `src/main/sources.ts` owns the providers; `atomic-file.ts` and
  `secure-store.ts` do all main-process writes and encryption (source: ADR 0004)
- `src-tauri/` Tauri app in Rust, sources and storage in `src/sources/`; `src/tauri/` its page's bridge (source: ADR 0008 A-21)
- `tests/*.test.mjs` node:test suites importing `.ts` directly
- `scripts/` release prep and Electron UI verifiers; `marketing/` website
- `docs/research/` market research; `docs/product/` product decisions

## Runtime data (per profile directory)
- Profile: `%APPDATA%/dayweave-desktop` (dev: `dayweave-dev`)
  (source: src/main/index.ts)
- Files: `panel-window.v1.json`, `calendar-links.json`, `google-*.json`,
  `microsoft-*.json`, encrypted feeds and files (source: src/main/*.ts)
- Logs: `logs/main.log` + `main.log.1`, JSON lines, redacted
  (source: src/main/logger.ts)
- Renderer localStorage keys `dayweave.*.v1` (source: grep `dayweave\.` in src/renderer)

## Unknowns
- Whether the CI check job passes on GitHub runners (not yet run remotely).
- Minimum supported Windows/macOS versions are not documented.
