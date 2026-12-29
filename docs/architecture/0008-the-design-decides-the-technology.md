---
type: architecture
status: accepted
date: 2026-12-24
task: DW-030
scope: Which technology draws the approved mocks exactly on Windows, what waits for the Mac, and how the code is laid out
topics: [technology, glass, windows, mac, motion, performance]
---

> DW-038 (2026-12-27): step 6 is built: the installer is there, and what the table below lists for it is deleted; see its [record](../progress/2026-12-27-dw-038-windows-installer.md).

# 0008 The design decides the technology

Status: Accepted, 2026-12-25 (DW-030). The owner approved A-15 to A-21, and A-11, A-12 and A-14 of
ADR 0007, and answered Q-14 and Q-16 as recommended ("全部批准", replying to the question that named these
IDs). Q-15 waits with the Mac.

Owner, 2026-12-24: "我们的app就是按照已经确定的设计稿来做，不可更改凑合" and "对于技术，我可以接受重新选，重新写代码，我们要选择最合适的技术，windows / mac都要写出来，好维护，高效的写".
On 2026-12-25 it was rewritten after all candidates were tried: "这几个技术选型，能通过spike测得全部测了，然后再给我结论，其中代码成本不记录考虑，我可以接受全部重写".
So the code that exists is not a reason here. Exact, maintainable and efficient are.

After a trial on GitHub's Mac runners the same day, this record said Electron for a while, because
Tauri missed the mocks on a Mac. The owner then chose: "那我们可以先不做mac版本的", "windows用Tauri吧" and,
after the advantages and the risk of Windows' own engine updates were laid out, "改成 Tauri".

Builds on [product v2](../product/2026-12-23-product-v2.md) (P-02, P-05, P-14, H-05 to H-07) and
[ADR 0007](0007-windows-of-the-new-design.md). IDs continue ADR 0007.

## In short

1. **Windows only for now, in Tauri.** The screens stay web pages, as the mocks are. On Windows Tauri
   draws them as exactly as Electron does, in a far smaller app.
2. **The Mac waits.** Nothing is built for it now. What is known about it is kept below.
3. **Everything outside the page is written anew in Rust**: windows, sources, storage. The glass is a
   layer of our own.
4. **Two checks decide "done"**: the app against the mocks, and the app at rest.

## Facts

Checked 2026-12-24 and 2026-12-25. Numbers: [first evidence](../evidence/2026-12-24-dw-030-glass-layer.txt),
[four technologies](../evidence/2026-12-25-dw-030-four-technologies.txt), [Mac](../evidence/2026-12-25-dw-030-mac.txt).

- The mocks ask for corners of 18, a clear gap of 10, blur 30 and saturation 1.6, their own
  shadow, and an opening of 200 ms and closing of 150 ms from 90 % size out of the icon.
- Today's app has corners of 8, Windows' blur and no such motion, because it uses Windows'
  ready-made glass (`src/main/glass.ts`).
- An Electron window on Windows can carry glass of our own with all of these
  ([experiment](prototype/2026-12-24-own-glass-layer.md): supports). Whether it can be clearer than the mocks
  ask for: [experiment](prototype/2026-12-27-clearer-glass.md), inconclusive.
- Four technologies drew the same panel here ([experiment](prototype/2026-12-24-four-technologies.md)):
  Electron 45 and Tauri 2.13 with 0.00 % of pixels off the mock, WinUI 3 with 1.80 %, Avalonia
  with 2.52 %. All four carry our glass layer.
- On a Mac ([experiment](prototype/2026-12-25-mac-glass-and-text.md)) the glass is right in both, but
  the panel is 5.0 % off the mock in Tauri, which uses Safari's engine there, and 0.00 % in Electron.
- Windows 11 comes with the engine Tauri uses, WebView2 [1], and Microsoft updates it [3]. An app can
  carry a fixed version instead, which adds 180 MB (Tauri [2]) to over 250 MB (Microsoft [3])
  and has to be updated by us. Microsoft asks for tests against its preview channel [3].
