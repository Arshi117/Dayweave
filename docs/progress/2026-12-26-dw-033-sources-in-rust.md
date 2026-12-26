---
type: progress
status: done
date: 2026-12-26
task: DW-033
scope: Calendar links, files, Google, Microsoft To Do, storage and log of the Tauri app, written in Rust
topics: [sources, storage, privacy, windows]
---

# DW-033 · Sources and storage in Rust (ADR 0008 step 3)

Branch: `dw-033-sources-in-rust`, on top of DW-032 · local, not pushed

## Request

Owner, 2026-12-26: "验收，开始第 3 步" of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md): sources and
storage in Rust, one at a time. Done when each passes the tests carried over from the old one. Not part of it: data of the
Electron app (step 4), the look (step 5), the installer and the end of Electron (step 6).
Accepted by the owner on 2026-12-26: "验收，开始第 4 步".

## Done

- `src-tauri/src/sources/` reads calendar links, .ics files, TickTick, Google Calendar and Microsoft To Do, keeps them and
  refreshes them. The Tauri app shows them; its made-up data is gone. The Electron app is untouched.
- `src-tauri/src/log.rs` writes `logs/main.log`. The panel's place, the week's size and the look come back at the next start
  (`panel-window.v1.json`).
- `src/tauri/sources.ts` is the page's side. The names of all messages are still declared once, in `src/shared/ipc.ts`;
  Rust's come from that file at build time.
- No new crate: network, clock changes, encryption and the browser are Windows' own; `base64`, `sha2` and `url` came with
  Tauri already.
- `check_shell sources` tries the way from the page to the disk and back in the built app, without a window.

[Results](../evidence/2026-12-26-dw-033-sources.txt): 90 Rust tests, `npm run check` with 200 tests, the check of the built
app incl. one public calendar over the network, and 0.31 % of one core at rest (limit 1) pass. `verify:design` lists the same
322 differences as before.

## What the old app promised, and what holds it now

| Promise | Held by |
| --- | --- |
| Addresses, tokens and files are on the disk only encrypted; without encryption nothing is saved | The types `Secret` and `Sealed`; tests; `check_shell sources` |
| A refresh that fails keeps the last good content, on the page and on the disk, also after a restart | Tests for links and both accounts; new: what cannot be saved is not shown either |
| One calendar or list that fails keeps its old items beside the new ones of the others | Tests |
| What was removed or disconnected does not come back from a refresh still under way | One lock for the check and the write; tests |
| Accounts are only read | Tests on every request made |
| Only https; no password in the address; a few redirects, each checked; 8 MB, a PDF 20 MB | Tests |
| An authorization is never sent along a redirect or to a next page elsewhere | Tests |
| A sign-in counts only with the word the app gave the browser | Tests with real connections on this computer |
| Every message comes from the app's own page and has the right form | Tests |
| Items keep their identity, so what is ticked off stays so | 288 calendars with the old answers (`src-tauri/tests/golden/`) |
| Files are replaced in one step | `Store::write` is the only way to write one; tests |

## Read otherwise than before, on purpose

4584 calendars were read by both. 124 differ; those looked at are mistakes of the old reader:

- A repeated event without a time zone keeps its hour when the clocks change. The old app shifted it by an hour.
- An event every hour also takes place in the hour that comes twice in autumn.
- Two changed repeats of one series on the same day: the other title may be shown (2 of 4500 random calendars).
- An event without a start or with an impossible date is counted among what could not be read, not dropped silently.
- A changed repeat whose series is missing is shown; an exception given as a day counts in the event's own zone.

China has no clock change, so there the first two are seen only with calendars from elsewhere.

## Left out, not carried over

- Taking private text out of the log by patterns: the new log takes only words that stand in the program, and numbers.
- App registrations per profile (`google-client.json`, `microsoft-client.json`) and `DAYWEAVE_MICROSOFT_CLIENT_ID` at run
  time. There is one file, `desktop-clients.json`, beside the app; `npm run build:tauri` copies it from `build/`.
- Fields no page reads, and stopping every source at quitting: a file is whole at every moment.

## Not checked

- **Signing in to a real Google or Microsoft account**, and a real TickTick link: they are the owner's. Tests cover the
  way with made-up servers.
- The checks that take the screen (`check_shell clicks`, `glass`, `motion`, `starts`, `solid`, `text`): `src/tauri/shell.ts`
  now keeps the panel's place; places and motion themselves are unchanged. That the panel stands where it was dragged after
  a restart was not looked at on the screen; the size of the week was, without a window.
- At rest with links and accounts connected. Measured with none.
- The Electron checks that show windows: that app is unchanged. The Mac: no version for now.
