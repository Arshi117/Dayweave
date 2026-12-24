---
type: experiment
status: refutes
date: 2026-12-24
task: DW-028
scope: Can the app find the taskbar's icons and keep its text clear of them and above the taskbar
topics: [taskbar, window, windows]
---

# Text in the taskbar, clear of its icons

Serves P-05 and Q-12 in [product v2](../../product/2026-12-23-product-v2.md).

## Contract (written before the code)

- **Question**: can the app, with what it already ships (Electron and koffi), learn where
  the taskbar's buttons are, and keep a text of its own beside them and visible?
- **If yes** → build 显示文字 as drawn. **If no** → ship the small icon alone.
- **Hypothesis**: yes. Windows' accessibility interface (UI Automation) lists every
  button with its place; a window above the taskbar works in the app today.
- **Control**: the same list read by PowerShell's own UI Automation; and the older window
  handles (`MSTaskSwWClass`), which need no accessibility interface.
- **Measure**: (a) every button's place against the control; (b) time per read, 200
  reads; (c) how long after a new window opens its button is in the list and the free
  space is right; (d) whether the text is the topmost thing at three points of its own
  place, every 250 ms for a minute, while windows of our own open, come to the front, go
  full screen and close.
- **Success means**: (a) all places equal; (b) 95 % of reads under 30 ms; (c) under
  1 second; (d) the text overlaps no button, is visible in at least 99 % of samples
  outside full screen, and is out of the way within 1 second in full screen.
- **Failure means**: any of these is missed and one more try at it does not mend it.
- **Stop when**: the four are measured, or two hours.
- **Real**: the taskbar of this PC, koffi inside Electron's main process.
- **Fake**: the text itself, and windows of our own in place of the user's apps.
- **Skipped**: changing this PC's settings. Icons on the left and the weather button need
  that, and so the owner's yes. Names of buttons are not read: they hold window titles.

## Verdict: refutes, on one of the four measures

By the contract one miss is a no, and (b), the time per read, missed its limit twice. The
other three passed. The limit was the author's guess at what would not disturb the app,
and it was written before the reading had been moved out of the app's own process. So the
verdict stands as written, and whether a slow read matters is the owner's decision.

| | Limit | Measured | |
| --- | --- | --- | --- |
| (a) Places | all equal to the control | all 23 equal | pass |
| (b) Time per read, 200 reads | 95 % under 30 ms | 95 % under 48 ms; second try (no live references) 45 ms | **miss** |
| (c) New window's button in the list | under 1 s | 0.12 to 0.31 s, 4 times | pass |
| (d) On a button | never | 0 of 470 looks | pass |
| (d) Visible outside full screen | at least 99 % | 100 % of 323 looks | pass |
| (d) Out of the way in full screen | within 1 s | 0.06 to 0.12 s, 3 times | pass |

(c) and (d) are from the last run, 50 ms between looks.

- **Reading in a process of its own** (Electron's `utilityProcess`): a read then takes 35 ms
  in the middle and 65 ms at the 95 % mark while windows open and close, but the app's own
  process waits for none of it (99 % of its waits under 18 ms, longest 34 ms).
- **The taskbar comes to the front** when it is used, and then covers the text. This was
  not in the contract. Raising it six times: with a look every 250 ms the text was back
  after 0.25 to 0.48 s, with a look every 50 ms after 0.06 to 0.12 s. Counting these,
  the text was visible in 98.7 % of looks.
- **The older window handles are no use**: `MSTaskSwWClass` ended at 1644 when the last
  button ended at 1776.
- The text was also seen on the screen: a picture of its own place showed both lines.

## What it means

If the owner accepts the slower read: build the text, read the places in a separate
process, and look every 50 ms whether the taskbar covers the text. If Explorer is busy or
gives no list, hide the text and keep the small icon. If not: ship the small icon alone.

## Mistakes made on the way

- Full screen was not noticed in the first two runs. In the first the test window was not
  really in front; in the second the screen came out one pixel too wide at 150 %. Both
  were faults of the script. The numbers above are from the run after them.

## Not checked

- **Icons on the left, and the weather button.** Both need a change in this PC's
  settings. Q-12 asks about them, so that part of it is still open.
- Other scales than 150 %, a second screen, a taskbar that hides itself, Windows 10.
- Real apps in full screen (a game, a video), and a real click on the taskbar.
- What the reading costs in battery over a day.
