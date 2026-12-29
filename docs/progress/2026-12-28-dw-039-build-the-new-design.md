---
type: progress
status: done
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
| 1 | The icon can put itself outside ^ ([experiment](../architecture/prototype/2026-12-29-icon-outside-the-overflow.md)). [Dropped files](../architecture/prototype/2026-12-29-files-dropped-on-the-window.md) reach the page; a [second press](../architecture/prototype/2026-12-29-second-press-on-the-file-window.md) needs a file window of our own | `0954747` |
| 2 | 设置 with three pages, a foot of two buttons, the icon in the taskbar at the first start | `a79beac` |
| 3 | The sliders 透明度 and 颜色浓淡 | `a7a9a8a` |
| 4 | Overlapping events on one scale of time | `8d63c69` |
| 5 | The date in one line, with a month; the form goes along with its event | `f3c8ee6` |
| 6 | A file shows all it holds, and can be dropped on any sheet | `1968012` |
| 7 | The icon, drawn by the mocks' own code | `63438ee`, `13eb8e1` |
| 8 | 通用 with 开机时启动; the rows about updates are drawn and compared, and not there in the real app (D-01) | `d483f94` |

Row 15, the second press on 导入文件, came last: Rust opens Windows' file window itself, reads the chosen file and hands it to the
page. That is A-22 in [ADR 0008](../architecture/0008-the-design-decides-the-technology.md), approved on 2026-12-29.

After the owner looked at 0.3.0 (2026-12-29): in a week over two months the title 「12 – 1 月」 moved both arrows by 32 pixels, and
上一周 came to lie where 下一周 had been. The title is now one month, and the first day of a new one says 1/1. The owner chose this
of three ways; the mocks of these weeks changed with it. Over 12 weeks in a row the arrows stay in one place
([picture](../evidence/dw-039-after/9-month.png)).

The owner accepted the task on 2026-12-29 ("验收").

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
- `npm run check`: passes. Rust: 116 tests and 3 of the check program pass.
- `node scripts/create-icon.mjs --check`: ten sizes, at most 1 of 255 away from the mocks.
- `npm run dist:win`: `release/Dayweave-Setup-0.3.0-x64.exe`, with the registrations at Google and Microsoft (D-04; the file came from
  the main folder, on the owner's word, unread). Not published. On the
  owner's word it was installed over 0.2.0 on their computer (`/S`, 2026-12-29): the files of `%APPDATA%\dayweave.windows` were the same
  before and after, it starts, and it read Google Calendar anew with the sign-in that was there. Built again with the arrows in their place and installed over it the same day, on their word.
- With an earlier build of the program: `check_shell sources` passes; `check_shell rest`, closed and without the text, uses 0.36 % of one
  core (limit 1).

On the owner's screen (2026-12-29, on their word), with the program before row 15:

| Check | Result |
| --- | --- |
| `clicks` | 348 presses, none wrong; 10 drags out of the panel, none wrong |
| `glass` | passes; 颜色浓淡: the channels of the glass are 0 apart at 0 %, 153 at 50 %, 255 at 100 % |
| `motion` | page and glass 5 ms apart, 9 at most (limit 17); 150 ms long |
| `starts` | 36 looks, none late |
| `solid` | passes |
| `text` | **misses in one of its four runs**: the text lay on icons in 7 of 205 looks, about half a second, while 24 windows were closed one after the other; in two others in none of 249 and 210, and of the fourth this number was not kept. The rest passes |

- The code of the text did not change in this task. DW-031 had 1 of 710 looks, and the owner accepted that for now.
- With row 15 in it: `check_shell file`, new, 5 of 5: the window opens, the app stays switched on, the second press closes it after 29 to
  59 ms, and so does leaving 设置 (72 ms). `sources` passes again.
- Two checks looked at the wrong place and were mended, no limit was changed: `glass` looked below the panel, which is lower now
  when it is empty; `text` pressed 40 px beside the text, where the owner's taskbar has an icon.

## Not checked

- `check_shell rest text`: the code of the text did not change.
- `check_shell carry`: it needs a folder of the Electron app; nothing in `src-tauri/src/old/` changed.
- A file dragged from Explorer itself: the experiment used a window of its own in its place.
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
- The text in the taskbar can lie on an icon for a moment while many windows close: a task of its own, if the owner wants it.
- `marketing/` still shows the old icon and the interface before DW-029 (D-06 of DW-038).
