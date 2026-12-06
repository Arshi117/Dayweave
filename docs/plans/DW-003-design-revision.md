# DW-003 Design revision after instructor review

Status: S0 done (`docs/progress/2026-12-05-dw-003-s0-baseline-and-sketches.md`); S1 done as DW-004 (`docs/progress/2026-12-06-dw-004-s1-strip-card.md`); S2 done as DW-005 (`docs/progress/2026-12-06-dw-005-s2-detail-panel.md`); S3 done as DW-006 (`docs/progress/2026-12-06-dw-006-s3-connections-list.md`); S4 done as DW-007 (`docs/progress/2026-12-06-dw-007-s4-calendar-week.md`); S5 done as DW-008 (`docs/progress/2026-12-06-dw-008-s5-resize-edges.md`); S6 done as DW-009 (`docs/progress/2026-12-06-dw-009-s6-logo-and-website.md`); D1–D5 decided · Input:
`docs/product/2026-12-05-instructor-review.md` (F1–F12)

## Goal

Rework Dayweave's interaction and visual design along the instructor's review
so that the strip, detail panel, connections and calendar are calmer, flatter
and easier to use, without losing any behaviour users have today. The website
demo and logo follow the app.

Not a goal: new data sources, sync changes, new storage formats, or a
framework change. Renderer and CSS do most of the work; main-process changes
only where window sizes or dock geometry must follow the new shapes.

## Design principles (apply to every slice)

| # | Principle | From |
| --- | --- | --- |
| P1 | No decorative lines. A line or border appears only where it separates two things that would otherwise be confused; prefer spacing, surface tone and shadow. | F2, F10, F11 |
| P2 | One level. No page that needs its own back button; use a popover, an in-place expansion or a single sheet with one close/back. Never two back controls on screen. | F6, F9 |
| P3 | Few controls per surface. Each surface shows only the actions needed at that moment; the rest move to one overflow or to the place where they are used. | F5, F8 |
| P4 | Stable layout. Opening or expanding something never makes a frame shrink or a scrollbar appear unexpectedly (`scrollbar-gutter: stable`, fixed-height regions, overlays instead of reflow). | F7 |
| P5 | Motion explains state. Progress, completion and expansion are shown with motion that has a clear start and end; all motion respects `prefers-reduced-motion`. | F1, F3 |
| P6 | Calendar's job: see the week at a glance and drag a task to a day and time. | F8 |

## Behaviour that must survive

Each slice lists which of these it touches and proves they still work.

- Strip: drag anywhere to move; Windows taskbar dock and horizontal slide;
  Mac menu-bar item and floating strip; current title and countdown; Escape
  collapses; first-use hints.
- Details: complete, extend 15 min, concurrent events, next item, conflict
  note, task selection and completion, sync status with retry.
- Connections: add link (validation and error messages), import ICS/PDF with
  preview, Google / Microsoft / TickTick connect, rename, remove, source count.
- Calendar: week navigation, today, create/edit local event, inspect imported
  event, open in Google, drag a task to a slot, source filter, warnings,
  resize, all-day row.
- Appearance choice persists (`dayweave.appearance.v1` stays; options may
  change only with a migration).
- Storage keys and IPC contract unchanged unless a slice says otherwise.

## Slices, in order

Each slice is its own task ID, branch-local commits, a progress record, and
before/after screenshots in `docs/evidence/`. A slice is done when its checks
pass and the owner has looked at the screenshots.

### S0 Baseline and design sketch (DW-003)

- Capture screenshots of every current surface (strip, details, connections
  home/manage/detail, appearance, calendar, dock, Mac menu bar) in a temp
  profile as the "before" set.
- Define tokens for the new look in one place: spacing scale, radii, surface
  tones, shadow levels, motion durations; remove border tokens that only draw
  decoration (P1).
- Build quick HTML/CSS sketches of the new strip card, detail panel and
  calendar in `npm run preview:ui`, for owner choice on the open decisions
  below. No production code changes yet.
- Checks: `npm run check`; sketches open in the browser preview.

### S1 Strip as a card with ambient progress (F1, F3, F4) — DW-004, done

- Replace the thin progress bar with a soft glow that travels around the
  card's edge in proportion to elapsed time; on completion it closes into a
  check mark and a short highlight, then settles.
- Reshape the long capsule into a compact card (title, countdown); size stays
  user-resizable within new limits.
- Expansion: click to flip (D1). A click is a press that moves less than
  4 px; anything longer drags the window. Remove the thin pull handle. The
  card face shows the title and edge light only; time range, next item and
  actions are on the back. A click on blank space of the back (no control
  under it) flips it back (owner, 2026-12-06, DW-010).
- Taskbar dock and Mac menu-bar presentations get the same card language
  without outlines (F11).
