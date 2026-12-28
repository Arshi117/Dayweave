---
type: progress
status: done
date: 2026-12-27
task: DW-038
scope: A Windows installer for the Tauri app, and Electron and the Mac build taken out
topics: [windows, release, cleanup]
---

# DW-038 · Windows installer, and Electron and the Mac build removed

Branch: `dw-038-windows-installer`

## Request

Step 6 of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md): an installer, README and product text for
Windows only, Electron and the Mac build removed. Done when a clean Windows installs and starts it. The owner approved the
[plan](../plans/DW-038-windows-installer.md) with D-01 to D-06 on 2026-12-27 ("全部批准").

## Changes

- **Installer.** `npm run dist:win` makes `release/Dayweave-Setup-0.2.0-x64.exe`, 4.4 MB (0.1.2: 96 MB). What it does and what
  must never change is in [RELEASING](../RELEASING.md). The version stands in `package.json` alone.
- **0.1.x goes first** (`src-tauri/installer.nsh`). Its uninstaller empties its whole folder, and people choose that folder
  themselves; so the installer looks first, and with anything in it that is not Dayweave's it stops and names it.
- **Nothing of the building computer is inside.** The first build held 176 paths of it, which on another computer would have
  held a user name. `scripts/cargo.mjs` now has Rust leave them out.
- `THIRD_PARTY_NOTICES.md` is written by `scripts/notices.mjs` from the packages themselves, 211 of them. Before, the Rust ones
  and React were missing.
- **Deleted**: the Electron app, the Mac build and what only served them, as the plan lists; 298 packages went with them and
  no other changed its version. The page no longer knows separate windows for its sheets.
- README, `AGENTS.md`, profile, guides and the list of checks speak of the Windows app only.

## Promises of the deleted tests, and what holds them now

Rust tests are in `src-tauri/src/`.

| Deleted | Held by |
| --- | --- |
| `atomic-file` | `sources/store.rs`: `a_file_is_replaced_whole_and_a_failed_write_keeps_the_old_one`, `a_secret_is_not_to_be_read_in_its_file_and_opens_again`; removal: `a_file_is_looked_at_taken_in_replaced_and_removed` |
| `calendar-feed` | `sources/calendar.rs`: `every_calendar_means_what_it_meant_in_the_old_app` (the old reader's own answers); `download.rs`: `only_safe_addresses_are_read`, `a_page_or_anything_else_is_no_calendar` |
| `google-events` | `sources/google.rs`: three tests, **written now**, there were none; `kinds.rs`: `three_weeks_from_sunday_and_the_shown_week_beside_them` |
| `refresh`, `refresh-sources` | `sources/settle.rs` and the tests of the same names in meaning in `sources/tests.rs` |
| `sources` | `every_source_tells_on_its_own_channel`, `an_address_of_the_first_versions_stays_in_its_old_file` |
| `logger`, `redact` | `log.rs`: `facts_are_words_and_numbers`, `one_file_before_this_one_is_kept`. There is nothing to redact: no free text can get in |
| `ipc-contract` | `tests/shell-ipc.test.mjs`; arguments: `ipc.rs` and `an_argument_of_the_wrong_form_is_refused_before_anything_happens` |
| `import-links`, words for faults | `sources/words.rs`: `the_words_tell_what_the_user_can_do`, **written now** |
| `child-windows`, which windows may open and which values are refused | Tauri's one window and its check in `shell/mod.rs` (`on_new_window`); `ipc.rs`: `places_are_read_and_bad_ones_are_not`, `an_icon_has_as_many_bytes_as_it_says`. The rest is `tests/view.test.mjs` |
| `calendar-files`, `pdf-timetable`, reading the made calendar with the old reader | `tests/golden.mjs` compares with `src-tauri/tests/golden/timetable.json`, and `a_term_written_by_the_page_is_read_as_it_was_meant` reads the same file |
| `tray-icon`, Electron's order of colours | Not needed: Rust takes the pixels as they are |

## Evidence

- Clean Windows: computers of GitHub, thrown away afterwards (D-05, a temporary branch without the docs, after the privacy
  check; deleted since). [27 of 27 pass](../evidence/2026-12-27-dw-038-clean-windows.txt), before the deletions and again after them:
  install, start from the Start menu, install over itself while it runs, remove with the data left; and from 0.1.2: it stops
  at a strange file, takes the old app away while that runs, keeps its data, and the event added there is in the new app.
- The owner's Windows 11, on their word, 2026-12-28, without the installer's pages (`/S`): 333 files of data copied, none different;
  0.1.2 taken away and its data unchanged; 0.2.0 listed, with shortcuts on the desktop and in the Start menu. The installed
  program differs from the built one in the 3 letters by which Tauri marks an installed one.
  Started from its shortcut: it runs, carried nothing over twice, and read Google Calendar anew with the sign-in it was given.
- Commands run by an agent in the Claude desktop app see and write a private copy of `%APPDATA%`, `%LOCALAPPDATA%` and HKCU. The
  copying and installing was done in the owner's terminal, where the real folder was newer than that copy.
- [On this computer](../evidence/2026-12-27-dw-038-checks.txt), with the code as it is now: `npm run check` with 149 tests, 109 Rust
  tests, `verify:design` with 0 differences in 104 pictures, `check_shell carry` with a made-up old profile, `sources` and
  `rest`. In the program there is no user name, path of this computer or e-mail address.
- `verify:design` had a fault of its own: it typed into the timetable before the window had grown, and failed about every
  second time, with the page from before this task too. It now waits.

## Not checked

- **A clean Windows 11 with a person in front of it.** GitHub's computers are Windows Server 2025, work as administrator and have
  WebView2 already. So not seen: Windows' warning about an unknown publisher, the download of WebView2, the installer's
  own pages, and how the glass looks there. A second real computer is still wanted before a release.
- What the installed app looks like on the owner's Windows 11: they look at it themselves.
- Signing in to real accounts with the installed app. The copy tried on GitHub had no registrations.
- `check_shell clicks`, `glass`, `motion`, `starts`, `solid` and `text`: they take the screen and need the owner's word. In
  `src-tauri/src/shell/` only the window's title and the names of its class and lock changed.
- `verify:design` on the next engine (Edge Beta): it belongs to a release.
- Windows 10.

## Left

- Before the merge the owner takes `check (macos-15)` off the required checks of `master`; otherwise no PR can be merged. The
  secret `DAYWEAVE_DESKTOP_CLIENTS` is then unused (D-04).
- The owner's data was copied to `dayweave.windows` on 2026-12-28 (D-01). `dayweave.tauri.step1` stays until they say otherwise.
- `marketing/` still speaks of Electron, the Mac and 0.1.2, and its trial is built from the interface before DW-029 (D-06).
- `docs/` keeps its old records, plans and evidence, which speak of Electron as it was. `src-tauri/src/old/`,
  `installer.nsh`, `check-installer.mjs` and `carry-over.ts` must speak of it.
