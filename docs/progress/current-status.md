# Current status

Snapshot for a new session; replace it, do not append. History lives in the
dated records and `task-index.md`.

Updated: 2027-01-02 (DW-050)

- What is merged, what is not and what can be deleted: `npm run task-id -- status`. It is not written here.
- "验收" closes a task, and tasks may run side by side (DW-036; rules in `AGENTS.md`).
- All public history was rewritten on 2026-12-22 (DW-022, DW-023), and that of DW-027 to DW-030 on 2026-12-25, so
  older commit hashes no longer resolve.
- ADR 0006 is `accepted`: A-06 to A-09, Q-04, Q-06 and Q-07 (2026-12-22). Known gap F-5 is in
  the DW-026 record.
- DW-027 (redesign, no app code): the owner chose direction 4 (`docs/plans/DW-027-sketches/`); the mocks of every screen
  (`docs/plans/DW-027-mocks/`), Windows and Mac, are final and product v2 is approved (owner, 2026-12-24).
- DW-028 (experiments, no app code): verdicts in `docs/architecture/prototype/`. Its two choices are answered.
- DW-029: the new interface, its three windows and the taskbar text. ADR 0007 is accepted in part (A-11, A-12, A-14).
  What was not checked is in its record.
- DW-030: the owner wants the mocks exactly. ADR 0008 (A-15 to A-21, Q-14, Q-16) is `accepted` (2026-12-25): web pages in
  Tauri, Windows only for now, glass of our own, everything outside the page anew in Rust; the Mac waits (owner,
  2026-12-25). Four technologies were measured on Windows, Tauri and Electron on macOS 15 and 26 (GitHub's runners); on
  Windows both are exact, on a Mac only Electron. F-6: the app is busy at rest.
- DW-031 (step 1 of ADR 0008), the Tauri shell: accepted. All criteria pass but one: the taskbar text lay on an icon in 1
  of 710 looks; the owner accepts that for now.
- DW-032 (step 2): accepted 2026-12-26. `npm run verify:design` compares the app's page with the mocks and listed 322
  differences. On the preview engine (Edge Beta 160) the list and the app are the same.
- DW-033 (step 3): links, files, Google, Microsoft To Do, storage and log in Rust; accepted 2026-12-26. Real accounts were
  not tried.
- DW-034 (step 4): the first start of the Tauri app takes over what the owner added in the Electron app; accepted
  2026-12-26. A copy of the owner's real folder was opened; the record says what it showed.
- DW-035 (step 5) is done (owner, 2026-12-27): of 322 differences none is left and none is accepted; where the mocks disagree with
  themselves, the written documents decided (C-01 to C-08 in its record).
- DW-038 (step 6): the installer (`npm run dist:win`, version 0.2.0, nothing published); Electron and the Mac build are out of
  the repository. Its record says what was tried on a clean Windows and what was not. Left of ADR 0008:
  the website still offers 0.1.2 and is built from the interface before DW-029.
- DW-037: the mocks are changed from the owner's notes and final again; accepted 2026-12-28.
- DW-039: the app has the design of DW-037 (rows 1 to 16, 18 and 19 of `docs/plans/DW-037-app-changes.md`), version 0.3.0; accepted
  2026-12-29. What was not checked is in its record.
- DW-040: row 17, updates (ADR 0009), version 0.4.0; accepted 2026-12-29. The app finds, loads and installs its next version, only with the owner's
  signature. Nothing is published, and 0.3.0 cannot update itself: 0.4.0 is installed by hand once. Its record says what the first
  real release has to show.
- DW-041: 0.4.0 is built, signed and a draft on GitHub, **not published**: the owner tries it first; accepted 2026-12-31.
- DW-042 and DW-043: the six small problems of that trial are fixed, accepted 2026-12-31 and 2026-12-30. They reach the owner with
  0.4.1, part A4 of `docs/plans/DW-042-fix-plan.md`.
- DW-044: with the text in the taskbar on and nothing changing, the app uses about 0.2 % of one core; accepted 2027-01-01. It comes with
  0.4.1 too. Open: the text lay on an icon for 0.4 s once in `check_shell text`, cause not known; a task of its own.
- DW-045: 0.4.1 holds DW-042 to DW-044. Signed and installed on the owner's computer, all six lines fixed; accepted 2027-01-01.
  `verify:design` runs whole again, in about a minute on a computer that is not busy.
- DW-046: **0.4.1 is public** since 2027-01-01, [the newest release](https://github.com/Arshi117/Dayweave/releases/tag/v0.4.1) on GitHub; 0.4.0
  stays a draft. An update from GitHub itself is first seen with the next version. Open: after a press on the taskbar the text was once covered
  for 535 ms (limit 500); the owner accepted it for 0.4.1. A new app icon was tried and dropped by the owner the same day. Accepted 2027-01-01.
- DW-049: 语言 (中文 or English) and two shortcuts to record in 通用 (P-19, P-20), accepted 2027-01-02. In no release yet. Open: recording with
  a real keyboard in the real app, and the checks that take the screen, were not run.
- DW-050: the window of an event in the week shows its title, time, place, calendar and notes; several all-day events
  are a list with the details of one beside it. All-day events can be dragged into the hours, and own
  events to another day and up into the all-day row. Waits for the owner's acceptance. In no release yet.
- Open: a clearer glass than the mocks have was tried (`docs/architecture/prototype/2026-12-27-clearer-glass.md`,
  inconclusive); the owner has not chosen, so app and mocks keep their values. It would be a task of its own.
- Gate: `npm run check` (docs, Prettier, ESLint, types, tests, build).
  Everything outside it is in `docs/validation.md`.
- Product: `docs/product/2026-12-23-product-v2.md` P-01–P-16, N-01–N-07 and
  H-01–H-09 approved 2026-12-24; built in DW-029. Q-03 (README) is done in DW-019; Q-04 and
  Q-05 are answered in ADR 0006; Q-01 and Q-02 still wait for the owner.
- Do not remove the worktree `.claude/worktrees/nifty-bose-8f0bdc` yet: 133
  files there have uncommitted changes, and the content of at least 26 is not in
  the history of `master`. The owner decides after they are reviewed.
