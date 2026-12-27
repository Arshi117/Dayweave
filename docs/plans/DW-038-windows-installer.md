# DW-038 Windows installer, and Electron and the Mac build removed (ADR 0008 step 6)

Status: proposed, 2026-12-27. Nothing is deleted before the owner approves this plan. D-01 to D-06 need an answer.

## Goal

People install one small Windows app, made from the Tauri code. Electron and the Mac build are out of the repository, and
nothing that is still in use refers to them. The app looks and behaves as before.

## What was found (2026-12-27, on 666ebe7)

- The Tauri app still calls itself "Dayweave Tauri" 0.0.1, and its data lies in `dayweave.tauri.step1`. The owner uses it: that
  folder holds a Google sign-in, which the carry-over from the Electron app would not bring again.
- Electron's 0.1.2 is installed on this computer. Both installers make shortcuts of the same name, and the old uninstaller
  deletes shortcuts by that name: removing the old app after installing the new one takes the new one's shortcuts away. Both
  apps also want Ctrl+Alt+F.
- `src/main` (25 files) and its tests have their counterparts in Rust since DW-033. Two tests of the PDF timetable read
  their calendar with the old reader; they need another judge.
- `check (macos-15)` is a required check of `master` on GitHub. If the workflow loses that job while the setting stays, no PR
  can be merged.
- This Windows is Home: no Windows Sandbox, and no virtual machine was found.
- The website's trial expects the interface before DW-029, so it cannot be built from today's page either.

## Decisions for the owner

| ID | Question | Recommended |
| --- | --- | --- |
| D-01 | The app's permanent name inside Windows, which also names its data folder | `dayweave.windows`, now, while only the owner has data under the old name. The owner's folders are copied once, by hand and only on their word; the old ones stay |
| D-02 | The Electron version is still installed | Our installer runs its uninstaller first. Its data stays, and the first start takes it over. Otherwise two apps of one name stand side by side |
| D-03 | Version of the new app, read from `package.json` alone | 0.2.0. It must be above 0.1.2; nothing is published by this |
| D-04 | GitHub: delete `macos-release.yml`, take `macos-15` out of `check.yml` | Yes. Before the merge the owner takes `check (macos-15)` off the required checks of `master`. The secret `DAYWEAVE_DESKTOP_CLIENTS` is then unused; removing it is the owner's |
| D-05 | A clean Windows | A temporary branch with a temporary workflow installs, starts and removes the app on GitHub's Windows computer, without the registrations. Needs a yes for that push. It is Windows Server without a person in front of it: what the screen shows still wants a second real computer |
| D-06 | The website still offers 0.1.2 for Windows and Mac, which is true until the next release | Leave it; a task of its own with the release |

## Slices, in order

1. **Installer.** `npm run dist:win` makes `release/Dayweave-Setup-<version>-x64.exe` with Tauri's own tool (NSIS): for one user,
   no administrator, in Chinese and English, with a choice of folder. Inside: the app, `desktop-clients.json` and the notices.
   Name, version and identifier become final (D-01, D-03); a hook removes the old app (D-02). Adds the development package
   `@tauri-apps/cli` (17 MB); it fetches NSIS from Tauri's releases on GitHub into `src-tauri/target`, not into the system.
   *Proof:* the installer is built; its contents are listed; no token, address or personal path is in it.
2. **Install it.** On this computer, on the owner's word (it changes the real installation), then on a clean one (D-05).
   *Proof:* it starts from its shortcut, takes over a made-up old profile, survives installing over itself, and leaves the
   data when it is removed.
3. **Free the kept code from Electron.** The Vite plugins move out of `electron.vite.config.ts`; `npm run build` builds the
   page of the Tauri app; the page loses its way of drawing into separate windows. The PDF tests compare with a stored
   calendar that a Rust test reads. *Proof:* `npm run check`; `verify:design` still lists 0 differences.
4. **Delete Electron.** See the list. *Proof:* `npm run check`, Rust tests, `check_shell carry` and `sources`, `verify:design`.
5. **Delete the Mac build.** See the list. *Proof:* a search for Electron and Mac words; every hit left is explained.
6. **Texts.** README, `AGENTS.md`, `CHANGELOG`, project profile, `RELEASING`, `validation`, the two setup guides, notices (the
   Rust packages and React come in; node-ical and koffi go). Approved product and architecture documents are history: they
   get one line that points here, as `docs/README.md` says.
7. **Everything once more**, and the progress record.

Slices 1 and 2 come first: the Electron app goes only when the new one installs.

## To be deleted

| What | Files |
| --- | --- |
| Electron app | `src/main/`, `src/preload/`, `electron.vite.config.ts`, `electron-builder.yml` |
| Its starters | `scripts/dev-launcher.cjs`, `Open Dayweave.cmd`, `Open Dayweave Dev.vbs`. The installed app and `npm run preview:ui` take their place |
| Its checks | `scripts/app-check.cjs`, `verify-calendar-imports.cjs`, `verify-renderer-csp.cjs`, `verify-windows.cjs`, `verify-taskbar-text.cjs` |
| Picture tools that run in Electron, for designs since replaced | `scripts/capture-ui-preview.cjs`, `snapshot-sketch-for-figma.cjs` |
| Mac build | `scripts/verify-macos.cjs`, `run-macos-smoke.cjs`, `build/entitlements.mac.plist`, `docs/MAC_TESTING.md`, `.github/workflows/macos-release.yml` (D-04) |
| Packages | electron, electron-builder, electron-vite, koffi, node-ical; vite becomes a direct one |
| Tests of the deleted code only | `atomic-file`, `calendar-feed`, `google-events`, `ipc-contract`, `logger`, `sources`, `refresh`, `refresh-sources`, `redact`, and the parts of `calendar-files`, `import-links`, `taskbar-text`, `child-windows`, `tray-icon` that test it |
| Shared code nobody calls any more | `redact.ts`, `refresh.ts`, `IpcSend`, `toBgra`, `readView`, `readStatus`, the list of child windows |

All of it stays in Git's history. Before a test goes, the Rust test that holds the same promise is named in the record; where
there is none, it is written first.

**Stays:** `src-tauri/src/old/` and its made-up profile, which must speak of the Electron app; the Mac rules in `src/shared`
(ADR 0008 A-21: the Mac can start from them); old records, evidence, plans and the published 0.1.2 packages; the website (D-06).

## Limits

Local commits on `dw-038-windows-installer` only. No push, PR, merge, tag, release, change of GitHub settings or secrets, no
updater, no start at sign-in, no change of look or behaviour. Nothing opens on the owner's screen, is installed on this
computer or touches their data folders without their word at that moment.

## Stop when

The installer cannot carry the app without a certificate or an administrator; the carry-over loses anything;
`verify:design` lists a difference; a deleted test held a promise that Rust does not keep. Then ask.
