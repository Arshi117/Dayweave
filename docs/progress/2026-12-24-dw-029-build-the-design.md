---
type: progress
status: done
date: 2026-12-24
task: DW-029
scope: Build the approved redesign in the app, with one value for the current screen, glass, and text in the taskbar
topics: [redesign, windows, screen-state, taskbar]
---

# DW-029 · Build the approved design (ADR 0006 step 4)

Branch: `dw-029-build-the-design`, on top of DW-028 · local, not pushed

## Request

Owner, 2026-12-24: "按建议开始改", replying to the DW-028 recommendation: glass with Windows'
own small corner, and the taskbar text as drawn, falling back to the small icon when the
places cannot be read. This also answers the two choices in the DW-028 record.

## What changed

- One value says what is on screen (`src/shared/screen.ts`), and the main process only shows
  it. F-2 (opening right after closing was lost) is gone: a test in `tests/screen.test.mjs`,
  and 12 rounds of fast presses on the real window in `verify-windows`.
- The panel, the week, 日历设置, the PDF check and the first-run hint as in the final mocks,
  light and dark, in one style sheet.
- Three windows owned by one page, glass from Windows 11 22H2, solid otherwise.
- The clock icon with ring and red dot, 退出 only; 显示文字 in the taskbar, read by a separate
  process.
- Error messages shortened to the words of the mocks. Dead code, old checks and old
  documents went with the strip. The unreleased changelog lines about the strip and its
  drawer were removed too: no release ever had them.
- Decisions are in [ADR 0007](../architecture/0007-windows-of-the-new-design.md), `proposed`:
  A-10 to A-14 wait for the owner.

## Where the app differs from the mocks

- Corners are Windows' own, 8 px instead of 18 (the owner's first choice, open again: see Left).
- The panel goes away at once instead of moving into the icon: glass cannot fade or scale.
- The PDF table has a button to take a row out, and the page can be enlarged by pressing it.

## Found while building

- A PDF chosen in 日历设置 could not be opened: its bytes belong to the sheet's window and
  PDF.js refuses them. Fixed in `ui/PdfCheck.tsx`; `verify-calendar-imports` fails without it.
- 写个名称 stayed under a source after a good name was saved. Fixed; same check.

After the owner tried it (2026-12-24, "怎么和设计稿不一样啊"):

- The page covered the glass by 62 % where the mocks cover it by 86 %, so the panel was a
  flat grey over a dark desktop. The browser preview could not show this: it has no desktop
  behind it. Fixed; `tests/design-colours.test.mjs` ties the colours to the mocks.
- Windows drew a dark line around every window, again after every change of size. Taken off
  in `src/main/glass.ts`; measured on the screen, no automatic check holds it.
- The small corners are the difference that remains. The mocks were drawn with glass and
  18 px corners together before anyone had checked that Windows allows both.

## Checks

- `npm run check`: exit 0 (docs, Prettier, ESLint, types, 179 tests, build).
- On this PC (Windows 11, 150 %, icons in the middle): `verify-windows`,
  `verify-taskbar-text`, `verify-calendar-imports`, `verify-renderer-csp` passed;
  `verify-macos` passed with `EXPECTED_PLATFORM=win32` on the built folder, not on a package.
- Compared with the mocks in the browser preview: first run, now, 已完成, week, all-day
  events, details, form, deleting, page arrows, 日历设置, light and dark.

Not checked:

- Anything on a Mac (none here); `docs/MAC_TESTING.md` lists what to look at.
- Taskbar: icons on the left, the weather button, a second screen, other scales, real
  full-screen programs (only a test window was used).
- A real mouse for dragging a task, stretching the week and the icon's right click; the
  checks send the events themselves.
- Transparency off, high contrast, battery saver, Windows 10: these need settings of this PC.
- Signing in to real accounts and a real timetable (`DAYWEAVE_TEST_PDF`).
- The packaged installer.

## Closed

Owner, 2026-12-24: "把目前进度记录，DW-029结束". This closes the task. It does not name
A-10 to A-14, so ADR 0007 stays `proposed`, and it does not settle the corners.

## Left

- **Corners and glass together**, a task of its own. Windows cuts its glass to 8 px;
  `setShape` and `SetWindowRgn` changed nothing (DW-028). Not tried: a glass surface of our
  own with 18 px corners behind the window, through Windows' composition interface. Risks:
  native code, and the two layers coming apart while the window moves or changes size.
  Proposed to the owner: try it as a small experiment; if it fails, use 18 px corners on the
  solid background, which the mocks also show (不透明版). Neither is chosen yet.
- `lucide-react` was unused; removed at the owner's word ("移除", 2026-12-24).
- `capture-ui-preview.cjs` still names the old screens in its preview part.
- Open: Q-01, Q-02, Q-09 to Q-11, Q-13, F-5.
