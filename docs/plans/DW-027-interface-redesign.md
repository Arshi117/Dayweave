# DW-027 Interface redesign (ADR 0006 step 3)

Status: the owner chose direction 4 on 2026-12-23 ("定方向 4") and turned down 1 to
3. The mocks were completed after the owner's first review and changed after 16 notes
in a second one; they wait for the owner to call them final.
The changes to approved decisions listed below stay
proposed until product v2 is approved by ID. No app code changes in this task.

- Sketch: [DW-027-sketches/index.html](DW-027-sketches/index.html) (open it in a
  browser; a slider moves the clock, a button switches light and dark)
- Mocks of every screen and state: [DW-027-mocks/index.html](DW-027-mocks/index.html)
  (light and dark, two wallpapers, glass and opaque)
- Pictures: `docs/evidence/dw-027-today/`, `docs/evidence/dw-027-sketches/` and
  `docs/evidence/dw-027-mocks/`

## Goal

Choose how Dayweave looks and how a week is read, then draw every screen in
every state until the owner calls the mocks final.

## What is wrong today

Seen in screenshots of the real components with made-up data (a full week, six
tasks), 2026-12-23.

| # | Problem | Where it comes from |
| --- | --- | --- |
| 1 | The week cannot be read: course names are cut to four characters | One long task title widens the task tray from 184 px to about 320 px, so each day is about 54 px wide |
| 2 | Only about seven hours fit on screen, and the grey bands are stronger than the events | Row height; bands drawn across the week and through the see-through events |
| 3 | The card does not say whether its title is happening now or later | Only a 12 px icon and the edge light differ; the start time is on the back |
| 4 | The edge light looks like a border that was not finished | At 40% it covers just the top edge |
| 5 | A failed update only changes the icon's colour; with nothing connected the card says 暂时空闲 | `FocusCard.tsx`, the idle title |
| 6 | On the back, 完成 is the strongest thing, though events end on their own (P-04); the place is missing | `FocusSummary.tsx` |
| 7 | Connections has two ways out, and sync status is listed there and again in 更多 | DW-005, DW-006 |
| 8 | Tasks can appear twice when the calendar is open | The card's list and the tray |
| 9 | Text is small: 119 of 215 whole-pixel `font-size` rules are 10 px or less | the style sheets in `src/renderer/src/` |
| 10 | Dates read as `2026-12-25`, and overdue tasks come last | the task tray |

Problem 1 is a bug in the running design, not a matter of taste. It stays until
step 4 unless the owner wants it fixed earlier.

## What every direction changes

- The card always shows a time or a reason next to the title.
- 12 px is the smallest text. The whole day, 8:00 to 22:00, fits without
  scrolling at the default size.
- Tasks appear once, on the card's back; they are dragged from there.
- 完成 becomes a quiet button; the place is shown.
- A failed update says how old the data is. With nothing connected the card
  offers to connect a calendar.
- Weeks start on Monday, like a school timetable and like the week number
  already shown (today the columns start on Sunday).
- The card stays 44 px high, so window dragging and docking do not change
  (ADR 0004 A-04).

## The directions

Considered and dropped before drawing: a departure board and a printed page
(both folded into 2), a subway line (folded into 3), a card that looks like
part of the taskbar (folded into 3), a tear-off calendar, an analogue dial, a
ticket and a terminal (decoration that does not help reading the plan).

| | 1 色块 | 2 荧光笔 | 3 日轨 | 4 玻璃 |
| --- | --- | --- | --- | --- |
| Idea | The card is the event's block from the timetable | A timetable marked with a highlighter | The whole day as one line | One pane of glass at three sizes; marks, colour and numbers replace labels |
| Elapsed time | The block fills with a darker shade | The highlighter moves across the title | A marker moves along the day | A ring around the mark fills; on the back a bar runs from the start time to the end time |
| Week | Seven columns, true to scale | Seven columns of text; free time is written out | Seven rows, time from left to right | Seven columns, true to scale |
| Best at | Recognising a course at a glance | Reading names, times and places | Seeing what is left today without opening anything | Calm at a glance: least text, and it sits in the desktop |
| Cost | A strong colour always on the desktop | Length is not visible; a task drops into a gap, exact times need an edit | A week read sideways is unfamiliar | Places of later events need pointing; the marks have to be learned once; real glass is unproven |
| Owner, 2026-12-23 | No | No | No: "我都看不懂，更别说用户了" | Yes: "定方向 4" |

