---
type: progress
status: done
date: 2026-12-23
task: DW-027
scope: Find what is wrong with today's interface and draw directions for a new one
topics: [redesign, card, calendar]
---

# DW-027 · Redesign the interface (ADR 0006 step 3)

Branch: `dw-027-interface-redesign`, on top of DW-026 · local, not pushed

## Request

Owner, 2026-12-23: "开始第 3 步，重新设计 UI/UX". After seeing directions 1 to
3, the same day: "否" to 1, "否" to 2, and to 3 "否，这个日轨我都看不懂，更别说用户了";
then a fourth direction, following
a brief on a reference project (kept private).

## Done so far

- Screenshots of today's real components with fuller made-up data:
  `docs/evidence/dw-027-today/`.
- [Plan](../plans/DW-027-interface-redesign.md): ten problems, what every
  direction changes, three directions, the approved decisions they touch, and
  the states the final mocks must show.
- [Sketch](../plans/DW-027-sketches/index.html) of the three directions: card,
  details, week, eight card states, light and dark, any time of day. Pictures:
  `docs/evidence/dw-027-sketches/`.
- Direction 4, 玻璃, in the same sketch: the same parts, plus an opaque version,
  hover, focus and press, and two wallpapers. The plan lists the words removed,
  what was taken from the reference project (read, not run) and the open glass
  question.
- After the choice, [mocks](../plans/DW-027-mocks/index.html) of every state in the
  plan's list: 12 card states, 9 of the back, 12 of the week, 11 of the sources
  and the PDF check, 更多, and the Mac menu bar. Pictures:
  `docs/evidence/dw-027-mocks/`.

- The owner found the mocks incomplete ("我感觉你这不算是很完整的设计稿吧？咱们设计稿不应该是考虑得比较面面俱到吗？",
  2026-12-23). They now have 102 numbered states, a part that works, nine flows, 24
  actions, and sheets for motion, sizes, colours and access; the plan lists what was
  missing.
- [Product v2](../product/2026-12-23-product-v2.md), proposed: P-05 and N-06 changed,
  P-08 to P-15 new, hard gates H-01 to H-09 with a record per decision, and every
  state with its check. The owner chose the letters H-, FL- and ACT- (2026-12-23);
  they are in `docs/README.md`.
- The owner marked 16 places on the mocks (2026-12-23). In short: the default is a
  small icon by the clock that opens like the reference project, and the bar is a setting; two events
  at once are both named; no messages about updates outside the settings, a red dot
  instead ("我觉得我们图标要稍微改动一下，让使用者知道更新有问题"); undo as a picture, in 已完成;
  no pop-up on hover; an event shows only time, place and notes ("我觉得这个描述的废话太多了").
  All 16 are answered in the plan's table. The reference project was read again for how it opens
  (2026-12-23), not run; nothing was copied.
  109 numbered states now; eight numbers are retired. Product v2 is changed to match:
  P-05, P-06, P-08, P-12, P-15 and H-06 reworded, P-16 and Q-11 new.
- Three more notes (2026-12-24): no words in the name field ("这个里面的字不要"); another
  picture than the moon; no bar ("我觉得咱们还是不要有这个长条的功能，很别扭"), instead text set
  into the taskbar on the left, its background adapting, no icon covered. Done in the
  mocks, the working part and product v2 (P-05, P-08, P-16, Q-12 new); what I chose
  myself is in the plan. 111 numbered states now.
- Three faults the owner found in the working part (2026-12-24): choosing the text closed
  the settings and the panel; it could not be switched off again; 小图标 was a choice
  without an effect. The two were drawn as one choice out of two, which was wrong: 显示文字
  is now a switch, settings change in place, 小图标 is gone from them. My tests had only
  gone one way, on and then to the other choice; they now press each switch twice and
  check that nothing closes. Also: on a page under 1144 wide the made-up desktop
  shrinks instead of hiding the left end, where the text is.
- Five more notes (2026-12-24): nothing twice, no menu under a menu ("这种多级菜单让人非常不爽"),
  one button for the look, small windows that slide out and close on a second press,
  保存 as a picture. All done; the list is in the plan. 更多 went from eight buttons to
  four in one row.
- Three more notes (2026-12-24): what 置顶 means; 跟随系统 and 浅色 looked the same;
  "日历设置又有多级菜单了，我觉得我们不能有多级菜单". 置顶 and 跟随系统 are gone, 日历设置 is one sheet
  beside the panel, and 更多 is gone. My last round had only moved the levels, not removed
  them. 108 numbered states now.
- One more (2026-12-24): "我觉得咱们这个收起做得不优雅", do it as the reference project does. Read in its source:
  no button in sight, one floats in along the top edge, the menu bar number hides and shows.
  Done the same way; the panel now also shrinks into the icon, which the reference project does not do. 109
  numbered states now.
- Owner on the new way to put the panel away, 2026-12-24: "可以". It covers that one point; the
  mocks as a whole are not called final yet.
