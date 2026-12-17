# DW-012 Renderer Content-Security-Policy

Date: 2026-12-05 · Branch: `claude/nifty-bose-8f0bdc` (from
`refactor/engineering` at 3676328, DW-001) · Status: done locally, not pushed

## Goal

Remove Electron's "Insecure Content-Security-Policy" warning by giving the
renderer the strictest policy that still works in dev and production, without
losing user-visible behaviour. No `'unsafe-eval'` in production.

## Changes

- `src/shared/csp.ts`: `rendererCsp()` / `rendererCspDirectives()`, pure and
  tested (`tests/csp.test.mjs`, 4 tests).
- `electron.vite.config.ts`: `dayweave-csp` plugin injects the policy as the
  first `<meta http-equiv="Content-Security-Policy">`; dev-server builds add
  only `'unsafe-inline'` (script/style) and the HMR websocket origin.
- `scripts/verify-renderer-csp.cjs` + `npm run test:csp-ui`: Electron probe of
  the built renderer.
- ADR 0005 (decision and resource inventory); AGENTS.md rule; project profile;
  CHANGELOG.

Production policy: `default-src 'none'; script-src 'self' 'wasm-unsafe-eval';
worker-src 'self' blob:; connect-src 'self'; style-src 'self'; img-src 'self';
font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`.

## Behaviour changes

- None intended for users. Renderer code can no longer eval strings, run
  inline scripts or load anything outside the app folder; nothing in the
  renderer did (inventory in ADR 0005).

## Evidence

- Baseline (3676328, before DW-012): `verify-calendar-imports.cjs` 14/14
  passed; its `main.log` had 2 `renderer.console` "Insecure
  Content-Security-Policy" warnings (one per load).
- `npm run check` → typecheck clean, 69/69 tests (65 + 4 new), build
  succeeded (`docs/evidence/2026-12-05-dw-012-check.txt`).
- `npx electron scripts/verify-calendar-imports.cjs` on that build: passed all
  14 checks incl. "PDF worker + rendered canvas"; its temp profile's
  `main.log` has no `renderer.console` record and 0 lines matching
  CSP/"Refused" (`docs/evidence/2026-12-05-dw-012-ui-verify.txt`).
- Same verifier against the Vite dev server (`ELECTRON_RENDERER_URL`, dev
  policy with HMR allowances): 14/14, no `renderer.console` records. Run
  before the final docs-only edits; `src/shared/csp.ts` and the plugin were
  unchanged afterwards.
- `npx electron scripts/verify-renderer-csp.cjs`: `eval`, `new Function`,
  inline script and a remote `fetch` are refused, and the refusals reach
  `main.log`; WebAssembly compile, same-folder `fetch` of `/pdfjs/wasm/` and a
  blob module worker compiling wasm and fetching `/pdfjs/` all work.

## Not run

- `npm run dev:desktop` against the real dev profile (avoided touching the
  owner's `dayweave-dev` data; dev mode was covered with the verifier above).
- A packaged installer (`npm run dist:win`) and macOS builds; the policy is in
  `index.html`, which packaging copies unchanged, but this was not checked.
- PDFs that need PDF.js wasm decoders (JPX images, ICC profiles, JBIG2): the
  verifier's fixture does not reach them; the probe covers wasm in a blob
  worker instead. `DAYWEAVE_TEST_PDF` real-timetable check not run (no file).
- Other UI verifiers (`verify-dock-visibility.cjs`, `verify-bottom-dock.cjs`);
  CSP does not touch their native paths, and the latter fails pre-DW-012 (see
  DW-001).
- CI on GitHub (not pushed).

## Notes

- The worktree had no `node_modules`; a junction to the main checkout's was
  used (gitignored, not committed).