- Avalonia ships the same method as a setting (`WinUICompositionBackdropCornerRadius`) [4]. A
  trial window had the right corner and live glass.
- An empty Electron window uses 0 to 1 % of one processor core at rest. **Today's app uses 17 to
  24 %** after 40 minutes (F-6). The busy thread is not JavaScript; the cause is not found.
- Today's app has four processes with 249 MB together; installers are 90 to 92 MB.
- Code: 3,759 lines in `src/main`, 2,380 in `src/shared`, 3,738 in the page; 179 tests.
- Electron 38 had its last release on 2026-03-10 [5]. Only the latest three major versions are
  supported [6], today 43 to 45.

Fixed: the design; Windows first, Mac second (P-02), and the Mac not now (owner, 2026-12-25); every
function works without glass (H-07).

## Trust boundaries

T1 to T3 of ADR 0007 stay: secrets stay in the main process; only the panel's page talks to
it; from other programs the app reads where things are, never what they say.

- T4: the native part gets a window handle, rectangles and numbers. It reads no pixels (Windows
  does not let a program read this blur back [7]), no files and no network.

## The candidates

| | Exact, Windows | Exact, Mac (later) | Memory, start, zipped (Windows) | To maintain |
| --- | --- | --- | --- | --- |
| **Tauri** | 0.00 % off | 5.0 % off; its engine alone, corrected: 1.8 % (1x), 0.9 % (2x) | 157 MB, 0.8 s, 2 MB | TypeScript and Rust. Microsoft keeps the engine current |
| **Electron, own glass** | 0.00 % off | 0.00 % off; colour of the glass paler | 175 MB, 0.8 s, 140 MB | TypeScript and native files. A new major version every few months, by us |
| **WinUI 3** | 1.80 % off, letters only | none | 77 MB, 0.4 s, 89 MB | One language; every screen a copy by hand |
| **Avalonia** (C#) | 2.52 % off; glass needs a window of its own | no corner in its Mac code | 182 MB, 0.8 to 1.4 s, 44 MB | One language; every screen a copy by hand |

Figures are measured, one panel, no real data. Flutter was dropped from documents: every
screen drawn again, and several windows still an open request [8].

## Decisions

### A-15 · Web pages in Tauri on Windows, with our own glass under them; the Mac waits

Supersedes A-13.

- Guarantee: on Windows a screen looks the same as its mock.
- Options: the four above.
- Why: exactness decides first, and on Windows only the two web candidates reach it. Between them the rule
  written before the test takes the lightest: Tauri's folder is about 70 times smaller zipped and
  its memory about 10 % less; start and rest are equal. Microsoft keeps its engine current and
  safe, while Electron 38 here has already run out of support and the app has no updates of its own.
- Rejected: Electron, which is second. It would be first with a Mac in the plan: it is exact there without help,
  and its engine changes only when we change it. WinUI is the lightest but misses the letters of
  the mocks. Avalonia is neither exact nor lighter.
- Revisit when: the Mac comes back (see "The Mac, later"); or an update of WebView2 breaks a
  screen and one repair fails.
- Consequences: **a new language, Rust, for all of `src/main`** (3,759 lines), and the owner
  reads less of it. **The engine changes without us**: a screen can shift after a release, and a repair
  reaches people only with a new version, which they fetch by hand today (Q-16). **The Mac may cost
  a second choice later.** Memory hardly falls. What the owner added and ticked off lies in
  Electron's storage and must be carried over; accounts are connected again.

### A-16 · One clear window for the panel and the sheet

Supersedes A-10 for the sheet. The taskbar text keeps its own window.

- Guarantee: panel, gap and sheet move as one, and the gap and the space around are clear.
- Options: (a) one window around both and their shadows; (b) one window each, as now.
- Why: both grow out of the same icon. A window of its own would cut the sheet off while it
  moves, because it starts nearer to the icon than it ends.
- Rejected: (b) for that reason. It is the way back if (a) fails on clicks.
- Revisit when: a click beside the panel does not reach the program behind it. A scripted pointer passed;
  a real mouse is not tried.
- Consequences: clear parts take clicks unless told not to, so the app follows the pointer and
  lets go of the mouse outside the two pieces; Tauri does not pass the pointer on to the page
  meanwhile, so Rust asks Windows where it is. The page does the pulling at the week's edges.

### A-17 · One start time for page and glass

Supersedes the consequence of A-11 that the panel goes away at once.

- Guarantee: the mocks' motion plays in full and never holds up a press: the screen value
  (A-11) changes at once, the motion only shows it. With reduced motion there is none.
- Options: (a) both play the same curve from one agreed time; (b) the main process moves the
  glass step by step after the page.
- Why: at most 13 to 20 ms apart in (a) on a quiet computer, opening at even speed, under a tint of 86 % that hides
  most of it. On a busy one up to 43 ms was seen, and Electron was no better.
- Rejected: (b) is always late by the way between two processes.
- Revisit when: the two are seen apart on a real screen, above all at 60 Hz.
- Consequences: page and glass are two clocks: close, not locked together. The mocks' own
  curves, which start faster, the fade and the closing are not measured yet.

### A-18 · A check compares the app with the mocks, also on the next engine

- Guarantee: no difference from the mocks is called done without the owner's word.
- Options: (a) measure the running app; (b) compare by eye, as in DW-029.
- Why: by eye, wrong corners, glass and motion got as far as "built".
- What: `verify-design` reads sizes, corners, gap, colours and fonts of each state from the
  mocks and from the app, and glass and motion from the screen. It prints every difference and
  fails if there is one. Exceptions are only what the owner approved, with date and words. It runs on the
  engine Windows has now and on Microsoft's preview of the next one, so a shift can be mended before
  it reaches people. The last resort is a fixed engine inside the app, at 180 to 250 MB.
- Rejected: (b); comparing whole pictures, which fails on every font change of a system.
- Revisit when: the mocks are replaced by a new approved design.
- Consequences: it opens real windows, so it runs outside `npm run check`. Nothing runs it by itself:
  before each release, and about once a month, someone has to.

### A-19 · The glass behind one interface, in one small file

- Guarantee: if the native part is missing or fails, the app opens in the solid version.
- Options: (a) written in Rust inside the app, behind one interface; (b) the experiment's C++
  library, called from Rust; (c) a ready package.
- Why: with A-15 the shell is Rust already, and Rust can call the Windows interface the glass needs.
- Rejected: (b) worked in the experiment and is the way back; it adds a second compiler. (c)
  `window-vibrancy` [9] switches on Windows' own glass.
- Revisit when: it needs more than drawing glass.
- Consequences: a fault in it can close the app. It has run only as (b).

| | Windows |
| --- | --- |
| Glass | `shell/win/glass.rs`: Windows.UI.Composition, a blurred picture of what is behind, cut to the corner |
| Blur and saturation | the mocks' 30 and 1.6 |
| Icon and text | tray icon, text window in the taskbar (A-14) |
| Place | above the clock, sheet to the left |
| Without glass | before Windows 11, transparency off, high contrast |

### A-20 · At rest, nothing runs

Supersedes the looking three times a second in A-14; the helper process and what it may read stay.

- Guarantee: closed and with nothing changing, the app uses under 1 % of one core.
- Options: (a) the system tells the app when something changed; (b) the app keeps looking, as
  now (20 times a second for the taskbar text).
- Why: it runs all day on a student's laptop. The empty candidates are near 0, so the cost is ours.
- What: the taskbar text waits for Windows' own messages about moved and shown windows, with a
  slow look as a safety net. A check measures one minute at rest.
- Rejected: (b). A memory limit is not promised: the web engine takes most of it.
- Revisit when: Windows does not tell in time and the text covers an icon.
- Consequences: an empty Tauri window used 0.05 to 0.2 %. That the messages come in time is not tried.

### A-21 · Where the code lives

- Guarantee: a change to a screen or a rule is made once, and a Mac can be added without touching either.
- Options: (a) page and rules free of the system, and Windows in one folder behind one
  interface; (b) `if` by system wherever it is needed, as now.
- Why: the page and the rules are the same for any system and any shell, Tauri or Electron. Kept free, they
  are what the Mac can start from.
- Rejected: (b): the differences are now spread over `panel-window.ts`, `tray.ts`, `glass.ts`
  and `taskbar-text.ts`.
- Revisit when: the Mac comes back.
- Consequences: the page calls the app only through `src/shared/bridge.ts`, never Tauri directly.
  Rules that both the page and Rust need are kept on one side and asked for, not written
  twice. ADR 0004 holds for the Electron code until step 6 removes it. No Mac folder is made now.

```
src/shared/                 rules: now, week, screen, design values, bridge
src/renderer/               the page, from the mocks
src-tauri/src/sources/      Google, Microsoft, links, files, storage
src-tauri/src/shell/        window, places, motion; one interface
src-tauri/src/shell/win/    glass, tray, taskbar text
```

### A-22 · The file window is ours (DW-039; approved by the owner, 2026-12-29, "批准 A-22")

- **Guarantee**: a second press on 导入文件 closes the file window that the first one opened (P-10).
- **How**: Rust opens Windows' own file window (`src-tauri/src/sources/chooser.rs`), reads the one file that was chosen there, 20 MB
  at the most, and hands its name and content to the page, which reads it as it reads a dropped file. No path goes to the page,
  and the page cannot name a file to read.
- **Why**: with `<input type=file>` the engine switches the app's window off while the file window is open, so no press arrives
  ([experiment](prototype/2026-12-29-second-press-on-the-file-window.md)).
- **Rejected**: leaving only the window's own 取消, against P-10; Tauri's plugin for file windows, a dependency for one
  window; whether it could close it was not looked at.
- **Revisit when**: the Mac comes back; it needs its own.

## Kept, rewritten, deleted

| | Part | Why |
| --- | --- | --- |
| Kept | `src/shared` and its tests | They hold the promises and have no part in Electron |
| Kept, corrected | the page | Drawn from the mocks; `verify-design` lists what is off |
| Rewritten in Rust | all of `src/main` | Its rules (ADR 0002, 0003: secrets, last good copy) stay and get tests first |
| Deleted at step 6 | Electron, `preload`, koffi, electron-builder, the Electron verifiers, the Mac build | Replaced by Tauri and its checks; no Mac version for now |

From ADR 0007, A-11, A-12 (now places inside the window) and A-14 (its process in Rust, and without its looking three
times a second, see A-20) stay, approved with these.
A-10 is replaced: what is left of it, a window of its own for the taskbar text, is in A-16.

## Invariants

| # | Always true | Held by |
| --- | --- | --- |
| 1 | Glass and page have the same rectangles and corners, from one function | test of that function; `verify-design` |
| 2 | A press during the motion wins at once | `tests/screen.test.mjs` |
| 3 | Without the native part everything works, solid | test with a library that fails to load |
| 4 | A click outside the two pieces never lands in Dayweave | new check with real clicks |
| 5 | The mocks' values are written once and read by page, glass and check | `tests/design-colours.test.mjs`, widened |
| 6 | The page and `src/shared` do not call Tauri and do not ask which system they are on | new lint rule |

Contract: the commands between page and Rust, declared once; Rust checks the sender and every
argument, as `ipc-routes.ts` does now. Seam: the shell's interface, with a recording fake;
`npm run check` never draws. Logged: whether glass is on, and why not. Release: the Windows installer by Tauri's
own tool. Way back: the Electron app stays on `master` until step 6.

## Steps

Each gets its own task ID. Every step leaves an app that works.

| Step | Work | Done when |
| --- | --- | --- |
| 1 | Tauri shell with today's page and made-up data: glass, one window, clicks, motion, tray, taskbar text | corners, gap, glass, clicks with a real mouse, the mocks' motion and rest pass |
| 2 | `verify-design` and the check at rest, also on the preview engine | every difference is listed |
| 3 | Sources and storage in Rust, one at a time | each passes the tests carried over from the old one |
| 4 | Carry over what the owner added and ticked off | a copy of a real profile opens with nothing lost |
| 5 | Work off the list from step 2; take out the two extras of Q-14 | `verify-design` passes; the owner has compared app and mocks |
| 6 | Installer; README and product text for Windows only; remove Electron and the Mac build | a clean Windows installs and starts it; approved for release |

## The Mac, later

- Version 0.1.2 (beta) stays on GitHub as the last one for the Mac, with the old interface. New versions
  are for Windows. P-02 (Mac second) and the Mac screens S-06 stay approved, not built. Q-13 waits.
- When it comes back, this is chosen anew: Tauri with corrections for Safari's engine (misses
  the limit on ordinary screens in the trial), or Electron for the Mac around the same page (exact, but
  a second shell and the sources again). A Mac runner on GitHub shows glass once its "reduce transparency" is off.

