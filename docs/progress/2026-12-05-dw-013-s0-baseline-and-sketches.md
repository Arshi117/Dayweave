# DW-013 S0 Baseline screenshots and design sketches

Date: 2026-12-05 · Branch: `claude/nifty-bose-8f0bdc` · Plan:
`docs/plans/DW-013-design-revision.md` · Status: done locally; D1–D3
decided, D4 (logo) and D5 pending

## Goal

Record the current UI as a "before" set, then show the proposed direction as
interactive sketches the owner can choose from. No production code changes.

## Changes

- `scripts/capture-ui-preview.cjs`: Electron capture tool. Without a URL it
  walks the UI preview (`npm run preview:ui`, synthetic fixtures, temporary
  profile) through 7 states in two appearances. With a URL it saves one image
  per `section.block` of a sketch page. The window is shown at opacity 0,
  unfocusable and click-through: hidden windows did not repaint after a large
  layout change, so the calendar came out blank.
- `docs/evidence/dw-013-before/`: 14 PNGs (paper and graphite: connections
  home, source management, strip, details, sync status, appearance page,
  calendar).
- `docs/plans/DW-013-sketches/index.html`: one self-contained page (no
  dependencies, not part of the build) with the proposed tokens and five
  interactive sections:
  1. Card with ambient edge progress and completion check, three D1 variants
     (flip, pull tab, grow in place); click vs drag separated by a 4 px
     threshold.
  2. Detail panel with three header buttons; sync, connections and appearance
     in one popover; appearance applies on click.
  3. Connections as one list with in-place expansion and one "完成".
  4. Week-first calendar: one header row, legend chips (D3 a), collapsible
     task tray, drag a task into a slot and confirm in place, no grid lines.
  5. Edge resize with no visible grip.
  `?demo=paper|graphite` opens every state at once for screenshots.
- `docs/evidence/dw-013-sketches/`: 12 PNGs, sections 1–6 in both themes.

Proposed tokens (in the sketch's `:root`): spacing 4/8/12/16/24/32, radii
10/16/22/pill, durations 140/240/420 ms with one easing, surface tones
`page / surface / raised / sunken` instead of border colours, two shadow
levels, a `glow` colour for progress. No `--line` token.

## Evidence

- `npm run check`: typecheck clean, 69/69 tests, build succeeded (no app code
  changed).
- Baseline: `npx electron scripts/capture-ui-preview.cjs
  docs/evidence/dw-013-before` with the preview server on 5174.
- Sketches: served with `npx vite docs --port 5180`, then
  `npx electron scripts/capture-ui-preview.cjs docs/evidence/dw-013-sketches
  paper demo=paper http://localhost:5180/plans/DW-013-sketches/index.html`
  (and `graphite`). Every interactive state was also exercised in the browser
  pane: flip/pull/grow open and close, popover theme switch, source row
  expansion, task drag and drop with confirm.

## Not covered

- Native surfaces: Windows taskbar dock and the Mac menu bar cannot be shown
  in the browser preview; the dock preview page rendered without the strip
  and was left out. S1 will capture them on the real app.
- The third appearance (冷灰/silver) has no sketch theme yet (D2).
- In the flip variant the progress glow runs mirrored on the back face; to
  fix in S1 if D1 = (a).

## Findings

- Electron 38 on Windows exits with code 127 when an `http(s)` argument is
  followed by another argument; the capture script takes the URL last.
- `.claude/launch.json` (local, untracked) defines the `ui-preview` and
  `design-sketches` servers for the desktop app's browser pane.

## Owner review of the sketch (same day)

Decisions: D1 = (a) flip; D2 = keep three appearances; D3 = (b) control in
connections only; D4 = agent proposes a prominent, minimal logo for a
time-planning tool. Comments drawn on the sketch: remove the countdown from
the card; dropping a task into the calendar must not show any prompt.

Sketch updated accordingly: only the flip variant remains, with no countdown
(front or back); the edge light is drawn on the non-rotating wrapper so it no
longer mirrors on the back face; silver theme added (toggle and popover
swatch); calendar legend chips removed and a "在日历中显示" switch added to each
expanded source; drop saves immediately and updates the tray count; new
section 6 with logo directions A/B/C at 64/32/24/16 px on light and dark.
Sketch captures re-taken in all three themes as JPEG (21 files, 1.9 MB;
the capture script writes JPEG for sketch URLs and PNG for app states).
Checked in the browser pane: no console errors; a simulated drop leaves no
prompt and the tray shows 2 tasks.

## Next

Owner picks a logo direction (D4) and the order (D5); then S1 or S4.

## Figma copy of the sketch (same day)

The owner asked for an editable Figma file. Created "Dayweave 改版草图 DW-013"
in the owner's team drafts, with one frame per sketch section (7 frames, paper theme) as editable
layers. Made with `scripts/snapshot-sketch-for-figma.cjs`, which freezes the
`?demo=paper` state into static HTML: the flip card is shown front and back
side by side, sprite icons and images are inlined, scripts removed. That HTML
was posted through the Figma MCP `html_to_figma` tool. Checked by screenshot of
sections 1, 4 and 6 in Figma.

Limits: plain layers only (no components or variables); interactions (flip,
drag, popover) are not prototyped; the edge glow comes out as a full outline
instead of a partial arc.

Follow-up (2026-12-06): graphite and silver were imported the same way. The
file now has 21 frames on one page, one row per theme (纸感留白 / 专注胶囊 /
冷灰悬浮) under a row label, each frame named `<theme> / <section>` and filled
with that theme's page colour so light headings stay readable on the canvas.
Checked by screenshot of graphite section 2 and silver section 4.

## Owner comments in Figma (2026-12-06)

Read with the Figma MCP `get_comments` (4 threads on page v1):
1. Section 3, Google expanded: too many controls. Now three quiet rows
   (show-in-calendar switch, 包含的日历 3 个 ›, disconnect) with no name field
   and no manual update; same pattern for the other sources.
2. Section 3, "+ Google 账号 / + 微软账号": removed; connect and file import
   moved into a "+" menu next to the link field.
3. Section 6: logo B chosen (D4), card marked "已选".
4. Section 7: D5 was unclear; reworded as a plain question.

All three themes share one HTML file, so each change applies to paper,
graphite and silver alike. The Figma file keeps the original on page
"v1 · 原稿（含评论）" so the comment pins stay attached, and the revised 21 frames
are on page "v2 · 按评论修改 2026-12-06". Sketch evidence JPEGs re-captured in
all three themes. Checked section 3 in Figma for graphite and silver.
