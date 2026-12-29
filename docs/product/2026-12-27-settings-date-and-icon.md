---
type: product
status: approved
date: 2026-12-27
task: DW-037
scope: What changes in product v2 with the revised mocks, the panel's foot, the settings, the date, the glass, the program's own matters and its icon
topics: [panel, settings, calendar, glass, updates, icon]
---

# Settings, date and icon

**Approved**: P-05, P-10, P-13, P-14 and N-06 as changed here, and the new P-17 and P-18 (owner, 2026-12-27, "全部批准", replying
to the question that named these IDs). Everything else in [v2](2026-12-23-product-v2.md) holds, also the parts of these decisions
not mentioned here. The mocks are final ("定稿", the same day): [mocks](../plans/DW-027-mocks/index.html). The app shows the old
screens until [its changes](../plans/DW-037-app-changes.md) are built.

## P-05 A small icon at rest, one click to the plan (changed)

- The foot has two buttons, 周历 and 设置. 显示文字 and the look are in the settings.
- A second press on the icon always puts the panel away. The double press that opened the week is gone.
- At the first start the icon stands in the taskbar, outside ^, and no hint is shown.
- Why: two quick presses opened the week when the owner wanted the panel away; the owner did not want the hint.
- Tried and works, 2026-12-29 ([experiment](../architecture/prototype/2026-12-29-icon-outside-the-overflow.md)): an app can place its own icon outside ^ (Q-11). If a later Windows refuses, the hint of v2 comes back.

## P-10 One place for sources (changed)

- 日历设置 becomes 设置, with three pages: 日历, 外观, 通用. It opens at 日历; a red dot there shows a fault from the other pages.
- A long list of calendars scrolls. 导入文件 is a dashed box, and a file can be dropped on the panel, the week or the settings.
- Before importing, the whole content can be opened in place and closed again. Nothing is saved before 导入.
- Replaces "everything is on this one level" and the rejection of pages inside it.
- Unproven: dropping files on the app's window, and closing Windows' file window with a second press.

## P-13 The week is readable without scrolling or pointing (changed: the form)

- The date is one line: type it, or open a month; years and months slide. It replaces the row of a week's days.
- The form stands beside the chosen day, and the new item already takes its place in the week, faint.
- Dragging the item whose form is open takes the form along. An item that exists is saved when let go, a new one at the tick.
- Why: reaching another date took too many presses, and the form covered what it was about.
- The title over the week is one month, that of its Monday; where a new month begins inside the week, its first day says so: 1/1.
  It was 「12 – 1 月」, which pushed the arrows aside, so that a second press on 下一周 met 上一周 (owner, 2026-12-29, DW-039).

## P-14 Glass where it works, solid where it does not (changed)

- Two sliders, 透明度 and 颜色浓淡, and 恢复默认. They start at today's look.
- They stop where text would fall under 4.5 to 1 or marks under 3 to 1 on the least favourable desktop (H gates of v2).

## N-06 Skins, a wallpaper layer, decorative widgets, colours the user picks for events (changed)

- Still left out. The two sliders of P-14 are the one exception: they change the glass, never the colour of an event (P-09).

## P-17 The program's own matters are in 通用 (new)

- 开机时启动: off until switched on. It brings only the icon, not the panel. If Windows has switched it off, the page says where to change that.
- 自动更新: on until switched off. One call a day to GitHub; it loads quietly and installs when the program is closed. 更新 installs at once.
- The version is shown, with 检查更新.
- Cost: the program calls GitHub by itself, which it does not do today. How it is built is Q-16 of
  [ADR 0008](../architecture/0008-the-design-decides-the-technology.md).

## P-18 The icon is a thread through the sun, on white (new)

- One pen stroke and one dot of colour. 32, 24 and 16 are drawn for themselves.

## Overlap (FL-03)

An overlap is two bars on one scale of time, without words or red. P-09 already keeps red for overdue and out of date.
