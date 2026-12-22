# DW-002 Module boundaries

Status: done 2026-12-16 (approved with ADR 0004 A-01…A-05, "批准 A-01 到 A-05"); see the DW-002 progress record.

## Goal

Apply ADR 0004 with no user-visible change: same IPC channel strings, file
names, storage keys, UI text and log event names.

## Slices (one commit each, `[DW-002]`)

1. **A-03 storage helpers.** Add `src/main/atomic-file.ts` and
   `src/main/secure-store.ts`; switch the six writers and five encrypt/decrypt
   sites; route the two `'{}'` clears through atomic write. Test first: a
   clear that is interrupted leaves no partial file (fails before the fix).
2. **A-02 `Sources`.** Move provider construction, `load`/`stop`, the
   `linksAdd` reuse rule and the `calendarSource` lookup into
   `src/main/sources.ts`; unit-test the two routing rules.
3. **A-01 IPC routes.** Move `handle()`/`listen()`, validators and all routes
   to `src/main/ipc-routes.ts`; point `tests/ipc-contract.test.mjs` at it;
   amend ADR 0001 status line and the AGENTS.md IPC rule.
4. **A-04 window settings.** Move settings parse to `src/shared/` (tested) and
   read/write to `src/main/window-settings.ts`; gesture code untouched.
5. **A-05 renderer.** Add `storage.ts` (keys, readers, `persist`) with pure
   validators in `src/shared/` (tested) and `useSources()`; slim `FocusBar.tsx`.
6. **Verify and record.** Electron verifiers, profile/README check, progress
   record, evidence files.

## Checks per slice

- `npm run check` green (baseline 2026-12-16: typecheck clean, 65/65, build ok).
- After slices 3–5 also: `npm run test:imports-ui`; after 4:
  `verify-dock-visibility.cjs` and `verify-bottom-dock.cjs` on a build.

## Permission limits

Local edits and local commits on `refactor/engineering` only. No push, PR,
CI change, dependency, or data deletion. The owner's uncommitted
`docs/evidence/2026-12-05-dw-001-check.txt` change and the local review recording
are left untouched.

## Stop condition

Stop and ask if any slice needs a channel, file or key rename, a new
dependency, a change to gesture code, or a verifier fails in a way that also
fails on the baseline commit.
