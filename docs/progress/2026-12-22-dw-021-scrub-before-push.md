---
type: progress
status: done
date: 2026-12-22
task: DW-021
scope: Remove private details from refactor/notes-engineering before its first push
topics: [privacy, git]
---

# DW-021 · Scrub private details before the first push

Branch: `refactor/notes-engineering` · pushed to `origin` after this commit

## Request

Owner, 2026-12-22: merge DW-020 and push. The pre-push privacy check found
private details in the 30 commits not yet on `origin`; the owner chose to
rewrite the author email and to scrub the rest in a new commit.

## Changes

- History: 18 commits from the design branch (DW-002 to DW-011 by their old
  numbers) carried a private author and committer email; rewritten to the
  GitHub noreply address with `git filter-branch --env-filter` over
  `origin/master..refactor/notes-engineering`. Trees are unchanged; every
  hash from the DW-014 merge onward changed. Local backup branch:
  `backup/pre-author-rewrite` (not pushed).
- Hash references updated to the rewritten commits:
  `.git-blame-ignore-revs`, the `verified:` line of the project profile, the
  DW-016 and DW-020 records and the DW-017 UI evidence.
- Local paths: the user-profile temp folder and the repo's drive path in the
  DW-017 UI evidence, the DW-003 record and
  `marketing/scripts/prepare-demo.cjs` replaced by `<temp>`, `<repo>` or
  "the repo root".
- The instructor's name: review renamed to
  `docs/product/2026-12-05-instructor-review.md`, name removed from its
  heading and from the recording's file name in four documents; links and
  `FRONTMATTER_BASELINE` follow the rename.
- The Figma file address removed from the DW-013 record.

## Left as is

- The research doc names the developer's university; it is already public on
  `origin/master`.
- Older history on `origin/master` and the local branches
  `claude/nifty-bose-8f0bdc`, `dw-020-doc-frontmatter` and the backup still
  hold the old commits; none of them is pushed by this task.
- 91 evidence screenshots were not reviewed image by image.

## Evidence

`npm run check` before the push: see the commit; a rescan of the outgoing
diff for e-mail addresses, the user folder, the drive path, the name and the
Figma address found none.
