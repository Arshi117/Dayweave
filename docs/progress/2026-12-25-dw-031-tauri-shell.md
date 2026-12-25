---
type: progress
status: in progress
date: 2026-12-25
task: DW-031
scope: The Tauri shell of ADR 0008 step 1, with today's page and made-up data
topics: [tauri, glass, window, windows]
---

# DW-031 · Tauri shell with made-up data (ADR 0008 step 1)

Branch: `dw-031-tauri-shell`, on top of DW-030 · local, not pushed

## Request

Owner, 2026-12-25: build step 1 of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md) in two
parts. First the riskiest (A-16): one clear window, two pieces of glass, the gap, and clicks through every clear
part, checked with scripted clicks. Then stop until the owner has tried a real mouse.

## Done, part 1

- `src-tauri/`: a Tauri app with its own identifier and data folder (`dayweave.tauri.step1`). The glass is Rust now
  (`shell/win/glass.rs`), no longer the trial's C++ library.
- Clicks (`shell/win/pointer.rs`): a mouse hook sets the window's "let through" mark before Windows decides whose a
  click is. It has a thread of its own and runs only while something is open.
- `src-tauri/trial/` is a page to click on, replaced by the app's page in part 2.
- `src-tauri/examples/check_shell.rs` checks the window from outside. `scripts/cargo.mjs` finds the toolchain.

[Numbers](../evidence/2026-12-25-dw-031-window-glass-clicks.txt): corners 26.0 to 26.25 px (limit 26 to 28), the gap
as the bare picture to the digit, glass live in all states, 0 of 348 clicks and 0 of 2,100 quick jumps wrong.

## Found on the way

- Two faults lost about 1 in 100 clicks at the border: switching `WS_EX_LAYERED` along with the mark, and asking for the
  pointer's place right after the hook, when Windows still names the old one.
- If the app is ended by force, its web engine can live on for a while and the next start fails ("resource in use",
  0x800700AA). Part 2 has to deal with it.

## Waiting for the owner

A real mouse. If it fails, the way back is one window each, and that is the owner's choice.

## Not checked

- Touch and pen: the mark follows the mouse only, so a tap on the glass may go through to the program behind.
- Other scales, a second screen, 60 Hz. The stale glass after some starts was not seen, and not looked for.
- Rust formatting: the project's toolchain has no `rustfmt`.
