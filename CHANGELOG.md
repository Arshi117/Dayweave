# Release notes

## Not released yet

- 语言 in 设置 › 通用: the whole app in 中文 or English, changed at once. Until one is chosen it follows Windows (DW-049).
- The two shortcuts can be recorded anew in 设置 › 通用. When another program has one, its row says so (DW-049).

## 0.4.1 - 2027-01-01

The first published version since 0.1.2, for Windows only; it holds everything of 0.4.0 below, and the fixes from its trial. It is installed by hand over an older version and keeps your events and settings; coming from 0.1, Google and Microsoft accounts are connected once more.

- The weeks near this one are there at once: the events of 8 weeks back and 12 ahead are kept ready. A week further away is read when it is opened and stays until Dayweave is closed (DW-043).
- 全部同步 at the top of 设置 › 日历 reads all calendars and lists again at any time. What fails says so at its own place; files are not read again (DW-042).
- An arrow at each account folds its calendars or lists, and they stay folded after a restart. 还有 N 个 is gone (DW-042).
- 已完成 unfolds in the panel below its row and folds again with the same press, instead of a page of its own (DW-042).
- The text in the taskbar comes back sooner when the taskbar covers it (DW-043), and each look at the taskbar for it takes about a quarter of the work (DW-044).
- The uninstaller's box says what it deletes: 同时删除我加的日程、账号登录和设置（找不回来）. It stays unticked (DW-043).

## 0.4.0 - 2026-12-29

Built and signed on that day and tried by the owner, never published: 0.4.1 took its place. It holds everything since 0.1.2, for Windows only.

- 0.4.0: Dayweave updates itself (DW-040). 自动更新 in 通用, on until switched off, looks once a day, loads quietly and installs at 退出; 检查更新 and 更新 do it at once. Only versions signed with the project's own key are taken. 0.3.0 cannot do this: 0.4.0 has to be installed by hand once.
- 0.3.0, the new design (DW-039). **设置** has three pages, 日历, 外观 and 通用; the panel's foot keeps two buttons. Two sliders change how clear the glass is and how strong its colours are.
- 开机时启动 in 通用: off until switched on, and it says so when Windows has switched it off. At the first start the icon goes to the taskbar, out of ^.
- The date of an event is written in one line or picked from a month beside it; the form goes along with the event. Overlapping events say with what they overlap, and the panel shows both.
- A file shows everything it holds before it is taken in, and can be dropped on the panel, the week or 设置.
- Dayweave is now a small Windows app of its own, without Electron: an installer of about 4 MB instead of 96 MB. Installing it takes version 0.1 away and keeps its data; the first start takes over your events, links, files and settings. Google and Microsoft accounts are connected once more (DW-030 to DW-038).
- No Mac version for now; 0.1.2 is the last one.
- New interface (DW-029). A small clock by the system's clock replaces the floating strip: its ring shows how far the current event is, a red dot that a source could not be read. Click it for a panel with the current event, what comes next and the tasks; the week and 日历设置 open beside it. On Windows 11 the event's name can stand in the taskbar (显示文字), clear of the icons.
- Glass on Windows 11; light and dark follow the system until one is chosen. The three appearances are gone.
- All-day events of your own, dragging a task from the panel onto the week, completing with a way back in 已完成.
- Fix: opening again right after closing no longer gets lost.
- Shorter error messages that say what to do.
- Removed: docking the strip, 始终置顶, the tray menu's other entries, opening Google events in the browser. Readable copies of a feed are no longer kept beside its cache.
- Fix three refresh problems: a calendar file that cannot be read no longer replaces the saved copy of the last good one; a Microsoft To Do list that fails halfway keeps its old tasks instead of mixing in some new ones; and when one Google calendar fails to load, its old copy of an event no longer hides a newer copy from another calendar (DW-026).
- New app icon: a thread through the sun (DW-039).
- Security: the renderer now runs under a strict Content-Security-Policy (no eval, no inline script, no remote loads); PDF import is unchanged (DW-012, ADR 0005).
- Let each connected source be renamed locally without changing provider data.
- Write a redacted diagnostic log (`logs/main.log` in the profile folder) covering start-up, crashes and failed refreshes or connections.
- Removing a subscription or imported file now clears it atomically (DW-002).
- Move setup, Mac testing and release guides to `docs/`, and the double-click launchers to `scripts/` (DW-003).

## 0.1.2 — 2026-11-08

Second public GitHub release. Consolidates the intermediate local test builds.

- Import local ICS files and recognize text-based Chinese timetable PDFs, with a review step and an explicit first-teaching-week date before saving semester schedules.
- Detect calendar and PDF downloads by their content, including extensionless links. Show concise errors for invalid, unsupported, missing, restricted and failed links.
- Simplify links, files and account screens; bundle public application registration so users sign in without configuring cloud developer applications.
- Keep source counts consistent with the source management list, including saved backup subscriptions.
- Use one compact countdown, retain whole-strip dragging and the separate horizontal pull handle, and remove empty-week calendar overlays.
- On Windows, dock in the bottom taskbar region, expand upward while docked and downward while floating, remember docking state and provide a tray docking command.
- Restore a docked strip that Explorer covers after another widget moves away, without fighting other windows, changing keyboard focus or undoing explicit hiding.
- Provide a separate development launcher and profile with live renderer updates.
- Build Mac Apple Silicon and Intel downloads on native macOS runners with architecture, signature and packaged-launch checks. Windows docking features do not apply on Mac.

All packages are beta builds. macOS packages are ad-hoc signed and not notarized; Windows packages are unsigned. Automatic app updates are not included. Provider and organization consent restrictions still apply.
