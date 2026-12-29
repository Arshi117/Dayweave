---
type: progress
status: done
date: 2026-12-27
task: DW-037
scope: The final mocks changed until every note of the owner is answered; the app is not changed
topics: [design, mocks, settings, glass]
---

# DW-037 · Revise the mocks from the owner's notes

Branch: `dw-037-revise-the-mocks`. The mocks are final again (owner, 2026-12-27, "定稿").
The decisions are approved, P-05, P-10, P-13, P-14, N-06, P-17 and P-18 ("全部批准"): [product](../product/2026-12-27-settings-date-and-icon.md).
Where this record says `proposed` about them, it was written before. What the app has to change: [list](../plans/DW-037-app-changes.md).
Accepted by the owner, 2026-12-28 ("验收"), and merged before the app follows, so that the app can be changed from master.
Until it follows, `npm run verify:design` fails on master, and a release needs it to pass.

## Choices of the owner, 2026-12-27

- Overlap: option A, two bars on one scale of time ("选这种").
- Settings: option A, pages ("选这个"), "但是设置排版要展开给我看，我同意后才能改稿". See the second round below.
- First run: the icon in the taskbar at once, no hint ("可以").

The options they were chosen from: [page](../plans/DW-037-options/index.html), [light](../evidence/dw-037-options/light.png),
[dark](../evidence/dw-037-options/dark.png). Open the pages over http.

## The owner's notes, 2026-12-27, and what is proposed

| # | Note | Touches | Proposed |
| --- | --- | --- | --- |
| 1 | "再次点击面板没收起来，反而日历展开了" | the working part, ACT-05 | Two quick presses count as a double press, which opens the week. Seen again in the mocks. The double press goes; a second press always puts the panel away |
| 2 | "第一次打开，直接让图标留外面" | S-01.28, FL-01, S-06 table | The icon stands in the taskbar at once, no hint. The old hint only if Windows refuses |
| 3, 4, 5 | "不要有这个" (重叠 10 分钟), "不要红字", "任务重叠这里还要设计一下" | S-02.02, FL-03, the working part | Three options drawn, A recommended: two bars on one scale of time |
| 6 | Text and background into the second icon, settings after frun, transparency for the user to set | every state with the panel's foot; S-01.38, S-04, ACT-04, ACT-24, FL-09 | Two options drawn, A recommended: two pages, 日历 and 外观. Transparency and colour have a slider each |

## Approved decisions these change (all `proposed`)

- P-05: the buttons at the foot (four become two); the first run; what is said about Windows and new icons (Q-11).
- P-10: 日历设置 becomes 设置, with option A in two pages; "everything is on this one level" goes.
- P-14: how clear the glass is becomes the user's choice, within limits.
- The table of S-01: "double-click for the week" goes. FL-03: the time of the next item no longer turns red.
- P-09 already keeps red for overdue and out of date. The red overlap was against it.

## Found

- The app has the same double press: `src-tauri/src/shell/win/tray.rs`, `icon-twice`.
- Windows keeps "shown outside ^" per icon under `HKCU\Control Panel\NotifyIconSettings`, `IsPromoted`. Read only, on the
  owner's computer: it is 1 for some icons. It is undocumented; whether an app can set it for itself at the first start,
  without a restart of Explorer, is unverified and needs an experiment before the app is changed.
- The clearest setting is a cover of 78 % with the text colours of
  [clearer glass](../architecture/prototype/2026-12-27-clearer-glass.md). By sums, over black (light) and white (dark):
  text at least 4.55, marks at least 3.04.

## Second round, 2026-12-27

The owner looked at the first layout of the settings. Drawn again: [settings](../plans/DW-037-options/settings.html)
([light](../evidence/dw-037-options/settings-light.png), [dark](../evidence/dw-037-options/settings-dark.png)),
[faults](../plans/DW-037-options/faults.html) ([picture](../evidence/dw-037-options/faults.png)),
and the app icon.
The owner agreed in the sixth round.

