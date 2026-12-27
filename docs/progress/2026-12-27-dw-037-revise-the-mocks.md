---
type: progress
status: in progress
date: 2026-12-27
task: DW-037
scope: The final mocks changed until every note of the owner is answered; the app is not changed
topics: [design, mocks, settings, glass]
---

# DW-037 · Revise the mocks from the owner's notes

Branch: `dw-037-revise-the-mocks`. The final mocks are unchanged so far.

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
**Waiting for the owner's yes; no mock changes before it.**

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
