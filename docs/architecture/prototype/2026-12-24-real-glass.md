---
type: experiment
status: supports
date: 2026-12-24
task: DW-028
scope: Can Electron show real glass behind the panel and the week on Windows 11, also while they are not in focus
topics: [glass, window, electron]
---

# Real glass behind the panel

Serves P-14 and Q-08 in [product v2](../../product/2026-12-23-product-v2.md).

## Contract (written before the code)

- **Question**: does a frameless, always-on-top Electron window on Windows 11 show live
  glass through everything the panel does, above all while another window has the focus?
- **If yes** → build glass, with the solid version as the fallback. **If no** → ship the
  solid version alone.
- **Hypothesis**: Electron's own setting blurs, but turns to one flat colour when the
  window loses the focus, as Microsoft describes for acrylic. The panel stays open while
  the user works elsewhere, so that alone would be a no unless it can be prevented.
- **Routes**: R1 `backgroundMaterial: 'acrylic'`. R2 the same, and the window is told to
  keep its active look (`WM_NCACTIVATE`) when it loses the focus. R3
  `SetWindowCompositionAttribute`, which Microsoft does not support.
- **Control**: the same window with a flat colour and no material; and the bare test
  picture with no window on it.
- **Measure**: pixels of the screen inside the window, over a picture of our own with
  hard stripes that changes colour. Glass = the colour behind comes through (it moves by
  at least 10 of 255 when the picture changes) and the stripes are blurred to under 20 %
  of their contrast. Taken in focus, out of focus, after a move, after a change of size
  and after hiding and showing, in light and dark.
- **Success means**: R1 or R2 is glass in every one of these states.
- **Failure means**: neither is. If only R3 is, the answer for the product is still
  solid, because a Windows update can remove it.
- **Stop when**: three routes are measured, or two hours.
- **Real**: Electron 38.8.6, Windows 11, the window's options: that is the question.
- **Fake**: the page and the picture behind: any content shows whether it is glass.
- **Skipped**: the app's screens and data; they do not change how the window is drawn.

## Verdict: supports, through R2

R2 stayed glass in every state the contract names, in light and dark. R1 did not:
0.03 seconds after the focus went to another program it turned to one flat grey and
stayed grey. Two things must be known before building; see "What it means".

| State (share of looks in which the glass showed the colour behind it) | R1 light | R2 light | R2 dark |
| --- | --- | --- | --- |
| In focus | 97 % | 100 % | 100 % |
| Focus gone to another program | 0 % | 100 % | 100 % |
| Moved | 0 % | 100 % | 100 % |
| Other size | 0 % | 100 % | 100 % |
| Hidden and shown | 0 % | 100 % | 100 % |
| Not in the contract: opened without the focus | 49 % | 100 % | 38 % |

30 to 46 looks each, with the picture in a program of its own that really had the focus.
Stripes behind the glass were never visible. The flat control did not move at all.

- While the focus leaves, R2 showed no grey in the 57 looks of the runs above. With both windows
  in one program there was one short step in brightness (47 of 255 in light, 3 in dark).
- R3 was glass too, but had square corners. It is not used: Microsoft does not support it.
- **Opened without the focus**, the glass sometimes stays on an old picture of what is
  behind it (R1, R2 and R3 alike, in some runs and not in others). Once the window
  had had the focus, R2 followed in at least 96 % of looks in every run. The cause was not found.

## What it means

- Build glass with `backgroundMaterial: 'acrylic'` and `WM_NCACTIVATE` sent to the
  app's own window, through koffi, which the app already ships. Give the panel the focus
  when it opens.
- **Corners**: Windows cuts the glass with its own small corner. Two ways to give it
  another shape (`setShape`, `SetWindowRgn`) changed nothing, so the 18 px corner of the
  mocks is not available with glass, nor is one window with two separate pieces of glass.
- **Fading**: at half opacity the stripes behind are sharp again. Do not fade a glass
  window in or out as a whole.

## Beyond the contract

Four more routes were tried while looking into the grey and the shape: answering the
message earlier (R4), changing it on its way in (R5, it failed), cutting the window (R6)
and drawing an unseen pixel to keep the glass fresh (R7, no clear gain). None is used.
The first runs asked Electron which window had the focus, and it was wrong; those rows
were thrown away and measured again with what Windows itself says.

## Not checked

Dragging with a real mouse; the window docked over the taskbar; transparency effects
switched off in Windows; battery saver; other scales than 150 %, a second screen, another
graphics card, Windows 10; the real screens of the app; Mac.
