---
type: progress
status: in progress
date: 2026-12-29
task: DW-042
scope: The small problems the owner finds while trying 0.4.0, written down first and fixed together later
topics: [trial, windows, settings]
---

# DW-042 · Small problems of the 0.4.0 trial

Branch: `dw-042-small-problems-0-4-0`

## Request

The owner (2026-12-29) tries 0.4.0 alone and does not publish it yet. Every small problem is written down first; all are fixed
together when the owner says so. Until then nothing in the app changes.

## What changed

- [The list](../plans/DW-042-small-problems.md), with the first three lines taken over from DW-041. No app code.
- Whether the own events survived the install of 0.4.0 was looked at, read-only: line 5 of the list.

## Checks not run

- `npm run check` and the checks of [validation](../validation.md): only documents changed. `node scripts/check-docs.mjs` is run for
  each commit.

## Next steps

- Add what the owner finds, one line each.
- [The plan](../plans/DW-042-fix-plan.md) is proposed (2026-12-30): two sessions side by side. It waits for the owner's yes to D-01 to D-06.
