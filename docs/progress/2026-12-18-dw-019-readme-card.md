# DW-019 README matches the card

Date: 2026-12-18 · Branch: `refactor/notes-engineering` · Status: done
locally, not pushed

## Request

Owner, 2026-12-18: "改 README", answering open question Q-03 of
`docs/product/2026-12-17-product-v1.md`.

## Changes

`README.md` no longer describes the retired strip. Each fact was checked
against the code before it was written:

- Intro: the card and the calendar drawer, worded after promise P-01.
- Removed: the full-width pull area, the thin progress line on the top edge,
  the task/calendar divider hint, "marked corner" resize grips, the task list
  "above the weekly timetable".
- First-use hints now list the four that exist (`FirstUseHint.tsx`): move,
  flip, drag a task into the calendar, restore a completed task.
- Card width 180–600 px (`focus-window-layout.ts`); calendar resize from the
  side, top or bottom edge, or corner (`CalendarPanel.tsx`).
- Prose says "card" where it meant the window; `npm run check` and the
  task-ID command are described as they are now; Main files list the DW-017
  modules.

## Evidence

`npm run check`: docs check passed, Prettier clean, ESLint clean, typecheck
clean, 123/123 tests, build ok. Documentation only; no UI verifier needed.

## Not run

`marketing/` website copy was not reviewed in this task.
