---
type: progress
status: in progress
date: 2026-12-31
task: DW-044
scope: Why the app is over 1 % of one core at rest when the text in the taskbar is on, and the fix
topics: [taskbar, performance, windows]
---

# DW-044 · Load at rest with the text in the taskbar

Branch: `dw-044-load-at-rest`

## Request

Find out why Dayweave uses more than 1 % of one core at rest with the text on (ADR 0008 A-20; figures in the DW-043 record, "Load at
rest"), and propose a fix before it is built. Also explain the run in which the page's engine used 3.41 % and the reader 3.49 %.

## Findings

All figures: [evidence](../evidence/2026-12-31-dw-044-load-at-rest.txt). Measured with throwaway tools in `prototype/dw-044-reader/`.

**On a quiet computer the limit is kept**, in 0.4.0 and on master alike: 0.44 to 0.47 %, and 0.20 % from 75 s after the start. Two
things take it over 1 %, and neither is the app at rest:

1. **Buttons that come and go in the taskbar.** Each change wakes the reader for up to four reads (0, 100, 300, 800 ms). With a button
   coming and going 21 times a minute (42 changes) the app used 4.80 %, the reader 3.43 % of it. A changed list also goes to the page, so
   the engine and the app rise with it (about 1.35 %). Titles, progress bars, flashing and other programs' windows do not wake it.
2. **The engine updating itself.** 60 s after a start it looks for new data of its own (certificate lists, hyphenation, tracking
   protection). When there is some, it loads and unpacks it: 1.41 % over the minute, once, with no change in the taskbar.
   `check_shell rest` measures from about 8 to 68 s after the start, so it always meets this moment.

A read is dearer than it has to be: asking the whole taskbar takes 10.7 ms of the processor, asking only the window inside it that holds
the icons 2.5 ms, for the same 24 buttons at the same places.

The run with 3.41 and 3.49 %: the reader's share fits about 40 button changes in that minute; the engine's share fits those changes
together with an update of its own. This is inferred: that run kept no counts, and it was not repeated as such.

The check itself is coarse: it counts in steps of 16 ms, and differed by up to 0.2 from the count of cycles in the same minute.

## Approved and built

The owner approved both on 2026-12-31 ("批准 F-01、F-02").

- **F-01 · Ask only the window with the icons.** The reader looks for `DesktopWindowContentBridge` inside the taskbar and reads that. If
  there is none, or no button is found in it, it reads the whole taskbar as now (older Windows). When it looks stays the same, so the text
  leaves an icon as fast as before. Expected, not measured: about a quarter of the reader's load, 3.4 to about 0.8 % in the case above.
  Built in `reader.rs` (`parts_in`); it also reads the whole taskbar when one of these windows does not answer.
- **F-02 · The check measures rest.** `check_shell rest` starts 75 s after the start, counts cycles, and counts the taskbar's changes. A
  minute with changes is reported as "not at rest" and has to be repeated; it neither passes nor fails (exit code 2). Without the text
  nothing of the app looks at the taskbar, so there the changes are only shown.

Not proposed:

- Fewer than four looks after a change: saves more, but the text could lie on an icon for longer.
- Forbidding the engine to update itself: it would also stop its certificate lists.

With F-01, many button changes a minute can still take the app over 1 %; A-20 promises the limit only "with nothing changing".

## Done when

- [x] The cause is shown by measurements
- [x] The owner approves a fix by ID: F-01 and F-02
- [x] `check_shell rest <app> text` is under 1 % three times in a row: 0.22, 0.23, 0.20 %, no change in the taskbar meanwhile
- [ ] `check_shell text` passes, including "never on an icon" (takes the screen and the mouse: ask first)

## Checks

- `npm run check`: exit 0, 180 tests pass. `node scripts/cargo.mjs test`: 157 passed, 0 failed, 2 ignored; two are new, for which windows
  are asked and when the whole taskbar is.
- The reader of 0.4.0 and the new one gave the same 24 buttons at the same places, five times in turns.
- `check_shell text`, once, with the owner's word: **does not pass**. Four of five points pass; the text lay on an icon for about 0.4 s in
  one stretch while buttons were added. The same point was missed before this task (DW-031, DW-043), but as single looks. Whether
  F-01 makes it longer is **not known**: the reader of before was not run beside it.
- With a button that comes and goes the reader used 3.31 %, that of 0.4.0 15.03 % minutes later (from 75 and from 10 s after the start).
  Both are above the figures of the morning; the computer was busier. The app as a whole stays over 1 % then (7.23 %).
- `NOT AT REST` was seen in that run: 328 changes, exit code 2.

## Open: the text on an icon

Unverified: after the last message the reader looks at 0, 100, 300 and 800 ms, so a button that arrives just after 300 is seen only at 800.
A faster read may meet that gap more often. `race` in `prototype/dw-044-reader/` lets the reader of 0.4.0, the new one and one with
looks at 0, 100, 200, 300, 450, 600 and 800 ms hear the same changes at once and says how late each is. It fills the taskbar with
buttons for about a minute, so it waits for the owner's word. Other times to look would be a new decision (F-03).
