# Dayweave

Dayweave keeps what you planned for right now in sight while you work, on Windows and macOS. It reads the calendars and to-do lists you already use. A small clock icon sits by the system's clock and, on Windows 11, the name of the current event can stand in the taskbar. Click either for the panel; the week and the calendar settings open beside it.

## Launch

The second public release is [Dayweave 0.1.2](https://github.com/Arshi117/Dayweave/releases/tag/v0.1.2): [Windows x64](https://github.com/Arshi117/Dayweave/releases/download/v0.1.2/Dayweave-Setup-0.1.2-x64.exe), [Mac Apple Silicon](https://github.com/Arshi117/Dayweave/releases/download/v0.1.2/Dayweave-0.1.2-mac-arm64.zip), [Mac Intel](https://github.com/Arshi117/Dayweave/releases/download/v0.1.2/Dayweave-0.1.2-mac-x64.zip). The intermediate local test versions are consolidated into this release. See `CHANGELOG.md` and `docs/MAC_TESTING.md` for changes and platform-specific notes.

The published 0.1.2 packages still show the older floating strip. Everything below describes the current source.

For day-to-day development, double-click `scripts/Open Dayweave Dev.vbs`, or run `npm run dev:desktop`. This starts the current checkout with renderer hot reload and native/preload rebuilds. It uses `%APPDATA%/dayweave-dev` and a separate instance lock, so an installed release cannot intercept the launch. Logs are in `node_modules/.cache/dayweave-dev/development.log`.

`npm run preview:ui` shows the interface in a browser with made-up data, at `http://127.0.0.1:5174/?preview`. Add `=empty` for a first run, `&at=10:20` for another time of day. It is a simulation: windows, glass and the taskbar exist only in the desktop app.

For an installed release, use the desktop or Start menu shortcut. The Windows x64 installer is generated as `release/Dayweave-Setup-<version>-x64.exe`; see `docs/RELEASING.md`.

## Icon and taskbar text

- The icon is a small clock. Its ring fills as the current event goes by; a red dot means a source could not be read. Click it to open or close the panel; right-click it for 退出, the only entry.
- **显示文字** in the panel puts the event's name and time in the Windows taskbar, in free space clear of the icons. When there is no room, when the places of the icons cannot be read, or under a full-screen app, the text is hidden and the icon stays. Dayweave asks Windows only where the taskbar's parts are, never their names, which hold window titles.
- Windows puts new icons behind **^**; a hint on the first run shows how to drag it out.
- `Ctrl+Alt+F` opens or closes the panel, `Ctrl+Alt+D` the week. On a Mac use Command+Option.

## Panel

- The current event with its time and place, what comes next, and the unfinished tasks. Events that overlap are shown together. An event leaves by itself when it ends.
- ✓ completes an event or a task on this computer; the source is never changed. **已完成** lists what was completed, to put back. An event can be extended by 15 minutes, also only here.
- Press a task to put it first; drag it onto the week, or use 排时间, to give it a time. It becomes an event of your own and the task stays.
- Drag the panel anywhere; its place is kept. Arrow keys with Ctrl move it. Esc closes what was opened last.
- The moon button switches between light and dark; choosing the one the system has follows the system again.
- On Windows 11 (22H2 or later) and macOS the windows are glass. With transparency off, with high contrast, or on older Windows they are solid and work the same.

## Week

- Seven days from Monday, all-day events in a row of their own, overlapping events side by side. The arrows at the top change the week, those at the side the hours.
- Drag over free space, right-click it, or press + to add an event. Your own events (green) can be moved, stretched, changed and deleted; events from a source are read-only and show their place and notes when pressed.
- Drag the outer edges to change the size, or focus an edge and use the arrow keys.

## Calendar settings

**日历设置** lists every source with the time of its last reading, a switch to show or hide it, and buttons to rename (or F2, or a double click) and remove it. Hidden sources keep being read. Sources are read again by themselves: TickTick every minute, other feeds every five minutes. If that fails, the last good content stays and the source says what went wrong, with 重试 or 重新登录.

- **A link**: paste an `https` or `webcal` iCalendar address. It is recognised by itself, shown as dots, and stored encrypted. A web page or a sharing page is not a calendar link. In Google Calendar use Settings > the calendar > Integrate calendar > Secret address in iCal format. Up to ten links and files.
- **Google Calendar**: sign in with the system browser, then press the calendars to show, up to 20. Read-only. A calendar that shares only busy times cannot be chosen.
- **Microsoft To Do**: the same, with up to 20 lists (`Tasks.Read`).
- **A file**: `.ics` up to 8 MB, or a PDF timetable up to 20 MB and 30 pages. You see how many events it has before anything is saved. A new file can replace it later and the source keeps its name.

A PDF timetable is read on this computer only. A layout with seven weekday columns and entries such as `(1-2节)2-17周` is filled in for you to check beside the original; anything else is typed in by hand. Weeks can be `1-16`, `1-16单`, `2-16双` or `1,3,5`. The Monday of week 1 is always yours to enter, because no timetable states it. Times are `Asia/Shanghai`. Courses without a time can become tasks. The PDF itself is not kept.

Setup for developers: `docs/GOOGLE_SETUP.md` and `docs/IMPORTS_SETUP.md`. Passwords are never seen by Dayweave: sign-in uses the system browser with PKCE.

## Data

Everything is in the profile folder (`%APPDATA%/dayweave-desktop`, on a Mac `~/Library/Application Support/dayweave-desktop`); there is no server. Feed addresses, sign-in tokens and imported files are encrypted with the system's secure storage. Your own events, completed items, names and switches are in the page's local storage under `dayweave.*.v1`; the place of the panel, the size of the week and the look are in `panel-window.v1.json`.

The main process writes a redacted JSON-lines diagnostic log to `logs/main.log`, rotated at about 1 MB. Feed addresses, tokens, email addresses and user names are removed before writing. See `docs/architecture/0003-diagnostics-logging.md`.

## Development

```powershell
npm install
npm run dev
npm run check   # docs check, Prettier, ESLint, typecheck, tests, build; CI runs the same command
npm start
```

Contributors and coding agents start with `AGENTS.md` (rules) and `docs/` (project profile, product decisions, architecture decisions, dated work records with `DW-NNN` task IDs). Claim a task ID with `npm run task-id -- claim --title … --slug …`; commit subjects carry it, for example `[DW-001]`. Checks that open real windows are listed in `docs/validation.md`.

The app icon (`build/icon.ico`, `build/icon.png`) is the letter D holding a time block, generated by `scripts/create-icon.ps1`. The clock by the system's clock is drawn at runtime by `src/shared/tray-icon.ts`.

The project uses Electron, React, TypeScript, electron-vite and node-ical. See `THIRD_PARTY_NOTICES.md` for dependency notices.

## Main files

- `src/main/index.ts`: start-up, shortcuts, one running copy.
- `src/main/panel-window.ts`: the three windows; it only carries out what `src/shared/screen.ts` and `src/shared/panel-place.ts` compute. `glass.ts`, `tray.ts`, `taskbar-text.ts` and `taskbar-reader.ts` do one native thing each.
- `src/main/ipc-routes.ts` and `src/shared/ipc.ts`: every channel between the page and the main process, with argument checks.
- `src/main/sources.ts`: the calendar and task providers; `google-calendar.ts`, `microsoft-todo.ts`, `calendar-subscription.ts`, `calendar-links.ts` and `calendar-file.ts` are one each.
- `src/main/atomic-file.ts` and `secure-store.ts`: all file writes and encryption. `logger.ts` and `src/shared/redact.ts`: the log.
- `src/shared/now.ts`, `week.ts`, `own-events.ts`: what the panel and the week show, as pure functions.
- `src/renderer/src/App.tsx`: the page that owns everything shown; `ui/` has the panel, the week, the settings and the taskbar text; `app.css` is the one style sheet.

## macOS

See `docs/MAC_TESTING.md` for the published packages and for what still needs a real Mac.
