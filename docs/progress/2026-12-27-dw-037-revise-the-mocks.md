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
- Settings: option A, two pages ("选这个"), "但是设置排版要展开给我看，我同意后才能改稿". The whole layout is drawn in
  [settings.html](../plans/DW-037-options/settings.html) ([light](../evidence/dw-037-options/settings-light.png),
  [dark](../evidence/dw-037-options/settings-dark.png)). **Waiting for the owner's yes; no mock changes before it.**
- First run: the icon in the taskbar at once, no hint ("可以").
- Not answered, so kept or left alone: the start values of the sliders (64 %, 40 %); C-02 to C-07 and S-01.37.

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

## Not decided yet

C-02 to C-07 and the picture S-01.37 (its 显示文字 is drawn as off; `mend` corrects it, the DW-035 record does not list it).
