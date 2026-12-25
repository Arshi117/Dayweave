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
- `src-tauri/examples/check_shell/` checks the window from outside. `scripts/cargo.mjs` finds the toolchain.

[Numbers](../evidence/2026-12-25-dw-031-window-glass-clicks.txt): corners 26.0 to 26.25 px (limit 26 to 28), the gap
as the bare picture to the digit, glass live in all states, 0 of 348 clicks and 0 of 2,100 quick jumps wrong.

## Found on the way

- Two faults lost about 1 in 100 clicks at the border: switching `WS_EX_LAYERED` along with the mark, and asking for the
  pointer's place right after the hook, when Windows still names the old one.
- If the app is ended by force, its web engine can live on for a while and the next start fails ("resource in use",
  0x800700AA). Mended in part 2.

A real mouse, tried by the owner on 2026-12-25: "都对，开始第二部分".

## Done, part 2

- **Page**: `src/tauri/` is the page's bridge to Rust and the only place that calls Tauri. The page itself got one
  window for panel and week (`oneWindow` in `src/shared/bridge.ts`), sheets that leave with a motion, and pulling at the
  week's edges. Made-up data moved to `src/renderer/src/made-up.ts`, shared with the browser preview.
- **Places and motion**: `src/shared/stage.ts` gives page and glass the same rectangles and curves; a test compares them
  with the mocks. The window is as large as panel, week and shadows from the start, and takes the whole work area only
  when they outgrow it.
- **Messages**: declared once in `src/shared/shell-ipc.ts`; `src-tauri/build.rs` makes Rust's names from it. One command
  (`src-tauri/src/ipc.rs`) checks the sender and every argument.
- **Around**: tray icon, 退出, both shortcuts, one instance, dark and light, screens (`shell/win/tray.rs`, `around.rs`).
- **Taskbar text**: a process of its own reads places when Windows says that the taskbar changed (`reader.rs`); the
  window follows Windows' messages about the front window (`taskbar.rs`), with a slow look every 2 s and 15 s.
- **Solid version** when the glass is missing, fails later, transparency is off or contrast is high (`shell/layer.rs`).
- A lint rule keeps Tauri out of the page and `src/shared`, with a test that it bites.
- An engine left from a run that was stopped no longer stops the next start: it is tried again for 5 s.

## Found on the way, part 2

- The panel opens by itself only on the very first run. That is the app's rule, not a fault.
- The glass is ahead of the page, because Windows draws it directly and a picture of the page takes longer. It now
  starts 6 ms later than the page.
- The checks took over the owner's screen while they were working, without asking. `docs/validation.md` now says to ask first.

## Result

[Numbers](../evidence/2026-12-25-dw-031-page-motion-rest.txt), release build, today's page.

| Criterion | Measured | |
| --- | --- | --- |
| Corners 27 px, give or take 1 | 26.0 to 26.25 | pass |
| Gap unchanged, glass live in every state | difference 0; live in all | pass |
| Clicks beside the pieces go behind | 348 of 348 and 10 drags; real mouse by the owner in part 1 | pass |
| Page and glass at most 17 ms apart | opening 7, closing 10 | pass |
| A press on the way wins; no motion when reduced | turns after about 40 ms; 0 pictures | pass |
| Text never on an icon | 1 of 710 looks | **miss** |
| Text hidden when places cannot be read, follows messages | after 4 to 8 ms | pass |
| Rest under 1 % | text on 0.94 %, off 0.62 % | pass, narrowly |
| Solid when the glass fails; lint rule; one declaration; checks in Rust | tests | pass |

## Open

- The one look with the text on an icon: mended once (24 px kept free beside the icons), then seen again once in three
  runs. Its cause is not known. The owner accepts it for now (2026-12-25: "先接受"); the rule stays "never".
- F-6 did not come back in 40 minutes with the text off and the panel never opened. Longer use is not measured.
- The Electron checks that show windows were not run, though the page they share has changed: `test:windows-ui`,
  `test:taskbar-ui`, `test:csp-ui`, `test:imports-ui`. The owner decided against them (2026-12-25: "不跑，我们后面又不用electron了"),
  so a fault in the Electron app's windows would not be noticed. Its build and the shared tests pass.

## Seen, not fixed (out of scope)

- In the page the Electron app's sheet slides 8 px up; the mocks slide it 16 px from beside the panel. The Tauri app does it as
  the mocks do.
- The page still gets `platform` from the bridge, which invariant 6 of ADR 0008 does not want.
- Place of the dragged panel, size of the week and the chosen look last until the app ends; storage is step 3.

## Not checked

- Touch and pen: the mark follows the mouse only, so a tap on the glass may go through to the program behind.
- Other scales, a second screen, 60 Hz, a taskbar that hides itself, icons on the left.
- Rust formatting: the project's toolchain has no `rustfmt`.
