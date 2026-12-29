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
| 4 | 2026-12-29 | Going back week by week, one, two, three: 「每往前切一周，都是需要时间去加载的，日程不能立马被看到」 | Built this way, and slow. Only three weeks from this week's Sunday are kept, and one other week, the one looked at (`windows` in `src-tauri/src/sources/kinds.rs`). So every earlier week is read when it is opened, and dropped again for the next one. For Google each step asks for the list of calendars and then for both spans of every chosen calendar (`work` in `google.rs`); a step made meanwhile waits until that is done. Links and files are only computed again from the text in memory (`set_range` in `link.rs`). S-03.04 of [product v2](../product/2026-12-23-product-v2.md) promises own events at once and 「the rest as it arrives」, no time limit | open |
| 5 | 2026-12-29 | Found while looking for the owner's own events, only counted, not read: the data folder of the app was made anew at 21:26, at the first start of 0.4.0. The owner does not remember what was there | One own event is there, as many as in the Electron app it was carried over from. What was added in 0.2.0 and 0.3.0 only is not there, if there was any, and no copy of that folder was found. An install over the old version keeps the data; Tauri's uninstaller deletes both data folders if its box is ticked (`docs/RELEASING.md`). The owner ticked it when removing 0.3.0 (their word, 2026-12-29), so the app did what it was told; it was not the install of 0.4.0 | open |
| 6 | 2026-12-30 | 已完成 in the panel: 「已完成是个多级菜单，不应该设计成多级菜单，应该在同个页面展开」 | As designed: pressing 已完成 puts a page of its own in the place of the list (`src/renderer/src/ui/Panel.tsx`), S-02.07 and S-02.11 of [product v2](../product/2026-12-23-product-v2.md), after the owner's note 8 in [DW-027](DW-027-interface-redesign.md). The owner now wants it unfolded in the same page, which changes that decision and its mocks | open |

## To decide before fixing

- 1: one control for all sources or one for each, and what it shows while it reads.
- 2: how it looks folded, and whether the choice is kept.
- 4: how many weeks back and ahead are kept ready, and whether a week seen once shows its last known events at once while it is read again.
- 5: whether the uninstaller should still offer to delete the data, or ask more clearly, or leave a copy.
- 6: how the unfolded list looks and folds again, how many it shows, and what happens when it is longer than the panel.
- Whether 0.4.0 is published first: the version with these fixes can be tried as an update from GitHub only if 0.4.0 or a later
  version was published before it. Until then 检查更新 finds no version; that is expected and no line of this list.

## Done when

The owner says that the trial is over, and every line is `done`, `dropped` or `moved`.
