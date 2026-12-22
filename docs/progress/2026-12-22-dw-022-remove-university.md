---
type: progress
status: done
date: 2026-12-22
task: DW-022
scope: Remove the developer's university from the research doc and from all public history
topics: [privacy, research]
---

# DW-022 · Remove the developer's university from the research doc

Branch: `refactor/notes-engineering` · force-pushed with `master`, `gh-pages` and tags `v0.1.1`, `v0.1.2`

## Request

Owner, 2026-12-22: the research doc's mention of the developer's university
is private ("不行，这是我隐私").

## Changes

- `docs/research/Dayweave-Market-Research.md` and its `.docx` copy: the
  developer is now "一名大学生"; the university is no longer named. The
  `.docx` was edited in `word/document.xml` only; no other part named it.

## History rewrite

Owner, 2026-12-22, chose to rewrite public history and force-push.

- File content: the name had been on `master` since 2026-11-06 in both
  research files, as one `.md` and one `.docx` version. `git filter-branch
  --index-filter` swapped those two blobs for the cleaned ones on `master`,
  `refactor/notes-engineering` and tag `v0.1.2`.
- Author email: 32 commits on `master` (and so on this branch), 10 on
  `gh-pages` and the `v0.1.2` tagger used a school address that names the
  university; rewritten to the GitHub noreply address with `--env-filter`.
  `v0.1.2` was recreated with its original message and date.
- Every commit hash on `master`, this branch, `gh-pages` and both tags
  changed. Hash references in files were remapped to the new commits
  (ADR 0004, project profile, `.git-blame-ignore-revs`, a code comment in
  `scripts/verify-bottom-dock.cjs`, records and evidence). Old hashes in
  commit messages were not changed.
- A scan of every commit on the three branches and the tags found no
  remaining mention, in files, `.docx` contents, authors, committers,
  messages or tag objects.
- Local backups, never pushed: `backup/master-pre-scrub`,
  `backup/notes-pre-scrub`, `backup/gh-pages-pre-scrub`,
  `backup/v0.1.1-pre-scrub`, `backup/v0.1.2-pre-scrub`.

## Still exposed

- GitHub keeps the old commits reachable by their hash until GitHub
  support removes them; clones and forks made before the push keep them.
- Local-only branches (`chore/root-tidy`, `refactor/engineering`,
  `claude/nifty-bose-8f0bdc`, `dw-020-doc-frontmatter`) and the backups were
  not rewritten.
