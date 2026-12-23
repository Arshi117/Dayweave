---
type: progress
status: done
date: 2026-12-22
task: DW-025
scope: Delete the old wallpaper calendar that the app no longer loads
topics: [refactor, cleanup]
---

# DW-025 · Delete the old wallpaper calendar (ADR 0006 step 1)

Branch: `dw-025-remove-wallpaper-calendar`, on top of DW-024 · local, not pushed

## Request

Owner, 2026-12-22: "先提交文档，再开始清理". The work is step 1 of
[ADR 0006](../architecture/0006-refactor-by-guarantees.md) (A-07).

## Changes

- Deleted every file the ADR lists: ten source files and their two test files.
- Deleted `DesktopState` and `desktopControls` from `types.ts`, the README
  paragraph and the `.prettierignore` line.
- `styles.css`: deleted the rules for 32 class names that no remaining code
  uses. The ADR's text search had found 24; the 8 `resize-*` corner and side
  names make up the rest. Shared rules stay.
- Also deleted, because only the old calendar used them: `src/main/assets.d.ts`,
  `BACKDROP_KEY` and `readBackdrop` in `appearance.ts`, and the
  `dayweave:prepare-view` listener in `WeekCalendar.tsx`.
- No saved data is touched. Old browser-storage values such as
  `dayweave.background-opacity` stay where they are, unread.

## Evidence

[Check output](../evidence/2026-12-22-dw-025-cleanup-checks.txt): all six steps
of `npm run check` pass (124 tests), the calendar, imports and CSP window
checks pass, and the screens' styles are the same before and after. The first
CSP run passed but did not exit by itself; the second one did.

Not run: `verify-bottom-dock` and `verify-dock-visibility` (docking code is
unchanged; the second already fails on this machine, see DW-014), and the Mac
checks (no Mac here).

## Left for later

- The `readOnly` property of `WeekCalendar` is never set now. It sits inside
  the drag code, so it goes when the interface is rebuilt (step 4).

## Next steps

Step 2 of ADR 0006: test the refresh rule against today's code first, then move
it into one function.
