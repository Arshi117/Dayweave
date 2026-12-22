---
type: progress
status: done
date: 2026-12-22
task: DW-020
scope: Adopt the init-project doc frontmatter standard and enforce it in npm run check
topics: [docs, check]
---

# DW-020 · Doc frontmatter standard and check

Branch: `dw-020-doc-frontmatter` (worktree, from `refactor/notes-engineering`
at 46ded2a) · done locally, not pushed · owner signed off 2026-12-22 ("可以")

## Request

Owner, 2026-12-22: adopt the doc frontmatter standard from the init-project
skill (document-governance "Frontmatter" section, check 7 of
`verify_ai_document_authority.py` and its FENCE change) as its own task;
edit no existing document, list the ones that fail in a baseline.

## Owner decisions (2026-12-22)

The repo differed from the brief, so these were asked before any change:

- Progress `status` uses the standard words `in progress` / `done`; push and
  merge state stays in the task index Status column and the record body. New
  ADRs use lowercase `accepted`.
- `docs/product/2026-12-05-instructor-review.md` (outside review
  notes) fits no type: it goes in the baseline, and later review notes go to
  `docs/research/`.
- The doc check is Node, so check 7 is ported line for line into
  `scripts/check-docs.mjs` instead of adding Python to the gate.
- There is no `docs/agents/planning.md` or `document-governance.md`: the
  rule goes into `docs/README.md`, with a pointer in `docs/progress/README.md`
  and a row in `docs/validation.md`.

## Changes

- `docs/README.md`: new Frontmatter section (keys, type/status table, quoted
  pointer line for partial changes, progress record heading); research row
  now also holds outside review notes.
- `docs/progress/README.md`: a record starts with that frontmatter and heading.
- `docs/validation.md`: one row for the frontmatter check.
- `scripts/check-docs.mjs`: `FRONTMATTER_*` constants, `parseFrontmatter`,
  `taskIds`, `frontmatterProblems` / `frontmatterFailures`, run by
  `checkRepository`; `relativeLinks` uses the line-anchored `FENCE`.
  Adjustments to this repo: no `decisions` folder; `task-index.md` is skipped
  because the index lives in `docs/progress/` here.
- `FRONTMATTER_BASELINE`: the 26 files that failed on 2026-12-22 (5 ADRs,
  2 product, 19 progress records). Only ever remove entries.
- `tests/docs-tooling.test.mjs`: parser, task IDs, each problem message, the
  folder walk, and inline backticks no longer opening a fence.

## Evidence

`npm run check` (2026-12-22, exit 0): docs check passed (this record is
checked by the new rule and passes), Prettier clean, ESLint clean, typecheck
clean, 130/130 tests, build ok. Before the baseline was filled in, the new
check reported exactly the 26 files listed in `FRONTMATTER_BASELINE`.

## Not run

Electron UI verifiers and Mac checks: no app code changed.