**Recommendation: 4.** It answers both things the owner asked for, keeps the
names and times that make a plan readable, and shows the week in the familiar
form. Its opaque version is complete, so the choice does not depend on real
glass working. (Before the owner's answer the recommendation was 2.)

Its main risk is the reason 3 was turned down: a mark nobody understands. Here
no meaning rests on a mark alone, because the title and the time are always in
words and numbers. Whether a new user reads the clock and the ring without help
is unproven; ask one person who has not seen it.

## Direction 4 in detail

**Colour rule.** Colour only says where an item comes from: blue for the school
timetable, teal for the user's own entries, violet for tasks. Red is only for
overdue and out-of-date. Everything else is ink at two strengths. The source is
always known, so nothing is guessed from a course name.

**The mark.** One 28 px disc leads every row. An event shows a small clock with
its hands at the start time; a ring fills around it only while the event runs. A
task shows an empty circle that is pressed to complete it.

### Words removed

Compared with directions 1 to 3.

| Removed | What says it now |
| --- | --- |
| 现在, 接下来, 待办 (label above the title) | The mark: ring filling, clock without a ring, empty circle |
| 今天还有 | Clocks, sorted by time, right under the current event |
| 待办 (list heading) | Violet circles in a group of their own |
| 开始, in 14:00 开始 | 起, one quiet character after the time |
| 截止, in 今天截止 | The day alone, in a row led by a task's circle |
| 10:00 – 11:35 as a line of text | The two times at the ends of a bar that fills |
| 另有 1 项 | Two overlapping marks; pointing names the other event |
| 完成, on the card just after completing | A closed ring with a check |
| 开始使用 | A plus mark and an arrow after 连接日历 |
| 完成, 延长 15 分钟 (buttons) | Round buttons ✓ and +15; the name appears on hover and focus |
| 21 – 27 日 in the week's header | The dates above the columns |
| :00 on the hour scale | The number alone |
| 今天 (button) | Not needed in the current week, where today's date has a disc; it must come back when another week is open |
| × on the week | The calendar button on the card's back, lit while the week is open |
| Places inside the week's blocks | A chip beside the block on hover, focus or press |
| 拖到周历上就能排时间 | The same chip, on a task's row |

Kept as text: every title, 到 before an end time, the place of the current or
next event, and 5 小时前更新 when an update failed.

### Taken from the reference project, and left out

Taken as ideas and drawn anew: one translucent material with a thin light edge
and a soft shadow; one round mark of one size with an arc as its value; strong
numbers beside quiet units; faint rounded tracks with solid fills and a short
tick; groups made by spacing; buttons that give under the pointer; detail in a
chip beside what is pointed at.

Left out: numbers without names (a plan is made of names); text under 12 px;
constant motion (only the ring and bar move, and not with reduced motion);
percentages; dimming the other rows on hover, which made the list harder to
read; resize rings and its palettes. No code, glyph or image was copied.

### Open question: real glass

The sketch imitates glass inside a web page. A later experiment must answer:

> On Windows 11 22H2 or later, does `backgroundMaterial: 'acrylic'` work with
> Dayweave's frameless, transparent, always-on-top window, so that the card,
> the back and the week each show blurred desktop inside their own 18 px
> rounded corners, the gap between card and week stays clear, and it survives
> dragging, docking and losing focus?

If not, the opaque version ships, and no part of the layout changes.

## Approved decisions this touches

The owner decides these with the mocks; the approved doc is not edited, a
product v2 will hold the result.

| Decision | Today | Proposed |
| --- | --- | --- |
| P-05, D1 | The card shows only the title and the edge light | Add the end or start time. Still no countdown |
| P-05, D1 | Edge light for elapsed time | The chosen direction's own way |
| D2, N-06 | Three appearances: Paper, Graphite, Silver | Follow the system, light, dark |
| README, calendar drawer | The week's background is opaque; the week has its own × and a 今天 button | Direction 4 only: glass where it works; × goes, and 今天 shows only when another week is open |
| S-04, S-05 | Sync status in 更多, and again in 连接与导入 | One list, 日程来源: how old each source is, what is wrong, and 重试 or 重新登录. One way out, the arrow |
| README, local events | A local event has a colour of its own | No colour choice: colour only says where an item comes from |
| README, calendar drawer | A task tray beside the week | Tasks are only on the card's back, with 已完成 at the end of the list to restore them |
| D1, S-06 | The Mac menu bar shows the name only | Name and end time, like the card |
| `focus-window-layout.ts` | The calendar can shrink to 400 px wide | 520 px, so that course names stay readable |
| README, timetable | Blocks keep their real height; a very short one is only a coloured marker | At least 17 px high, with its name |
| README, tasks | Overdue tasks come last | Overdue tasks come first |
| README, completing | Without a message | 撤销 for 5 seconds, also after +15 and deleting |
| README, connections | A source is removed at once | Asks first, and says how many events go |
| README, first-use hints | Four hints | One, beside the card |
| Q-02 | Not decided: what the card shows during the first load | 正在读取日程, with no animation |

DW-013 P6 stays: a task can be dropped at any time of day.

## Rules the mocks added

- Colour with any source: blue is what a connected calendar or file brings in,
  teal is what the user adds in Dayweave, violet is a task. 学校课表 in the mocks
  is only the name of that source.
- The week has one place for messages, left of the + button: 正在读取, 这周没有安排,
  a source that is out of date with 重试, 已排到周四 19:00, 没存上. Otherwise it is
  empty.
- A block is at least 17 px high so its name can be read; events under about 30
  minutes are therefore drawn slightly longer than they are.
- Details and editing open beside the block. Only an event the user added can be
  edited; others say where to change them.
- The first-use hint is one line beside the card, shown once.

## What the first mocks lacked

The owner, 2026-12-23: "我感觉你这不算是很完整的设计稿吧？咱们设计稿不应该是考虑得比较面面俱到吗？" They
were pictures of the main states only. Compared with the product-design rules, the
README and the code, these were missing and are now drawn or written:

| Missing | Now |
| --- | --- |
| States for each existing behaviour: dragging, resizing, right-click, undo, long details, all-day events, events before 8:00 or after 22:00, names withheld, rename, remove, limits, each file and PDF problem | 102 numbered states: S-01 20, S-02 18, S-03 28, S-04 29, S-05 4, S-06 3 |
| How it behaves | A part of the page that works with made-up data: open, drag, create, edit, undo, move the card, keys |
| Whole tasks from start to end, and when they fail | FL-01 to FL-09 |
| Every action with its key route and its way back | ACT-01 to ACT-24 |
| Motion, sizes, type, colours, icons | One sheet each, with values |
| Keyboard, screen reader, high contrast, reduced motion | One table; not tried with real tools |
| Hard gates, a record per decision, a check per state | [Product v2](../product/2026-12-23-product-v2.md), proposed |

New in these mocks, not in the app today: 5 seconds of undo; asking before a source
is removed; hints for events outside the visible hours; an error for an empty name
or a wrong time under its field.

**Taken away on a second look.** The tilt of a dragged task (decoration), red
borders on fields nobody has filled in yet, and a chip that covered the first class
of the day.

**With the name covered.** What is Dayweave's own: a clock whose hands show the
start, a ring that fills as the class passes, one colour per origin, and the card
turning into the details in place. This is my judgement; nobody else has compared it.

The full list of states and how each is accepted is in product v2, not here.

## The owner's 16 notes

On the mocks, 2026-12-23. Where an earlier section of this plan says otherwise, this
table holds.

| # | Note | Now |
| --- | --- | --- |
| 1 | The default should be a small icon by the clock, opening like the reference project; the bar is a setting | S-01.21 to .28; 小图标 or 长条 in 更多 (S-05.01). There: shown and hidden at once, 14 from the edges, stays until pressed again, right click for the settings |
| 2 | The overlap message says nothing; 撤销 is not clear | The message is gone. The next item itself says 重叠 10 分钟; a curved arrow beside +15 brings the old end back (S-02.02) |
| 3 | The long task name looks heavy and abrupt | One line per task in regular weight, the day smaller and lighter; pressed, the full name is on top, split at its colon (S-02.05) |
| 4 | Two things at once, only one named | Both in full (S-02.03, S-02.16), both on the bar (S-01.02) |
| 5 | What is 自己加一项, and what follows? | 新建日程, and the form it opens (S-02.08, S-02.19) |
| 6, 9, 15 | Update messages are in the way | None outside 日历设置 |
| 7, 8 | No box after completing; undo on a page of its own, with a picture | 已完成 opens a page; a curved arrow puts one back (S-02.07) |
| 10, 11, 12 | Sentences that need not be there | Gone: loading has one word, nothing planned shows a moon, hidden sources are not mentioned |
| 13 | No pop-up on hover | A click opens it; hover shows only the names of icon buttons, after 0.6 s |
| 14 | Only time, place and notes; the rest is not clear | S-03.06, S-03.20 |
| 16 | When updating fails, change the icon a little | A red dot on the small icon, on 更多 and on the week's settings button |

Following from these: the same rule was applied to other lines in the week (已存到,
这周没有安排, 正在读取, 没存上); 日程来源 is now called 日历设置, the owner's word; the tray's
system menu is replaced by the settings block. Now 109 numbered states: S-01 27,
S-02 20, S-03 26, S-04 30, S-05 3, S-06 3.

## Three more notes

On the mocks, 2026-12-24. This table holds where the one above differs.

| Note | Now |
| --- | --- |
| No words inside the name field | Empty (S-02.19, S-03.25) |
| Not everyone understands the moon | A calendar with a tick (S-02.21); the moon is only 深色, with its name under it |
| No bar. Its background should adapt fully; what is going on should be text set into the taskbar, at a fixed place towards the left, not covering icons | The bar is gone on Windows and Mac. 显示文字 writes it in the taskbar (S-01.01 to .19, S-01.29 to .37), with no background, in the colour of the taskbar's clock |

Three more the same day, on using it:

| Note | Now |
| --- | --- |
| Choosing the text closed the settings and the panel | A setting changes in place; nothing closes |
| Pressing it again did not take the text away | 显示文字 is a switch, on or off |
| Why is 小图标 a choice when the icon is always there? | Gone; eight buttons are left (S-05.01) |

And five on the settings and the editor:

| Note | Now |
| --- | --- |
| 周历 is in the settings although the panel has it | Gone from the settings |
| 日历设置 is a menu under a menu | A button in the panel itself; also taken out of the week, where it would be there twice |
| Three buttons for the look could be one | One; each press goes to the next look, its name is under it (S-05.06) |
| The window with name and date does not slide, and a second press does not close it | It slides out of the event in 220 ms; a second press slides it back. The same for a task put on top, a row that unfolds, 更多 and 新建日程 |
| 保存 as a picture | A filled tick, in every form that saves |

And three on the menus:

| Note | Now |
| --- | --- |
| What does 置顶 mean? | That the panel stays in front of other windows. It is gone: the panel always does, and one press puts it away |
| 跟随系统 and 浅色 are exactly the same | They were, because the system was light. Two looks are left; it follows the system until pressed (S-01.38) |
| 日历设置 has levels again; it could come out beside the panel like the week | One sheet, in the week's place, with nothing to open inside it (S-04). 更多 is gone for the same reason: its buttons are in the panel, 退出 is in the right click |

And one on putting the panel away:

| Note | Now |
| --- | --- |
| The 收起 button is not elegant; see how the reference project does it | No button at the foot. As there, a – floats in at the top right while the pointer is along the top edge (S-02.22), and pressing the icon again is the main way |

One fault the owner found the same day: a panel opened by pressing the text stayed when the
text was switched off. It now goes with the text, and so does the settings block opened
from it; what was opened from the icon stays.

And two on the week:

| Note | Now |
| --- | --- |
| The undo arrow at the top of the week: not wanted | Gone, with Ctrl+Z. So that one slip does not lose an event, 删除 turns red and deletes on the second press (S-03.30) |
| An event at 2:00 to 3:00 cannot be seen after it is saved | The week scrolls through all 24 hours, goes to what was just saved and lights it (S-03.31). It still opens at 8:00, with ↑ 02:00 on that day; a press goes there (S-03.32) |

And two more on the week:

| Note | Now |
| --- | --- |
| Scrolling is not elegant; arrows up and down that turn a page, and one to come back | Three pages, an arrow at each end of the hours, and on each day what is above or below (S-03.14, S-03.31 to .33). No scrolling |
| All-day events are not in the working part; how do they work? | They are now, with 排时间 (S-03.20, S-03.21, FL-10). They come from connected calendars and files, as in the app today |
| How do I add an all-day event? | A switch in the form, 全天: from which day to which (S-03.34, S-03.35, FL-10). New to the app: it stores no own all-day events today |
| A very short event cannot be dragged, only made longer | All of it moves (S-03.36) |
| Not that line below it; and the date menu is a nuisance | No line: across to another day moves it, down at its lower edge makes it longer. The days are one row in the form, no menu |
| The white line is still there | It had gone from short events only. No event shows a line now; the pointer alone changes at the lower edge |
| The Mac should change too, in step with Windows | The same panel, week and form. The working part switches between Windows and Mac; S-06.04 to .08 are new, with one table of what differs |
| Why settings under a right click when the panel has them? Only 退出 there, as in other apps | The three round buttons are gone on both systems. A right click gives the system's menu with 退出 (S-01.27); S-06.06 is retired |
| A press on empty space should cancel the form, not only the cross | A press anywhere outside closes it, on the week, the panel or the desktop |

My choices, open to change: the pages overlap by some hours, so that a block keeps its size;
what was typed is dropped when the form is closed from outside, as with the cross; the second press on 删除; at night the week opens around the
present time; the panel shrinks into the icon in 150 ms and grows out of it in
200 ms, where the reference project's appears and goes at once; 置顶 is gone, not explained; 新建日程 in the panel opens the week
with the form (S-03.29); 已完成 is still a page of its own, as note 8 asked; the small icon alone is the default and 显示文字 is off;
with nothing running the text shows the next item; a click opens the details above the
text, not in the right corner; with icons on the left the text stands after the last
one; on a Mac the panel stands under the right end of its item, so that switching the text
does not move it. 119 numbered states now: S-01 32, S-02 20, S-03 33, S-04 28, S-06 6.

The app already floats over the taskbar today (`src/main/focus-window.ts`,
`src/main/taskbar-visibility.ts`), so text there is likely to work. Nothing in it reads
where the icons are: that is Q-12 in product v2, to be tried before it is built.

## Next

1. Done 2026-12-23: the owner chose direction 4.
2. Drawn 2026-12-23, changed after two reviews that day and thirteen more rounds on 2026-12-24.
   Final: owner, 2026-12-24, "可以定稿".
3. [Product v2](../product/2026-12-23-product-v2.md) is approved: owner,
   2026-12-24.
4. Step 4 of ADR 0006 builds it.

## Permission and stop

No app code, push or publish. Stop after each owner choice above.
