---
type: experiment
status: supports
date: 2026-12-29
task: DW-039
scope: Can a program put its own tray icon outside ^ at its first start
topics: [taskbar, icon, windows]
---

# The app's icon outside ^ at its first start

Serves P-05 and Q-11 in [settings, date and icon](../../product/2026-12-27-settings-date-and-icon.md).

## Contract (written before the code)

- **Question**: can a program put its own icon outside ^ at its first start, without a restart of
  Explorer?
- **If yes** → built. **If no** → the hint of v2 comes back.
- **Hypothesis**: writing `IsPromoted` = 1 into the program's own entry under
  `HKCU\Control Panel\NotifyIconSettings` works, at the latest when the icon is added again.
- **Control**: the same program without writing. Its icon must stay behind ^.
- **Measure**: whether the icon is a button of the taskbar (UI Automation, looked up by our own
  tip only), about every 0.4 s.
- **Success means**: outside within 5 s in 3 of 3 programs that Windows has never seen, with
  nobody else's entry changed.
- **Stop when**: writing alone, and writing plus adding again, are tried; or 3 minutes.
- **Real**: Windows 11 Home China, build 26300.10251, its taskbar and registry (reached through
  the owner's own terminal), the tray code of the app's library. **Fake**: the program.

## Verdict: supports

| Run | Entry there after | Written | Icon a button of the taskbar |
| --- | --- | --- | --- |
| Control, nothing written | 0.00 s | no | never, in 9 s |
| 1 | 0.02 s | yes | from the second look on (0.4 s later) |
| 2 | 0.00 s | yes | from the second look on (0.4 s later) |
| 3 | 0.00 s | yes | from the second look on (0.4 s later) |

- Writing alone is enough. The icon need not be added again, Explorer not restarted.
- No other entry changed. The four entries of the test programs were removed afterwards.
- Windows makes the entry as the icon is added. The app looks for it for a few seconds, by the
  full path of its own program (`ExecutablePath`).

## Not checked

- `NotifyIconSettings` is not documented: another build of Windows may ignore it. The app then
  finds no entry or no effect, and the icon stays behind ^, as before.
- Windows 10, which has no such key.
- An entry the user has already set. The app writes only where `IsPromoted` is missing.
