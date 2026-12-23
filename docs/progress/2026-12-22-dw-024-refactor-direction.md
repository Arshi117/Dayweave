---
type: progress
status: done
date: 2026-12-22
task: DW-024
scope: Write the decision on how Dayweave is refactored next (ADR 0006)
topics: [refactor, architecture]
---

# DW-024 · Refactor direction by guarantees (ADR 0006)

Branch: `dw-024-refactor-direction`, from `master` 62481f8 · local, not pushed

## Request

Owner, 2026-12-22: study how a reference project was refactored and learn from
it. Then: the point is not to copy it but to learn the thinking and apply it to
the parts of this project that need refactoring. Then: "写决策文档".

After the first draft the owner found it hard to follow, said the interface is
too ugly and will be redesigned later, and asked for the document to be changed
to the new order ("修改文档").

## Changes

- `docs/architecture/0006-refactor-by-guarantees.md`, accepted: A-06 (refactor
  in place), A-07 (delete the retired wallpaper calendar), A-08 (one refresh
  rule), A-09 (redesign first, then tidy the interface code), Q-06 and Q-07.
  It also changes the recommendation for Q-04: trial after the redesign.
- Second draft: plainer wording, five steps, and the single card state moved
  from its own refactor step into building the new interface.
- ADR index, `current-status.md` and `task-index.md`. DW-014 to DW-023 are now
  marked as on `master`, merged as PR 3 on 2026-12-22.
- After approval: ADR 0006 set to accepted, and a line in the product doc
  pointing Q-04 and Q-05 to it.
- No source file changed.

## Evidence

- Every step of `npm run check` (docs, format, lint, types, tests, build) was
  run on its own on 2026-12-22 and exited 0.
- Not run: Electron verifiers and Mac checks. No source file changed.

## Approval

Owner, 2026-12-22: "批准，都按建议", in reply to "是否批准 A-06 到 A-09，并按建议处理
Q-04、Q-06 和 Q-07？". So A-06 to A-09 are approved. Q-04: the trial starts after
step 4. Q-06: a broken file does not replace the last good copy. Q-07: leave the
difference for now. Q-05 is answered yes through A-08.

Not covered: Q-01 and Q-02, any push, and the new design itself, which needs its
own approval in step 3.

## Next steps

Claim a task for each step in the order the ADR gives: clean up,
protect the plan, redesign, build, real use.
