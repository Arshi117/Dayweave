---
type: progress
status: in progress
date: 2026-12-22
task: DW-022
scope: Remove the developer's university from the market research doc
topics: [privacy, research]
---

# DW-022 · Remove the developer's university from the research doc

Branch: `refactor/notes-engineering` · not pushed

## Request

Owner, 2026-12-22: the research doc's mention of the developer's university
is private ("不行，这是我隐私").

## Changes

- `docs/research/Dayweave-Market-Research.md` and its `.docx` copy: the
  developer is now "一名大学生"; the university is no longer named. The
  `.docx` was edited in `word/document.xml` only; no other part named it.

## Still exposed

The name has been on `origin/master` since 2026-11-06 in both files, so
every commit since then still contains it, on `origin/master` and on
`origin/refactor/notes-engineering`. Removing it from history needs a
rewrite and a force push, which waits for the owner.
