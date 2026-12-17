# DW-011 Task tray without filters

Date: 2026-12-07 · Branch: `claude/nifty-bose-8f0bdc` · Status: done locally,
not pushed

## Goal

Owner feedback on the S4 tray: three filter chips plus a 更多 select are too
many labels for a slim tray and wrap onto two lines. Simplify.

## Changes

- `TaskTray.tsx`: filters removed. The tray lists every unfinished task,
  today first, then upcoming, undated and overdue (unchanged order); each row
  already shows its deadline, and overdue rows stay tinted. Completed tasks
  move to a 已完成 N fold at the bottom (closed by default); unchecking one
  restores it. Empty states: 暂无待办事项。 / 待办都完成了。
- `calendar-week.css`: fold styles; chip and select rules removed. Dead
  `task-filter-chip` / `task-more-filter` rules removed from `usability.css`.
- `FirstUseHint.tsx`: the completion hint points to the 已完成 fold.
- `verify-calendar-drawer.cjs`: no chips or select in the tray; completing a
  task shows 已完成 1, the fold reveals it, unchecking restores it.
- README and CHANGELOG updated.

No storage, IPC or dependency change (`dayweave.tasks.completed.v1` as before).

## Evidence

`docs/evidence/2026-12-07-dw-011-check.txt`.

## Not covered

- Real mouse drag from the tray, Mac.
