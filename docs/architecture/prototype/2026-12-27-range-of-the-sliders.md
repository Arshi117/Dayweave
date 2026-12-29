---
type: experiment
status: supports
date: 2026-12-27
task: DW-037
scope: How clear and how deep in colour may the user set the glass, with every text readable and Windows drawing it
topics: [glass, contrast, colour, settings]
---

# Range of the two sliders

Serves P-14 (proposed in DW-037: 透明度 and 颜色浓淡 are the user's choice, within limits). Asked for by the owner:
"我们用spike去测拖动的范围，确定可以做到什么样的范围". Goes on from [clearer glass](2026-12-27-clearer-glass.md).

## Contract (written before the code)

- **Question**: how clear and how deep may the user set the glass, so that every text stays readable over any desktop and
  Windows draws what the mocks show?
- **If the ends of the first draft hold** (cover 78 %, saturation 2.5) → keep them. **If text that follows the slider
  reaches further** → move the end of 透明度. **If Windows stops earlier** → end 颜色浓淡 there, or draw it another way.
- **Hypothesis**: following text reaches about 70 %; Windows stops at 2 or not at all.
- **Control**: today's cover (86 %, dark 84 %), saturation 1.6 and text colours.
- **Measure**: contrast of each kind of text and mark over black (light look) or white (dark look), text 4.5, marks 3
  (H-06); pixels of Windows' own compositor on known colours against the browser's formula; colour over five stock photos.
- **Success means**: an end for each slider that passes in both looks, with Windows within 3 of 255 per channel.
- **Failure means**: no such end above today's values.
- **Stop when**: one grid, one run of the compositor with at most one other effect, or 90 minutes.
- **Real**: the colours of the mocks, Windows' compositor, stock photos of Windows. **Fake**: the plan shown.
  **Skipped**: a window on the owner's screen, HDR, the Mac.

## Verdict: supports

| Slider | 0 % | 50 %, the start | 100 % |
| --- | --- | --- | --- |
| 透明度 (cover) | 100 % | today: 86 %, dark 84 % | **64 %, dark 74 %** |
| 颜色浓淡 (saturation) | 0, only light and dark come through | today: 1.6 | **3.0** |

**透明度.** Fixed text colours end at 82 % and 84 % once a mark on a row under the pointer counts too. When second text,
late text and marks go towards black (white in the dark look) with the slider, it reaches further. The ends are where
second text is still told from main text: 1.33 apart in light, 1.24 in dark. The way there is a straight line from 50 to
100 %: `--m` 36 %, `--w` 36 %, marks 36 % to black; dark 32, 34, 42 % to white, and the tint of a past event from 24 to 20 %.
Lowest on that line: text 4.61, marks 3.00.

**颜色浓淡.** Windows' saturation effect takes at most 2.0: at 2.5 it answers "Property value out of bounds". Microsoft
documents only 0 to 1; up to 2.0 it was right to 1 of 255. **A colour matrix in its place was exact up to 4**, off by 0.
The end at 3.0 is a choice of looks: more adds little over a colourful desktop (22.6 to 24.0 from 3 to 4) and cuts colours
on a calm one (2 % of the picture at 3, 34 % at 4).

So the app needs the colour matrix, after the blur as in the browser. It now saturates before the blur.

## How it was measured

- Sums against pixels of a headless browser at three places: within 1 of 255.
- On the drawn settings, all three pages, at 0, 50, 76 and 100 %, both looks, over the worst background: the lowest text is 4.97.
- The compositor: 3 effect chains, 8 saturations, 5 colours, captured from a visual. No window was opened.

## Not checked

- The glass of a real app window over a real desktop: that takes the owner's screen. The compositor was fed plain colours,
  not the picture behind a window.
- The week at the ends, other than by sums. HDR, high contrast.
