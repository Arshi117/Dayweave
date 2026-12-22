# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2026-12-22 (DW-023)

- `master` has DW-001 to DW-003. Branch `refactor/notes-engineering`, pushed
  to `origin` 2026-12-22, adds DW-014 (merge of the stranded design branch:
  DW-004 to DW-013), the course-notes refactor DW-015 to DW-019, DW-020
  (decision docs and progress records need frontmatter; 26 older files stay
  in `FRONTMATTER_BASELINE`, no backfill) and DW-021 (private details
  scrubbed, author email rewritten before the push). DW-022 rewrote all
  public history (`master`, this branch, `gh-pages`, both tags) to drop the
  developer's university; every commit hash changed. DW-023 cleaned the
  older commits of this branch the same way and opened it as a PR to
  `master`; merging waits for the owner.
- Gate: `npm run check` (docs, Prettier, ESLint, types, tests, build).
  Electron verifiers and Mac checks are listed in `docs/validation.md`;
  `verify-dock-visibility` fails on this machine for master and the branch
  alike (DW-014, DW-017 records).
- Product: `docs/product/2026-12-17-product-v1.md` P-01–P-07 and N-01–N-07
  approved 2026-12-18. Q-03 (README) is done in DW-019; Q-01, Q-02, Q-04
  and Q-05 still wait for the owner.
- Worktree `.claude/worktrees/nifty-bose-8f0bdc` and branch
  `claude/nifty-bose-8f0bdc` can be removed once this branch is merged, with
  the owner's word.
