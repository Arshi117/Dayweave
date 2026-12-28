---
type: architecture
status: accepted
date: 2026-12-24
task: DW-029
scope: Which windows the new design is made of, who decides what is on screen, and how the taskbar is read
topics: [windows, screen-state, glass, taskbar, tray]
---

> DW-038 (2026-12-27): the Electron code this describes is deleted; see the [record](../progress/2026-12-27-dw-038-windows-installer.md).

# 0007 Windows of the new design

Status: Accepted in part, 2026-12-25 (DW-030). The owner approved A-11, A-12 and A-14 ("全部批准"),
as changed by [ADR 0008](0008-the-design-decides-the-technology.md): the panel no longer goes away at once
(A-17), places are inside the window (A-16), and the taskbar is not looked at on a timer (A-20).
A-10 is superseded by A-16, A-13 by A-15. Built in Electron on a local branch before that, at the
owner's word ("按建议开始改", 2026-12-24, DW-029).

ADR 0006 left `focus-window.ts` alone and said that a design needing other window
behaviour needs its own decision. Product v2 (P-05, P-10, P-14) needs it: a panel by the
clock, a second sheet beside it with a transparent gap, and text in the taskbar. Builds on
ADR 0001 to 0006. IDs continue ADR 0006.

## Facts

- One window cannot show two pieces of glass with a gap, its corners are Windows' own, and
  it cannot fade ([real glass](prototype/2026-12-24-real-glass.md), 2026-12-24).
- A page can own two glass windows: a window it opens itself shares its memory, is styled
  by the same style sheet, and its clicks reach the page (tried 2026-12-24,
  `prototype/dw-029/portal.cjs`, Electron 38.8.6).
- Reading the taskbar takes 27 to 48 ms, so not in the main process
  ([taskbar text](prototype/2026-12-24-taskbar-text.md)).

## Trust boundaries

- T1: tokens, feed addresses and calendar files stay in the main process (ADR 0001, 0002).
- T2: only the panel's page may talk to the main process. The windows it opens may not.
- T3: from other programs Dayweave reads where things are, never what they say. The names of
  taskbar buttons hold window titles.

## Decisions

### A-10 · One page, up to three windows

The panel's page owns everything shown. It opens the side sheet (周历 or 日历设置) and the
taskbar text as windows of its own and draws into them.

- Guarantee: what the panel, the sheet and the text say can never disagree. From T2.
- Why: one state, one clock, one copy of the data; dragging a task from the panel to the
  week needs no messages between windows.
- Rejected: a page per window, kept in step by messages (three copies of the state, and two
  more pages that can reach the main process); one large transparent window (no glass).
- Revisit when: Electron stops sharing memory between a page and the windows it opens.
- Consequences: if that page crashes, all three windows go together and come back together.

### A-11 · One value says what is on screen

`src/shared/screen.ts` holds one value and one pure function, (screen, action) → screen. The
page sends the outcome to the main process, which shows, hides and places windows to match
and decides nothing.

