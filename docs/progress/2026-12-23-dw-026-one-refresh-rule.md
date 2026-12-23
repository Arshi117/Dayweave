---
type: progress
status: done
date: 2026-12-23
task: DW-026
scope: Test what a refresh keeps, then hold that rule in one shared function
topics: [refactor, refresh, tests]
---

# DW-026 · One tested rule for what a refresh keeps (ADR 0006 step 2)

Branch: `dw-026-one-refresh-rule`, on top of DW-025 · local, not pushed

## Request

Owner, 2026-12-23: "提交并开始第 2 步". The work is step 2 of
[ADR 0006](../architecture/0006-refactor-by-guarantees.md) (A-08, Q-06).

## Changes

- Tests first. `tests/refresh-sources.test.mjs` runs the real Google, Microsoft
  and calendar-link code against a fake network, fake encryption and a temporary
  folder (`tests/refresh-harness.mjs`). It covers the rows of the A-08 table,
  the files on disk, a restart, and that Google and Microsoft are only read.
- `settleRefresh()` in `src/shared/refresh.ts` is now the one place that decides
  what is kept and whether "last synced" moves. All three sources use it.
  Ignoring an overtaken refresh stays in each source, because it has to be
  checked after every wait.
- When a whole Google or Microsoft refresh fails before any calendar is read,
  the source simply leaves its data alone, as before.
- README: which downloads are archived.

## Bugs found and fixed

Each has a test that fails on the old code.

- **F-1** (from the ADR, now reproduced) A calendar file that cannot be read
  replaced the saved copy of the last good one. It is now saved only after it
  was read successfully.
- **F-3** A Microsoft list that broke halfway showed some new tasks on top of
  all its old ones, with duplicates in the saved data. It now keeps exactly the
  old ones.
- **F-4** When one Google calendar failed, its old copy of an event could
  replace a fresh copy from another calendar. The fresh copy now wins.

No other difference between the three sources turned up, so there was nothing
to ask the owner. Q-07 is unchanged, as decided.

## Known gap, not fixed

- **F-5** The same Google event in two calendars is stored under only one of
  them. If that one is turned off while the other fails to load, the event is
  missing until the other loads again. A fix needs a new field in the saved
  Google data, so it is the owner's choice.

## Evidence

[Check output](../evidence/2026-12-23-dw-026-refresh-checks.txt): all six steps
of `npm run check` pass (156 tests), and the imports and calendar window checks
pass.

Not run: a refresh with a real Google, Microsoft or school account; the CSP and
docking window checks (that code is unchanged); the Mac checks (no Mac here).

## Next steps

Step 3 of ADR 0006: list what is wrong with today's screens, with screenshots,
then draw two or three directions for the owner to choose from.
