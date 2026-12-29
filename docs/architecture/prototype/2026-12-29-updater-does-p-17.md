---
type: experiment
status: supports
date: 2026-12-29
task: DW-040
scope: Can Tauri's updater load quietly, install later and refuse everything that is not the owner's
topics: [updates, windows, security]
---

# Tauri's updater does all of P-17

Serves P-17 in [settings, date and icon](../../product/2026-12-27-settings-date-and-icon.md) and
[ADR 0009](../0009-updates.md).

## Contract (written before the code)

- **Question**: with `tauri-plugin-updater` 2.14 on Windows, can the app (a) load quietly with progress, (b) install later, also in
  another run without a network, (c) install with and without opening again, (d) refuse unsigned, other key, damaged, older, and
  older under a newer number, and (e) keep what the page stored just before the updater ends the app at once?
- **All yes** → built as Q-16 says. **(b) no** → ask. **(d) no** → stop, not usable. **(e) no** → a pause before installing.
- **Success means**: every case as expected; (e) 10 of 10.
- **Real**: the plugin (2.14.1), the signer of Tauri's tool (2.13.1), HTTP, the engine's storage. **Fake**: the installer, a program that
  writes down how it was called; the server, on this computer; two throwaway keys. No window was shown.

## Verdict: supports

| Case | What happened |
| --- | --- |
| Newer, signed | loaded, 5.4 MB in 18 steps, the whole size known from the start |
| Other key · unsigned · damaged | refused, three different reasons |
| Older · the same | "nothing newer" |
| 0.9.0 with its real signature, announced as 1.2.0 | refused: signed for 0.9.0. Only with `requireSignedVersion` |
| Signed without a version | refused |
| Kept file, another run, no server | installer called with `/S /UPDATE`; no call to the network |
| The same, open again | `/S /UPDATE /R /ARGS …` |
| Kept file or its version changed on the disk | refused, installer not called |
| No release list (404) · nobody there | an error after 5 ms · after 2 s |
| Page stored something 120 ms before the end | there again in 10 of 10, as the updater ends the app, and in 10 of 10 when ended without any cleaning up |

The mocks need no change for any of this: 正在检查, 正在下载 40 %, 有新版本 and 没连上 can all be told apart.

## To know

- The updater leaves a folder with the installer in `%TEMP%` each time, because it ends the app before it could clean up.
- It adds 36 packages to the 200 the app has on Windows, with Windows' own encryption (`native-tls`) and without the archive formats.
- With `/S`, an installer that cannot close the app gives up without a word and does not open it again (read in its script, not tried).

## Not checked

- A real installer over a running app, started by the updater: slice 2 of the [plan](../../plans/DW-040-updates.md) shows it first.
- GitHub's own answer, with its redirects and `https`: there is no release to ask for. Windows shutting down.
