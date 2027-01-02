---
type: progress
status: done
date: 2027-01-01
task: DW-049
scope: A language setting, Chinese or English, and two shortcuts the user records, in 通用
topics: [settings, language, shortcuts]
---

# DW-049 · Language and shortcuts in the settings

Branch: `dw-049-language-and-shortcuts`

## Request

The owner, 2027-01-01: 「加个语言设置，中英文切换，加在通用那里，还有俩个热键设置，允许使用者自己录入热键」. What it promises is
[P-19 and P-20](../product/2027-01-01-language-and-shortcuts.md).
Approved and accepted by the owner on 2027-01-02 ("可以", replying to the question that named P-19, P-20, the acceptance and the merge).

## What changed

- **Language.** The Chinese sentence in the code is the key; `src/shared/english.ts` has its English. `say` is for text that is drawn now,
  `heard` for text made earlier or by Rust, `named` for the names Rust gives to what has none (`src/shared/language.ts`). The choice is
  `dayweave.language.v1` in the page's storage. Rust hears of it (`shell:language`) for what Windows or a browser shows.
- **Shortcuts.** Rust keeps them in `shortcuts.v1.json` and asks Windows for them (`src-tauri/src/shell/shortcut.rs`,
  `shell/win/shortcuts.rs`); the page records them (`src/shared/shortcut.ts`). Both sides read `src-tauri/tests/golden/shortcuts.json`. A
  change is made whole or not at all. While one is recorded ours are off, and back on when the panel closes, whatever the page did.
- The timetable check reads and writes days and weeks in English too (`Tue`, `1-16 even`).
- **Mocks** (`docs/plans/DW-027-mocks/`): the three new rows in 通用, and S-04.46 and S-04.47 for recording. The owner saw the new parts on
  2027-01-02 and approved them with P-19 and P-20. 通用 has six rows now, so 设置 is 352 high on all its pages.
- `verify:design` speaks Chinese whatever the computer does, and its made-up Rust side always answers for updates, as the real one does.
- `AGENTS.md`: the rule "Interface text is Chinese" now names both languages and where the English goes.

## Checks

[Evidence](../evidence/2027-01-01-dw-049-checks.txt).

- `npm run check`: exit 0, 194 tests pass. New: a sentence without English, or English without its sentence, fails.
- `node scripts/cargo.mjs test`: 161 passed, 0 failed, 2 ignored.
- `npm run verify:design`: 0 differences in 131 pictures.
- `check_shell sources` with the built program: ALL PASS. The installed Dayweave had both shortcuts meanwhile; the app went on without them.
- All states of the mocks once in English, with a script that is not kept: nothing of the app left in Chinese, no English text cut. It
  found two texts that were too wide (the date and the weeks in the timetable check), fixed. Not seen in English: S-03.12, S-03.28 and
  S-03.40, which that script could not set up, and the glass.
- 2027-01-02, the owner asked to see the English design: the main screens drawn with English names too. That showed two more faults, for
  every English name in either language: the tails of g and y were cut off, and a long word in a narrow event lost its end. Fixed in the
  app and in the mocks; 0 differences in 131 pictures again, `npm run check` passes.
- 2027-01-02, the owner on two of Ctrl, Alt and Shift: 「这个热键设置不对，为什么一定要 hold two of ...?」, and then 「不要，就直接让使用者自己录，
  什么建都可以」. Any key can be recorded now, alone or with others; only Esc alone still leaves the recording (P-20). The new one starts
  when its keys come up. `npm run check` 193 tests, Rust 161 passed, `verify:design` 0 differences in 131 pictures. Eleven real presses in a
  hidden browser, among them `F`, Space, Enter, Tab, `Ctrl+C` and `Alt+F4`, were recorded as they should, with a made-up Rust side.

## Checks not run

- `check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `file`, `text`: they take the screen, some the mouse; the owner was not asked yet.
- Recording in the real app with a real keyboard, and 退出 and the sign-in page in English. Their parts were tested apart. The owner was told
  of the keyboard before accepting.
- A Windows that is not Chinese: only the rule that picks the language was tested.

## Left out

Switching a shortcut off and a button back to the first ones were not asked for.
