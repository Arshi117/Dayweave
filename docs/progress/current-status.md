# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2026-12-17 (DW-018)

- `master` has DW-001 to DW-003. Branch `refactor/notes-engineering` adds
  DW-014 (merge of the stranded design branch: DW-004 to DW-013) and the
  course-notes refactor DW-015 to DW-018. Nothing on it is pushed.
- Gate: `npm run check` (docs, Prettier, ESLint, types, tests, build).
  Electron verifiers and Mac checks are listed in `docs/validation.md`;
  `verify-dock-visibility` fails on this machine for master and the branch
  alike (DW-014, DW-017 records).
- Waiting on the owner: approval by ID of
  `docs/product/2026-12-17-product-v1.md` (P-01–P-07, N-01–N-07) and answers
  to its open questions Q-01–Q-05. Until then it is `proposed`.
- Worktree `.claude/worktrees/nifty-bose-8f0bdc` and branch
  `claude/nifty-bose-8f0bdc` can be removed once this branch is merged, with
  the owner's word.
