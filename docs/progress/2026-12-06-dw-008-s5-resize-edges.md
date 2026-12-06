# DW-008 S5 Resize edges without grips

Date: 2026-12-06 · Branch: `claude/nifty-bose-8f0bdc` · Plan:
`docs/plans/DW-003-design-revision.md` (slice S5) · Status: done locally,
not pushed

## Goal

F10: the card and calendar showed grip marks (a tint on hover, a short bar,
and corner chevrons visible at rest). Replace them with invisible edges plus a
cursor change and a brief edge light while dragging, as in the S0 sketch.

## Changes

- `ResizeGrip.tsx`: tracks an `is-active` state from pointerdown until
  pointerup, cancel or lost capture. `setPointerCapture` is guarded so a
  vanished pointer cannot throw before the state is set. Labels, keyboard
  steps (arrow keys, 20 px) and IPC calls are unchanged.
- `focus-resize.css`: hit areas unchanged (9 px sides, 19 px corners) but
  fully transparent, with no hover tint. A soft accent segment with a glow
  (half the edge length, 2 px) appears at 55 % on hover or keyboard focus and
  85 % while dragging. Corners light a small rounded L that follows the panel
  corner instead of a chevron. Reduced motion removes the fade.
- Removed dead rules in `focus-resize.css` for classes deleted in S4
  (`drawer-calendar-source`, `imported-task*`, summary/footer/eyebrow). The
  narrow-calendar container query now only hides the week number.
- `verify-calendar-drawer.cjs`: edges are transparent and unlit at rest with a
  resize cursor; a pointerdown lights the edge (opacity 0.85) and pointerup
  clears it. The "week is the largest region" step now waits for the window
  to finish widening (it failed once in three runs before).
- `capture-ui-preview.cjs`: `07e-calendar-edge-active` in three appearances
  (timeout 150 s).
- README and CHANGELOG updated.

No IPC, main-process, storage or dependency change. No new pure logic; the
behaviour is covered by the Electron verifier.

## Evidence

- `docs/evidence/2026-12-06-dw-008-check.txt`: `npm run check` 80/80,
  `verify-calendar-drawer` passing three runs in a row, imports 16/16, dock
  visibility, CSP.
- `docs/evidence/dw-008-after/`: the strip at rest (no marks) and the
  calendar while its corner is dragged, in three appearances.

## Not covered

- Manual resize with a real mouse on Windows (named in the plan's checks):
  hover light and cursor change were not observed by a person.
- `verify-bottom-dock.cjs` still stops at its pre-existing outside-click step.
- Mac checks.