| Note | Answer |
| --- | --- |
| "如果连接的日历太多，我们还要加一个拉条吧" | The left column scrolls, with a bar 6 wide; the window keeps its height. Replaces the fold "还有 6 个" of S-04.20 |
| "再加一栏通用" | A third page: 开机时启动 (off at first), 自动更新 (on at first), the version with 检查更新 |
| "这个箭头太难看" | The arrows are gone. A short line under the slider marks the start value; 恢复默认 in words, only after a change |
| "关掉了，得告诉使用者怎么打开" | Where it is in Windows, and a button that opens that page |
| "我们用spike去测拖动的范围" | [Range of the sliders](../architecture/prototype/2026-12-27-range-of-the-sliders.md): supports. Both start in the middle, at today's look |
| "你要列出来原来是什么，改成什么" (C-02 to C-07, S-01.37) | Six drawn before and after. S-01.37 goes with its button |
| "我们要重新设计app的图标" | Three directions, replaced in the third round |

### Can the app do it

- **Start at sign-in: yes.** An entry under `HKCU\...\CurrentVersion\Run`; the registry part of the `windows` crate is already
  in `Cargo.toml`, so no new dependency. Windows lets people switch it off in its own list, so the page shows that.
  Not tried yet. It needs an installed app: step 6 of ADR 0008.
