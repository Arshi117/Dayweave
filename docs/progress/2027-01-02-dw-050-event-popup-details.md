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

## What changed

- The window of an event has its title, time, place, calendar and notes (`Details` in `src/renderer/src/ui/Week.tsx`). It is 250 wide for
  every event; without notes it was 170.
- The window of a single all-day event has the same. Before, its title and its place were missing.
- `WeekItem` and `AllDayItem` carry `calendar` (`src/shared/week.ts`).
- Mocks (`docs/plans/DW-027-mocks/`): S-03.06, S-03.20, S-03.21 and the working part.

## Checks

- `npm run check`: exit 0, 194 tests pass. New: an event brings along everything its details show.
- `npm run verify:design`: 0 differences in 131 pictures. With the old `Week.tsx` it finds 12 in S-03.06 and S-03.20, the missing title among them.
- Seen in the browser preview with made-up data: [an event](../evidence/2027-01-02-dw-050-event.jpg),
  [an all-day one](../evidence/2027-01-02-dw-050-all-day.jpg).

## Checks not run

- The built app with a real calendar: nothing was built or installed.
- `check_shell`: nothing outside the page changed, and most of it takes the screen.

## Left out

Several all-day events on one day are still a list of titles, without place and notes.
