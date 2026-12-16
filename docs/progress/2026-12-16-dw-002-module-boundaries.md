# DW-002 Module boundaries

Date: 2026-12-16 · Branch: `refactor/engineering` (at 441e957) ·
Status: in progress

## Request

Owner, 2026-12-16: "帮我重构dayweave，我们的开发应该遵循我的那些skills"
(refactor Dayweave following the owner's skills). Handled with the
system-architecture skill: task sorted as a refactor with no product change,
so no intent or product-design step is needed.

## Done so far

- Read AGENTS.md, profile, ADR 0001–0003, DW-001 record; measured hotspots.
- Drafted ADR 0004 (A-01…A-05, state Proposed) and plan
  `docs/plans/DW-002-module-boundaries.md`.
- Baseline `npm run check`: typecheck clean, 65/65 tests, build ok.

## Findings

- ADR 0002 deviation: `calendar-file.ts:92` and `calendar-subscription.ts:181`
  clear files without `*.tmp` + rename (fixed by A-03 if approved).
- Working tree has an uncommitted change truncating
  `docs/evidence/2026-12-05-dw-001-check.txt` to one line, and an untracked
  `frank_recommend.mp4` (7 MB). Not touched; owner to decide.

## Approval

Owner, 2026-12-16: "批准 A-01 到 A-05" — ADR 0004 accepted; plan slices
1–6 started, one local commit per slice.