- Checks: `npm run check`; `verify-calendar-imports.cjs` (uses `.focus-pill`
  and `focus:open-settings`, update selectors in the same commit);
  `verify-dock-visibility.cjs`; `verify-bottom-dock.cjs` after its known
  pre-existing failure is resolved; reduced-motion screenshot; Mac checks
  from `MAC_TESTING.md` listed as not run if no Mac is available.

### S2 Detail panel: fewer controls, popovers (F5, F9) — DW-005, done

- Header keeps at most: calendar, one "more" menu, close. Sync status,
  appearance and connections move into the "more" menu or a popover.
- Appearance becomes a small popover with three swatches applied on click; no
  page, no back button.
- Remove the in-panel appearance page and its `ArrowLeft` back path.
- Checks: `npm run check`; keyboard and screen-reader labels kept;
  verifier selectors updated (`button[aria-label=同步状态]` etc.).

### S3 Connections without nested pages (F6, F7)

- One list: connected sources first, "add" field and "import file" at the top.
  Source details expand in place (or open one sheet with a single close);
  provider-specific setup (Google, Microsoft, TickTick, PDF/ICS preview) uses
  the same sheet. Exactly one back/close control visible at any time.
- Fixed panel height with `scrollbar-gutter: stable`; nothing reflows the
  frame when a row expands.
- Checks: `npm run check`; `verify-calendar-imports.cjs` rewritten for the new
  flow but keeping all 14 behaviours it covers today (the button texts
  `返回来源管理` / `返回添加来源` disappear, so its steps change); PDF preview
  still renders.

### S4 Calendar drawer rebuilt around the week (F8)

- The week grid is the first and largest thing; no scrolling needed to see
  it at the default size.
- One quiet header row: week label with previous/next, "today". Remove the
  separate date-range line and the "全部安排" select; source visibility moves
  to a per-source switch in connections (D3).
- Tasks live in a slim tray (collapsible) from which they are dragged into a
  day and time; the drop saves the local event immediately with no prompt
  (owner comment). Undo is through editing or deleting the event.
- Event inspection as a small popover next to the event, not a side panel.
- Remove decorative grid lines; hours shown by alternating tone or ticks.
- Checks: `npm run check`; existing calendar tests in `tests/`; new pure
  tests for any slot/drop logic moved to `src/shared/`; verifier updated;
  screenshots at short (<520 px) and tall sizes.

### S5 Resize and edge affordances (F10)

- Replace visible resize grips with invisible edge hit areas plus cursor
  change and a brief edge highlight while dragging.
- Checks: `npm run check`; manual resize on Windows; dock verifiers.

### S6 Logo and website (F12)

- New simple logo mark (owner provides or approves a direction), regenerated
  `build/icon.*` via `scripts/create-icon.ps1`.
- Update `marketing/site` demo to the new UI after S1–S5 land.
- Checks: icon renders at 16/32/256 px; website demo walk-through matches the
  app; release notes in `CHANGELOG.md`.

## Decisions

| ID | Question | Decision (owner, 2026-12-05) |
| --- | --- | --- |
| D1 | How does the card open details? | (a) Click to flip. The front shows only the title and the edge light; no countdown on the card, nor in the Mac menu-bar item (2026-12-06). |
| D2 | Keep three appearances? | Keep all three (paper, graphite, silver). |
| D3 | Where does the calendar source filter go? | (b) Only in connections: a per-source "在日历中显示" switch; no filter in the calendar. |
| D4 | Logo | B, the letter D holding a time block (owner, 2026-12-06, Figma comment). Prominent and minimal; S6 builds `build/icon.*` from it. |
| D5 | Order | Card first (owner, 2026-12-06): S1 → S2 → S3 → S4 → S5 → S6. |

Owner comments on the S0 sketch, also binding for S1/S4:
- No remaining-time countdown on the card face.
- Dropping a task into the calendar saves it at once, with no confirmation
  prompt; the source app's task is unchanged.

Owner comments in Figma (2026-12-06), binding for S3:
- An expanded source shows at most a few quiet setting rows: "在日历中显示"
  switch, Google's "包含的日历" (count, opens the picker), and disconnect or
  remove. No name field (rename by double-clicking the name) and no
  "现在更新" (sync is automatic; a "重试" appears only after a failure).
- No separate "+ Google 账号 / + 微软账号" buttons. Connecting Google
  Calendar or Microsoft To Do and importing a file move into one "+" menu
  beside the link field, so the connect behaviour survives with fewer
  controls.

## Permissions and limits

- Local commits only; pushing, PRs and releases need explicit approval
  (AGENTS.md).
- No new runtime dependency without an ADR; animation is done with CSS/SVG.
- Storage keys stay; any format change needs a new key or a migration plus
  a test.

## Stop condition

Stop and ask the owner when a slice would remove a behaviour listed above,
when a verifier cannot be kept equivalent, or after S0 before any production
change (to choose D1–D5 from the sketches).
