# DW-015 Engineering skeleton from the course notes

Date: 2026-12-17 · Branch: `refactor/notes-engineering` · Status: done
locally, not pushed

## Request

Owner, 2026-12-17: refactor the project after reading the global skills and
the AI Agent engineering course notes (year 2, lessons 1–2); chose
"工程骨架" among the scopes.

## What the notes asked for, and what changed

| Notes | Gap found | Change |
| --- | --- | --- |
| Claim task IDs with a script, never guess (re_rime `task_id.py`) | IDs were "one higher than the highest record"; two sessions reused DW-002/003 | `scripts/task-id.mjs` (`next`, `claim`) + `docs/progress/task-index.md` |
| `current-status.md` + `task-index.md` beside dated records | Only dated records | Both added; `progress/README.md` explains them |
| Root AGENTS.md routes by trigger: when → read → risk | A "where things live" list | Routing table; task and experiment rules; approval-by-ID rule |
| One check command, green from day one, docs governed | No check on rule-file size, records or links | `npm run check:docs` first in `npm run check` |
| Checks outside the gate written down with why and when | Spread over AGENTS.md, profile and RELEASING | `docs/validation.md` |
| Experiments in ignored `prototype/`, conclusions in docs | No convention | `.gitignore` + ADR README + AGENTS.md |
| ADRs carry Why / Rejected / Revisit when | Context/Decision/Consequences only | Required for new ADRs; old ADRs not rewritten |
| Research under `docs/`, editor files out of git | `research/` at root, `.idea/` tracked | Moved; `.idea/` untracked and ignored |

## Evidence

- `npm run check:docs`: "docs check passed".
- `tests/docs-tooling.test.mjs`: next-ID from the highest listed, claim row
  format, rejected titles and slugs, record/index mismatch, link extraction.

## Not done

- Document metadata headers (type/status/owner/task) from the notes: the
  course defers their format to lesson 3, not yet published.
