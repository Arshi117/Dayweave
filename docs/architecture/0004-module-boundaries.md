# 0004 Main and renderer module boundaries

Status: Superseded by A-21 of [ADR 0008](0008-the-design-decides-the-technology.md) since DW-038 (2026-12-27); accepted 2026-12-16 (DW-002). Owner approved A-01…A-05 on
2026-12-16 ("批准 A-01 到 A-05"). Amends ADR 0001 only where noted in A-01; ADR 0002 and 0003 unchanged.
It held for the Electron code, which is gone.

## Starting facts

- Goal is a structural refactor with **no user-visible change**: same IPC
  channel strings, same file names and `*.v1` keys, same UI text
  (AGENTS.md; owner request 2026-12-16).
- No new runtime dependency without an ADR (AGENTS.md). Pure logic belongs in
  `src/shared/` so it runs under `node --test` (AGENTS.md).
- Single builder plus agents; the gate is `npm run check` (typecheck, 65 tests,
  build). Window behaviour is only checked by Electron verifiers
  (`scripts/verify-*.cjs`) on Windows and by `MAC_TESTING.md` on a real Mac
  (project profile, verified 9cc3f29).
- Measured hotspots (line counts, 2026-12-16):
  `src/main/focus-window.ts` 439 — one class owns 55 IPC registrations,
  provider construction and lifecycle, settings persistence, window creation,
  native move/dock drags, macOS strip drag, resize gestures and placement.
  `src/renderer/src/FocusBar.tsx` 335 — localStorage keys and readers, five
  provider states with their subscriptions, sync-source list, task selection,
  and the whole strip/details markup.
- Duplication: the `*.tmp` + rename write appears in 6 places
  (`calendar-file`, `calendar-links`, `calendar-subscription` ×2,
  `google-calendar`, `microsoft-todo`, `focus-window`); `safeStorage`
  encrypt/decrypt-to-base64 in 5.
- Defect against ADR 0002: `calendar-file.ts:92` and
  `calendar-subscription.ts:181` clear files by writing `'{}'` directly, not
  through `*.tmp` + rename.

## The system after this change

```
renderer (sandboxed)                      main
FocusBar ──uses── useSources() ──┐        index.ts ─ tray, app lifecycle
          └─uses─ storage.ts     │ preload FocusWindow ─ window, placement, gestures
                                 └─ipc──► ipc-routes.ts ─ handle()/listen(), validation
                                           └─► Sources ─ feed, ticktick, google, microsoft, links
                                                 └─► atomic-file.ts / secure-store.ts
```

Reading: the window class keeps only window concerns; channel registration
and argument checks move to one routing module; the five providers are owned
by one `Sources` object; providers share one atomic-write and one encrypted
JSON helper. In the renderer, provider state and local storage leave the
component.

## Decisions

### A-01 · IPC registration moves to `src/main/ipc-routes.ts`
- Context: 55 registrations sit in the `FocusWindow` constructor next to
  window code; ADR 0001 names `FocusWindow` as their home.
- Options: (a) a `registerIpc(deps)` module holding `handle()`/`listen()`,
  the validators and every route; (b) keep them in `FocusWindow`; (c) generic
  per-provider channels (`source:<id>:refresh`).
- Why: one file then shows the whole renderer-facing surface and its
  validation, which is what a security review reads; the window class shrinks
  to window behaviour. Channel strings and sender check are unchanged.
- Rejected: (b) keeps the mixed 439-line class; (c) renames channels, breaking
  ADR 0001's stable strings and the preload contract for no user benefit.
- Revisit when: a second window or renderer needs its own channel set.
- Consequences: ADR 0001's sentence "registered through `handle()` and
  `listen()` in `FocusWindow`" and the matching AGENTS.md line change to
  `src/main/ipc-routes.ts`; `tests/ipc-contract.test.mjs` reads the new file.
  The sender check still compares against the focus window's `webContents`.

### A-02 · Providers are owned by a `Sources` object (`src/main/sources.ts`)
- Context: `FocusWindow` constructs, loads, stops and cross-routes five
  providers (e.g. `linksAdd` reusing legacy/TickTick feeds, `calendarSource`).
- Options: (a) a plain class holding the five instances plus the two
  cross-provider operations, with `load()`/`stop()`; (b) a common provider
  interface and registry; (c) leave them in `FocusWindow`.
