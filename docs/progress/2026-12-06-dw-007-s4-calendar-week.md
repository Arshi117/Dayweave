# DW-007 S4 Calendar drawer built around the week

Date: 2026-12-06 · Branch: `claude/nifty-bose-8f0bdc` · Plan:
`docs/plans/DW-013-design-revision.md` (slice S4, D3, owner comment "drop saves
at once") · Status: done locally, not pushed

## Goal

F8: the drawer opened on a two-line header, a source select, a task list
above the grid with a draggable divider, and a grid of lines; inspecting an
imported event opened a side panel. Put the week first.

## Changes

- Header (`CalendarPanel.tsx`): one row: month with the ISO week number (of
  the week's Monday, since weeks start on Sunday), previous/next, 今天 (muted
  when the current week is shown), then new event (+) and close. The
  date-range line and the 全部安排 / 导入 / 本机 select are removed; source
  visibility is the connections switch from DW-006 (D3).
- Task tray: new `TaskTray.tsx` replaces `ImportedTasks.tsx` and
  `CalendarTaskSplit.tsx` (removed, with `calendar-task-split.css`). A 184 px
  column beside the week that collapses to 44 px. Same status filters (全部 /
  今天 / 接下来, 更多: 未设日期 / 已过期 / 已完成) and completion checkboxes;
  the task source select is gone (D3). Rows are draggable; the schedule
  button stays as the keyboard path and still opens the editor.
- Drop saves at once: `dropTask` builds the block with the new pure
  `taskBlock()` and calls `onSave` with no dialog. The block flashes
  (`is-new`) and a hidden status announces 已保存为本机日程. Undo is by
  editing or deleting it. The task stays pending; nothing is sent to the source.
  The first-use hint `split` keeps its storage id but now explains the drop.
- Event details: the side panel became a popover (`role="dialog"`) placed
  beside the clicked event by the pure `popoverPosition()`: right if it fits,
  else left, else over; clamped inside the panel. Escape, an outside click and
  week change close it; focus moves to its close button.
- Grid: no column borders or hour lines; hours alternate in tone with a
  two-hour repeating gradient, today's column is tinted, the time-zone label
  is hidden. Drop preview reads 松开即保存.
- New `src/shared/calendar-drop.ts` (`dropSlot`, `taskBlock`, `isoWeek`,
  `popoverPosition`, `minuteLabel`) with `tests/calendar-drop.test.mjs`
  (5 tests). `WeekCalendar` uses `dropSlot`, passes the clicked element to
  `onEdit`, marks today's column, and highlights a new block.
- New `calendar-week.css`, loaded after the theme files.
- UI preview: two read-only sample classes, and `?calendarHeight=` for the
  short layout. `capture-ui-preview.cjs` adds popover, tray-closed and short
  shots for all three appearances (timeout 120 s).
- New `scripts/verify-calendar-drawer.cjs` (`npm run test:calendar-ui`).
- README, CHANGELOG, plan status updated.

Storage: no new key and no format change. A dropped block uses the existing
`dayweave.entries.v1` entry shape. `dayweave.calendar-task-ratio.v1` is no
longer read or written (left in place, not deleted).

## Evidence

- `docs/evidence/2026-12-06-dw-007-check.txt`: `npm run check` 80/80,
  `verify-calendar-drawer` 9 checks, `verify-calendar-imports` 16/16.
- `docs/evidence/dw-007-after/`: calendar at 620 px, popover, tray closed,
  short (480 px), in paper, graphite and silver.

## Problems found

- The alternating tone did not show: an older rule set `background-size:
  100% 72px`, so each tile held only the transparent hour. Fixed with
  `background-size: auto`; the verifier now asserts it.

## Not covered

- A real mouse drag from the tray (the verifier dispatches DragEvents with a
  DataTransfer); a manual drag in the dev app is recommended.
- `verify-bottom-dock.cjs` (pre-existing outside-click failure), Mac checks,
  screen reader.
- The popover is placed only when the clicked event is visible; for an event
  scrolled out of view it clamps to the panel edge.
