# Documentation map

| Folder | Holds | Read when |
| --- | --- | --- |
| `agents/` | Project profile: commands, layout, data locations | Before running any command |
| `intent/` | Confirmed understanding of a new feature (`R-NN` items, status `proposed`/`confirmed`) | Before building a large or unclear feature |
| `product/` | Product decisions and acceptance criteria | Before changing user-visible behaviour |
| `architecture/` | ADRs: context, decision, consequences | Before touching the area an ADR covers |
| `plans/` | Task plans, one per `DW-NNN` task | When starting or resuming a task |
| `evidence/` | Command output, screenshots, measurements backing a record | When verifying a claim in a record |
| `progress/` | Dated work records and hand-off notes | At the start of every session |
| `*.md` here | Guides: `GOOGLE_SETUP`, `IMPORTS_SETUP`, `MAC_TESTING`, `RELEASING` | When configuring providers, testing on a Mac or releasing |

Task IDs are `DW-NNN`, assigned in order. The next free ID is one higher than
the highest in `docs/progress/`.
