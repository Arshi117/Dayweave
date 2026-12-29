---
type: experiment
status: supports
date: 2026-12-29
task: DW-039
scope: Can a second press on 导入文件 close the file window that the first one opened
topics: [import, windows]
---

# A second press closes the file window

Serves P-10 in [settings, date and icon](../../product/2026-12-27-settings-date-and-icon.md) (row 15 of
[the list](../../plans/DW-037-app-changes.md)) and A-22 in
[ADR 0008](../0008-the-design-decides-the-technology.md).

## Contract (written before the code)

- **Question**: does the second press reach the page while the file window is open, and does the window go, (a) with
  `<input type=file>`, (b) with a window of our own from Rust (`IFileOpenDialog`)?
- **If (a)** → nothing changes. **If only (b)** → a window of our own, and Rust reads the file. **If neither** → only the
  window's own 取消 closes it.
- **Success means**: 5 of 5 rounds, gone within 1 s, the page takes presses afterwards, a chosen file arrives.
- **Real**: Windows' file window, the app's kind of window, build 26300.10251. **Fake**: the page, the mouse (scripted).

## Verdict: (a) refuted, (b) supports

| Way | The app's window meanwhile | Second press reaches the page | Window gone |
| --- | --- | --- | --- |
| (a) `<input type=file>` | switched off by the engine | 0 of 5 | never |
| (b), closed with `IFileDialog::Close` | on | 8 of 8 | 0 of 8: it answers well and the window stays |
| (b), closed by pressing its own 取消 (`WM_COMMAND`, `IDCANCEL`) | on | 7 of 7 | 7 of 7, after 20 to 72 ms |

A file chosen in (b) arrived with its text. For (b) to come in front of the app, which lies above all other windows, it needs an
owner that does too: a window of its own that is never shown. With the app's window as owner Windows would switch it off.

## Not checked

- The window can open over the button (it did the first time here); then only its own 取消 is in reach. Windows remembers where it was.