- A fault the owner found (2026-12-24): switching the text off left the panel open that had
  been opened from it. Fixed, with a check for each way of opening (text and icon, panel and
  settings); my earlier check had demanded the wrong thing, that it stays.
- Two more (2026-12-24): no undo in the week ("这个功能我们不要"), and an event at 2:00 could not
  be seen once saved. The mocks had promised scrolling, but the working part could not scroll
  and nothing led to the new event. It now has all 24 hours. 删除 takes two presses, since
  nothing brings an event back any more. 111 numbered states now.
- Two more on the week (2026-12-24): arrows that turn a page instead of scrolling, with one to
  come back; all-day events were missing from the working part. Both done. In the app all-day
  events come only from connected calendars (`CalendarPanel.tsx`) and never count as what is
  going on (`src/shared/focus.ts`); the design keeps the second.
- Then (2026-12-24): the all-day row "不错" (likes it, approves no ID), but how to add one? A
  switch in the form. And a very short event could only be resized, not moved, since the edge
  that resizes took most of it: fixed. 115 numbered states now. Own all-day events are new to
  the app, so step 4 needs a stored format for them.
- Then (2026-12-24): "不行" to the line below a short event, the date menu is "非常烦人", and a
  press on empty space did not cancel the form. Now: the direction of the drag decides, the
  days are one row, and a press outside closes the form. While there: actions added last round
  had shifted ACT-28 by one; it has its number back.
- **For the owner to notice:** the small icon as the default replaces the always-visible
  card approved in v1 (P-05). `README.md` and `AGENTS.md` still describe that card and
  change only when v2 is approved and built.

## Checks

Directions 1 to 3:

- A script read the sketch at 10:42, 15:10 and 21:00 in light and dark: every
  text has a contrast of at least 4.5 to 1 and is at least 12 px; no event text
  is cut in half (long names end in "…" only where two events share a time).

Direction 4, by script, at 10:42, 15:10 and 21:00, light and dark, each over the
bright and the dark wallpaper (12 runs), glass and opaque together:

- Contrast measured on the rendered pixels under each glyph: the lowest is 5.21
  to 1 (limit 4.5). An earlier version of the script sampled whole text boxes
  and reported false failures at rounded corners; it now samples only the
  pixels the glyphs cover. It was also about 8 px off sideways, because the
  scrollbar vanishes in the picture; fixed, and all 12 runs repeated.
- Smallest text 12 px; no line cut in half; every card 44 px high. A long name
  ends in "…" where two events share a time and on the card; pointing shows it
  in full.
- Every icon-only button has a name that appears on hover and on focus. A press
  keeps the chip open and Escape closes it. Completing a task and moving the
  time slider work.
- Directions 1 to 3 have the same elements, sizes and computed styles as before
  (compared at two times, light and dark).
- Compared with the reference project's pictures side by side. Fixed after that: a check mark on
  open tasks looked done, overlapping marks were unclear, names were not
  aligned to the top of their block, the glass was too thin over a busy
  wallpaper.

Mocks, by script, after they were completed. Six runs: light and dark over both
wallpapers, and the solid version of each:

- 2287 pieces of text: lowest contrast 4.81 to 1 (limit 4.5), smallest 12 px, none
  cut in half, nothing outside its frame. 49 lie under an open popover and were not
  measured. Long names still end in "…" on the card and in narrow or short blocks.
- 454 icons: lowest contrast 3.03 to 1 (limit 3). Rings and bars were calculated, not
  measured: at least 3.02 to 1 over a black or a white wallpaper.
- The checks first misread the tall week section, because one picture may not be
  higher than 16384 px; it is now read in parts. Real faults they found: names under
  the early-hour chip and in a pale block, both fixed.
- The working part was driven with real mouse and key events: 29 checks pass (open,
  drag a task, move, resize, create, refuse an empty name, Enter, delete and undo,
  +15 and undo, Escape in order, focus, the card at the right edge). Two faults
  found and fixed: a timer wiped text being typed, and Enter after saving pressed
  another button.
- 33 links between flows and pictures all lead somewhere.

Mocks again, after the 16 notes, the same six runs: 2236 texts, lowest contrast 4.81;
527 icons, lowest 3.01; nothing under 12 px, cut or outside its frame; 56 texts under
popovers not measured. 40 links work. The working part: 45 checks pass with real mouse
and key events, on the page and on the single file (icon opens, closes and stays in
its corner, right-click settings, bar and back, moving the panel, two events at once,
completing and putting back, no pop-up on hover, red dot and its repair). One fault
found and fixed: two of the settings switches were drawn as input fields.

Mocks again, after the three notes (2026-12-24), the same six runs: 2245 texts and 511
icons, none under the limits, nothing cut; taskbar text never wider than 240 and never
over an icon in the drawings. 43 links work. The working part: all checks pass with real
mouse and key events. Two faults found by looking and fixed: the names vanished from the
taskbar text in the working part, and drawn app icons ran under the clock.

