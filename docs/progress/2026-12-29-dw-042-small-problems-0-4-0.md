---
type: progress
status: done
date: 2026-12-29
task: DW-042
scope: The small problems the owner finds while trying 0.4.0, written down first and fixed together later
topics: [trial, windows, settings]
---

# DW-042 · Small problems of the 0.4.0 trial

Branch: `dw-042-small-problems-0-4-0`

## Request

The owner (2026-12-29) tries 0.4.0 alone and does not publish it yet. Every small problem is written down first; all are fixed
together when the owner says so. Until then nothing in the app changes.
Accepted by the owner on 2026-12-31 ("DW-042 验收"), with the points under "Checks not run" known.

## What changed

- [The list](../plans/DW-042-small-problems.md), with the first three lines taken over from DW-041. No app code.
- Whether the own events survived the install of 0.4.0 was looked at, read-only: line 5 of the list.
- A1 (line 6): 已完成 unfolds below its row and folds again; every finished item is there, a long list scrolls, and the row that folds it
  stays in view. Folded again whenever the panel opens.
- A2 (line 1): 全部同步 beside the three pages of 设置 › 日历. It turns while it reads, each source says 正在读取 until it is done, and a
  failure stands at its own source. Files are not read again.
- A3 (line 2): an arrow at each account folds all its calendars; kept in `dayweave.sources.folded.v1`. 还有 N 个 is gone.
- [What changes in the product](../product/2026-12-30-small-changes.md), and the mocks: S-02.07 and S-04.17 changed, S-04.44 and
  S-04.45 new.

## Checks

- `npm run check`: passed, 178 tests; again with DW-043 taken in: exit 0, 180 tests pass, 0 fail.
- With DW-043 taken in: `node scripts/cargo.mjs test` 155 passed, 0 failed, 2 ignored; `npm run build:tauri` built, `check_shell sources`
  ALL PASS (made-up file, no account).
- `verify:design` with the page built beforehand, all states in four parts: 0 differences.
- By hand in the preview with made-up data: put back, fold, close and open again, a window 400 high, sync pressed twice, folding kept after
  a reload, a damaged stored value.

## Checks not run

- `verify:design` in one run: it stops at its limit of 100 s, also with an idle processor (102 of 129 states done). The scripts and the page
  of master stop there as well on the same day, so it is not these changes. In parts, which compare the same states, 0 differences.
  A release needs the whole run (`docs/RELEASING.md`, `docs/validation.md`), so this is open for A4. The limit is not raised.
- Its tip check (`too early`) fails now and then; the page of master fails it too. With a calm processor the new page passed twice.
- `verify:design` after taking in DW-043: that changed nothing of the page or the mocks.
- The other points of `check_shell` and the installer: DW-043 ran those its changes touch; the rest comes with 0.4.1 (A4).
- The built app with real accounts: offline and a failed account while syncing by hand were not tried.

## Next steps

- A4 of [the plan](../plans/DW-042-fix-plan.md), version 0.4.1: a task of its own once DW-041 is merged. It needs the whole `verify:design`
  in one run, see above.
- The trial goes on: what the owner finds from now on gets the next number in [the list](../plans/DW-042-small-problems.md), in a task of
  its own.
- 已完成 can show ticked-off items of up to 8 weeks back since DW-043. The owner was told and asked for no change.
- The load at rest with the text in the taskbar has a session of its own, which waits for this branch to be merged.
