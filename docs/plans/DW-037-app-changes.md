# DW-037 · What the app has to change

The mocks in `DW-027-mocks/` are final again (owner, 2026-12-27, "定稿"). This lists what the app needs to match them. Nothing of
it is built, and it is not a plan with slices yet: that is a task of its own.
Pictures and notes: [record](../progress/2026-12-27-dw-037-revise-the-mocks.md).

## Decisions behind it

Approved by the owner, 2026-12-27: [settings, date and icon](../product/2026-12-27-settings-date-and-icon.md).

| ID | Today | New |
| --- | --- | --- |
| P-05 | Four buttons at the foot; a double press opens the week; a hint shows how to drag the icon out of ^ (Q-11) | Two buttons, 周历 and 设置. No double press: a second press always puts the panel away. The icon stands in the taskbar at once, no hint |
| P-10 | 日历设置, everything on one level | 设置 with three pages: 日历, 外观, 通用. Files can be dropped on the panel, the week or the settings |
| P-13 | The form shows the days of one week in a row; a form stays where it opened | One line for the date, a month that opens in the form, years and months to slide. The form stands beside the chosen day, goes along when its item is dragged, and the new item takes its place in the week |
| P-14, N-06 | One glass, fixed | Two sliders, 透明度 and 颜色浓淡, within limits that keep text readable. Colours of events stay fixed |
| P-17 (new) | — | 通用: start at sign-in (off at first), updates by itself (on at first, one call a day to GitHub), the version |
| P-18 (new) | Today's icon | The thread through the sun, on white |

FL-03 changes with them: an overlap is two bars on one scale, with no red and no words. P-09 already keeps red for overdue and out of date.

## In the page

| # | Change | Where | States |
| --- | --- | --- | --- |
| 1 | Foot: 周历 and 设置 only. 显示文字 and the look move to 外观 | `ui/Panel.tsx`, `App.tsx` | every state with the panel |
| 2 | No double press | `App.tsx` and `Press` in `src/shared/view.ts` | ACT-05 |
| 3 | No hint at the first start: `ui/IconHint.tsx`, the sheet `hint`, its styles. The key `dayweave.hints.seen.v1` also says that this is not the first start, so it stays | `App.tsx`, `src/shared/screen.ts`, `view.ts`, `usePlanner.ts` | S-01.28 |
| 4 | Overlap: two bars on one scale in the running item; the red time and 重叠 N 分钟 go | `ui/Panel.tsx`; `overlap` in `src/shared/now.ts` | S-02.02, .23 |
| 5 | Settings with three pages; a red dot at 日历 when another page is open; a list with a bar instead of 还有 N 个; the order link, box, Google, Microsoft; every reason red | `ui/Sources.tsx`, `app.css` | S-04.01 to .24, .26 to .28 |
| 6 | Page 外观: text in the taskbar, theme, two sliders, 恢复默认. New stored values need a new key and a test | new part, `usePlanner.ts` or the shell's settings | S-01.38, S-04.29 to .32 |
| 7 | Page 通用 | new part | S-04.33 to .39 |
| 8 | Import: 还有 N 项 opens the whole list in place and closes it again; 回去改 keeps what was filled in; the dashed box; files dropped anywhere, one at a time; none with ten sources | `ui/Sources.tsx`, `ui/PdfCheck.tsx`; `CalendarFilePreview` has to carry all items, not only `examples` | S-04.10, .25, .40 to .43, S-04.P1, .P4, .P5 |
| 9 | Date: typed, month, sliding years and months, stretch of days; opens upwards or takes the form's room in a low window | `ui/EventForm.tsx`, `src/shared/days.ts` | S-03.07, .08, .25, .29, .30, .34, .37 to .40 |
| 10 | The form follows the chosen day; the new item shows in the week before it is saved. Dragging the item whose form is open takes the form along, with its day and times; today a drag closes it. An item that exists is saved when let go, a new one at the tick; let go outside, all is as before | `ui/Week.tsx`, `dragTo` and `dragItem` in `App.tsx` | S-03.23 |

The app draws C-02 to C-04, C-06 and C-07 right already: there the mocks followed the app.

## In the shell

| # | Change | Where | Sure? |
| --- | --- | --- | --- |
| 11 | No `icon-twice` | `src-tauri/src/shell/win/tray.rs`, `src/main/tray.ts` | Yes |
| 12 | The icon outside ^ at the first start | new | **Experiment first.** `NotifyIconSettings`, `IsPromoted` is undocumented. If Windows refuses, the old hint is the way back |
| 13 | Glass follows the sliders: less or more colour, set while the slider moves | `src-tauri/src/shell/win/glass.rs` (`SATURATION` is fixed at 1.6), a new message | Measured for colours ([range](../architecture/prototype/2026-12-27-range-of-the-sliders.md)): Direct2D's saturation ends at 2.0, a colour matrix after the blur goes further. Not tried in the app's window |
| 14 | Files dropped on the window | `src-tauri/src/shell/mod.rs` | **Try first**: Tauri takes dropped files itself unless told not to, and the window is transparent |
| 15 | A second press on 导入文件 closes the file window | the page opens it today (`<input type="file">`) | **Experiment first**: Windows probably blocks the app meanwhile. Otherwise its own 取消 closes it |
| 16 | Start at sign-in, and say so when Windows has switched it off | new; `HKCU\...\CurrentVersion\Run` | Needs an installed app (ADR 0008, step 6). Not tried |
| 17 | Updates | new | Approved as Q-16 of ADR 0008, a task of its own after step 6: a dependency, and a key only the owner keeps |
| 18 | Open Windows' pages for transparency and for programs that start | new | Two fixed addresses, never one from the page |
| 19 | App icon | `build/icon.*`, `src-tauri/icons/icon.ico`, `scripts/create-icon.ps1` | Yes; 32, 24 and 16 are drawn for themselves |

New messages are declared in `src/shared/ipc.ts` and checked in main or in `src-tauri/src/ipc.rs`, as the others are.

## In the checks

`npm run check` passes with the new mocks (220 tests, `design-colours` and `stage` among them): neither test reads what changed.
`npm run verify:design` fails, and will until the app follows.

| Why it fails | What to do |
| --- | --- |
| Corrections (`mend` in `scripts/design/states.mjs`) look for parts that are gone: S-01.37 (显示文字), S-04.25 (the time under a row) | Remove the corrections whose picture is now right: `byTheSizes` S-01.21 to .25, S-01.37, `latestFirst` S-02.16, `toDrag` S-03.01, `besideTheEvent` S-03.20, `whereItOpened` S-03.23, `byItsTime` S-04.10 and .25 |
| S-01.28 has no hint, S-03.23 no row of days | Compare the new parts |
| The timetable has a seventh course; in the app's list it lies below the edge, where the check cannot press it (S-04.25, S-04.P4; S-04.P1 failed in one of two runs) | Let the check scroll to a field before it types |
| 23 new states are unknown to it: S-02.23, S-03.37 to .40, S-04.27 to .43, S-04.P5 | Add them |
| The app still looks as before | A copy of the check without the corrections found 222 differences in 54 of 104 pictures. They go with the changes above |

## Order I would take

1. Step 6 of ADR 0008 first: with Electron gone, the shell changes once instead of twice, and 16 and 17 need the installed app.
2. The experiments 12, 14 and 15, since each can change what is built.
3. The page: foot and settings (1 to 6, 13), then overlap (4), date (9, 10), import (8), icon (19).
4. 通用 (7, 16, 18), and updates (17) as its own task.
