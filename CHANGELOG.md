# Release notes

## Unreleased

- Engineering: the card, the Google Calendar sync and the connections list hand their decision logic to small tested modules (task order, labels, event mapping, source rows); no behaviour change (DW-017).
- Engineering: `npm run check` now also runs Prettier and ESLint; the main process no longer writes unredacted helper output to the console (DW-016).
- Engineering: task IDs are claimed with `scripts/task-id.mjs` against `docs/progress/task-index.md`; `npm run check` now starts with a documentation check; `AGENTS.md` routes by trigger; `docs/validation.md` lists the checks outside the gate; research moved to `docs/research/`; editor settings and `prototype/` are ignored (DW-015).
- Engineering: merged the 2026-12-05 to 12-07 design branch onto the module split; its clashing IDs became DW-012, DW-013 and ADR 0005 (DW-014).
- The task tray drops its filter chips and 更多 select: one list of unfinished tasks sorted by deadline (today first, overdue last), with a 已完成 N fold at the bottom (DW-011).
- Clicking blank space on the back of the card flips it back to the front. Buttons, checkboxes, lists, the 更多 popover and text selection are left alone; connections and the Mac menu-bar popup do not flip (DW-010).
- New app icon: logo B, the letter D holding an amber time block, on the installer, the Windows tray and the website; the Mac menu bar shows the D as a template image. The website trial follows the new card (click to flip), the 更多 menu for appearance, the task tray and invisible resize edges (DW-009).
- Resize edges have no visible grip lines or corner marks. Near an edge the cursor changes and a short soft light appears; it stays lit while dragging (DW-008).
- The calendar is built around the week: one header row (month and week number, previous/next, 今天), no source filter or date-range line, no grid lines (alternating hour tone, tinted today). Imported tasks move to a collapsible tray beside the week; dropping a task on a time saves a local block at once with no prompt. Read-only event details open as a small popover beside the event instead of a side panel. The task/calendar divider and its ratio setting are gone (DW-007).
- Connections are one list: the link field with a + menu (import file, connect Google Calendar or Microsoft To Do) on top, sources below. A source expands in place with an 在日历中显示 switch, its calendars or lists, and disconnect or remove; rename by double-clicking its name. Setup and file preview open in one sheet with a single 完成; no nested pages or back buttons. 重试 appears only after an error. Hidden sources keep syncing but stay out of the calendar and card (`dayweave.calendar.hidden-sources.v1`) (DW-006).
- The details header keeps only calendar, 更多 and close. Sync status, connections and the three appearance swatches live in one 更多 popover; appearance applies on click with no page or back button. A dot on 更多 flags sync problems (DW-005).
- The floating strip is now a card that shows only the current title. Elapsed time is a soft light travelling around its edge; completing a session shows a check and a short highlight. Click the card (a press under 4 px) to flip it to its details; drag it to move, on Windows as well as macOS. The thin pull handle and the countdown are gone, from the strip and from the Mac menu-bar item (DW-004).
- Security: the renderer now runs under a strict Content-Security-Policy (no eval, no inline script, no remote loads); PDF import is unchanged (DW-012, ADR 0005).
- Let each connected source be renamed locally without changing provider data.
- Write a redacted diagnostic log (`logs/main.log` in the profile folder) covering start-up, crashes, renderer errors and failed refreshes or connections. Uncaught main-process errors are logged instead of showing a modal error dialog.
- Save window position and size atomically so a crash cannot corrupt `focus-window.json`.
- Engineering: shared IPC channel contract with a contract test, `npm run check` gate with CI on Windows and macOS, `AGENTS.md`, project profile, ADRs and dated work records under `docs/` (DW-001).
- Engineering: split main-process IPC routes, provider ownership, window settings and storage helpers into their own modules (ADR 0004, DW-002). Removing a subscription or imported file now clears it atomically.
- Move setup, Mac testing and release guides to `docs/`, and the double-click launchers to `scripts/` (DW-003).
- Offer Mac menu-bar and freely draggable desktop-strip presentations, with the same event name/countdown, saved floating position, resizing and mode switching.
- Drag directly from the Mac status item to float, and drag back to the top menu bar to dock. Menu-bar popups show details directly without repeating the compact strip.
- Show the Mac event name/countdown only in the active presentation: floating mode leaves just the app icon in the menu bar; docking restores its text.
- Let Windows strips dock and slide across the entire bottom taskbar, keep their dock height and remember their horizontal position. Open the calendar on the available side near screen edges.
- Keep an optional Mac **始终置顶** preference. Clicking outside the panels no longer closes the calendar or collapses details; use the panel controls, Escape or the tray.
- Treat transparent space between and beside the panels as desktop too, including Windows taskbar docking and both Mac modes.
- Give even 1–5 minute events a readable title card, a separate true-duration rail and collision-aware label lanes. Preserve scheduled times and full title/time inspection.
- Simplify the interactive website around Windows taskbar sliding and both Mac presentations; remove redundant helper copy and the homepage update/beta captions.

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
