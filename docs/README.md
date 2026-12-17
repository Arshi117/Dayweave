# Documentation map

`AGENTS.md` routes agents here by trigger; this map says where each kind of
document goes and how it is named, so people and agents can find it by name.

| Folder | Holds | Name |
| --- | --- | --- |
| `agents/` | Project profile: commands, layout, data locations (facts with sources) | `project-profile.md` |
| `intent/` | Confirmed understanding of a large feature (`R-NN`, `proposed`/`confirmed`) | `YYYY-MM-DD-<feature>.md` |
| `product/` | Product decisions: promise `P-`, screens `S-`, actions `A-`, flows `F-`, acceptance | `YYYY-MM-DD-<topic>.md` |
| `architecture/` | ADRs; experiment conclusions in `architecture/prototype/` | `NNNN-<title>.md` |
| `research/` | Market and design research with sources | `<Topic>.md` |
| `plans/` | Task plans for multi-slice tasks | `DW-NNN-<slug>.md` |
| `evidence/` | Command output, screenshots, measurements cited by a record | `YYYY-MM-DD-dw-NNN-<what>.*` |
| `progress/` | One record per task, `task-index.md`, `current-status.md` | `YYYY-MM-DD-dw-NNN-<slug>.md` |
| `validation.md` | What `npm run check` covers and the checks outside it | — |
| `*.md` guides | `GOOGLE_SETUP`, `IMPORTS_SETUP`, `MAC_TESTING`, `RELEASING` | — |

Every ID (`DW-`, `R-`, `P-`, `S-`, `A-`, `F-`, `D-`) is stable: never renumber
or reuse one; mark a dropped item as dropped. A later decision supersedes an
earlier one in a new file instead of rewriting it.
