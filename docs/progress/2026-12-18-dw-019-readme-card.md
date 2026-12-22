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

## Second pass

Owner, 2026-12-18, again: "改 README". Five more passages still described
the expanded strip: the header (now on the back of the card), Graphite as a
"dark compact capsule", "inline remaining time" (the back shows only the time
range), the header sync icon (now 同步状态 in 更多), and the "expanded"
task picker and action row. All rewritten after checking
`FocusSummary.tsx` and `FocusBar.tsx`.

Erratum in the approved product doc: the S-02 "empty" row said the back
shows 暂时空闲; the code shows 当前没有安排 with a hint to connect a
calendar. Corrected as a factual fix; no decision changed.

## Evidence

`npm run check`: docs check passed, Prettier clean, ESLint clean, typecheck
clean, 123/123 tests, build ok. Documentation only; no UI verifier needed.

## Not run

`marketing/` website copy was not reviewed in this task.
