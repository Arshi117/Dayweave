# 0002 Local data, secrets and failure retention

Status: Accepted, 2026-12-05 (DW-001). Records the practice already in the
code base so future changes have a rule to check against.

## Context

Dayweave stores private calendar feed addresses, OAuth tokens for Google and
Microsoft, complete downloaded calendars and the user's own schedule. All of it
stays on the user's machine; there is no Dayweave server.

## Decision

- Feed addresses, OAuth tokens, client secrets and archived calendar sources
  are encrypted with Electron `safeStorage`. If encryption is unavailable the
  operation fails with a storage error; it never falls back to plain text
  (`calendar-subscription.ts`, `calendar-file.ts`, `google-calendar.ts`,
  `microsoft-todo.ts`).
- Main-process files are written to `*.tmp` and renamed into place, so a crash
  cannot leave a truncated file. Writes per provider are serialized and
  guarded by a revision counter so a stale request cannot overwrite newer state.
- A failed refresh or a malformed download keeps the last good cache and shows
  a user-facing message built only from controlled error codes
  (`calendar-errors.ts`, `googleErrorMessage`), never from raw network errors
  that could contain the address.
- Provider access is read-only: Dayweave never writes to Google Calendar,
  TickTick or Microsoft To Do. Local completion and local events stay local.
- Storage keys and file names are versioned (`*.v1`) and kept stable across
  releases.

## Consequences

- Any new secret must use the same `safeStorage` path and be listed here.
- Format changes need a new key or a tested migration.
- Diagnostics follow ADR 0003 so logs do not undo these protections.

## Since DW-033, in Rust

Electron and the files named above are gone (DW-038).

The rules are the same; the means are Rust's. Secrets are sealed with Windows' DPAPI for the signed-in user, and the types
`Secret` and `Sealed` (`src-tauri/src/sources/store.rs`) keep them out of logs, messages and plain files. The invariants stand
at the head of `src-tauri/src/sources/mod.rs`. What the Electron app kept is
read once and never changed (DW-034); the rules stand at the head of `src-tauri/src/old/mod.rs`.