- Why: lifecycle and the two routing rules get one owner and can be tested
  without a `BrowserWindow`; no new abstraction over providers that differ
  (OAuth vs feed vs file).
- Rejected: (b) deletion test — the providers share only `state/refresh/stop`;
  a common interface adds casts without simplifying any caller; (c) as A-01.
- Revisit when: a sixth provider of an existing kind is added, so a shared
  interface would remove real duplication.

### A-03 · One atomic write and one encrypted-JSON helper in `src/main/`
- Context: six copies of `*.tmp` + rename, five of `safeStorage` base64, and
  two clears that bypass atomic write (defect above).
- Options: (a) `atomic-file.ts` (`writeFileAtomic`, sync variant for window
  settings) and `secure-store.ts` (`encryptText`/`decryptText`, failing when
  encryption is unavailable); (b) fix only the two clears; (c) a storage
  library.
- Why: ADR 0002's guarantees then live in one tested place; the defect is
  fixed by construction. File formats are byte-for-byte unchanged.
- Rejected: (b) leaves six places to drift again; (c) new runtime dependency
  for ~30 lines of code.
- Revisit when: a format migration or a second storage backend is needed.
- Consequences: a test fails if a clear leaves a partial file (bug fix rule).

### A-04 · `FocusWindow` keeps gesture and placement state this round
- Context: drag/dock/resize state (`dockDrag`, `stripDrag`, `nativeMoving`,
  `dimensionGesture`, `applyingBounds`) interlocks with Electron window events
  and differs per OS.
- Options: (a) keep it in `FocusWindow`, move only settings read/write to
  `window-settings.ts` (pure parse in `src/shared/`); (b) extract a gesture
  state machine now.
- Why: these paths are only verifiable with the Electron verifiers on Windows
  and on a real Mac; the 2026-12 history shows several regressions there
  (3477bd2, a6f624a). (a) removes ~200 lines from the class without touching
  them.
- Rejected: (b) highest regression risk with the weakest automated coverage.
- Revisit when: the Mac checks in `MAC_TESTING.md` can run on demand, or a
  gesture bug needs changes across more than one handler.

### A-05 · Renderer: `useSources()` hook and a `storage.ts` module
- Context: `FocusBar.tsx` reads seven localStorage keys and wires five
  provider states and subscriptions inline.
- Options: (a) `src/renderer/src/storage.ts` (keys, typed readers, `persist`)
  with the validation logic in `src/shared/` where testable, plus a
  `useSources()` hook returning provider states, setters, `retry` and the
  sync-source list; (b) a state library (zustand/redux); (c) leave as is.
- Why: storage readers become pure and testable; `FocusBar` keeps markup and
  view logic. No dependency.
- Rejected: (b) new runtime dependency and a second state model for one
  window; (c) the component stays the hardest file to change safely.
- Revisit when: a second renderer surface needs the same state.

## Blueprint

- Contracts: IPC — source of truth `src/shared/ipc.ts`; drift check
  `tests/ipc-contract.test.mjs` (pointed at `ipc-routes.ts`). Files and keys —
  ADR 0002 names; drift check: existing provider tests plus new
  `atomic-file`/`storage` tests asserting unchanged file shapes and key names.
- Tests: node:test for shared logic, `Sources` routing and atomic writes; the
  Electron verifiers for window and import behaviour.
- Gates: `npm run check` green after every slice; before marking done, run
  `npm run test:imports-ui`, `verify-dock-visibility.cjs`,
  `verify-bottom-dock.cjs` on a build. Real-Mac checks are listed as not run.
- Observability: log event names (`ipc.handler-failed`,
  `focus-window.settings-*`, provider events) unchanged; nothing new logged.
- Release: no release in this task; revert is one commit per slice.

Blueprint check: decisions have Why/Rejected/Revisit; both contracts have a
source and drift check; no product state changes; ADR 0002/0003 gates still
met (A-03 strengthens 0002); the gate stays green per slice; no service or
sign-up needed.

## Riskiest decision

A-01: the sender check and argument validation move files. If it is wrong a
renderer call silently resolves `null`. No experiment changes the decision;
the contract test plus `test:imports-ui` (exercises most invoke channels)
detect it, so no prototype is needed.

## Open questions

- Should a Content-Security-Policy (DW-001 finding) join this task? Proposed:
  no, separate task — it changes runtime behaviour.
