# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2026-12-17 (DW-015)

- `master` has DW-001 to DW-003. Branch `refactor/notes-engineering` adds
  DW-014 (merge of the stranded design branch: DW-004 to DW-013) and the
  course-notes refactor (DW-015 onward). Nothing on it is pushed.
- Gate: `npm run check` (docs, types, tests, build). Electron verifiers and
  Mac checks are listed in `docs/validation.md`; `verify-dock-visibility`
  currently fails on this machine for master and the branch alike.
- Open product question: no approved product decision doc yet (one-line
  promise, non-goals, screen states). See the latest record for its status.
- Worktree `.claude/worktrees/nifty-bose-8f0bdc` and branch
  `claude/nifty-bose-8f0bdc` can be removed once this branch is merged, with
  the owner's word.
