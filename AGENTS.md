# Dayweave agent contract

Dayweave is an Electron desktop planner: an always-visible task strip with a
weekly calendar drawer for Windows and macOS. The user's current request comes
first, then this file, then the documents it points to. Read a linked document
when its trigger applies, not on every task.

## Authority

- Questions, reviews, research and planning are read-only. They authorize
  inspection and written findings, not code changes.
- A change request authorizes scoped local edits and non-destructive checks.
- Pushing, opening or merging PRs, tagging, releasing, deleting user data,
  rewriting history and changing CI or release secrets need explicit approval.
  A local commit is not approval to push.
- Protect unrelated uncommitted work: commit or stash it only with the owner's
  agreement, never discard it.

## Where things live

- Project facts and commands: `docs/agents/project-profile.md`. Read it before
  choosing a command; if it disagrees with the repository, trust the
  repository and fix the profile.
- Decisions: `docs/architecture/NNNN-*.md` (ADRs). Read the ADR for the area
  you touch; an accepted ADR governs until a newer one supersedes it.
- Work records: `docs/progress/YYYY-MM-DD-dw-NNN-<slug>.md`, one per task, with
  the task ID `DW-NNN` also in commit subjects (`[DW-NNN]`). Read the latest
  records before starting related work. Plans go in `docs/plans/`, evidence
  (command output, screenshots, measurements) in `docs/evidence/`.
- User-visible behaviour is described in `README.md`; release history in
  `CHANGELOG.md`; release procedure in `docs/RELEASING.md`.

Decisions, plans and status belong in those files, never only in a chat.

## Always apply

- Interface text is Chinese; code, comments, docs and commit messages are
  English.
- Every IPC channel is declared in `src/shared/ipc.ts` and registered through
  `handle()` / `listen()` in `src/main/ipc-routes.ts`, which check the sender.
  Validate every renderer argument in main (type, length, range).
- Never log, display or persist in plain text: feed URLs, OAuth tokens or
  client secrets, calendar file contents. Use `log` from `src/main/logger.ts`
  (it redacts); do not call `console.*` in the main process. See ADR 0002/0003.
- Persist main-process files atomically (write `*.tmp`, then rename). A failed
  refresh keeps the last good cache.
- Keep storage keys and file names stable (`*.v1`); a format change needs a
  new key or a migration plus a test.
- The renderer Content-Security-Policy is built in `src/shared/csp.ts` (ADR
  0004). A new kind of renderer resource changes that file, its test and the
  ADR inventory; never add `'unsafe-eval'`.
- Prefer pure functions in `src/shared/` for logic so it runs under
  `node --test` without Electron.
- Do not add a runtime dependency without an ADR.

## Validation

Run `npm run check` before reporting a change as done. Report what it printed
and every check you did not run (for example the Electron UI verifiers in
`scripts/verify-*.cjs` or real-Mac checks in `docs/MAC_TESTING.md`) with the reason.
Bug fixes add a test that fails without the fix.

## Maintenance

This file holds durable rules only. Status goes to `docs/progress/`. When a
mistake repeats, add the smallest rule here that would have prevented it; when
a rule no longer changes what an agent would do, delete it.
