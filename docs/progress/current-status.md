# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2026-12-22 (DW-020)

- `master` has DW-001 to DW-003. Branch `refactor/notes-engineering` adds
  DW-014 (merge of the stranded design branch: DW-004 to DW-013) and the
  course-notes refactor DW-015 to DW-019. Branch `dw-020-doc-frontmatter`
  (from it) adds DW-020: decision docs and progress records need frontmatter
  (`docs/README.md`, Frontmatter); 26 older files sit in
  `FRONTMATTER_BASELINE` and stay as they are (owner, 2026-12-22: no
  backfill of finished documents).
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
