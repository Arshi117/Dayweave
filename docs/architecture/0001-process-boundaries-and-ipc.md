# 0001 Process boundaries and the IPC contract

> DW-038 (2026-12-27): Electron is gone. The rules hold for page and Rust: names in `src/shared/ipc.ts` and `shell-ipc.ts`, sender and
> arguments checked in `src-tauri/src/ipc.rs`, held by `tests/shell-ipc.test.mjs`; see [ADR 0008](0008-the-design-decides-the-technology.md).

Status: Accepted, 2026-12-05 (DW-001). Amended by
[ADR 0004](0004-module-boundaries.md) A-01 (2026-12-16): `handle()`,
`listen()`, the validators and every registration live in
`src/main/ipc-routes.ts`, not in `FocusWindow`; the sender is still the focus
window's `webContents`.

## Context

Dayweave has one sandboxed renderer (`contextIsolation`, `sandbox`, no Node
integration) that talks to the main process through `window.focusControls`
from `src/preload/index.ts`. Before DW-001 the 54 channel names were string
literals repeated in main and preload, and each of the 44 main registrations repeated
its own sender check. Main and preload are rebuilt separately in development,
so a renamed channel on one side failed silently.

## Decision

- `src/shared/ipc.ts` is the only place channel names are written, grouped by
  direction: `IpcSend` (renderer → main, fire-and-forget), `IpcInvoke`
  (request/response) and `IpcEvent` (main → renderer).
- Main registers channels only through `handle()` and `listen()` in
  `FocusWindow`. They reject any sender other than the focus window's
  `webContents` (invoke resolves `null`), catch failures and log them with the
  channel name. `handle()` rethrows so the renderer still sees the rejection.
- Each handler validates its arguments (`isId`, `isIdList`, `isRange`, numeric
  bounds) before calling a provider.
- `tests/ipc-contract.test.mjs` fails when a channel is a raw string, has no
  registration, is registered twice, or is missing from preload.

## Consequences

- Adding a channel means: add it to `ipc.ts`, register it in `FocusWindow`,
  expose it in preload, type it in `src/renderer/src/types.ts`.
- Channel strings did not change, so renderer and stored data are unaffected.
- The preload bundle inlines `ipc.ts`; it still requires only `electron`.
