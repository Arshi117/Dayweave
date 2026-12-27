# Documentation map

`AGENTS.md` routes agents here by trigger; this map says where each kind of
document goes and how it is named, so people and agents can find it by name.

| Folder | Holds | Name |
| --- | --- | --- |
| `agents/` | Project profile: commands, layout, data locations (facts with sources) | `project-profile.md` |
| `intent/` | Confirmed understanding of a large feature (`R-NN`, `proposed`/`confirmed`) | `YYYY-MM-DD-<feature>.md` |
| `product/` | Product decisions: promise `P-`, screens `S-`, hard gates `H-`, flows `FL-`, actions `ACT-`, acceptance | `YYYY-MM-DD-<topic>.md` |
| `architecture/` | ADRs; experiment conclusions in `architecture/prototype/` | `NNNN-<title>.md` |
| `research/` | Market and design research with sources, outside review notes | `<Topic>.md` |
| `plans/` | Task plans for multi-slice tasks | `DW-NNN-<slug>.md` |
| `evidence/` | Command output, screenshots, measurements cited by a record | `YYYY-MM-DD-dw-NNN-<what>.*` |
| `progress/` | One record per task, `task-index.md`, `current-status.md` | `YYYY-MM-DD-dw-NNN-<slug>.md` |
| `validation.md` | What `npm run check` covers and the checks outside it | — |
| `*.md` guides | `GOOGLE_SETUP`, `IMPORTS_SETUP`, `MAC_TESTING`, `RELEASING` | — |

Every ID (`DW-`, `R-`, `P-`, `N-`, `S-`, `Q-`, `H-`, `FL-`, `ACT-`, `A-`, `F-`, `D-`) is stable: never renumber
or reuse one; mark a dropped item as dropped. A later decision supersedes an
earlier one in a new file instead of rewriting it.

## Frontmatter

Every decision document (intent, product, architecture, experiment conclusion)
and every progress record written from DW-020 on starts with a frontmatter
block, so one search for a task ID or a status finds the documents.
`npm run check:docs` enforces it ([validation.md](validation.md)).

```yaml
---
type: product
status: proposed
date: 2026-12-22
task: DW-020
scope: What v1 promises, leaves out and shows on each screen
topics: [card, calendar]
supersedes: 2026-12-17-product-v1.md
---
```

| type | Folder | status |
| --- | --- | --- |
| intent | `intent/` | proposed, confirmed, compiled, superseded |
| product, product-spec | `product/`, its subfolders included | proposed, approved, superseded |
| architecture | `architecture/` (ADRs) | proposed, accepted, superseded |
| experiment | `architecture/prototype/` | supports, refutes, inconclusive, not tested (the verdict) |
| progress | `progress/`, except `README.md`, `current-status.md`, `task-index.md` | in progress, done |

- Required: `type`, `status`, `date`, `task`, `scope`, `topics`.
- `date`: the day it was written (a progress record: the day it was
  completed), as YYYY-MM-DD, the same date as the file name when the name
  starts with one.
- `task`: the task that wrote it, exactly as in `progress/task-index.md`.
- `scope`: one line saying what it decides or records. `topics`: at least one
  short lowercase word.
- `supersedes`: the document it replaces, if any. `superseded_by`: required
  once `status` is `superseded`. Both are paths relative to the document's
  folder.
- A progress record's `status` is only `in progress` or `done`; whether it is
  pushed or merged is written nowhere: `node scripts/task-id.mjs status` asks git.
- A progress record's first heading is `# <task> · <title as in the task index>`.
- When a later document changes part of an accepted one without replacing it,
  the accepted text is not edited and its status stays; add one quoted line
  right under its frontmatter:
  `> <task> (<date>): <what changed>; see <link to the document that now holds it>.`
- Outside review notes are not decisions: they go to `research/`, not
  `product/`.
- Add no other required key unless a search or a check needs it.
- Documents written before DW-020 are listed in `FRONTMATTER_BASELINE` in
  `scripts/check-docs.mjs` and are not edited to add frontmatter; the list
  only shrinks.
