---
type: progress
status: done
date: 2026-12-26
task: DW-035
scope: The differences between the app's page and the final mocks, taken out one cause at a time
topics: [design, renderer, verification]
---

# DW-035 · Make the app match the mocks (ADR 0008 step 5)

Branch: `dw-035-work-off-the-differences`

## Request

Owner, 2026-12-26: "验收，开始第 5 步" of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md): work off the
list from step 2 and take out the two extras of Q-14. Done when `verify-design` passes and the owner has compared app and
mocks. Not part of it: the installer and the end of Electron (step 6).

## Result

322 differences became none, in 104 pictures and in the working part, and `scripts/design/approved.json` is empty.
[The checks](../evidence/2026-12-26-dw-035-design-differences.txt). The owner marked the task as done
on 2026-12-27 ("DW-35标记为完成"), with the glass as the mocks have it.

## Where the mocks disagree with themselves

A first version of this record asked the owner to accept eight leftovers. The owner, 2026-12-26: "肯定不能清零啊，肯定全部要严格按照设计稿，产品文档和架构文档来".
So the written documents and the mocks' working part decide, and nothing is an exception.

The app was wrong and changed:

| ID | What | Decided by |
| --- | --- | --- |
| C-01 | The taskbar text is `#22272d` / `#e6e9ec`, the colour of the clock in every picture that is compared | P-05: "in the colour of the taskbar's own clock" |
| C-02 | The icon has that colour too, and the filled part of its ring has round ends | The drawing in S-01.21 to .25 |
| C-08 | An own event that has a place shows it. The form has no field for one, in the mocks either | S-02.02, .03, .16 |

The picture was wrong. It is put right before it is compared (`mend` in `scripts/design/states.mjs`); the mocks' files are
untouched, and each line there names its source:

| ID | Picture | Shows | Decided by |
| --- | --- | --- | --- |
| C-02 | S-01.21 to .25 | A ring 1.3 thick | Table of sizes: "圆环线宽 1.4"; the working taskbar has 1.4 |
| C-03 | S-04.10, .25 | Every small clock at 9:00, whatever time stands beside it | DW-027 plan, "The mark": "its hands at the start time" |
| C-04 | S-03.20 | The popup of a 14:00 event beside 11:00 | Table of motion: "小窗从点的地方滑出来"; the working part |
| C-05 | S-03.23 | The form beside Thursday, no dashed block | P-13: "the form stays"; the working part draws the block for every new event |
| C-06 | S-03.01 | The usual hand over an own event | Table of actions: "直接拖动"; the working part |
| C-07 | S-02.16 | 15:00, 14:00, 14:30 from top to bottom | The working part: latest begun on top, as in S-02.03 |

S-01.34 to .36, not compared, draw the text a little darker, lighter or white. C-01 decides there as well.

## Written, but in no picture

The mocks' tables of motion, sizes, actions and keyboard, read beside the app's code, had three rules that neither the
comparison nor the app knew. The app follows them now, and `verify:design` holds them:

- 完成: the ring closes around a check in 240 ms, then the item goes to 已完成. It is stored at the press.
- Opened by key, the focus is on the first button. Before, it was on the panel.
- With the week or 日历设置 closed again, the focus is on the button they came from.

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
  are folded (S-04.20), except a source that needs something: P-10 wants its problem and the fix seen. At most ten sources, accounts included. Without a network one note
  with one button says it for all.
- **核对课表:** the two extras are gone (Q-14). A row that is emptied does not count, as before. A lesson whose time was not
  read is marked in its field, no longer by a sentence as well. The look at the term counts weeks and lessons.
- **Fault:** a dragged to-do hung 48 px beside the pointer, since the sheet it was drawn in moves by `will-change`. It is
  drawn outside of it now; the working part of `verify:design` failed before and holds it.
- **`verify:design` itself:** the pointer rests in the corner of the window (it lay on a row in S-04.P3), and the opening
  of the week no longer counts as set off by the first press (seen once). The icon is drawn large and averaged down: at 24
  pixels the browser draws an arc as a few straight lines. A ring 0.4 too small still fails.

## Asked by the owner while comparing

- The panel looks milky over a real wallpaper. The app draws the mocks' values exactly; the mocks were only ever seen on
  a bright made-up wallpaper. [Clearer glass](../architecture/prototype/2026-12-27-clearer-glass.md): inconclusive until
  it is seen on the screen. Mocks and app are unchanged. No other values were chosen when this
  task was closed; choosing them is a task of its own.

## Not checked

- The real screen: `check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `text` take the screen. `text` matters most:
  the window of the text now follows the width of its words.
- Whether the line around the first button shows at once after Ctrl+Alt+F, or only after the first Tab: needs the screen.
- Rust tests: nothing in `src-tauri/` changed.
- The Electron checks that show windows; the owner no longer uses that app. One expected text in
  `verify-calendar-imports.cjs` was adjusted without running it.
- The next engine (Edge Beta), due before a release. The Mac: no version for now.