- Guarantee: always exactly one screen, never a mix (A-09). An opening is never lost (F-2).
- Why: the value changes at once; nothing waits for an animation.
- Rejected: main and page each holding a part (today's cause of F-2).
- Revisit when: a second page needs to be on screen by itself.
- Consequences: the panel goes away at once instead of shrinking for 150 ms. Glass cannot
  fade or scale, so the mock's movement into the icon is not possible with it.

### A-12 · The window shell only carries out a computed place

`src/shared/panel-place.ts` computes both rectangles from the screen, the sizes and the place
the user moved the panel to. Supersedes the docking and strip parts of ADR 0004 A-04.

- Guarantee: no window is ever off the screen or over the other one.
- Rejected: keeping docking and the strip (P-05 removes both).
- Revisit when: a place on some screen turns out wrong that the function cannot express.
- Consequences: the last position of today's strip is not used. The week's own size is.

### A-13 · Glass on Windows 11, solid elsewhere

Acrylic from build 22621, held active by telling the window it is active whenever it loses
the focus. The page covers it as much as the mocks do (86 % in light, 84 % in dark), and
Windows' dark outline is taken off after every showing and change of size; the page draws
the light one. Otherwise, or when transparency is off or high contrast on, the solid version.

- Guarantee: every function and layout is the same without glass (H-07).
- Rejected: solid only (the owner chose glass); a picture of the desktop (needs screen
  reading, breaks T3).
- Revisit when: a Windows update shows the panel grey while another program has the focus.
- Consequences: Windows' small corners instead of the 18 px of the mocks.

### A-14 · A separate process reads the taskbar

A small utility process asks Windows for the class name and rectangle of the taskbar's parts
about three times a second, only while the text is on. The main process places the text.

- Guarantee: the text never covers an icon; without an answer there is no text, and the icon
  stays. From T3: names are never asked for.
- Rejected: reading in the main process (up to 48 ms of waiting each time); a fixed place
  (covers icons).
- Revisit when: a Windows update changes the class names and the text is gone.
- Consequences: one more small process while the text is on. A new taskbar button can be
  under the text for up to about a third of a second.

## Invariants

| # | Always true | Held by |
| --- | --- | --- |
| 1 | Exactly one screen: closed, or open with one page and at most one sheet with at most one thing open on it | the type in `screen.ts`; `tests/screen.test.mjs` |
| 2 | An opening after a closing wins, however soon it comes (F-2) | `tests/screen.test.mjs` |
| 3 | The panel and the sheet are inside the work area and never overlap when both fit | `tests/panel-place.test.mjs` |
| 4 | The taskbar text overlaps no part of the taskbar, or is not shown | `tests/taskbar-text.test.mjs` |
| 5 | Only the panel's page reaches the main process; every argument is checked there | `ipc-routes.ts`; `tests/ipc-contract.test.mjs` |
| 6 | A window can be opened only by name, from a list of two, and only empty | `tests/child-windows.test.mjs` |
| 7 | Names of taskbar parts are never read | `tests/taskbar-text.test.mjs` checks the reader's source |

## Deleted, not ported

| Part | Why |
| --- | --- |
| `focus-window.ts`, docking, the strip and its drag, pointer polling, resize gestures | P-05: no strip |
| `taskbar-visibility.ts`, `dock-visibility.ts`, `pointer-state.ts`, `focus-window-layout.ts`, `focus-window-settings.ts`, `window-settings.ts`, `card-flip.ts`, `focus-menu.ts`, `focus-labels.ts`, `logo-mark.ts` | Served only the strip, the flip, the old tray and its menu |
| Tray menu entries and 始终置顶 | P-05: 退出 only |
| `FocusBar`, `FocusCard`, `FocusSummary`, `FocusTasks`, `TaskTray`, `TaskGroups`, `MoreMenu`, `SyncStatus`, `ResizeGrip`, `FirstUseHint`, `CalendarPanel`, `WeekCalendar`, `EventDialog`, `ImportConnections`, `DockPreview`, `appearance.ts` and their style sheets | Replaced by the screens of product v2 |
| Opening a Google event on its page | P-16 |
| Setting up a developer's own Google or Microsoft registration in the app (`configure` channels) | No screen of product v2 has it; the build brings the registration |
| Reading a source's raw text back (`source` channel) and the readable copy kept for it (`.source.json`, encrypted) | Nothing shows it any more. The cache and imported files stay. An existing copy is emptied when its source is removed |
| Copying the text of a PDF page in the check | The page itself stands beside the table |
| `calendar.ts`, `calendar-imports.ts`, `calendar-drop.ts`, `focus-tasks.ts` | Replaced by `now.ts`, `week.ts` and `own-events.ts` |
| `verify-calendar-drawer`, `verify-bottom-dock`, `verify-dock-visibility`, `capture-card-states` | They tested the strip and the drawer; `verify-windows` and `verify-taskbar-text` test what replaced them |

Kept: every source, its cache and its rules (`main/*`, ADR 0002, 0006 A-08), all storage keys,
the two shortcuts, one running copy, the log's event names for what still exists.

## New stored data

`dayweave.all-day.v1` (own all-day events), `dayweave.focus.extended.v1` (extra time per event,
filled once from the old session), `dayweave.words.v1` (显示文字), and the file `panel-window.v1.json` (place,
week size, look; the size is taken once from `focus-window.json`). Old
keys and files are left as they are.

## Not verified

- Anything on a Mac. The code follows product v2 (S-06); Q-13 stays open.
- The taskbar text with icons on the left, beside the weather button, on a second screen and
  at another scale than 150 %.
