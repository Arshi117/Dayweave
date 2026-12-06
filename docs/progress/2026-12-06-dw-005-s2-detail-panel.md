# DW-005 S2 Detail panel: fewer controls, one popover

Date: 2026-12-06 · Branch: `claude/nifty-bose-8f0bdc` · Plan:
`docs/plans/DW-003-design-revision.md` (slice S2) · Status: done locally,
not pushed

## Goal

F5 and F9: the details header had five icons (sync, calendar, appearance,
connections, close) and appearance was a separate page with its own back
button. Keep only what is needed at that moment.

## Changes

- Header (`src/renderer/src/FocusBar.tsx`): calendar, 更多 (…) and close. The
  label reads 现在 during a session. The back arrow remains only on the
  connections page, which S3 replaces.
- New `src/renderer/src/components/MoreMenu.tsx`, one popover with:
  - a 同步状态 row showing the summary; it expands in place to the existing
    per-source list (`SyncStatus`, retry and manage unchanged);
  - 连接与导入, which opens the connections page and closes the popover;
  - 外观: three swatches (`role="radio"`) that apply on click and leave the
    popover open, so the change is seen at once.
  Escape closes only the popover and returns focus to 更多; a click
  anywhere outside closes it. A dot on 更多 flags a source with an error or
  an expired login (previously the sync icon turned orange).
- Removed the appearance page (`AppearancePicker.tsx`, its styles and the
  `appearanceOpen` state) and its back path. The appearance storage key
  `dayweave.appearance.v1` and its three values are unchanged.
- Stable layout (P4): while the popover is open the panel keeps a minimum
  height. The sync list scrolls inside the popover (168 px), so nothing in the
  panel reflows and no panel scrollbar appears.
- Header button styles now target direct children only, so popover items are
  not shrunk to icon size.
- Verifiers: `verify-calendar-imports.cjs` opens 更多 before 同步状态;
  `verify-bottom-dock.cjs` checks connections and appearance through the
  popover. `capture-ui-preview.cjs` captures `05-more-menu` and
  `06-more-sync-status` instead of the old sync and appearance pages.
- README and CHANGELOG updated.

No IPC, storage or main-process change. No new pure logic, so no new unit
test; the test count stays at 72.

## Evidence

- `docs/evidence/2026-12-06-dw-005-check.txt`: `npm run check`, verifier
  results, and the browser-pane interaction result (sync expands, swatch
  applies and persists, Escape and outside click close only the popover,
  connections entry works, header has exactly three buttons).
- `docs/evidence/dw-005-after/`: details, popover, and popover with sync
  expanded, in paper and graphite.

## Not covered

- `verify-bottom-dock.cjs` as committed still stops at its pre-existing
  `focus:outside-click` step. The new S2 steps were run in a temporary copy
  without those steps (see evidence).
- Screen-reader walk-through with NVDA or VoiceOver was not done. Roles and
  labels were checked in the accessibility tree.
- Mac checks (no Mac).
- `marketing/demo/demo-bridge.js` still clicks `切换外观`; the website demo is
  updated in S6.

## Next

S3: connections as one list without nested pages, which also removes the
last back arrow from the header.
