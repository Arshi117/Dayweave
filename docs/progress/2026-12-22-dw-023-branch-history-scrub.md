---
type: progress
status: done
date: 2026-12-22
task: DW-023
scope: Remove leftover private details from the older commits of refactor/notes-engineering before its PR
topics: [privacy, git]
---

# DW-023 · Remove private details from the branch history

Branch: `refactor/notes-engineering` · force-pushed, then opened as a PR to `master`

## Request

Owner, 2026-12-22: open the PR. The privacy check of the 33 outgoing commits
found details that DW-021 had removed from the latest files only; the owner
chose to clean the history first ("先清理再开"). A PR keeps a lasting
reference to its commits, so this had to come before it.

## Changes

- Rewritten in every commit of `origin/master..refactor/notes-engineering`:
  the Windows user folder in the DW-017 UI evidence, the instructor's name
  (review file name, heading, recording file name) and the Figma file
  address. The wording is the one DW-021 and later commits already used.
- Authors, dates and messages are unchanged. The rewritten tip had exactly
  the same tree as the old one, so no file at the tip changed.
- 31 of the 33 commit hashes changed. References in five files were remapped
  in this task's commit; hashes inside older commit messages were not.
- `master`, `gh-pages` and the tags were not touched.
- Local backup, never pushed: `backup/notes-pre-dw-023`.

## Evidence

- Scan of all 33 rewritten commits (741 distinct file versions, paths,
  messages, authors): no match for the user folder, the name or the Figma
  address.
- The 90 evidence screenshots, left unreviewed by DW-021, were viewed as
  contact sheets: demo data only.
- `npm run check` steps all pass; 130/130 tests.

## Still exposed

- GitHub serves the old commits by hash until its support removes them.
- The repo's drive path, without a user name, stays in the older history of
  `master` and of this branch (`marketing/scripts/prepare-demo.cjs`, DW-003
  record).
- `master` itself names the review recording's file in three documents (DW-002
  plan and record, DW-003 record). Merging the PR removes them from the
  latest files; they stay in the history of `master`, which this task did not
  rewrite.

## Not run

- Electron UI verifiers and Mac checks: no source file changed. Last run and
  open failures are in the DW-017 record.
