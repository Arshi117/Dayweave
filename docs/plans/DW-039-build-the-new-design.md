# DW-039 Build the new design in the app

Status: `proposed`, waits for the owner. Nothing under `src/` or `src-tauri/` changes before that.

## Goal

The app looks and behaves as the final mocks of DW-037 say: P-05, P-10, P-13, P-14, N-06, P-17 and P-18 as approved in
[settings, date and icon](../product/2026-12-27-settings-date-and-icon.md). Rows 1 to 19 are those of
[the list](DW-037-app-changes.md); row 17 (updates) is a task of its own.

Branch `dw-039-build-the-new-design`, built on `dw-038-windows-installer` with `dw-037-revise-the-mocks` merged in, both
unmerged (owner's word, 2026-12-28). **They have to be merged into `master` before or together with this one.**

## Decisions for the owner

| ID | Question | Recommended |
| --- | --- | --- |
| D-01 | What does 通用 show until the task for updates is done? | 开机时启动 and 版本 0.3.0, nothing else. A switch or button that does nothing would be a lie. The rows 自动更新, 检查更新 and 更新 are built and compared with made-up data (S-04.33 to .36), and the app shows them once its Rust side says that it can update |
| D-02 | A file can hold an event that repeats. One row for the event, or one for every time it happens? | One row, at its first time. Then the number above the list, 还有 N 项 and the rows agree, also for an event without an end. Lessons of a PDF timetable are single events already and stay one row each |
| D-03 | Version of the installer built at the end | 0.3.0, so that it stands apart from the installed 0.2.0. Nothing is published or installed by this |
| D-04 | An installer that can sign in to Google needs `build/desktop-clients.json`, which lies git-ignored in the folder of DW-038 | Copy it into this task's folder, unread and still git-ignored |

Approving the plan approves these as recommended, unless the owner says otherwise.

## What was found (2026-12-28, on 7bd2435)

- `npm run check` passes (149 tests). `verify:design` stops at the outdated correction of S-01.37. A copy outside the repository,
  without the corrections and going on when a part is missing: **223 differences in 55 of 104 pictures, and 23 pictures nothing
  compares**, in 69 s.
- With the outdated corrections gone, no `mend` is left in `scripts/design/states.mjs`: the mechanism goes too.
- The list was written before Electron went. `src/main/tray.ts` is gone; every other path holds. What it does not say:

| Row | Not in the list |
| --- | --- |
| 2, 11 | Windows sends the second of two quick presses only as a double press (`tray.rs`). It must count as a plain second press; if it were just dropped, the panel would stay open, which is the fault the owner reported |
| 8 | Not only the type is short: Rust reads one week of the file and at most 8 events of it (`links.rs`, `preview`), and no to-dos |
| 6, 13 | `glass: false` also comes with high contrast or when our glass fails. 「Windows 关掉了透明效果」 may only stand there when that is the reason, so Rust has to say which it is |
| 12 | It happens at the first start only. The owner's computer has had that: the icon stays where it is now |
| 16 | Uninstalling has to take the entry for the sign-in away (`installer.nsh`, `check-installer.mjs`). A try with a folder of its own (`DAYWEAVE_PROFILE`) must never write it |
| Checks | `verify:design` gives up after 100 s. With 23 more pictures it may need longer; only this time may be raised, nothing about what counts as a difference |

## Slices, in order

One commit each at least, with before and after pictures, light and dark, in `docs/evidence/`. After each, `npm run check`
passes, Rust tests too where Rust changed, and the pictures named are at 0 differences. The riskiest come first: each
experiment can change what is built after it.

### 1. Three experiments (rows 12, 14, 15)

- **Change:** small programs in the git-ignored `prototype/dw-039/`, each with its contract written first; conclusions in
  `docs/architecture/prototype/`. No app code.

| Row | Question | Yes means | No means |
| --- | --- | --- | --- |
| 12 | Can a program put its own icon outside ^ (`NotifyIconSettings`, `IsPromoted`), without restarting Explorer, touching only its own entry? | Built in slice 2 | The hint of v2 comes back, as P-05 says; S-01.28 then needs a picture. **Stop and ask** |
| 14 | Does a file dragged from Explorer reach the page (`disable_drag_drop_handler`), while clear parts of the window still let it through to what is behind? | Built in slice 6 | Tauri's own handler with places from Rust is tried once; else **stop and ask** |
| 15 | Does a second press on 导入文件 arrive while the file window is open, with today's `<input>`, or with a window of our own from Rust (`IFileOpenDialog`, `Close`)? | The first that works is built in slice 6. A window of our own means that Rust reads the chosen file: a note to ADR 0008 for approval | The window's own 取消 closes it, as today. **Ask** |

- **Needs the owner's word when it starts:** it opens small windows, moves the mouse and shows a test icon in the taskbar, 10 minutes
  at the most. Row 12 runs in the owner's terminal and writes to the real registry, only in the entry Windows makes for the test
  program; that entry is removed afterwards if the owner agrees.

### 2. Foot and settings (rows 1, 2, 3, 5, 11, 12; 6 without the sliders)

- **The owner sees:** two buttons, 周历 and 设置. 设置 has three pages. 外观 has 在任务栏显示文字 and 主题. Two quick presses on the icon
  end with the panel away. A first start shows the panel and no hint.
- **Files:** `ui/Panel.tsx`, `App.tsx`, `ui/Sources.tsx`, new `ui/Settings.tsx`, `ui/IconHint.tsx` (deleted), `app.css`, `usePlanner.ts`,
  `shared/{screen,view,bridge,panel-place}.ts`, `tauri/shell.ts`, `tray.rs`, `made-up.ts`, `ui-preview.ts`, the scripts and tests.
- **Kept:** `dayweave.hints.seen.v1`, as it says that this is not the first start. Picking the look Windows has goes back to following it.
- **Checks first:** the corrections go and the 23 new pictures come into the table before any screen changes, so that the number
  of differences left is known from here on. Tests: a double press closes; the three pages; the first start without a hint.
- **0 differences:** S-01, S-02 without .02 and .23, S-04.01 to .28 without .10 and .25. One exception: all pages are as high as the
  highest, 外观, so where few calendars are listed the height is right only with the sliders of slice 3.

### 3. The two sliders (rows 6, 13)

- **The owner sees:** 透明度 and 颜色浓淡 change panel, week and settings while they are dragged; 恢复默认; grey with the reason when
  Windows' transparency is off, with the button that opens that page of Windows (that half of row 18).
- **Files:** `ui/Settings.tsx`, `app.css`, new `shared/glass.ts` with a new key `dayweave.glass.v1` and its test, `shell-ipc.ts`, `rust.ts`,
  `shell.ts`, `ipc.rs`, `layer.rs`, `shell/mod.rs`, `glass.rs`: a colour matrix after the blur in place of the saturation before it.
- **Checked by:** 0 differences in S-04.29 to .32; a Rust test that the matrix at the start value gives today's 1.6; `check_shell glass`
  and `solid` at 0, 50 and 100 % (takes the screen, on the owner's word). People who never touch the sliders see no change.

### 4. Overlap (row 4)

- **The owner sees:** two bars on one scale of time, no red and no words.
- **Files:** `ui/Panel.tsx`, `app.css`, `shared/now.ts` with its test.
- **0 differences:** S-02.02, S-02.23, and with them all of S-02.

### 5. Date and form (rows 9, 10)

- **5a, the date.** One line to type into (1/15), a month that opens in the form, years and months to slide, a stretch of days, the
  low window. Files: `ui/EventForm.tsx`, new `ui/Month.tsx`, `shared/days.ts`, `screen.ts`, `own-events.ts`, `app.css`, tests.
- **5b, the form goes along.** It stands beside the chosen day, the new item already in the week, faint. Dragging the item takes the form
  along; an item that exists is saved when let go, a new one at the tick; let go outside, all is as before. Files: `ui/Week.tsx`,
  `App.tsx`, `shared/week.ts`, tests.
- **0 differences:** all of S-03, S-03.37 to .40 among them.

### 6. Import (row 8; 14 and 15 as slice 1 decided)

- **The owner sees:** 还有 N 项 opens the whole list in place and closes it; 回去改 finds everything as filled in; the dashed box; a file
  dropped on panel, week or settings opens 日历 and is looked at first; several at once or a wrong kind get a reason; ten sources take none.
- **Files:** `ui/Sources.tsx`, `ui/PdfCheck.tsx`, new `ui/Drop.tsx`, `App.tsx`, `app.css`, `shared/calendar-files.ts`, `links.rs`, `calendar.rs`,
  `shell/mod.rs`; Rust tests for a file with 80 items, one with an endless repeat, one with only to-dos.
- **0 differences:** S-04.10, .25, .37 to .43, S-04.P1 to .P5. The check scrolls to a field before it types.

### 7. App icon (row 19)

- **The owner sees:** the thread through the sun in the title of the installer, on the desktop, in the Start menu.
- **Files:** `scripts/create-icon.ps1` (replaced by a script that draws the mocks' own icon in the engine of the checks, so that it cannot
  differ), `build/icon.*`, `src-tauri/icons/icon.ico`. 32, 24 and 16 are drawn for themselves.
- **Checked by:** every size beside the mock, pixel by pixel. The small clock in the taskbar is another icon and stays.

### 8. 通用 (rows 7, 16, 18)

- **The owner sees:** 开机时启动, off at first; if Windows has switched it off, the reason and 去打开; the version (D-01).
- **Files:** new `ui/General.tsx`, `shell-ipc.ts`, `rust.ts`, `shell.ts`, new `src-tauri/src/shell/win/startup.rs`, `ipc.rs`, `installer.nsh`,
  `check-installer.mjs`. Windows' two pages are fixed addresses in Rust; the page only names which one.
- **Checked by:** 0 differences in S-04.33 to .36; Rust tests on a registry key of their own. A real sign-in needs the installed app
  and the owner: on, sign out and in, only the icon comes; off in Windows' list, the page says so.

### 9. Everything once more

- `npm run check`, Rust tests, `verify:design` with 0 differences and nothing accepted, `check_shell sources`, `carry` and `rest`, then
  on the owner's word `clicks`, `glass`, `motion`, `starts`, `solid` and `text` (up to 100 s each, they take the screen).
- `npm run dist:win` builds 0.3.0. Installing it on the owner's computer only on their word.
- README, `CHANGELOG`, `docs/validation.md`, profile, current status and the progress record.

## Left out

- Updates (row 17, Q-16 of ADR 0008): own task, own dependency, a key only the owner keeps.
- The Mac pictures S-06: the Mac waits (ADR 0008). The website and its trial.

## Limits

Local commits on this branch only. Ask first: push, PR, merge, tag, release, a new dependency (none is planned), installing
anything, opening windows or taking the mouse, changing the mocks or an approved decision, deleting data. The owner's data in
`dayweave.windows` is never used for tries. No check is loosened and nothing goes into `approved.json`.

## Stop when

An experiment says no; a decision or a mock would have to change; two pictures of the mocks contradict each other; a check could only
pass by loosening it; and at the end, for the owner's 验收.
