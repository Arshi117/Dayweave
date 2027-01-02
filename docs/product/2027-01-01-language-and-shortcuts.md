---
type: product
status: proposed
date: 2027-01-01
task: DW-049
scope: A language setting, Chinese or English, and two shortcuts the user records, both in 通用
topics: [settings, language, shortcuts]
---

# Language and shortcuts

**Proposed.** Built in DW-049 so that the owner can try it; P-19 and P-20 wait for the owner's word by ID. The request, 2027-01-01:
「加个语言设置，中英文切换，加在通用那里，还有俩个热键设置，允许使用者自己录入热键」. Everything else in
[v2](2026-12-23-product-v2.md) and its changes holds.

## P-19 The app speaks Chinese or English

- First row of 设置 › 通用: 语言, `中文 | English`, each named in its own language. A press changes the whole app at once, without a restart:
  panel, week, settings, the text in the taskbar, 退出 at the icon, the page in the browser after a sign-in.
- Until one is chosen the app follows Windows: Chinese there is Chinese here, anything else is English. The installer does the same.
- What is the user's stays as it is: names of events, tasks, calendars and files are never translated.
- English dates are `Thu, Dec 24`, and both ways of writing are understood in either language. Times stay 24-hour; weeks start on Monday.
- Why: the owner asked for it. Every sentence has its English beside it, and a test fails for one that has none.
- Rejected: a file per language with invented keys (the Chinese sentence is the key, so the code still reads as what it shows); following
  Windows only (the owner asked for a choice); 12-hour times (no room in the week, and not asked for).
- Revisit when: a third language is wanted.

## P-20 The user records the two shortcuts

- Two rows below it: 打开面板的热键 (`Ctrl + Alt + F`) and 打开周历的热键 (`Ctrl + Alt + D`). A press on one waits for the new keys and shows what
  is held; they work at once and after a restart. Esc, a press elsewhere or leaving the window changes nothing.
- A shortcut is Ctrl or Alt, or both, also with Shift, and one key: a letter, a digit, F1 to F11, space, an arrow, Home, End, Page Up,
  Page Down or a punctuation key. F1 to F11 can stand alone. Any other key without Ctrl or Alt is refused: it would go off while typing.
- Ctrl with A, C, S, V, X, Y or Z, and Alt+F4, are refused: one slip would take copying, pasting or closing away from every program.
- Changed on 2027-01-02. It first asked for two of Ctrl, Alt and Shift; the owner: 「这个热键设置不对，为什么一定要 hold two of ...?」
- What does not work says why at its row, and the old one stays: a key for typing, one that every program needs, one that cannot be used, taken by the other shortcut,
  taken by another program, not saved. A shortcut that another program took before Dayweave started says so there too; it is tried again
  whenever 通用 is opened.
- Rejected: the Windows key (Windows keeps most of these for itself); F12 (kept for debuggers).
- Left out, not asked for: switching a shortcut off, and a button back to the first ones (they can be recorded again).
- Revisit when: somebody needs a shortcut gone altogether.

## Checked how

| ID | Criterion | Check |
| --- | --- | --- |
| A-P19-1 | Every sentence in the page and from Rust has its English, none is left over | automated: `tests/language.test.mjs` |
| A-P19-2 | No English text is cut or leaves its button, in every state of the mocks | runtime, once in DW-049 |
| A-P20-1 | Page and Rust accept the same shortcuts | automated: `src-tauri/tests/golden/shortcuts.json`, read by both |
| A-P20-2 | A shortcut that is taken is refused and the old one still works | automated: a Rust test with real shortcuts |
| A-P20-3 | Recorded in the real app, it opens the panel, also after a restart | manual: the owner's trial |