## Riskiest decision

A-16: one clear window that lets clicks through. A scripted pointer passed; a real mouse is not
tried. If it fails, only the shell goes back to a window each, so step 1 asks it first. Next
is the glass that stood still after a start, for about a second and once for some seconds until
the focus moved, in Electron, Tauri and WinUI alike; its cause is open. Third: a WebView2 update that shifts a
screen; A-18 looks ahead for it.

## Questions

| ID | Question | Answer (owner, 2026-12-25) |
| --- | --- | --- |
| Q-14 | The app has two things the mocks lack: a button to take a row out of the PDF table, and pressing the page to enlarge it. Keep them? | Take both out, in step 5. |
| Q-15 | A Mac's glass is the system's own and paler than the mocks. Is that right for the Mac? | Not now; it waits with the Mac. |
| Q-16 | The app has no updates of its own, so a repair waits until people fetch it. Add Tauri's updater, which only takes signed updates [10]? | Yes, as a task of its own after step 6: it adds a dependency, a key to guard and a call to GitHub. |

F-6 (found, not fixed; `src/main` is written anew, so step 1 measures whether it is gone): one thread of the main process keeps 17 to 24 % of a core busy at rest. In a
fresh profile it came and went between 2 and 21 %.

## Sources

Read 2026-12-24 and 2026-12-25.

