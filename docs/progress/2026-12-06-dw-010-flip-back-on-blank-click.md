# DW-010 Flip back on a blank click

Date: 2026-12-06 · Branch: `claude/nifty-bose-8f0bdc` · Status: done locally,
not pushed

## Goal

Owner feedback on S1 (DW-004): once the card is flipped, a click on blank
space must flip it back. Before, only the X button, Escape, the title on the
back and outside desktop clicks did.

## Changes

- `src/shared/card-flip.ts` (new, pure): `isBlankPress(chain, selectionEmpty)`
  is false when any element between the click target and the back face is a
  control (button, link, input, label, summary/details, form, dialog), has an
  interactive role, is editable, or belongs to the 更多 popover, a first-use
  hint, the error line or a resize edge; also false while text is selected.
- `FocusBar.tsx`: the back face records each press (position, whether 更多
  was open) and on click flips back when the press was blank and moved less
  than 4 px. Skipped in connections (a form) and in the Mac menu-bar popup,
  where there is no card face. The press that closes the 更多 popover does not
  also flip. The title-only flip handler on the back was folded into this.
- `tests/card-flip.test.mjs` (2 tests). `verify-calendar-drawer.cjs` checks:
  closing 更多 keeps the back face; a blank click on the header label or body
  flips back.
- Sketch caption, plan S1 note, README and CHANGELOG updated.

No IPC, storage or dependency change.

## Evidence

`docs/evidence/2026-12-06-dw-010-check.txt`.

## Not covered

- Not tried with a real mouse; the verifier uses synthetic events.
- The Figma file was not updated (the sketch HTML was).
