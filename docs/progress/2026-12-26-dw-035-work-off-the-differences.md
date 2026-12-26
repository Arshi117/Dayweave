---
type: progress
status: in progress
date: 2026-12-26
task: DW-035
scope: The differences between the app's page and the final mocks, taken out one cause at a time
topics: [design, renderer, verification]
---

# DW-035 · Make the app match the mocks (ADR 0008 step 5)

Branch: `dw-035-work-off-the-differences`, on top of DW-034 · local, not pushed

## Request

Owner, 2026-12-26: "验收，开始第 5 步" of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md): work off the
list from step 2 and take out the two extras of Q-14. Done when `verify-design` passes and the owner has compared app and
mocks. Not part of it: the installer and the end of Electron (step 6).

## Result

322 differences became 30. No picture differs for a reason that lies in the app alone: the 30 are eight places where the
mocks disagree with themselves. They wait for the owner, so `verify:design` still fails.
[The list and the other checks](../evidence/2026-12-26-dw-035-design-differences.txt).

## Questions for the owner

The recommendation is the same for all eight: keep what the app does. Accepted ones go to
`scripts/design/approved.json` with the owner's words.

| ID | The mocks say | and also | The app |
| --- | --- | --- | --- |
| C-01 | Taskbar text `#22272d` / `#e6e9ec` (S-01.01 to .19) | `#1b1f24` / `#f3f5f8` (S-01.33, .34) | The second |
| C-02 | The ring of the icon is drawn 1.3 thick | The table beside it says 1.4 | 1.4 |
| C-03 | The small clock before an event shows its time (panel, week) | In the look at an import it always shows 9:00 (S-04.10, .25) | The event's time |
| C-04 | A popup stands beside its event | S-03.20: beside 11:00, the event is at 14:00 | Beside the event |
| C-05 | A form shows a dashed place in the week (S-03.25, .29) | S-03.23 has none, and the form stands elsewhere | Always the place, the form beside it |
| C-06 | The pointer over an own event is a grabbing hand (working part) | The usual hand (S-03.01) | The grabbing hand |
| C-07 | Of several events at once the latest begun is on top (working part) | S-02.16 has another order | The latest on top |
| C-08 | Own events have a place, 图书馆 (S-02.02, .03, .16) | The form has no field for one | No place |

## Done

- **Panel:** the to-dos scroll from 222 px on, all lists on a low screen; the rule is `listsThatScroll`. Overdue to-dos
  begin with the latest, and those of one day keep the order of their list, as in S-02.06 and S-02.18. Before, the oldest
  was on top and a day was sorted by name; this also decides which one is shown big.
- **Taskbar text:** its button and its window are as wide as the words. Before, the empty rest took presses meant for the
  taskbar.
- **Week:** a grip while an end is pulled, a dashed block for what was not saved, a place for a form whose times are the
  wrong way round, popups that go back to where they came from.
- **日历设置:** sources stand in the order they were added in. Nothing recorded that, so the page keeps the ids under
  `dayweave.sources.order.v1`; sources that were there before begin in the old order. More than five sources or calendars
  are folded, except a source that needs something. At most ten sources, accounts included. Without a network one note
  with one button says it for all.
- **核对课表:** the two extras are gone (Q-14). A row that is emptied does not count, as before. A lesson whose time was not
  read is marked in its field, no longer by a sentence as well. The look at the term counts weeks and lessons.
- **Fault:** a dragged to-do hung 48 px beside the pointer, since the sheet it was drawn in moves by `will-change`. It is
  drawn outside of it now; the working part of `verify:design` failed before and holds it.
- **`verify:design` itself:** the pointer rests in the corner of the window (it lay on a row in S-04.P3), and the opening
  of the week no longer counts as set off by the first press (seen once).

## Not checked

- The real screen: `check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `text` take the screen. `text` matters most:
  the window of the text now follows the width of its words.
- Rust tests: nothing in `src-tauri/` changed.
- The Electron checks that show windows; the owner no longer uses that app. One expected text in
  `verify-calendar-imports.cjs` was adjusted without running it.
- The next engine (Edge Beta), due before a release. The Mac: no version for now.
