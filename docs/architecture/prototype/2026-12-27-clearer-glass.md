---
type: experiment
status: inconclusive
date: 2026-12-27
task: DW-035
scope: Can the glass let a real desktop through as clearly as the mocks let theirs, with every text readable
topics: [glass, contrast, colour, mocks]
---

# Clearer glass

Serves P-14 and the values of the glass in the mocks; A-19 in
[ADR 0008](../0008-the-design-decides-the-technology.md) draws it. Asked for by the owner: the app follows the mocks'
values, and over a real wallpaper it looks milky, because the mocks were only ever seen on a bright made-up one.

## Contract (written before the code)

- **Question**: is there a recipe (cover, saturation, second text colours) that lets the owner's desktop through as
  clearly as the mocks let theirs, and keeps every text readable on any background, in both looks?
- **If yes** → propose these values for the mocks, the app and the check. **If no** → keep cover 86 % (dark 84 %) and
  saturation 1.6.
- **Hypothesis**: yes. Contrast hangs on lightness, so more saturation brings colour almost for free.
- **Control**: today's recipe on the same backgrounds.
- **Measure**: *through*: the mean distance of the glass from its own cover colour in the a/b plane of CIELAB; the
  yardstick is today's recipe on the mocks' wallpaper. *Readable*: contrast over black (light look) or white (dark look),
  text 4.5, marks 3 (H-06).
- **Success means**: on the owner's wallpaper, mean of four places, *through* at least 90 % of the yardstick in both
  looks, every readable value kept, and Windows' own glass within 3 of 255 per channel of the browser's.
- **Failure means**: no recipe has both, or Windows cannot draw it.
- **Stop when**: one grid of recipes and one mending, or 90 minutes.
- **Real**: the owner's wallpaper, the mocks' wallpaper, the app's page; the app's glass on the screen, only with the
  owner's word. **Fake**: the plan in the panel. **Skipped**: Mac, high contrast, the solid version, motion.

## Verdict: inconclusive

In the browser's engine a recipe has both. **Windows' own glass was not measured**: that takes the screen.

| Cover, saturation | *Through*, light | dark | Readable |
| --- | --- | --- | --- |
| today: 86 % / 84 %, 1.6 | 54 % | 51 % | yes |
| 78 %, 1.6 | 84 % | 68 % | yes, with the colours below |
| **78 %, 2.5** | **129 %** | **98 %** | **yes, with the colours below** |
| 75 %, 2.5 | 147 % | 110 % | dark: text on a past event 4.2 |
| 70 %, 2.5 | 177 % | 129 % | dark: text on a past event 3.6 |

78 % is the least cover the dark look bears: below it, text on a past event falls under 4.5.

| Colour | Light, now → then | Dark, now → then |
| --- | --- | --- |
| `--m`, second text | `#434b5a` → `#404856` | `#c3c8d2` → `#ced2da` |
| `--w`, late | `#a32115` → `#8b1c12` | `#ffab9e` → `#ffc3ba` |
| school | `#2a62d8` → `#2556be` | `#6ba6ff` → `#8ab9ff` |
| own | `#0a776c` → `#09685e` | `#4fd0bd`, kept |
| to-dos | `#7550cc` → `#6847b6` | `#b9a0ff` → `#c0aaff` |

- **The one mending**: the first sums left out a row under the pointer and the 30 % block of a drag. `--m` and `--w` are
  now solved for such a row. The block of a drag has to go from 30 to 24 % in the dark look (4.2 to 4.3 at 30 %).
- **Every text on the real page** was measured over the worst background, in both looks, with the week open and with
  日历设置 open: none under 4.5; the lowest is 4.56.
- **More saturation does nothing over grey**: over a black window the light panel only gets greyer (lightness 86 → 80).

## Not checked

- Windows' glass at saturation 2.5. Direct2D's saturation effect, which the app uses, may not go above 2 (unverified);
  the trial version uses a colour matrix after the blur instead, as the browser does. It is built, never opened.
- Other sheets than the week and 日历设置, and rows under the pointer other than by sums.
- Whether the owner likes it on their screen.
