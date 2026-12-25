---
type: experiment
status: supports
date: 2026-12-25
task: DW-030
scope: Whether Tauri and Electron draw the approved panel and its glass exactly on a Mac
topics: [technology, electron, tauri, mac, glass, fonts]
---

# The panel on a Mac

> The same day the owner put the Mac off ("那我们可以先不做mac版本的") and chose Tauri for Windows. This
> verdict is for the day the Mac comes back.

Serves A-15 in [ADR 0008](../0008-the-design-decides-the-technology.md). Goes on from
[four technologies](2026-12-24-four-technologies.md), which could not look at a Mac.

## Contract

Set before the first run: the question, the 1 % limit (from the earlier contract) and the first
rule. The second rule was set after run 1. Before run 3 a first,
faulty try at corrections in run 2 was already known (2.6 % at 1x, 4.5 % at 2x).

- **Question**: do Tauri and Electron draw the panel of S-02.01 and its glass exactly on macOS?
- **If on a Mac Tauri fails the glass or the mocks and Electron does not** → Electron.
  **Else** → Tauri stays.
- **If small corrections bring Tauri under 1 %** → Tauri stays. **If not** → Electron.
  The rule did not say on which screen; afterwards both were required.
- **Control**: the mock itself in Chromium on the same Mac; the bare picture behind the window.
- **Measure**: glass live, without focus, moved, hidden and shown again; corner 18; gap clear;
  share of the panel's pixels more than 24 of 255 off the mock. The limit of 6 for the colour of the
  glass, used on Windows, was not applied: the Mac's glass is the system's own and would fail it.
- **Real**: macOS 15.8 and 26.7 on GitHub's runners, release build of Tauri, Electron 45.8.2, the
  system's own glass. **Fake**: the panel's data.
- **Pushed** with the owner's word ("可以可以"): one panel and the test programs, to a temporary
  branch, deleted afterwards.

## Verdict: supports, for Electron

Same on both systems. Numbers: [evidence](../../evidence/2026-12-25-dw-030-mac.txt),
[picture](../../evidence/2026-12-25-dw-030-mac.png).

| | Tauri 2.13.1 | Electron 45.8.2 |
| --- | --- | --- |
| Glass live, without focus, moved, hidden and shown | yes | yes |
| Corner (want 18), gap | 18.25, clear | 18.25, clear |
| Panel off the mock, as it is (limit 1 %) | **5.0 %** | **0.00 %** |
| Colour of the glass against the mock, 0 to 255 | text in the way | 8 on average, 21 at most |

The engines alone, on the same Mac: Playwright's WebKit against its Chromium, the panel on a plain
ground. **The Tauri app itself was never run with corrections.**

| | as it is | letter spacing | and one offset per text style | and one offset per text |
| --- | --- | --- | --- | --- |
| ordinary screen, 1x | 6.1 to 6.2 % | 5.4 % | **1.8 %** | 1.7 % |
| sharp screen, 2x | 4.8 % | 3.7 % | **0.9 %** | 0.8 % |

- The cause is text. In both, WebKit sets Chinese letters of normal weight about 0.26 px narrower each,
  and a long title shows one letter more before the dots. In Playwright's page 13 of 20 lines sit 1 px
  lower. In the Tauri window the lines are level with the mock and the circles and icons sit 1 px
  higher, about 0.8 of its 5.0 points; so the two start from different figures (5.0 and 6.2 %).
- Corrected, WebKit meets the limit on a sharp screen, which most Macs have built in, and misses it
  on an ordinary one. With both required the answer is **Electron**. It is not a wide miss.
- The corrections were fitted to the very panel they were measured on, so the figures flatter
  Tauri. They differ between 1x and 2x.
- Electron's 0.00 % is expected, because its engine also drew the mock. That is the point: one
  engine draws the mocks, the Windows app and the Mac app.
- The mock's own glass has more colour than the system's in both. No correction was tried; only
  the material "popover" was (Q-15).

## What went wrong on the way

- The runners have "reduce transparency" switched on, so the first run showed solid grey. The
  second switched it off and read it back.
- No macOS 26 runner was free for the first run.
- In the second run Electron's pictures after "moved" and "shown again" came too early or too
  late. The third took them one step at a time.
- The Windows build of WebKit had passed the check of the layout (1 px), but on this panel it was
  already 5.92 % of pixels off at 2x. That was a warning, and the first choice of Tauri passed over it.

## Not checked

- A real Mac, a real sharp screen (2x was a page rendered at 2x, not the app), Intel Macs.
- Motion, clicks through the clear parts, the menu bar icon, full screen spaces.
- Other screens of the mocks, dark colours, other materials, how strongly the system blurs.
- The Tauri app with corrections; more than one panel.
- Memory was read but not compared: on macOS 15 Tauri's sum includes helpers of another window.

Code: `prototype/dw-030/macpush/`, ignored by Git.
