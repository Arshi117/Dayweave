# DW-009 S6 Logo and website

Date: 2026-12-06 · Branch: `claude/nifty-bose-8f0bdc` · Plan:
`docs/plans/DW-003-design-revision.md` (slice S6) · Status: done locally,
not pushed, website not published

## Goal

F12 and decision D4: replace the old icon with logo B (the letter D holding a
time block) everywhere it appears, and bring the website trial in line with
the S1–S5 interface.

## Changes

- `scripts/create-icon.ps1`: draws logo B from the 64-unit sketch grid (ink
  tile, paper D, amber block). ICO frames 16–256 px; `build/icon.png` is now
  512 px, the minimum electron-builder wants for macOS. Sizes of 48 px and up
  keep a 2-unit margin; smaller ones fill the tile.
- `build/icon.ico`, `build/icon.png`: regenerated.
- `src/shared/logo-mark.ts` (new, pure): `logoPixels(size, template)`
  rasterises the same geometry 4x4 supersampled; `toBgra` converts to the
  premultiplied BGRA that `nativeImage.createFromBitmap` takes.
  `tests/logo-mark.test.mjs` covers colours, the transparent corner, the
  template hole and the conversion.
- `src/main/index.ts`: the tray uses the colour mark (32 px) on Windows and a
  template D with the block cut out (36 px at 2x) on macOS, replacing the
  hand-drawn bar and "M" shapes.
- Website (`marketing/`):
  - `demo/demo-bridge.js`: guide items open details by clicking the card
    (the pull handle is gone) and open the 更多 menu for appearance, waiting
    for the flip to render. The completion hint is pre-dismissed.
  - `site/index.html`, `site/app.js`: guide copy for the flip card, the task
    tray, 更多, the single connections list and lit resize edges; the Mac
    menu-bar mark is the D; the Mac guide no longer mentions a countdown.
  - `README.md`: matches the above.
- `.claude/launch.json` (local, untracked): a `website` preview entry.
- README, CHANGELOG and plan status updated.

No IPC, storage, CSP or dependency change.

## Evidence

- `docs/evidence/2026-12-06-dw-009-check.txt`.
- `docs/evidence/dw-009-after/01-icon-sizes.png`: ICO frames 16/24/32
  (actual and 3x), 48 and 256 on light and dark backgrounds.
- `02-site-appearance-step.jpg`: the trial after choosing 切换外观, with the
  更多 menu and swatches open.
- `03-site-mac-menubar-mark.jpg`: the Mac trial menu bar with the D mark.

## Not covered

- The tray icon was not looked at on a real Windows taskbar or Mac menu bar;
  only its pixels are tested. On a dark Windows taskbar the dark tile is low
  contrast; the paper D carries the mark.
- Packaged installers were not built, so the installer and Explorer icon were
  not seen.
- The website was walked through locally only; it is not published
  (`gh-pages` push needs approval). Docking and resize guide steps were not
  re-tested by hand.
- `verify-bottom-dock.cjs` still stops at its pre-existing outside-click step.
