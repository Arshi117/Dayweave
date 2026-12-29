---
type: progress
status: in progress
date: 2026-12-28
task: DW-039
scope: The Tauri app looks and behaves as the final mocks of DW-037 say
topics: [design, windows, interface]
---

# DW-039 · Build the new design in the app

Branch: `dw-039-build-the-new-design`

## Request

The app looks and behaves as the final mocks of DW-037 say: rows 1 to 19 of
[the list](../plans/DW-037-app-changes.md). The owner approved the [plan](../plans/DW-039-build-the-new-design.md) with D-01 to
D-04 on 2026-12-28 ("全部批准").

## Changes

Pictures, before and after, light and dark: [`docs/evidence/dw-039-after/`](../evidence/dw-039-after/).

| Slice | What | Commit |
| --- | --- | --- |
| 1 | The icon can put itself outside ^ ([experiment](../architecture/prototype/2026-12-29-icon-outside-the-overflow.md)). Dropped files and the second press: see below | `0954747` |
| 2 | 设置 with three pages, a foot of two buttons, the icon in the taskbar at the first start | `a79beac` |
| 3 | The sliders 透明度 and 颜色浓淡 | `a7a9a8a` |
| 4 | Overlapping events on one scale of time | `8d63c69` |
| 5 | The date in one line, with a month; the form goes along with its event | `f3c8ee6` |
| 6 | A file shows all it holds, and can be dropped on any sheet | `1968012` |
| 7 | The icon, drawn by the mocks' own code | `63438ee`, `13eb8e1` |
| 8 | 通用 with 开机时启动; the rows about updates are drawn and compared, and not there in the real app (D-01) | `d483f94` |

What the plan did not say:

- `installer.nsh` did not change: Tauri's uninstaller takes the line under `Run` away by itself, and leaves it at an update.
  `check-installer.mjs` now looks for both.
- If the program of that line is gone, because a new version was put elsewhere, the line moves on to the copy that starts.
  A copy that is still there keeps it.
- `check_shell text` and `rest text` pressed a button of the old foot; they now go the way through 设置, or store the
  switch for the next start. `check_shell glass` also looks at the colours the slider makes.
- New words, not in the mocks: 「上一个还没加好，等一下再放」 when a file is dropped while another is being added, and
  「另外 N 项没有列出，也会导入」 below 2,000 rows.

## Evidence

- `npm run verify:design`: **0 differences in 127 pictures, none accepted**, 77 s. All `mend` corrections are gone and the 23
  new states are compared. No limit was raised.
- `npm run check`: passes. Rust: 114 tests and 3 of the check program pass.
- `node scripts/create-icon.mjs --check`: ten sizes, at most 1 of 255 away from the mocks.
- `npm run dist:win -- --without-accounts`: `release/Dayweave-Setup-0.3.0-x64.exe`, 4.5 MB, for checks only: it cannot sign
  in to Google and Microsoft. The path of this computer's user is not in the program.
- With the program from it: `check_shell sources` passes; `check_shell rest`, closed and without the text, uses 0.36 % of one
  core (limit 1).

## Not checked yet

- Dropped files once more, and the second press on 导入文件 (row 15, **not built yet**): both take the screen and the mouse.
- `check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `text` and `rest text`: they take the screen or show in the taskbar.
- `check_shell carry`: it needs a folder of the Electron app; nothing in `src-tauri/src/old/` changed.
- 开机时启动 at a real sign-in, and Windows' own switch for it: the tests use keys of their own.
- `check-installer.mjs` with its new lines: it needs a Windows that can be thrown away.

## To know

- S-04.32 is compared in its solid looks only: the mocks contradict themselves about its glass.
- With high contrast, or when our glass fails, the sliders are grey without a reason: 「Windows 关掉了透明效果」 stands there
  only when it is true.
- The icon goes outside ^ at the first start only. The owner's computer has had that one, so there it stays where it is.
- While a timetable is being filled in, a dropped file is not taken: it would throw the work away.

## Left

- Updates (row 17, Q-16 of ADR 0008), a task of its own.
- `marketing/` still shows the old icon and the interface before DW-029 (D-06 of DW-038).
