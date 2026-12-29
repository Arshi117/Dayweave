# DW-042 · Small problems of the 0.4.0 trial

The owner, 2026-12-29: 0.4.0 stays in the owner's own trial and is not published. Every small problem goes into this list, and they are
fixed together later. This is the one list; its first three lines come from DW-041, with their numbers.

Nothing here is decided or built. Fixing starts only when the owner says so; a change to a screen needs the owner's choice first
(the final mocks are in [DW-027-mocks](DW-027-mocks/), compared by `npm run verify:design`).

A new line gets the next number; numbers are never used again. State: `open`, `chosen` (the owner picked how), `done` (with the
task that did it), `moved` (to a task of its own), `dropped` (with the reason). No private names, addresses, contents of calendars or
pictures of real ones in here.

| # | Found | The owner's words, or what was seen | What the app does today | State |
| --- | --- | --- | --- | --- |
| 1 | 2026-12-29 | 「缺少手动同步」 in 设置 › 日历 | Sources are read by themselves. 重试 is offered only after something failed, although `refresh` and `allAgain` in `src/renderer/src/ui/Sources.tsx` could do it at any time. P-06 of [product v2](../product/2026-12-23-product-v2.md) speaks of 重试 only | open |
| 2 | 2026-12-29 | The calendars and lists under an account 「都收不起来」 | Up to 5 always show. With more, 4 show and 还有 N 个 unfolds the rest, with no way back (`MANY`, `folded`, `unfolded` in `Sources.tsx`) | open |
| 3 | 2026-12-29 | `check_shell text`: once in 5 presses on the taskbar the text came back after 570 ms, the limit is 500 | `src-tauri/src/shell/win/taskbar.rs` looks again after 30, 100, 300 and 900 ms (`AGAIN_MS`), so a taskbar that rises after 300 ms covers the text until 900. The same in 0.3.0. The owner accepted it for 0.4.0 | open |

## To decide before fixing

- 1: one control for all sources or one for each, and what it shows while it reads.
- 2: how it looks folded, and whether the choice is kept.
- Whether 0.4.0 is published first: the version with these fixes can be tried as an update from GitHub only if 0.4.0 or a later
  version was published before it. Until then 检查更新 finds no version; that is expected and no line of this list.

## Done when

The owner says that the trial is over, and every line is `done`, `dropped` or `moved`.