- **Updates: yes, already approved as Q-16 of ADR 0008**, as a task of its own after step 6. Tauri's updater takes only signed
  updates, reads a file on GitHub Releases, can load and install apart, and closes the app to install on Windows
  ([updater](https://v2.tauri.app/plugin/updater/)). It needs a new dependency and a private key only the owner keeps; lost,
  no installed copy can be updated. Unverified: that "latest" on GitHub skips pre-releases, which both releases are
  so far; how well GitHub loads for the people who use the app.
- **Opening Windows' pages: yes**, `ms-settings:personalization-colors` and `ms-settings:startupapps`
  ([list](https://learn.microsoft.com/en-us/windows/apps/develop/launch/launch-settings)).
- The page 通用 is a new promise of the product (`proposed`): sign-in, updates, and one call a day to GitHub.

### Found while drawing C-05

Put right by the rule ("the form stays"), the form of S-03.23 covers the very block it should show. Two ways are drawn. The
first moves the form beside the chosen day, which changes P-13 and the app (`proposed`); the second keeps the rule.

### Small change to colours

The settings use the slightly darker text colours of [clearer glass](../architecture/prototype/2026-12-27-clearer-glass.md) at the start
value too: with today's, a mark on a row under the pointer falls just under 3 over the worst background.

## Third round, 2026-12-27

| Note | Answer |
| --- | --- |
| "甲和原来的有什么区别吗" | Hardly any, as it was drawn: one faint block on top of a blue lesson. Drawn again: the new item takes its place beside the lesson, faint with a border |
| "可设置范围很小，你想设置别的日期还要左翻右翻" | [Date](../plans/DW-037-options/date.html) ([picture](../evidence/dw-037-options/date.png)). A, recommended: one line, opens to a month; its name opens the months; a date can be typed. B: the month is always there. The week behind follows |
| "参考梵高简笔画风格，重新设计图标" | [Four directions](../plans/DW-037-options/icon.html) ([picture](../evidence/dw-037-options/icon.png)), drawn by us, no painting traced: sunflower clock (A, recommended), starry night, wheat field, a sunflower in ink. The three of the second round are gone |
| "如果点了导入文件画面又是怎么样" | [Every step](../plans/DW-037-options/import.html) ([picture](../evidence/dw-037-options/import.png)): Windows' own window, reading, a look before importing, the PDF check, a file that cannot be used. The states are those of S-04 and S-04.P, put into the new settings |

Both date pickers replace the row of days of P-13 ("the days of a week in one row, no menu"), so P-13 changes (`proposed`):
S-03.07, .08, .23, .25, .29, .30, .34. In a low window the month has to open upwards; not drawn yet.

Tried by script: choosing a month and a day, typing 1/15, a stretch of days, both pickers across the turn of the year; all four
files to their end, and 取消. The owner has not said yes to the layout of the settings as a whole yet.

## Fourth round, 2026-12-27

**Agreed by the owner** ("可以" on each picture): the corrections of C-02, C-03, C-04, C-05 (the first way: the form stands beside
the chosen day and the new item takes its place in the week; the second way is dropped), C-06 and C-07. Not mentioned: S-01.37.

| Note | Answer |
| --- | --- |
| Icon: "要极简风格，学习梵高简笔画风格，创造出新图标，不是让你当裁缝，还有这是油画风格吧" | The third round was oil painting put together from parts; dropped. [Four new ones](../plans/DW-037-options/icon.html) ([picture](../evidence/dw-037-options/icon.png)), one pen stroke and one dot of colour each: the horizon curls into the sun (A, recommended), a thread through the sun, a cypress on the horizon, a flower in one line |
| "还有五项展开是什么样呢？怎么收回呢？" (three places) | "还有 5 项" is a button: the list opens in place, scrolls inside when it is long (lessons by week), and the same button, now "收起", closes it. It stays below the list. [Import](../plans/DW-037-options/import.html), steps 4, 8 and 13 ([picture](../evidence/dw-037-options/import.png)) |
| "点这个按钮后是什么样？" (回去改) | Back to the check of the timetable; what was filled in is kept. Step 9 |
| "打开全天只选一天是什么样的？" | One day chosen is one day: one block on top of the week, the tick saves. Another day makes it a stretch, a third press starts again. [Date](../plans/DW-037-options/date.html) ([picture](../evidence/dw-037-options/date.png)) |
| "箭头换年太慢了，不可以就是滑动吗？上下滑动切年份和月份" | Two columns, year and month, to slide: wheel, drag, touch pad, arrow keys. Lower than the month. The wheel over the days turns the months |

The month now opens inside the form, so the tick is never covered. The notes were all on way A of the date; way B is dropped.
The timetable in these pictures has a seventh course, so that the lessons listed are the 96 that are announced.

Tried by script: wheel, drag and arrow keys on the columns; one day, a stretch, one day again; opening and closing the list; the
missing end time blocks the button until it is filled; it is kept after 回去改; all four files to their end; no errors in the console.
Contrast in the form, light and dark: lowest 4.77; no text under 12 px. Not tried: a real touch pad or touch screen.

## Fifth round, 2026-12-27

- **App icon chosen by the owner:** B, the thread through the sun ("这个吧"), on white ("白底的"). [Drawn at every size and place](../plans/DW-037-options/icon.html)
  ([picture](../evidence/dw-037-options/icon.png)): 32, 24 and 16 are drawn for themselves, with thicker lines; a faint rim keeps the
  white tile visible on white. `build/icon.*` and `scripts/create-icon.ps1` follow in the app's own task. The other three are in 2c8fdd3.
- **"如果有80项呢？还有有一个拉条吧？"** Yes: the window stops growing, the list scrolls inside with the same bar as the list of
  calendars, grouped by month; "收起" and "导入" stay below. [Import](../plans/DW-037-options/import.html), steps 5 and 6
  ([picture](../evidence/dw-037-options/import.png)). Tried by script: 80 rows, the last one can be reached, closes again, imports.

## Sixth round, 2026-12-27: the final mocks are changed

The owner said yes to the layout of the settings and to the rest ("可以，改进定稿"). Before and after, light and dark:

| Subject | Light | Dark |
| --- | --- | --- |
| Icon, panel, overlap, first run | [light](../evidence/dw-037-final/panel-light.png) | [dark](../evidence/dw-037-final/panel-dark.png) |
| Week, form, date | [light](../evidence/dw-037-final/date-light.png) | [dark](../evidence/dw-037-final/date-dark.png) |
| Settings | [light](../evidence/dw-037-final/settings-light.png) | [dark](../evidence/dw-037-final/settings-dark.png) |
| Import | [light](../evidence/dw-037-final/import-light.png) | [dark](../evidence/dw-037-final/import-dark.png) |

- **New numbers:** S-02.23, S-03.37 to .40, S-04.27 to .40, S-04.P5. **Retired:** none.
- **Changed only by the foot of two buttons:** every state with the panel that is not listed below.
- **Changed only by the title 设置 and its pages:** S-04.02 to .26, except .10, .20 and .25.
- **Changed more:** S-01.21 to .25 (C-02), S-01.28, S-02.02, S-02.16 (C-07), S-03.01 (C-06, only the pointer), S-03.07, .08, .23
  (C-05), .25, .29, .30, .34 (date), S-03.20 (C-04), S-04.01, S-04.10 and .25 (C-03 and the list), S-04.20, S-04.P1 and .P4 (seventh course).
- **Rules:** FL-01, 02, 03, 07 to 10 changed, FL-11 to 13 new; ACT-04, 05, 24, 25, 31 changed, ACT-32 to 37 new.
- **New, not seen by the owner before:** S-03.40. In a low window the other rows of the form give way while the month is open.
- The darker text colours of the second round ("Small change to colours") were dropped: at the start values today's colours stay
  exactly as they are, so nothing moves for people who never touch the sliders.
- Dark, sliders at the clear end: the tint of past events goes from 24 to 12 %, and the button of a hint gets lighter cover. Without
  that, white text fell to 4.01.

### Checks

| Check | Result |
| --- | --- |
| Every state before and after, pixel by pixel | Only the states above differ |
| The working part, driven step by step by script | 55 checks right, no errors in the page. Found and put right: after a date that cannot be read, no day could be chosen; "全天" could open on another month; a long list grew over the taskbar |
| Contrast of text and marks, light and dark, glass and opaque, black or white desktop, sliders in steps of 4 % | All new and changed states: text at least 4.5, marks at least 3. Two misses, both in the original as well: S-02.10 (the hollow tick, 2.74) and dark S-04.14 (留着, 4.42) |
| Text under 12 px | None |
| Over the desktop picture that comes with Windows, light and dark | Looked at with the sliders at 50 and at 100 % |
| `npm run check`, run as its parts | Documents, format, lint, types, 220 tests and build pass, `design-colours` and `stage` among them |
| `npm run verify:design` | **Fails, as expected**, see below |

`verify:design` stops at once: its correction for S-01.37 looks for the button 显示文字, which is gone. The scripts are not changed. A copy
outside the repository, without the corrections and going on when a part is missing, reported 202 differences and 20 new states that nothing
compares. All come from the agreed changes: the foot, the settings, the date, the overlap, the first run. S-04.25 fails there because the
check fills in the timetable with six courses.

Not checked: the app's own window and real glass (nothing is built yet), the owner's wallpaper, a real touch pad or touch screen, a Mac.

## Seventh round, 2026-12-27

| Note | Answer |
| --- | --- |
| "我再次点击导入文件时取消不了" | A fault of the mocks: a second press opened the made-up file window again at once. Now it closes it. Esc and another page of the settings close it too, and the focus goes back to 导入文件 |
| "居然不支持拖文件进来吗" | A file can be dropped on the panel, the week or any page of the settings: S-04.41, S-04.42. The settings open at 日历 and show what is in it; nothing is saved before 导入. The box says so (tenth round). With ten sources nothing is taken (S-04.43); other files and several at once get a reason. FL-12, ACT-19 |

The box also changes the pictures of all states with the column 添加. In the trial three made-up files lie on the desktop; a real
file dropped there is not read, a made-up one stands in for it.

Checked: 24 steps by script, a real file from outside among them, and the 55 of the sixth round again, no errors; contrast and text size again,
no new misses; all other states unchanged. Pictures in the sixth round's sheets are new.

For the app (`proposed`, P-10; not tried):

- The app opens the file window through the page (`<input type="file">` in `Sources.tsx`). Windows then blocks the app until that window is
  closed, so a second press probably never arrives. It needs an experiment with a file window of our own.
- Dropping: Tauri takes dropped files itself unless told not to; whether the page gets them then, on the transparent window, needs a try.
  The reading behind it exists: `readFile` in `Sources.tsx` takes any file.

## Eighth round, 2026-12-27

- "这个按钮就不要了" (取消 in the made-up file window): gone. Pressing 导入文件 again, Esc or another page of the settings closes the window.
- That window stands for Windows' own. The real one has its own 取消 and a cross, which the app does not draw.

## Ninth round, 2026-12-27

- "不要有或拖进来这句话", "要出现一个小方框图标告诉使用者可以拖进来": the words are gone. A small dashed box with an arrow stands on the row
  导入文件, and the same sign on the sheet while a file is held over it. Screen readers say 可以把文件拖进来.
- Trial, contrast and all other states checked again: no errors, no new misses, nothing else changed.

## Tenth round, 2026-12-27

- "我想要你画一个方框，让使用者知道可以拖文件进来": 导入文件 is now a dashed box, 84 high and as wide as the field for links;
  the small sign of the ninth round is gone. A press on it chooses a file, and a file can be dropped on it or anywhere on the sheet. 正在读取 and
  the reason for a file that cannot be used stand in it and under it. Settings with few calendars are up to 58 higher.
- Trial, contrast and all other states checked again: no errors, no new misses, nothing else changed.

## Eleventh round, 2026-12-27

- "google 和 microsoft往下放": the order under 添加 is now the field for links, the box, Google 日历, Microsoft To Do; the same with no calendar yet.
- Trial, contrast and all other states checked again: no errors, no new misses, nothing else changed.
- Seen: the reason under a wrong link (S-04.07) was grey, all other reasons red. It was so in the first final mocks. The owner:
  "先统一成红字". Now all are red, light and dark, also with no calendar yet; read from every state and the trial by script.

## Final, 2026-12-27

- The owner: "定稿". [What the app has to change](../plans/DW-037-app-changes.md), with the decisions to approve, is written; the task stops here.
- Run again on the final mocks: `npm run check` in its parts passes (220 tests). `npm run verify:design` fails as expected; the copy without
  the corrections reports 222 differences and 23 new states that nothing compares. The list says why, and what to do.
- S-04.P4 fails there like S-04.25: the seventh course lies below the edge of the app's list. S-04.P1 failed in one of two runs.
- No file under `src/`, `src-tauri/`, `tests/` or `scripts/` was changed.

## After the final word, 2026-12-27: two notes on the working part

| Note | Answer |
| --- | --- |
| "为什么我再次点击这个框，这个名称设置的卡片没收起来了" | A fault of the mocks: the faint new item took the press and did nothing. A second press on it closes the form now and saves nothing, with 全天 too. By its code the app does this already: the press goes through the faint item |
| "我把a这个名称卡片点开后，又拖动这个a，结果名称卡片没有跟着a走" | The form goes along beside the item, its day and times change with it, and a name typed before stays. An item that exists is saved when let go, a new one at the tick. Let go outside: all as before. Another item dragged: the form closes. Part of P-13 (`proposed`); the app closes the form at every drag, so this is new for it |

Found and put right on the way: after a form was opened with a press on an empty hour, the first Enter on a button did nothing.
FL-06 and the table of motion say it. Checked by script: 25 steps for the drag, 24 for the presses, and the 55 and 23 of before, no errors. No still picture
changed.
