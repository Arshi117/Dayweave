---
type: progress
status: in progress
date: 2027-01-02
task: DW-050
scope: The small window of an event in the week shows everything the app knows of it, its title first
topics: [week, details]
---

# DW-050 · All details in the event popup

Branch: `dw-050-event-popup-details`

## Request

The owner, 2027-01-02, with a picture of the window showing only time and place: 「它会弹出具体细节，但是没有标题，我是希望全部细节都要弹出来」.
What it promises is in [event details](../product/2027-01-02-event-details.md), proposed.

Then, on several all-day events on one day: 「全天那里要显示细节，但是咱们要显示得让人看得很舒服」. Details that unfold inside the list were drawn,
chosen, built and then dropped by the owner the same day; they wanted them beside the list, as those of any other event.

Then: no arrow beside the titles, and all-day events that can be dragged, 「这个全天里面的却不能拖到其他地方」. After trying it: also those of a calendar, and timed events up
into the all-day row. Then: one of a calendar that was dragged into the hours leaves the row.

## What changed

- The window of an event has its title, time, place, calendar and notes (`Details` in `src/renderer/src/ui/Week.tsx`). It is 250 wide for
  every event; without notes it was 170.
- The window of a single all-day event has the same. Before, its title and its place were missing.
- Several all-day events: a list of titles, and the details of one beside it (`AllDayPop`, `besideList` in `src/shared/week.ts`). Which one is
  part of the screen's state (`item` in `src/shared/screen.ts`), so Esc takes one step at a time.
- Own all-day events are dragged to another day or into the hours (`dragAllDay` in `src/renderer/src/App.tsx`, `daysMoved` in `week.ts`,
  `withDays` and `overDays` in `src/shared/own-events.ts`). Own timed events become all-day ones over the days (`whole` in `dragTo`,
  `withAllDay`). An all-day event of a calendar becomes an own one in the hours.
- Stored: an own event may have `from`, the id of the all-day event of a calendar it was (`dayweave.entries.v1`, `dayweave.all-day.v1`);
  while it is there, that one is not shown (`notMoved`, `wasOnce`). What was stored before is read as it was; an older version ignores
  `from` and shows both. A calendar that is removed and added again has new ids, so its event shows again.
- `WeekItem` and `AllDayItem` carry `calendar` (`src/shared/week.ts`).
- Mocks (`docs/plans/DW-027-mocks/`): S-03.06, S-03.20, S-03.21, S-03.22, the new S-03.41 to S-03.44,
  and the working part. Two all-day events there have a place or notes now.

## Checks

- `npm run check`: exit 0, 205 tests pass. New: an event brings along everything its details show; where list and details stand in
  weeks 520, 770 and 1400 wide; what a title, Esc and the bar close; moved days, and an
  all-day event that gets a time, and the other way; one of a calendar that
  became an own one through every edit, and back.
- `npm run verify:design`: 0 differences in 135 pictures, run in three parts (S-03; S-04; S-01 and S-02): another project's tests kept the
  computer busy, and the whole run passed its limit of 100 s. With the old `Week.tsx` it finds 12 in S-03.06 and S-03.20, the missing title among them.
- Seen in the browser preview with made-up data: [an event](../evidence/2027-01-02-dw-050-event.jpg),
  [an all-day one](../evidence/2027-01-02-dw-050-all-day.jpg), [several](../evidence/2027-01-02-dw-050-several-all-day.jpg),
  [several near the right edge](../evidence/2027-01-02-dw-050-several-all-day-left.jpg). There, and in the mocks' working part, opening,
  changing to another title, putting away by press and by Esc did what they should.
- Dragged there with the mouse: a bar of two days, a title out of the list, into the hours, and with the form open
  ([over the days](../evidence/2027-01-02-dw-050-drag-day.jpg), [over the hours](../evidence/2027-01-02-dw-050-drag-hours.jpg)). Three own
  events out of one list, one after another.
- Tried there with pointer events from a script: a timed event up and down again, with and without its form, in a week without an all-day
  row too; one of a calendar [into the hours](../evidence/2027-01-02-dw-050-moved-into-hours.jpg), back by dragging and by deleting.
  Esc cancels.

## Checks not run

- The built app with a real calendar: nothing was built or installed.
- `check_shell`: nothing outside the page changed, and most of it takes the screen.
