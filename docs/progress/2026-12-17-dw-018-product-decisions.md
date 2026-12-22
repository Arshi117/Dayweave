# DW-018 Product decision doc (proposed)

Date: 2026-12-17 · Branch: `refactor/notes-engineering` · Status: done locally
(approved 2026-12-18), not pushed

## Request

Owner, 2026-12-17: chose "产品决定文档" (course notes, lesson g2-l2: a
one-line promise, non-goals with reasons, a state table per screen, approval
only by naming IDs).

## Changes

- `docs/product/2026-12-17-product-v1.md`: promise P-01, non-goals N-01–N-07,
  decisions P-02–P-07 (Why / Rejected / Revisit when), state tables for
  S-01–S-06, open questions Q-01–Q-05. Every item is `proposed`.
- Sources: the 2026-10-28 market research, the 2026-12-05 instructor review,
  the owner's approved design decisions D1–D5 in the DW-013 plan, and
  `README.md`. No users, quotes or numbers were invented; P-07's thresholds
  are the research report's own team targets.

## Found while writing

- `README.md` still describes the retired strip (pull area, thin progress
  line, task/calendar divider). Recorded as Q-03, not changed here.
- No automated test covers "a failed refresh keeps the last good plan".
  Recorded as Q-05.

## Approval

Owner, 2026-12-18: "批准全部", in answer to the question "Do you approve the
product doc's P-01–P-07 and N-01–N-07?", which named those IDs. Approved:
P-01–P-07 and N-01–N-07. Not covered: the open questions Q-01–Q-05, which
stay open with their recommended answers.

## Evidence

`npm run check` with this doc, the profile and status updates: docs check
passed, Prettier clean, ESLint clean, typecheck clean, 123/123 tests, build
ok. Documentation only, so the Electron verifiers were not re-run; their last
run is in the DW-017 record.
