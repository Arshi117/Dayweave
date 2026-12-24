# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2026-12-24 (DW-027)

- `master` has DW-001 to DW-023; DW-004 to DW-023 arrived with PR 3, merged
  2026-12-22. All public history was rewritten that day (DW-022, DW-023), so
  older commit hashes no longer resolve.
- DW-024 is done on branch `dw-024-refactor-direction` (local, not pushed).
  ADR 0006 is `accepted`: A-06 to A-09, Q-04, Q-06 and Q-07 (2026-12-22).
- DW-025 (step 1 of ADR 0006) is done on branch
  `dw-025-remove-wallpaper-calendar`, on top of DW-024 (local, not pushed): the
  old wallpaper calendar is deleted.
- DW-026 (step 2) is done on branch `dw-026-one-refresh-rule`, on top of DW-025
  (local, not pushed): what a refresh keeps is one tested rule in
  `src/shared/refresh.ts`. Known gap F-5 is in its record.
- DW-027 (step 3, redesign, no app code) is done on branch
  `dw-027-interface-redesign`, on top of DW-026: the owner chose direction 4
  (`docs/plans/DW-027-sketches/`); the mocks of every screen
  (`docs/plans/DW-027-mocks/`), Windows and Mac, are final and product v2 is approved (owner,
  2026-12-24). Committed locally, not pushed. Next is step 4, first the experiments
  Q-08 and Q-12.
- Gate: `npm run check` (docs, Prettier, ESLint, types, tests, build).
  Electron verifiers and Mac checks are listed in `docs/validation.md`;
  `verify-dock-visibility` fails on this machine for master and the branch
  alike (DW-014, DW-017 records).
- Product: `docs/product/2026-12-23-product-v2.md` P-01–P-16, N-01–N-07 and
  H-01–H-09 approved 2026-12-24; the app still shows v1's screens. Q-03 (README) is done in DW-019; Q-04 and
  Q-05 are answered in ADR 0006; Q-01 and Q-02 still wait for the owner.
- Do not remove the worktree `.claude/worktrees/nifty-bose-8f0bdc` yet: 133
  files there have uncommitted changes, and the content of at least 26 is not in
  the history of `master`. The owner decides after they are reviewed.
