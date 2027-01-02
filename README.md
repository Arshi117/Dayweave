# Dayweave

Dayweave keeps what you planned for right now in sight while you work, on Windows. It reads the calendars and to-do lists you already use. A small clock icon sits by the system's clock and, on Windows 11, the name of the current event can stand in the taskbar. Click either for the panel; the week and the calendar settings open beside it.

## Install

Dayweave is made for Windows 11; on Windows 10 it has not been tried. The installer needs no administrator, makes a shortcut in the Start menu, and takes an older Dayweave (0.1) away first. What you added there comes along at the first start; Google and Microsoft accounts are connected once more. Windows may warn of an unknown publisher, because the installer has no certificate that Windows knows.

Download the installer from the [newest release](https://github.com/Arshi117/Dayweave/releases/latest); from 0.4.1 on, Dayweave then keeps itself up to date. Everything below describes the source here, which can be ahead of that release; `CHANGELOG.md` says what each version holds. To build the installer yourself, see `docs/RELEASING.md`. There is no Mac version for now; the last one is [0.1.2](https://github.com/Arshi117/Dayweave/releases/tag/v0.1.2), with the older floating strip.

## Icon and taskbar text

- The icon is a small clock. Its ring fills as the current event goes by; a red dot means a source could not be read. Click it to open or close the panel; right-click it for 退出, the only entry.
- **设置 › 外观 › 在任务栏显示文字** puts the event's name and time in the Windows taskbar, in free space clear of the icons. When there is no room, when the places of the icons cannot be read, or under a full-screen app, the text is hidden and the icon stays. Dayweave asks Windows only where the taskbar's parts are, never their names, which hold window titles.
- Windows puts new icons behind **^**; at its first start Dayweave asks Windows to show its own in the taskbar. Where Windows does not take that, drag it out. A place you chose is never changed.
- `Ctrl+Alt+F` opens or closes the panel, `Ctrl+Alt+D` the week. Press one of them in **设置 › 通用** to record another: Ctrl or Alt with one key, or one of F1 to F11 alone. If another program has it, the row says so and the old one stays.

## Panel

- The current event with its time and place, what comes next, and the unfinished tasks. Events that overlap are shown together. An event leaves by itself when it ends.
- ✓ completes an event or a task on this computer; the source is never changed. **已完成** lists what was completed, to put back. An event can be extended by 15 minutes, also only here.
- Press a task to put it first; drag it onto the week, or use 排时间, to give it a time. It becomes an event of your own and the task stays.
- Drag the panel anywhere; its place is kept. Arrow keys with Ctrl move it. Esc closes what was opened last.
- **设置 › 外观 › 主题** is light or dark; choosing the one the system has follows the system again.
- On Windows 11 the panel and the week are glass. Two sliders in **设置 › 外观**, 透明度 and 颜色浓淡, change how much shows through and how strong its colours are; texts stay readable at every position, and 恢复默认 goes back. With transparency off, with high contrast, or on older Windows they are solid and work the same.
- **设置 › 通用 › 语言** is 中文 or English and changes the whole app at once; until you choose, it follows Windows. Names of your events, tasks and calendars stay as they are. This text uses the Chinese names.
- **设置 › 通用 › 开机时启动** is off until you switch it on; only the icon comes then. If Windows has switched it off, the page says where to change that.

- **设置 › 通用 › 自动更新** is on until you switch it off: Dayweave asks GitHub once a day at most, loads a newer version quietly and installs it when you choose 退出. If Windows is shut down instead, it is installed at the next start, before anything is shown. **检查更新** and **更新** do it at once; what you added stays. Only versions signed with the project's own key are taken. Versions up to 0.3.0 cannot do this, so the first one that can has to be installed by hand.

## Week

- Seven days from Monday, all-day events in a row of their own, overlapping events side by side. The arrows at the top change the week, those at the side the hours.
- Drag over free space, right-click it, or press + to add an event. Your own events (green) can be moved, stretched, changed and deleted; events from a source are read-only and show their place and notes when pressed.
- The date in the form is one line: type 1/15 and press Enter, or open the month beside it. 全天 takes one day, or a second one for a stretch. While the form is open its event can still be dragged; the form goes along.
- Drag the outer edges to change the size, or focus an edge and use the arrow keys.

## Settings

**设置** has three pages: 日历, 外观 and 通用. 日历 lists every source with the time of its last reading, a switch to show or hide it, and buttons to rename (or F2, or a double click) and remove it. Hidden sources keep being read. Sources are read again by themselves: TickTick every minute, other feeds every five minutes. If that fails, the last good content stays and the source says what went wrong, with 重试 or 重新登录.

- **A link**: paste an `https` or `webcal` iCalendar address. It is recognised by itself, shown as dots, and stored encrypted. A web page or a sharing page is not a calendar link. In Google Calendar use Settings > the calendar > Integrate calendar > Secret address in iCal format. Up to ten links and files.
- **Google Calendar**: sign in with the system browser, then press the calendars to show, up to 20. Read-only. A calendar that shares only busy times cannot be chosen.
- **Microsoft To Do**: the same, with up to 20 lists (`Tasks.Read`).
- **A file**: `.ics` up to 8 MB, or a PDF timetable up to 20 MB and 30 pages. Press 导入文件 (again to close the file window), or drop the file on the panel, the week or 设置. You see how many events it has, and all of them if you like, before anything is saved. A new file can replace it later and the source keeps its name.

A PDF timetable is read on this computer only. A layout with seven weekday columns and entries such as `(1-2节)2-17周` is filled in for you to check beside the original; anything else is typed in by hand. Weeks can be `1-16`, `1-16单`, `2-16双` or `1,3,5`. The Monday of week 1 is always yours to enter, because no timetable states it. Times are `Asia/Shanghai`. Courses without a time can become tasks. The PDF itself is not kept.

Setup for developers: `docs/GOOGLE_SETUP.md` and `docs/IMPORTS_SETUP.md`. Passwords are never seen by Dayweave: sign-in uses the system browser with PKCE.

## Data

Everything is on this computer; there is no server. `%APPDATA%\dayweave.windows` holds the sources, and the place of the panel, the size of the week and the look (`panel-window.v1.json`). Feed addresses, sign-in tokens and imported files are encrypted for your Windows account. Your own events, completed items, names and switches are in the page's local storage under `dayweave.*.v1`, in `%LOCALAPPDATA%\dayweave.windows`. Removing Dayweave keeps both folders unless you tick the box that deletes them.

The folder of version 0.1, `%APPDATA%\dayweave-desktop`, is only read, once, and never changed.

A diagnostic log is in `logs/main.log`, rotated at about 1 MB. It takes only words that stand in the program, and numbers, so no address, name or title can get in. See `docs/architecture/0003-diagnostics-logging.md`.

## Development

```powershell
npm ci
npm run preview:ui    # the interface in a browser, with made-up data
npm run check         # docs check, Prettier, ESLint, types, tests, build; CI runs the same command
npm run build:tauri   # the app: src-tauri/target/release/dayweave.exe (needs Rust)
npm run dist:win      # the installer
```

The preview is at `http://127.0.0.1:5174/?preview`; `=empty` shows a first run, `&at=10:20` another time of day. Windows, glass and the taskbar exist only in the app. A built app uses the same data as the installed one; set `DAYWEAVE_PROFILE` to an absolute folder to keep them apart.

Contributors and coding agents start with `AGENTS.md` (rules) and `docs/` (project profile, product decisions, architecture decisions, dated work records with `DW-NNN` task IDs). Claim a task ID with `npm run task-id -- claim --title … --slug …`; commit subjects carry it, for example `[DW-001]`. Checks that open real windows are listed in `docs/validation.md`.

The app icon (`build/icon.ico`, `build/icon.png`) is a thread through the sun, drawn by `node scripts/create-icon.mjs`; with `--check` it compares the files with the mocks. The clock by the system's clock is drawn at runtime by `src/shared/tray-icon.ts`.

The project uses Tauri, Rust, React, TypeScript and Vite. See `THIRD_PARTY_NOTICES.md` for dependency notices.

## Main files

- `src-tauri/src/main.rs`: start-up, one running copy.
- `src-tauri/src/shell/`: the window, the glass, the tray icon, the taskbar text, shortcuts. It does as `src/tauri/shell.ts` tells it, which carries out what `src/shared/screen.ts`, `panel-place.ts` and `stage.ts` compute.
- `src-tauri/src/sources/`: calendars, tasks and accounts, all file writes and encryption. `src-tauri/src/old/`: what comes along from version 0.1.
- `src-tauri/src/ipc.rs` with `src/shared/ipc.ts` and `shell-ipc.ts`: every message between the page and Rust, with argument checks. `src-tauri/src/log.rs`: the log.
- `src/shared/now.ts`, `week.ts`, `own-events.ts`: what the panel and the week show, as pure functions.
- `src/renderer/src/App.tsx`: the page that owns everything shown; `ui/` has the panel, the week, the settings and the taskbar text; `app.css` is the one style sheet. `src/tauri/` is the only part of the page that knows Tauri.
