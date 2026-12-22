# Progress

- `current-status.md`: the short snapshot a new session reads first; replaced, not appended.
- `task-index.md`: one row per task ID; claim IDs with `node scripts/task-id.mjs claim`.
- `YYYY-MM-DD-dw-NNN-<slug>.md`: one record per task with request, changes, evidence, checks not run and next steps. Records are history: once a task closes, its record is not rewritten. A record starts with the frontmatter and first heading in [the documentation map](../README.md#frontmatter).
