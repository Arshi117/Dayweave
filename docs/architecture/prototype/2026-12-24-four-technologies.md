---
type: experiment
status: supports
date: 2026-12-24
task: DW-030
scope: Which of four technologies draws the approved panel most exactly on Windows, and what each costs to run
topics: [technology, electron, tauri, winui, avalonia, glass, performance]
---

# Four technologies, one panel

> 2026-12-25: tried on a Mac afterwards, where Tauri missed the mocks and Electron did not. See
> [the panel on a Mac](2026-12-25-mac-glass-and-text.md). The owner then put the Mac off and chose
> Tauri for Windows, where what follows holds.

Serves A-15 in [ADR 0008](../0008-the-design-decides-the-technology.md).

## Contract (written before the code)

Owner, 2026-12-24: "这几个技术选型，能通过spike测得全部测了，然后再给我结论，其中代码成本不记录考虑，我可以接受全部重写".
So the amount of code is not counted, here or in the choice.

- **Question**: which of Electron 45, Tauri 2, WinUI 3 and Avalonia 12 draws the mocks' panel
  and its glass exactly on Windows 11, and what does each cost at rest?
- **If one misses the mocks and another does not** → the one that misses is out.
  **If several pass** → the lightest of them, by memory, then start, then size, unless the Mac
  part decides otherwise. **If only one passes** → that one.
- **Hypothesis**: all four can show the glass; only the two that draw web pages match the panel
  to the pixel; the native ones are lighter.
- **Control**: the mock itself in Chromium; the bare picture behind the window.
- **Measure**, the same way for all, at 150 %, 165 Hz:
  1. Glass, over the stripes of DW-028: live in focus, without focus, moved, hidden and shown.
  2. Corner 27 screen pixels, give or take 1. Gap of 15 as the bare picture.
  3. Blur 30 and saturation 1.6: the colour of the glass against the Electron layer of the
     first experiment, at most 6 of 255 apart.
  4. Motion, 200 ms from 90 %: content and glass never more than 17 ms apart.
  5. The panel of S-02.01 against the mock: the share of pixels more than 24 of 255 apart,
     and the largest shift of an edge.
  6. Clicks: clear parts belong to the window behind while the panel still takes clicks.
  7. Private memory of all processes, processor over 30 s at rest, time from start to the
     first picture (middle of 5), size on disk of a release build and zipped.
- **Success means**: 1 to 4 and 6 pass, and in 5 under 1 % of pixels differ and no edge is
  more than 1 screen pixel off.
- **Failure means**: one is missed and one more try at it does not mend it.
- **Stop when**: all are measured, or one technology has taken two hours.
- **Real**: each technology's own window, glass, text and drawing; release builds.
- **Fake**: the panel's data, taken from the mock; no accounts, no storage.
- **Skipped**: the taskbar text, which is the same Windows calls in all four; the other
  screens; Mac, which cannot be run here.

## Verdict: supports, for Tauri and Electron

Run 2026-12-24 and 2026-12-25. Numbers: [evidence](../../evidence/2026-12-25-dw-030-four-technologies.txt),
[picture](../../evidence/2026-12-25-dw-030-four-technologies.png).

| | Electron 45.8.2 | Tauri 2.13.1 | WinUI 3 (SDK 2.7.2) | Avalonia 12.2.2 |
| --- | --- | --- | --- | --- |
| Glass live, corner 26.75, gap clear, same colours | yes | yes | yes | yes |
| Panel pixels off the mock (limit 1 %) | **0.00 %** | **0.00 %** | 1.80 % | 2.52 % |
| Largest shift of a text edge, screen px | 0 | 0 | 1 | 2 |
| Glass against content in motion, quiet computer, ms (limit 17) | -10 to 13 | -20 to 7, then -13 to 10 | 0 to 13 | -10 to 20 |
| Clicks let through and taken again | yes | yes | yes | yes |
| Private memory | 173 to 176 MB | 156 to 157 MB | 77 MB | 180 to 183 MB |
| At rest, share of a core | 0.0 to 0.1 % | 0.05 to 0.2 % | 0.0 % | 0.1 to 0.8 % |
| Start to first picture, two rounds | 0.88, 0.77 s | 0.79, 0.77 s | 0.40 s | 0.81, 1.38 s |
| Release folder, zipped | 313, 140 MB | **6, 2 MB** | 234, 89 MB | 103, 44 MB |

- The two web candidates draw the panel exactly. The two native ones miss the 1 % limit after
  one more try each: the shapes are right, the letters are drawn by another text engine.
- By the contract's rule the lightest that passes wins: **Tauri**. The gap in memory to
  Electron is small (about 10 %), in size large, in start none.
- The hypothesis was half wrong: Avalonia is not lighter than the web candidates once it draws
  the panel, and Tauri saves little memory.

**The Mac's web engine, tried here.** Tauri uses WebKit on a Mac. WebKit 27.2 (Playwright's build
for Windows) laid out all mocks: 112 states, 8,185 elements, none more than 1 px off Chromium;
all compared style values equal but for rounding. Some digits sit about 1 px lower. The same panel at 2x was
5.92 % of pixels off all the same, which should have counted against Tauri here. On a Mac it did.

## What went wrong on the way

- WinUI's own rounded glass control showed no blur in a clear window, nor did its stock
  acrylic. The numbers above use our layer.
- WinUI lost "always on top" in 16 of 24 starts; setting it a second time mended all 16.
- Avalonia's drawing sits under our layer, so its glass needs a window of its own.
- A stale glass picture, seen in the first experiment, was seen again: for 1 to 1.5 s after a
  start, once each for Electron, Tauri and WinUI, in 14, 14 and 33 starts; not for Avalonia in 12. The bare
  picture went on meanwhile. The cause is not known; it is not tied to one technology.
- With the computer busy, glass and content came up to 63 ms apart (Electron), 43 (Tauri), 50
  (Avalonia) and 27 (WinUI).
- Thrown away: an Electron run whose commands never arrived; WinUI motion runs with the window
  hidden. Start and motion of 2026-12-25 ran while the owner used the computer.

## Not checked

- Nothing here ran on a Mac; that is [its own experiment](2026-12-25-mac-glass-and-text.md).
- The mocks' own motion curves, the fade and the closing: the motion ran at even speed.
- 60 Hz, other scales and graphics chips, Windows 10, battery, a real mouse, installers.
- The real app's data, second window and calendar sources; memory will be higher.
- Old Safari versions. Glass written in Rust itself: here Rust called the C++ library.

Code: `prototype/dw-030/spike/`, ignored by Git.
