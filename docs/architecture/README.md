# Architecture decision records

One file per decision: `NNNN-short-title.md` with Status, Context, Decision,
Consequences. New ADRs also state, per decision: **Why** (the reason it won),
**Rejected** (the substantially different options and why they lost) and
**Revisit when** (an observable trigger to reopen it). Numbers are never
reused. To change a decision, add a new ADR that supersedes the old one and
update the old one's Status line. Experiment conclusions that feed an ADR go in
`prototype/YYYY-MM-DD-<question>.md`; experiment code stays in the ignored
`prototype/` folder at the repository root.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-process-boundaries-and-ipc.md) | Process boundaries and the IPC contract | Accepted; the code it names was Electron's, see its note |
| [0002](0002-local-data-and-secrets.md) | Local data, secrets and failure retention | Accepted (records existing practice) |
| [0003](0003-diagnostics-logging.md) | Redacted main-process diagnostics | Accepted |
| [0004](0004-module-boundaries.md) | Main and renderer module boundaries | Superseded by 0008 A-21 (DW-038) |
| [0005](0005-renderer-content-security-policy.md) | Renderer Content-Security-Policy | Accepted |
| [0006](0006-refactor-by-guarantees.md) | Refactor by guarantees | Accepted |
| [0007](0007-windows-of-the-new-design.md) | Windows of the new design | Accepted in part (A-11, A-12, A-14); rest superseded by 0008 |
| [0008](0008-the-design-decides-the-technology.md) | The design decides the technology | Accepted |
| [0009](0009-updates.md) | Updates | Accepted |
