---
type: experiment
status: supports
date: 2026-12-29
task: DW-039
scope: Does a file dragged from another program reach the page, while the clear parts of the window let it through
topics: [import, windows, drag]
---

# Files dropped on the app's window

Serves P-10 in [settings, date and icon](../../product/2026-12-27-settings-date-and-icon.md) (row 14 of
[the list](../../plans/DW-037-app-changes.md)).

## Contract (written before the code)

- **Question**: does a file dragged from another program reach the page over a sheet, while the clear parts of the one large
  window let it through to what is behind?
- **If yes** → Tauri's own handler is switched off (`disable_drag_drop_handler`) and the page takes the file. **If no** →
  Tauri's handler with places from Rust is tried once.
- **Control**: the window with Tauri's handler, as it was: the page must get nothing.
- **Success means**: 10 of 10 rounds with one file, two files arrive as two, a file let go over a clear part goes to the window
  behind and not to the page.
- **Stop when**: these rounds are done, or 3 minutes.
- **Real**: the app's kind of window and its `pointer.rs`, Windows' drag and drop with its own data object, build 26300.10251.
  **Fake**: the page, the window the files come from (in place of Explorer), the mouse (scripted).

## Verdict: supports

| Rounds | Files | Let go over | The page | The window behind |
| --- | --- | --- | --- | --- |
| 10 | 1 | a sheet; every second one after going out and in again | read the file's text, 10 of 10 | saw it pass, got nothing |
| 2 | 2 | a sheet | read both, 2 of 2 | got nothing |
| 2 | 1 and 2 | a clear part | got nothing | got them, 2 of 2 |
| Control | | a sheet, with Tauri's handler | got nothing | |

An earlier run missed 1 of 10, with somebody at the mouse. The run above also counted real movements of the mouse: none.

## Not checked

- A drag from Explorer itself, from a browser's list of downloads or from a mail program.
