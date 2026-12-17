# Architecture decision records

One file per decision: `NNNN-short-title.md` with Status, Context, Decision,
Consequences. Numbers are never reused. To change a decision, add a new ADR
that supersedes the old one and update the old one's Status line.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-process-boundaries-and-ipc.md) | Process boundaries and the IPC contract | Accepted |
| [0002](0002-local-data-and-secrets.md) | Local data, secrets and failure retention | Accepted (records existing practice) |
| [0003](0003-diagnostics-logging.md) | Redacted main-process diagnostics | Accepted |
| [0004](0004-module-boundaries.md) | Main and renderer module boundaries | Accepted |
| [0005](0005-renderer-content-security-policy.md) | Renderer Content-Security-Policy | Accepted |
