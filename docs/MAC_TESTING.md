# Dayweave 0.1.2 macOS beta

## Choose a download

Open Apple menu > About This Mac and check Chip or Processor.

- Apple M-series chip: [Dayweave-0.1.2-mac-arm64.zip](https://github.com/Arshi117/Dayweave/releases/download/v0.1.2/Dayweave-0.1.2-mac-arm64.zip)
- Intel processor: [Dayweave-0.1.2-mac-x64.zip](https://github.com/Arshi117/Dayweave/releases/download/v0.1.2/Dayweave-0.1.2-mac-x64.zip)

Both builds require macOS 12 Monterey or later. Neither requires Node.js or npm.

## Install and open

1. Unzip the matching download on the Mac.
2. Drag `Dayweave.app` into Applications, then open it there.
3. If macOS blocks this test build because its developer is unverified, review the app name and use System Settings > Privacy & Security > Open Anyway when that option is available. See https://support.apple.com/102445. Do not disable Gatekeeper or change global system security.
4. The small task strip appears near the top-right. The Dayweave icon in the top menu bar provides Show/Hide, Calendar, Connections and Quit. A Dock icon is intentionally hidden for this menu-bar utility.
5. Pull the edge below the strip to expand it. Use the calendar icon to open the timetable. Drag the strip to reposition it.

Keyboard shortcuts are Command+Option+F for the strip and Command+Option+D for the calendar. A shortcut can be unavailable if another app already uses it.

## Accounts and data

Connect your own Google or Microsoft account, or paste a supported calendar subscription link. The installer includes the application's public desktop OAuth registration, not anyone's account tokens or schedules. Google test-mode restrictions still apply; the app developer may need to allow the tester's email address. Organization policies can also restrict sign-in.

The Mac profile is `~/Library/Application Support/dayweave-desktop`. It is independent of the developer's Windows profile. Removing the app does not erase that profile.

## Build and validation

The release workflow builds arm64 and x64 packages on matching macOS runners. It runs typechecking, all 41 regression tests, native bundle signing verification, an executable architecture check and an isolated-profile launch of the packaged application. The smoke test checks the preload bridge, empty profile, application registration, expanded task strip and calendar drawer. Both bundles use Electron 38.8.6. Workflow logs identify the source commit and validation results.

These beta packages carry ad-hoc signatures, not an Apple Developer ID signature or Apple notarization. CI validation does not replace testing on a separate user's Mac: account consent, organization restrictions, Keychain prompts and sleep/wake behavior still need that test. In the published 0.1.2 packages, taskbar docking applies only to Windows and the Mac strip remains floating.

If opening fails, report the Mac chip, macOS version and exact error message. Do not share subscription URLs, passwords, tokens or account configuration files.

## The new interface (source only)

The current source replaces the strip with the clock icon in the menu bar and a panel under
it (product v2, S-06). The linked 0.1.2 downloads do not contain it, and it has never run on
a Mac. Before distributing an updated Mac package, check on a real Mac, arm64 and Intel:

- First run: the panel opens by itself under the icon. Click the icon to close and open it;
  right-click shows only 退出.
- The icon follows the colour of the menu bar, light and dark, and still shows the ring and
  the red dot (Q-13).
- **显示文字**: title and time stand beside the icon in one line; a long Chinese name and an
  emoji are cut cleanly; the text fits beside a notch.
- 周历 and 日历设置 open to the left of the panel with level tops, on small displays, with the
  Dock on each side, on a second display and after displays change.
- Glass while another app is in front; solid with Reduce transparency.
- Drag a task from the panel onto the week; draw, move and stretch events; drag the edges of
  the week; move the panel by hand and with Command and the arrow keys.
- Esc closes what was opened last. Command+Option+F and Command+Option+D work.
- Sleep and wake, a full-screen space, a restart: the place, size and look return.

The packaged-launch smoke test (`scripts/verify-macos.cjs`) covers the bridge, the
registration, the panel, the week and 日历设置, not these.

## Rebuild on a Mac

From the project folder with Node.js installed, use `npm ci`, supply the application registration as described in `RELEASING.md`, then run `npm run dist:mac`. This produces separate arm64 and x64 ZIP files and uses macOS ad-hoc signing. Use a Developer ID and notarization for a public release.