1. [Tauri, webview versions](https://v2.tauri.app/reference/webview-versions/)
2. [Tauri, Windows installer](https://v2.tauri.app/distribute/windows-installer/)
3. [WebView2, distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
4. [Avalonia, Win32PlatformOptions](https://github.com/AvaloniaUI/Avalonia/blob/master/src/Windows/Avalonia.Win32/Win32PlatformOptions.cs), and `WinUiCompositedWindow.cs`, `AutoFitContentView.mm` there
5. [Electron releases](https://releases.electronjs.org/releases.json)
6. [Electron timelines](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)
7. [CreateHostBackdropBrush](https://learn.microsoft.com/en-us/uwp/api/windows.ui.composition.compositor.createhostbackdropbrush); also [two layers per window](https://learn.microsoft.com/en-us/windows/win32/api/dcomp/nf-dcomp-idcompositiondevice-createtargetforhwnd) and [the blur from build 22000](https://learn.microsoft.com/en-us/windows/win32/api/dwmapi/ne-dwmapi-dwmwindowattribute)
8. [Flutter issue 30701](https://github.com/flutter/flutter/issues/30701)
9. [window-vibrancy, apply_vibrancy](https://docs.rs/window-vibrancy/latest/window_vibrancy/fn.apply_vibrancy.html)
10. [Tauri, updater](https://v2.tauri.app/plugin/updater/)
