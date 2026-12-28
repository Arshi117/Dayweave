# 0003 Redacted main-process diagnostics

Status: Accepted, 2026-12-05 (DW-001)

## Context

Before DW-001 the main process had two `console.warn` calls and many empty
`catch` blocks. Packaged builds have no visible console, so a user report such
as "my subscription stopped updating" left no trace to inspect. Electron's
default for an uncaught main-process exception is a modal error dialog.

## Decision

- `src/main/logger.ts` writes JSON lines (`time`, `level`, `event`, fields) to
  `<profile>/logs/main.log`, rotating to `main.log.1` at about 1 MB.
- Every record passes through `src/shared/redact.ts`: URLs keep only scheme and
  host, bearer/OAuth tokens, emails and home-folder user names are replaced,
  and fields named like `url`, `token`, `secret`, `text`, `content` are
  dropped. Errors keep `name`, `code`, redacted message and 8 stack lines.
- Event names are stable, dotted and lower-case (`subscription.refresh-failed`,
  `ipc.handler-failed`) so logs can be searched.
- Logged: start/ready/quit with version and platform; uncaught exceptions and
  unhandled rejections; renderer and child process exits; renderer console
  warnings and errors; IPC handler failures; provider refresh, connect, add
  and remove failures; settings read/write failures; unavailable shortcuts and
  native monitors.
- Uncaught main-process exceptions are logged instead of showing Electron's
  modal dialog. The process keeps running either way.
- Logging never throws; a failed write is ignored.

## Consequences

- New main-process code uses `log.*`, not `console.*`.
- Users can attach `main.log` to a bug report without exposing their feeds.
- Redaction is pattern-based; tests in `tests/redact.test.mjs` define what it
  must remove. Add a case there when a new kind of secret appears.

## Since DW-033, in Rust

Electron, `logger.ts` and `redact.ts` are gone (DW-038).

`src-tauri/src/log.rs` writes the same file in the same form, but takes only words that stand in the program and numbers, so
there is nothing to redact. Of a crash it keeps file and line, not the words.
