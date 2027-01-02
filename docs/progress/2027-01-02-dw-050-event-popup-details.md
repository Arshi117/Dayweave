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

## What changed

- The window of an event has its title, time, place, calendar and notes (`Details` in `src/renderer/src/ui/Week.tsx`). It is 250 wide for
  every event; without notes it was 170.
- The window of a single all-day event has the same. Before, its title and its place were missing.
- Several all-day events: a list of titles, and the details of one beside it (`AllDayPop`, `besideList` in `src/shared/week.ts`). Which one is
  part of the screen's state (`item` in `src/shared/screen.ts`), so Esc takes one step at a time.
- `WeekItem` and `AllDayItem` carry `calendar` (`src/shared/week.ts`).
- Mocks (`docs/plans/DW-027-mocks/`): S-03.06, S-03.20, S-03.21, S-03.22 and the working part. Two all-day events there have a place or notes now.

## Checks

- `npm run check`: exit 0, 196 tests pass. New: an event brings along everything its details show; where list and details stand in
  weeks 520, 770 and 1400 wide; what a title, Esc and the bar close.
- `npm run verify:design`: 0 differences in 131 pictures, run in three parts (S-03; S-04; S-01 and S-02): another project's tests kept the
  computer busy, and the whole run passed its limit of 100 s. With the old `Week.tsx` it finds 12 in S-03.06 and S-03.20, the missing title among them.
- Seen in the browser preview with made-up data: [an event](../evidence/2027-01-02-dw-050-event.jpg),
  [an all-day one](../evidence/2027-01-02-dw-050-all-day.jpg), [several](../evidence/2027-01-02-dw-050-several-all-day.jpg),
  [several near the right edge](../evidence/2027-01-02-dw-050-several-all-day-left.jpg). There, and in the mocks' working part, opening,
  changing to another title, putting away by press and by Esc did what they should.

## Checks not run

- The built app with a real calendar: nothing was built or installed.
- `check_shell`: nothing outside the page changed, and most of it takes the screen.
