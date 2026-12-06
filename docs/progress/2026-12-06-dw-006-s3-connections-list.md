# DW-006 S3 Connections as one list

Date: 2026-12-06 · Branch: `claude/nifty-bose-8f0bdc` · Plan:
`docs/plans/DW-003-design-revision.md` (slice S3, decision D3, owner Figma
comments) · Status: done locally, not pushed

## Goal

F6 and F7: connections were nested pages (添加 → 管理 → source → back,
"通过账号连接" → account page → back) with two different back buttons, and the
panel height jumped between them. Make it one list with exactly one way back.

## Changes

- `src/renderer/src/components/ImportConnections.tsx` rewritten:
  - Top: link field, 添加, and a **+** menu (导入文件（.ics / PDF）,
    连接 Google 日历, 连接 Microsoft To Do). The "通过账号连接" disclosure and
    the separate account buttons are gone. Escape or an outside click closes
    the menu only.
  - Below: 已连接 N 个来源 and every source as a row (name, status such as
    "5 分钟前更新", 本地文件, 需要检查, 需重新登录). A row expands in place:
    在日历中显示 switch; Google 包含的日历 / Microsoft 包含的清单 (count, opens
    the picker); 替换文件 for files; 重新登录 when a login expired; the error
    with 重试 only after a failure; warnings; "双击名称可改名" and 断开 / 移除.
  - Rename: double-click the name, or F2 on the row (`aria-keyshortcuts`).
    No name field or pencil in the detail. Focus returns to the row.
  - Setup (Google, Microsoft), file import/replace and the PDF preview open in
    one sheet with a title and a single 完成. The texts 返回来源管理 and
    返回添加来源 no longer exist.
  - Google and Microsoft account rows disconnect (`disconnectGoogle`,
    `disconnectMicrosoft`, existing IPC); feeds and files are removed.
- Header (`FocusBar.tsx`): the back arrow 返回当前安排 is replaced by a 完成
  text button, as in the S0 sketch. While a sheet is open, the header's 完成
  hides so only the sheet's 完成 is visible.
- `GoogleConnection.tsx`, `TaskConnections.tsx` (Microsoft): heading and
  rename removed (the sheet carries the name); the always-visible 刷新 became
  重试, shown only when the list is empty or failed.
- `SourceNameEditor.tsx` is now an always-open form with `onClose`.
- D3, per-source visibility:
  - new `src/shared/source-visibility.ts`: key
    `dayweave.calendar.hidden-sources.v1`, `hiddenSourcesFromStorage`
    (validates ids, dedupes, caps at 100), `setSourceVisible`;
  - `SOURCE_ID_PATTERN` exported from `source-names.ts` and shared;
  - `combinedImports` takes the hidden list: hidden sources still report sync
    state and errors but add no events or tasks (calendar, card, task list);
  - FocusBar persists the list, syncs it across windows through the storage
    event, and a removed source is made visible again.
  The calendar's own 全部安排 select stays until S4 removes it.
- Layout: new `connections.css`. The panel keeps `min-height: 400px` and
  `scrollbar-gutter: stable` in connections, so expanding a row or opening the
  + menu does not resize the frame. Reduced motion disables the row and menu
  animations.
- `scripts/verify-calendar-imports.cjs` rewritten for the new flow. All 14
  existing behaviours are kept; two checks were added: "one list with in-place
  rows and a single sheet close" and "per-source calendar visibility persists".
  "Refresh preserves names" now calls `refreshCalendarLink` through the
  bridge, because the UI no longer has a refresh button.
- `scripts/capture-ui-preview.cjs`: captures row, + menu and sheet, in all
  three appearances.
- README and CHANGELOG updated.

No new IPC channel, main-process change or runtime dependency. New storage
key only (no format change to existing keys).

## Evidence

- `docs/evidence/2026-12-06-dw-006-check.txt`: `npm run check` (75/75
  tests), `verify-calendar-imports` 16/16, `verify-renderer-csp`,
  `verify-dock-visibility`.
- `docs/evidence/dw-006-after/`: list, expanded row, + menu and sheet in
  paper, graphite and silver.

## Not covered

- `verify-bottom-dock.cjs` still stops at its pre-existing
  `focus:outside-click` step (since DW-001); not re-run for S3. S3 does not
  touch docking.
- `verify-macos.cjs` and real-Mac checks (no Mac).
- Real Google and Microsoft sign-in (needs live accounts); the flows were
  driven with state fixtures.
- Screen reader walk-through (NVDA/VoiceOver) not done. Roles: rows use
  `aria-expanded`/`aria-controls`, the visibility control is `role="switch"`.
- Double-click rename is mouse-only by nature; F2 is the keyboard path, which
  is not discoverable beyond the row tooltip.
