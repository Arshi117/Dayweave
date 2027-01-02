# Dayweave agent contract

Dayweave is a desktop planner for Windows, built with Tauri: a clock icon and a
text in the taskbar, a panel with what is planned now, and the week. The user's
current request comes first, then this file, then the documents it routes to.
Read a routed document only when its trigger applies; links are not a reading
list.

## Authority

- Questions, reviews, research and planning are read-only. They authorize
  inspection and written findings, not code changes.
- A change request authorizes scoped local edits and non-destructive checks.
- Pushing, opening or merging PRs, tagging, releasing, deleting user data,
  rewriting history and changing CI or release secrets need explicit approval.
  A local commit is not approval to push.
- "验收" from the owner closes that task and approves, for its branch only: the
  privacy check of every outgoing commit, push, PR, merge (merge commit) once
  the checks pass, and deleting its branch and folder. A finding, a failed check or
  a conflict that changes behaviour: stop and ask. A release is never part of it.
- Protect unrelated uncommitted work: commit or stash it only with the owner's
  agreement, never discard it.
- Product and architecture choices stay `proposed` until the owner approves
  them by ID ("批准 P-01 到 P-05"); "looks good" approves nothing.

## Always apply

- Interface text is Chinese in the code, through `say` or `heard`
  (`src/shared/language.ts`), with its English in `english.ts`. Code, comments,
  docs and commit messages are English.
- Every message between page and Rust is declared in `src/shared/ipc.ts` or
  `shell-ipc.ts` and goes through the two commands in `src-tauri/src/ipc.rs`,
  which check the sender. Rust checks every argument (type, length, range).
  Only `src/tauri/` calls Tauri.
- Never log, display or persist in plain text: feed URLs, OAuth tokens or
  client secrets, calendar file contents. Rust logs only through
  `src-tauri/src/log.rs`, which takes fixed words and numbers. See ADR 0002/0003.
- Rust writes files only through `Store::write` (`*.tmp`, then rename). A failed
  refresh keeps the last good cache.
- Keep storage keys and file names stable (`*.v1`); a format change needs a
  new key or a migration plus a test. The same holds for `identifier` in
  `tauri.conf.json`: it names the user's data folders.
- Prefer pure functions in `src/shared/` for logic so it runs under
  `node --test` without the app.
- Do not add a runtime dependency without an ADR.

## Tasks and records

- Start every session with `npm run task-id -- status` and tell the owner what is
  accepted but not merged, and what is merged but not deleted. Never write
  down by hand whether something is pushed or merged; git knows.
- Open every task with `npm run task-id -- claim --title … --slug …`: it gives the
  ID and a branch and folder of its own from the newest master. Run `npm ci` there, and work only there.
  Tasks may run side by side if they change different files. Building on an
  unmerged branch (`--on`) needs the owner's word. Put `[DW-NNN]` in commit subjects.
- One dated record per task in `docs/progress/`; read `current-status.md` there
  and the latest records first. Decisions, plans and status live in files, never
  only in a chat.
- Experiments live in `prototype/` (git-ignored) and never reach `src/`; only
  their conclusion goes to `docs/architecture/prototype/`.

## Routing

| When the task… | Read first | Skipping it risks |
| --- | --- | --- |
| runs, adds or chooses a command | `docs/agents/project-profile.md` | wrong or stale commands (trust the repo, then fix the profile) |
| changes user-visible behaviour | `docs/product/README.md`, `README.md` | breaking an approved promise or a screen state |
| touches an area an ADR covers, adds a module, layer or dependency | `docs/architecture/README.md` and that ADR | undoing an accepted decision |
| is large or unclear | `docs/intent/README.md` | building a guess |
| verifies or reports done | `docs/validation.md` | false "done", unrun UI checks |
| builds or publishes a release | `docs/RELEASING.md` | unverified packages, leaked app registration |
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
