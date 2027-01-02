---
type: product
status: proposed
date: 2027-01-02
task: DW-050
scope: What the small window of an event in the week shows, and dragging all-day events
topics: [week, details]
---

# Details of an event

The owner described the windows for several all-day events on 2027-01-02 (their words are below); all of it waits for approval.

Changes the row "details" of S-03 in [v2](2026-12-23-product-v2.md); everything else there holds.

## S-03 Details (.06, .20, .21, .22)

- A press on an event from a calendar shows, in this order: its whole title, its time, its place, the name of its calendar and its notes.
  What the event does not have takes no line. Long notes scroll.
- A single all-day event shows the same, with its days in place of the time. 排时间 stays beside the title.
- Several all-day events on one day open a list of their titles (.22). A press on a title brings its details out beside the list, in the same
  window as that of a single event, 排时间 and 改 included; the same title again puts them away, another one replaces them. Nothing is open
  from the start.
- The details come out on the right while the list still covers its bar, else on the left, as those of any event near the right edge do.
  The titles have no arrow (the owner: 「我觉得这个 SVG 很难看」). Esc puts the details away first, then the list; the bar closes both.
- An own event opens its form, as before.
- Why: the owner, 2027-01-02: 「它会弹出具体细节，但是没有标题，我是希望全部细节都要弹出来」. A block is often too narrow for its title, so
  the window was the only place left to read it.
- Why beside the list: the owner, 2027-01-02: 「点击其中一个待办事项时，就像咱们日历里平常的待办事项一样，详细内容往右弹，再点击就收起」.
- Not chosen: details that unfold inside the list (built and tried, 「我还是不喜欢这个设计」), all of them open under one another, and titles and
  details as two halves of one window.

## S-03 Dragging between the days and the hours (.41 to .44)

- An own all-day event is dragged like a timed one, by its bar or by its title in the list. The list closes when the drag begins.
- Over the head or the all-day row of a day it moves to that day and keeps its length. The row shows it there before it is let go.
- Over the hours it gets a time there, an hour long, and is no longer all day, also when it lasted several days.
- An own timed event dragged up, over the head or the all-day row of a day, becomes an all-day event of that day. The row appears when
  the week had none. Held at its lower edge it does not: that changes its end.
- An all-day event of a calendar dragged into the hours becomes an own event there, an hour long, and leaves the all-day row. The calendar
  itself is not changed. It is back once the own event is deleted, or dragged up again to a day it came from. The own event has its title
  and time, not its place and notes. 排时间 still adds an event and leaves the all-day one.
- An all-day event of a calendar cannot be dragged to another day, and timed events of a calendar cannot be dragged.
- An open form goes along, and its 全天 changes with the place.
- Let go anywhere else, or Esc: it stays as it was.
- Why: the owner, 2027-01-02: 「非全天元素，想拖都是可以拖到其他地方的，但是这个全天里面的却不能拖到其他地方」, and after trying it:
  「剩下两项我又拖不了了，而且这个有时间的待日程，我不可以往上拖到全天那里」. The two left were of a calendar.
- Why it leaves the row: the owner, 2027-01-02, after a version that kept it: 「这全天里面的怎么不删掉呢？」.
