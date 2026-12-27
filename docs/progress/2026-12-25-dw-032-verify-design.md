---
type: progress
status: done
date: 2026-12-25
task: DW-032
scope: A check that compares the app's page with the final mocks and lists every difference
topics: [design, check, windows]
---

# DW-032 · Check the app against the mocks (ADR 0008 step 2)

Branch: `dw-032-verify-design`, on top of DW-031 · local, not pushed

## Request

Owner, 2026-12-25: "开始第 2 步" of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md): `verify-design`
and the check at rest, also on the preview engine. Done when every difference is listed. Mending them is step 5.
Accepted by the owner on 2026-12-26: "验收，开始第 3 步".

## Done

- `npm run verify:design` builds the Tauri page and compares it with the mocks: 104 pictures, 60 s, no window. It
  fails while there is a difference the owner did not accept.
- It reads places, sizes, corners, colours, fonts, words and lines of each picture, in four looks; the gap, the distance to
  the screen's edge and the taskbar, the icon and its name; hover, press and keyboard looks; the page's motion.
- `scripts/design/states.mjs` says how the app gets into each picture. A new picture nobody compares is a failure.
- `scripts/design/approved.json` holds what the owner accepted, with day and words. It is empty; an entry that no longer
  applies is a failure.
- `tests/design-compare.test.mjs` tests the comparison itself, inside `npm run check`.

[The whole list](../evidence/2026-12-25-dw-032-design-differences.txt): **322 differences** in 83 of 104 pictures. At
rest the app takes 0.31 % of one core (limit 1).

On the preview engine (Edge Beta 160.0.4443.35, installed with the owner's yes on 2026-12-26) the list is the same line for
line, and the app itself looks the same as on 159: 23,016 things read, none differs. At rest it takes 0.70 % there; the
present engine took 0.31 to 0.62 %. That is within the limit, and too few runs to say that the new engine takes more.

## What the differences are

Many lines have one cause. The main ones:

| Where | Mock → app |
| --- | --- |
| Panel | 6 px taller, so its foot stands 6 px lower; the +15 button is 12 px bold, not 13 px |
| Panel | A place typed for an own event is not shown (图书馆, 活动中心) |
| Panel | In a long list only the to-dos should scroll, with a soft edge; in the app the whole list does, without one |
| Panel | Order of tasks due the same day, and of three events at once; a ring that turns at the first reading |
| Taskbar | The text's button is always 240 px wide; its focus line is outside, not inside; pressed it is as strong as hovered |
| Week | An own event dragged or stretched, and the event just saved, look different; popups stand elsewhere by 5 to 108 px |
| Week | The keyboard shows one ring around an event, not two; events and + do not shrink when pressed |
| Week | Popups come in with a motion, but go away at once instead of in 170 ms |
| Week | **Fault:** the name of a dragged task stands 48 px too far right and down |
| 日历设置 | Everything is 2 px further in; the sources are in another order; times are thinner |
| 日历设置 | All calendars are listed instead of “还有 18 个”; the paste field stays when no more links fit |
| 日历设置 | Other words in 6 pictures, such as 没读到 → 还没读到; the preview of a file counts 3 more, not 5 (S-04.10) |
| 核对课表 | Other column widths; a note above the table that the mock does not have; the add button is as wide as its words |
| First start | The hint has the panel's glass instead of a solid ground; 10 px beside the panel, not 18 |

The two extras of Q-14 (remove a row, enlarge the PDF) are only partly in the list: the column widths come from the first.

## Where the mocks disagree with themselves

These need a word of the owner in step 5, not only code:

- The taskbar text has one pair of colours in S-01.01 to S-01.19 and another in S-01.33 and S-01.34. The app has the second.
- The icon's ring is 1.3 px thick in the drawing, 1.4 in the table of sizes. The app has 1.4.
- The small clock in S-04.10 and S-04.25 always shows 9 o'clock. The app shows the event's time.
- S-03.20 puts the popup beside 11:00; the event is at 14:00. The app and the mocks' working part put it beside the event.
- S-03.23 leaves out the dashed place of the new event, which S-03.25 and S-03.29 have.

## Found on the way

- The dragged name is off because `will-change: transform` on `.beside` moves what is placed by the window (`app.css`).
  It came with the Tauri page in DW-031. Not mended here.
- Mocks and app are drawn by one engine, so a change that hits both alike would not be listed. `--keep` and `--against`
  compare the app with itself on two engines.
- An engine without a window sometimes draws only once a second. The check does not wait for pictures it does not need.

## Not checked

- Glass and motion on the screen (`check_shell glass`, `motion`) take the screen. Not run again: they passed the same day in
  DW-031 and no app code has changed since.
- The Mac, other scales than 1.5, high contrast.
- What the mocks do not number: mostly which control has the focus after a press.
