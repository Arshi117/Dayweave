# Task index

One row per task ID. `node scripts/task-id.mjs claim --title "<title>" --slug <slug>`
gives the next ID, with a branch and a folder of its own; never pick a number by hand.
What is merged and what is not: `node scripts/task-id.mjs status` asks git. Status here only
says what git cannot (a task dropped, or merged by another one); otherwise it is `-`.

| ID | Date | Title | Branch | Record | Status |
| --- | --- | --- | --- | --- | --- |
| DW-001 | 2026-12-05 | Engineering baseline | refactor/engineering | 2026-12-05-dw-001-engineering-baseline.md | on master |
| DW-002 | 2026-12-16 | Module boundaries | refactor/engineering | 2026-12-16-dw-002-module-boundaries.md | on master |
| DW-003 | 2026-12-17 | Root folder tidy | chore/root-tidy | 2026-12-17-dw-003-root-tidy.md | on master |
| DW-004 | 2026-12-06 | S1 Strip as a card with ambient progress | claude/nifty-bose-8f0bdc | 2026-12-06-dw-004-s1-strip-card.md | merged by DW-014 |
| DW-005 | 2026-12-06 | S2 Detail panel: fewer controls, one popover | claude/nifty-bose-8f0bdc | 2026-12-06-dw-005-s2-detail-panel.md | merged by DW-014 |
| DW-006 | 2026-12-06 | S3 Connections as one list | claude/nifty-bose-8f0bdc | 2026-12-06-dw-006-s3-connections-list.md | merged by DW-014 |
| DW-007 | 2026-12-06 | S4 Calendar drawer built around the week | claude/nifty-bose-8f0bdc | 2026-12-06-dw-007-s4-calendar-week.md | merged by DW-014 |
| DW-008 | 2026-12-06 | S5 Resize edges without grips | claude/nifty-bose-8f0bdc | 2026-12-06-dw-008-s5-resize-edges.md | merged by DW-014 |
| DW-009 | 2026-12-06 | S6 Logo and website | claude/nifty-bose-8f0bdc | 2026-12-06-dw-009-s6-logo-and-website.md | merged by DW-014 |
| DW-010 | 2026-12-06 | Flip back on a blank click | claude/nifty-bose-8f0bdc | 2026-12-06-dw-010-flip-back-on-blank-click.md | merged by DW-014 |
| DW-011 | 2026-12-07 | Task tray without filters | claude/nifty-bose-8f0bdc | 2026-12-07-dw-011-task-tray-without-filters.md | merged by DW-014 |
| DW-012 | 2026-12-05 | Renderer Content-Security-Policy (commits say DW-002) | claude/nifty-bose-8f0bdc | 2026-12-05-dw-012-renderer-csp.md | merged by DW-014 |
| DW-013 | 2026-12-05 | Design revision: S0 baseline and sketches (commits say DW-003) | claude/nifty-bose-8f0bdc | 2026-12-05-dw-013-s0-baseline-and-sketches.md | merged by DW-014 |
| DW-014 | 2026-12-17 | Merge the stranded design branch | refactor/notes-engineering | 2026-12-17-dw-014-merge-design-branch.md | on master |
| DW-015 | 2026-12-17 | Engineering skeleton from the course notes | refactor/notes-engineering | 2026-12-17-dw-015-engineering-skeleton.md | on master |
| DW-016 | 2026-12-17 | Format and lint in the check gate | refactor/notes-engineering | 2026-12-17-dw-016-format-and-lint.md | on master |
| DW-017 | 2026-12-17 | Split the largest source files | refactor/notes-engineering | 2026-12-17-dw-017-split-large-files.md | on master |
| DW-018 | 2026-12-17 | Product decision doc (proposed) | refactor/notes-engineering | 2026-12-17-dw-018-product-decisions.md | on master |
| DW-019 | 2026-12-18 | README matches the card (Q-03) | refactor/notes-engineering | 2026-12-18-dw-019-readme-card.md | on master |
| DW-020 | 2026-12-22 | Doc frontmatter standard and check | dw-020-doc-frontmatter | 2026-12-22-dw-020-doc-frontmatter.md | on master |
| DW-021 | 2026-12-22 | Scrub private details before the first push | refactor/notes-engineering | 2026-12-22-dw-021-scrub-before-push.md | on master |
| DW-022 | 2026-12-22 | Remove the developer's university from the research doc | refactor/notes-engineering | 2026-12-22-dw-022-remove-university.md | on master |
| DW-023 | 2026-12-22 | Remove private details from the branch history | refactor/notes-engineering | 2026-12-22-dw-023-branch-history-scrub.md | on master |
| DW-024 | 2026-12-22 | Refactor direction by guarantees (ADR 0006) | dw-024-refactor-direction | 2026-12-22-dw-024-refactor-direction.md | on master |
| DW-025 | 2026-12-22 | Delete the old wallpaper calendar (ADR 0006 step 1) | dw-025-remove-wallpaper-calendar | 2026-12-22-dw-025-remove-wallpaper-calendar.md | on master |
| DW-026 | 2026-12-23 | One tested rule for what a refresh keeps (ADR 0006 step 2) | dw-026-one-refresh-rule | 2026-12-23-dw-026-one-refresh-rule.md | on master |
| DW-027 | 2026-12-23 | Redesign the interface (ADR 0006 step 3) | dw-027-interface-redesign | 2026-12-23-dw-027-interface-redesign.md | - |
| DW-028 | 2026-12-24 | Try real glass and taskbar text before building (ADR 0006 step 4) | dw-028-glass-and-taskbar-text | 2026-12-24-dw-028-glass-and-taskbar-text.md | - |
| DW-029 | 2026-12-24 | Build the approved design (ADR 0006 step 4) | dw-029-build-the-design | 2026-12-24-dw-029-build-the-design.md | - |
| DW-030 | 2026-12-24 | Architecture that draws the design exactly | dw-030-exact-design-architecture | 2026-12-24-dw-030-exact-design-architecture.md | - |
| DW-031 | 2026-12-25 | Tauri shell with made-up data (ADR 0008 step 1) | dw-031-tauri-shell | 2026-12-25-dw-031-tauri-shell.md | - |
| DW-032 | 2026-12-25 | Check the app against the mocks (ADR 0008 step 2) | dw-032-verify-design | 2026-12-25-dw-032-verify-design.md | - |
| DW-033 | 2026-12-26 | Sources and storage in Rust (ADR 0008 step 3) | dw-033-sources-in-rust | 2026-12-26-dw-033-sources-in-rust.md | - |
| DW-034 | 2026-12-26 | Carry over what the owner added (ADR 0008 step 4) | dw-034-carry-over | 2026-12-26-dw-034-carry-over.md | - |
| DW-035 | 2026-12-26 | Make the app match the mocks (ADR 0008 step 5) | dw-035-work-off-the-differences | 2026-12-26-dw-035-work-off-the-differences.md | - |
| DW-036 | 2026-12-27 | Close every task, and let tasks run side by side | dw-036-close-and-parallel | 2026-12-27-dw-036-close-and-parallel.md | - |
| DW-037 | 2026-12-27 | Revise the mocks from the owner's notes | dw-037-revise-the-mocks | 2026-12-27-dw-037-revise-the-mocks.md | - |
| DW-038 | 2026-12-27 | Windows installer, and Electron and the Mac build removed | dw-038-windows-installer | 2026-12-27-dw-038-windows-installer.md | - |
| DW-039 | 2026-12-28 | Build the new design in the app | dw-039-build-the-new-design | 2026-12-28-dw-039-build-the-new-design.md | - |
| DW-040 | 2026-12-29 | Updates | dw-040-updates | 2026-12-29-dw-040-updates.md | - |
| DW-041 | 2026-12-29 | Release 0.4.0 | dw-041-release-0-4-0 | 2026-12-29-dw-041-release-0-4-0.md | - |
| DW-042 | 2026-12-29 | Small problems of the 0.4.0 trial | dw-042-small-problems-0-4-0 | 2026-12-29-dw-042-small-problems-0-4-0.md | - |
| DW-043 | 2026-12-30 | Earlier weeks at once, taskbar text, uninstaller | dw-043-weeks-taskbar-uninstaller | 2026-12-30-dw-043-weeks-taskbar-uninstaller.md | - |
| DW-044 | 2026-12-31 | Load at rest with the text in the taskbar | dw-044-load-at-rest | 2026-12-31-dw-044-load-at-rest.md | - |
| DW-045 | 2027-01-01 | Release 0.4.1 | dw-045-release-0-4-1 | 2027-01-01-dw-045-release-0-4-1.md | - |
| DW-046 | 2027-01-01 | Publish 0.4.1 | dw-046-publish-0-4-1 | 2027-01-01-dw-046-publish-0-4-1.md | - |
| DW-048 | 2027-01-01 | New website | dw-048-new-website | 2027-01-01-dw-048-new-website.md | - |
| DW-049 | 2027-01-01 | Language and shortcuts in the settings | dw-049-language-and-shortcuts | 2027-01-01-dw-049-language-and-shortcuts.md | - |
| DW-050 | 2027-01-02 | All details in the event popup | dw-050-event-popup-details | 2027-01-02-dw-050-event-popup-details.md | - |
