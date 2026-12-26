# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2026-12-26 (DW-035)

- `origin/master` has DW-001 to DW-026; DW-024 to DW-026 arrived with PR 4. The local
  `master` is six commits behind it. All public history was rewritten on 2026-12-22 (DW-022,
  DW-023), so older commit hashes no longer resolve.
- ADR 0006 is `accepted`: A-06 to A-09, Q-04, Q-06 and Q-07 (2026-12-22). Known gap F-5 is in
  the DW-026 record.
- DW-027 (step 3, redesign, no app code) is done on branch
  `dw-027-interface-redesign`, on top of DW-026: the owner chose direction 4
  (`docs/plans/DW-027-sketches/`); the mocks of every screen
  (`docs/plans/DW-027-mocks/`), Windows and Mac, are final and product v2 is approved (owner,
  2026-12-24).
- DW-028 (the experiments before step 4, no app code) is done on branch
  `dw-028-glass-and-taskbar-text`, on top of DW-027: verdicts in
  `docs/architecture/prototype/`. Its two choices are answered.
- DW-029 (step 4) is done on branch `dw-029-build-the-design`, on top of DW-028: the new interface, its three windows and the taskbar text. ADR 0007 is accepted in part (A-11, A-12, A-14). What was not checked is in its record.
- DW-030 is done on branch `dw-030-exact-design-architecture`, on top of DW-029. The owner wants the mocks exactly. ADR 0008 (A-15 to A-21, Q-14, Q-16) is
  `accepted` (2026-12-25): web pages in Tauri, Windows only for now, glass of our own, everything outside the page anew in
  Rust; the Mac waits (owner, 2026-12-25). Four technologies were measured on Windows, Tauri and Electron on macOS 15
  and 26 (GitHub's runners); on Windows both are exact, on a Mac only Electron.
  F-6: the app is busy at rest.
- DW-031 (step 1 of ADR 0008, the Tauri shell with made-up data) is built on branch `dw-031-tauri-shell`, on
  top of DW-030, not pushed. All criteria pass but one: the taskbar text lay on an icon in 1 of 710 looks. The owner
  accepts that for now. The Electron checks that show windows are left out: the owner
  will not use Electron any more. Run them if an Electron version is ever released again.
- DW-032 (step 2 of ADR 0008) is done on branch `dw-032-verify-design`, on top of DW-031, not pushed; accepted 2026-12-26.
  `npm run verify:design` compares the app's page with the mocks and listed 322 differences. On the
  preview engine (Edge Beta 160) the list and the app are the same.
- DW-033 (step 3 of ADR 0008) is done on branch `dw-033-sources-in-rust`, on top of DW-032, not pushed: links, files,
  Google, Microsoft To Do, storage and log in Rust; accepted 2026-12-26. Real accounts were not tried.
- DW-034 (step 4 of ADR 0008) is done on branch `dw-034-carry-over`, on top of DW-033, not pushed: the first start of the
  Tauri app takes over what the owner added in the Electron app; accepted 2026-12-26.
- DW-035 (step 5 of ADR 0008) is built on branch `dw-035-work-off-the-differences`, on top of DW-034, not pushed. Of 322
  differences none is left and none is accepted: where the mocks disagree with themselves, the written documents decided
  (C-01 to C-08 in its record). The owner still compares app and mocks. Next: step 6.
- Pushed 2026-12-25 on branch `dw-030-exact-design-architecture`, DW-027 to DW-030 together; not merged. Their
  hashes changed that day, when the reference project was taken out of them.
- Gate: `npm run check` (docs, Prettier, ESLint, types, tests, build).
  Electron verifiers and Mac checks are listed in `docs/validation.md`.
- Product: `docs/product/2026-12-23-product-v2.md` P-01–P-16, N-01–N-07 and
  H-01–H-09 approved 2026-12-24; built in DW-029. Q-03 (README) is done in DW-019; Q-04 and
  Q-05 are answered in ADR 0006; Q-01 and Q-02 still wait for the owner.
- Do not remove the worktree `.claude/worktrees/nifty-bose-8f0bdc` yet: 133
  files there have uncommitted changes, and the content of at least 26 is not in
  the history of `master`. The owner decides after they are reviewed.