After those three: 2241 texts and 507 icons, none under the limits; the working part passes
all its checks, now also on a page 1000 wide.

After those five: 2269 texts and 530 icons, none under the limits, nothing cut; the working
part passes all its checks, including the slides (positions read every frame) and a second
press on each thing that opens. How smooth it feels is the owner's to judge.

After those three: 2535 texts and 649 icons, none under the limits (lowest 4.81 and 3.02),
nothing cut; 44 links work; the working part passes all its checks, on the page and on the
single file, now also for 日历设置. The paste field first measured too low in dark: the
script had counted the button beside its text; it now leaves that button out.

After the last one: 2553 texts and 633 icons, none under the limits (lowest 4.81 and 3.01), 45
links work, the working part passes on the page and on the single file, now also for the
button that floats in, the panel's size on its way in and out, and a hurried second press.

After the two on the week: 2651 texts and 639 icons, none under the limits, nothing cut, 47
links work; the working part passes on the page and on the single file, now also saving,
finding, dragging and deleting an event at 2:00 and one at 23:00, the wheel, Page Down, and a
hurried double press on 删除.

After those: 2849 texts and 721 icons, none under the limits (one was, next to a popover on
dark: its shadow is lighter now), nothing cut, 54 links work; the
working part passes on the page and on the single file, now also turning all three pages and
back, the wheel doing nothing, opening, scheduling,
adding, changing and deleting all-day events, and moving a 15-minute event held at its top,
middle and bottom edge.

After the form: 2930 texts and 735 icons, none under the limits, nothing cut, 54 links work;
the working part passes on the page and on the single file, now also for presses outside the
form (week, its top, panel, desktop), an all-day event over two weeks, and moving an event to
next week. Two faults were found by these tests and fixed: a press on the desktop right after
opening the form did nothing, and a press on the current item left the form on the screen.

After the white line (owner, 2026-12-24: "不行啊，这个白线一样有啊"): the round before had taken it from
short events only and was reported as done for all. It is gone from every event. A new test
puts the mouse on a short and a taller event; it fails with the old style and passes now, on
the page and on the single file.

After the Mac (owner, 2026-12-24: "咱 Mac 版是不是也该改一下？", "基本上 UI、UX 这些都要
同步"): 3110 texts and 782 icons, none under the limits, nothing cut, 55 links work. A
second test drives the working part as a Mac: panel, text, week, form, dragging, settings,
right click, and back to Windows; it passes on the page and on the single file, as does the
Windows one. It found nothing, but the drawn S-06.04 and .05 had their bottoms level where
the caption says tops; fixed, with a check. The mocks were drawn on Windows: nothing of this
was seen on a Mac (Q-13).

After the right click (owner, 2026-12-24: "右键这个功能可以删去 … 直接在面板那里显示就行了 …
使用者右键图标和其它应用一样，弹出退出就行"): 3103 texts and 781 icons, nothing cut, 54 links
work. The checks found three texts too dark in the redrawn S-01.38; fixed, and none is under
the limits now. Both working-part tests pass on the page and on the single file: the menu
holds 退出 only, leaves the panel and the week open, and goes at a press elsewhere.

For the whole task: `npm run check` passes, 156 tests, 0 failed. The Electron verifiers and
the Mac checks were not run: no app code changed.

## Not covered

- The working part is a web page with made-up data. It shows how dragging and motion
  behave there, not in a real window. It reaches three weeks, and
  only shows two of the source screens.
- Screen reader, high contrast and 125% to 200% scale are specified, not tried.
- The icon by the clock is drawn in a web page. How it looks at 16 px in the real
  taskbar, how often Windows hides it behind ^, and where the panel opens with a
  taskbar on another edge were not tried.
- Text in a real taskbar was not tried: finding the icons, staying above the taskbar,
  a taskbar made transparent by another program (Q-12).
- The Mac screens are drawn without a Mac.
- Real glass: the sketch only imitates it, and Electron was not tested, as the
  brief asks.
- Nobody but the owner has seen it; which direction reads best in use is
  unproven. The directions were held against P-01 to P-07 and D1 to D5, before
  the hard gates were drafted, and were not scored.
- Not tried in a real window, on a Mac, or at other display scales.

## Decision

Owner, 2026-12-23: "定方向 4". Directions 1 to 3 are turned down. The choice covers
the direction; the approved decisions it touches wait for product v2.

Owner, 2026-12-24: "可以定稿". The mocks are final, 119 numbered states on Windows and Mac.
This did not approve product v2.

Owner, 2026-12-24: "全部批准", to the question that named P-01 to P-16, N-01 to N-07 and
H-01 to H-09, with what differs from v1 listed. Product v2 is approved and v1 superseded.
Step 4 of ADR 0006 is next, starting with two experiments: real glass (Q-08) and text in the
taskbar that keeps clear of its icons (Q-12). If one fails, the owner was told: the solid
version, and the small icon alone.
