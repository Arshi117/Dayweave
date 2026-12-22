# DW-014 Merge the stranded design branch

Date: 2026-12-17 · Branch: `refactor/notes-engineering` (from `master` at
b66d3f7) · Status: merged locally, not pushed

## Request

Owner, 2026-12-17: asked to refactor the project after the agent read the global
skills and the course notes. The agent found `claude/nifty-bose-8f0bdc` (worktree
`.claude/worktrees/nifty-bose-8f0bdc`) holding 18 unmerged commits from
2026-12-05 to 2026-12-07. Owner chose "先合并再重构".

## What was stranded

Forked from `master` at f7bf43c (DW-001). Renderer CSP, the design revision
reviewed by the course instructor, and slices S1–S6 plus two follow-ups:
flip card with edge-light progress, 更多 popover, one-list connections with
per-source visibility, week-centred calendar drawer with task tray, invisible
resize edges, logo B, blank-click flip-back, filterless task tray.

## ID clashes and how they were resolved

`master` later reused DW-002, DW-003 and ADR 0004 for different work. History
was not rewritten; the branch's files and text were renumbered instead:

| On the branch | Now | Meaning |
| --- | --- | --- |
| DW-002 | DW-012 | Renderer Content-Security-Policy |
| DW-003 | DW-013 | Design revision: S0 baseline, sketches, D1–D3, logo choice |
| ADR 0004 (CSP) | ADR 0005 | Renderer Content-Security-Policy |

Commit subjects on the branch still say `[DW-002]`/`[DW-003]` for commits dated
2026-12-05 to 2026-12-06; `docs/progress/task-index.md` (DW-015) maps them.
DW-004 to DW-011 did not clash and keep their numbers.

## Conflicts resolved

- `src/main/focus-window.ts`: kept master's split (IPC in `ipc-routes.ts`,
  providers in `Sources`) and applied the branch's manual card drag on Windows,
  `STRIP_CLICK_SLOP`, early pointer reader and the `manualDrag` placement flag.
- `src/renderer/src/FocusBar.tsx`: kept master's `useSources` and `storage.ts`;
  added the branch's hidden sources (`readHiddenSources`, passed into
  `useSources` and `combinedImports`), edge light, flip card and 更多 menu.
  The countdown and the old sync-status header are gone as on the branch.
- `scripts/verify-bottom-dock.cjs`: branch steps (更多 popover) with master's
  `focus:collapse` ending, since outside-click dismissal stays removed (3c703c8).
- `README.md`, `docs/MAC_TESTING.md`: branch wording for the card; master's
  outside-click behaviour and `docs/` paths.
- Project profile and ADR index: both ADRs listed.

## Evidence

`docs/evidence/2026-12-17-dw-014-merge-verify.txt`: `npm run check` clean
(102/102 tests, build ok); four Electron verifiers pass.

## Not passing / not run

- `scripts/verify-dock-visibility.cjs` times out at the recovery raise. An
  unmodified `master` build fails the same way on this machine today, so the
  cause is the local taskbar state, not this merge. Re-run on a clean desktop.
- Real-Mac checks (`docs/MAC_TESTING.md`): no Mac available.

## Left as is

The worktree folder and branch `claude/nifty-bose-8f0bdc` still exist; after
this merge lands on `master` they can be removed with the owner's word.
