---
type: experiment
status: supports
date: 2026-12-24
task: DW-030
scope: Can an Electron window carry a glass layer of our own with the mocks' corners, gap and motion
topics: [glass, window, electron, composition]
---

# A glass layer of our own under the page

Serves A-15 in [ADR 0008](../0008-the-design-decides-the-technology.md).

## Contract (written before the code)

- **Question**: can an Electron window on Windows 11 carry a glass layer of our own, in the
  same window and under the page, with the mocks' 18 px corners, a clear gap between two
  pieces, and the panel's motion?
- **If yes** → keep Electron and add that layer. **If no** → leave Electron on Windows for
  a native window that holds the web page and the glass in one tree (WebView2).
- **Hypothesis**: yes. Windows allows two layers per window, one over and one under its
  children (Microsoft, `CreateTargetForHwnd`), and lets a program blur what is behind its
  window (`DWMWA_USE_HOSTBACKDROPBRUSH`). DW-028 tried only ways to cut Windows' own glass.
- **Control**: the test picture with no window on it; the same window without the layer.
- **Measure**: pixels of the screen, over hard stripes of another program that change
  colour, at 150 %: (a) the colour comes through and the stripes do not, by DW-028's
  numbers, in focus, out of focus, moved, resized, hidden and shown; (b) the radius of the
  corner; (c) the stripes in the gap; (d) during the 200 ms opening, how far the glass is
  from the page's own edge.
- **Success means**: (a) glass in every state; (b) 27 screen pixels (18 px), give or take
  1; (c) the gap is as sharp as the bare picture; (d) never more than one frame (17 ms) of
  the motion apart.
- **Failure means**: any of these is missed and one more try at it does not mend it.
- **Stop when**: the four are measured, or two hours.
- **Real**: Electron 38.8.6, its window, Windows' composition: that is the question.
- **Fake**: the page and the picture behind it: any content shows it.
- **Skipped**: the app's screens, the mouse, Mac: they do not change how it is drawn.

## Verdict: supports

All four pass, (d) after its one mending. Numbers:
[evidence](../../evidence/2026-12-24-dw-030-glass-layer.txt),
[picture](../../evidence/2026-12-24-dw-030-glass-layer.png).

| | Limit | Measured | |
| --- | --- | --- | --- |
| (a) Glass in six states | glass in all | glass in all, in the last run; see the first run below | pass |
| (b) Corner | 27 px, give or take 1 | 26.75 px | pass |
| (c) Gap | as the bare picture | the same colour to the digit | pass |
| (d) Glass and page apart in the motion | at most 17 ms | 20 ms when started together; at most 13, 13, 13 and 17 ms in four runs with the glass 5 or 8 ms earlier | pass, narrowly |

- **How**: `CreateDesktopWindowTarget` under the page of a `transparent: true` window; in it a
  sprite per piece with a blurred and saturated `CreateHostBackdropBrush`, cut by a rounded
  rectangle. About 100 lines of C++, called through koffi from the main process.
- **Blur and saturation are ours to set**, so the mocks' own values (30 px, 1.6) were used.
  Windows' acrylic has fixed ones.
- **The focus does not matter**: nothing like the `WM_NCACTIVATE` trick of DW-028 is needed.
- **Half opacity and 90 % size** work; at half opacity the stripes show through, as they do
  with `backdrop-filter` in a browser.
- **Clicks**: a transparent window takes the clicks in its clear parts too. Electron's
  `setIgnoreMouseEvents` hands them all to the window behind, and the glass stays.

## Watch

- In the first run the glass kept an old picture for some seconds, until the focus moved. It
  did not come back in three more runs, nor in 12 new windows. DW-028 saw the same with
  Windows' glass. The cause is not known.
- The motion was measured on one screen at 165 Hz. The 5 to 8 ms may differ elsewhere.

## Mistakes made on the way

The first motion runs started the glass from a busy loop and read its edge behind a mark of
the page, which gave up to 40 ms. Those runs were thrown away. The corner was first compared
with a picture of the other colour.

## Not checked

WebView2 and WinUI, since the answer was yes; a real mouse; dragging; resizing by hand; other
scales, 60 Hz, a second screen, another graphics card; transparency off, battery saver;
memory and battery; Windows 10; newer Electron; the app's real screens; Mac.
The motion ran at even speed: the mocks' own curves, the fade and the closing were not measured.
