# Dayweave agent contract

Dayweave is an Electron desktop planner: an always-visible task card with a
weekly calendar drawer for Windows and macOS. The user's current request comes
first, then this file, then the documents it routes to. Read a routed document
only when its trigger applies; links are not a reading list.

## Authority

- Questions, reviews, research and planning are read-only. They authorize
  inspection and written findings, not code changes.
- A change request authorizes scoped local edits and non-destructive checks.
- Pushing, opening or merging PRs, tagging, releasing, deleting user data,
  rewriting history and changing CI or release secrets need explicit approval.
  A local commit is not approval to push.
- Protect unrelated uncommitted work: commit or stash it only with the owner's
  agreement, never discard it.
- Product and architecture choices stay `proposed` until the owner approves
  them by ID ("批准 P-01 到 P-05"); "looks good" approves nothing.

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
- Prefer pure functions in `src/shared/` for logic so it runs under
  `node --test` without Electron.
- Do not add a runtime dependency without an ADR.

## Tasks and records

- Claim every task ID with `node scripts/task-id.mjs claim --title … --slug …`;
  never guess the next number. Put `[DW-NNN]` in commit subjects.
- One dated record per task in `docs/progress/`; start a session with
  `docs/progress/current-status.md` and the latest records. Decisions, plans
  and status live in files, never only in a chat.
- Experiments live in `prototype/` (git-ignored) and never reach `src/`; only
  their conclusion goes to `docs/architecture/prototype/`.

## Routing

| When the task… | Read first | Skipping it risks |
| --- | --- | --- |
| runs, adds or chooses a command | `docs/agents/project-profile.md` | wrong or stale commands (trust the repo, then fix the profile) |
| changes user-visible behaviour | `docs/product/README.md`, `README.md` | breaking an approved promise or a screen state |
| touches an area an ADR covers, adds a module, layer or dependency | `docs/architecture/README.md` and that ADR | undoing an accepted decision |
| is large or unclear | `docs/intent/README.md` | building a guess |
| verifies or reports done | `docs/validation.md` | false "done", unrun UI or Mac checks |
| builds or publishes a release | `docs/RELEASING.md` | unverified packages, leaked app registration |
| changes Mac behaviour | `docs/MAC_TESTING.md` | regressions nobody can see on Windows |
| needs the doc layout or naming | `docs/README.md` | files nobody (or no agent) can find |

## Validation

Run `npm run check` before reporting a change as done; report what it printed
and every check from `docs/validation.md` you did not run, with the reason.
Bug fixes add a test that fails without the fix. A check your change breaks is
fixed on the same branch.

## Maintenance

This file holds durable rules only; status goes to `docs/progress/`. When a
mistake repeats, add the smallest rule here that would have prevented it; when
a rule no longer changes what an agent would do, delete it.
