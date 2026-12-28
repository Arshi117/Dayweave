# Windows release

A release is published only on the owner's word (`AGENTS.md`). The last published one is 0.1.2, built with Electron, for Windows
and the Mac; its notes and packages are on [GitHub](https://github.com/Arshi117/Dayweave/releases/tag/v0.1.2). There is no Mac
version for now ([ADR 0008](architecture/0008-the-design-decides-the-technology.md)).

## Build

On a Windows x64 computer with Node.js, and Rust or the project's own toolchain (`scripts/cargo.mjs` finds either):

```powershell
npm ci
$env:DAYWEAVE_GOOGLE_CLIENT_FILE = 'C:\path\to\google-desktop-application.json'
$env:DAYWEAVE_MICROSOFT_CLIENT_ID = 'your-public-desktop-application-id'
npm run dist:win
```

The installer is `release/Dayweave-Setup-<version>-x64.exe`. The version is the one in `package.json` and written nowhere else.

- **Registrations.** `prepare-release.cjs` writes them to the ignored `build/desktop-clients.json`; later builds reuse it, so the
  two variables are needed once. The Google file must hold an `installed` Desktop client; web clients are refused. Microsoft
  must be a public desktop application as in [IMPORTS_SETUP](IMPORTS_SETUP.md). Google counts the secret of a desktop client
  as [not confidential](https://developers.google.com/identity/protocols/oauth2/native-app). Never put in web credentials,
  service-account keys or anyone's authorization.
- `node scripts/dist.mjs --without-accounts` builds without them, for checks only: such an app cannot connect accounts.
- **NSIS**, which makes the installer, is fetched by Tauri's tool from its releases on GitHub the first time, into
  `src-tauri/target/.tauri`. Nothing is installed in the system.

## What the installer does

Set in `src-tauri/tauri.conf.json`; the part about the old version is `src-tauri/installer.nsh`.

- It installs for one user into `%LOCALAPPDATA%\Dayweave` (another folder can be chosen), without an administrator, with
  shortcuts and an uninstaller. It speaks Chinese, or English where Windows does not speak Chinese.
- It holds the app, `WebView2Loader.dll` (only with Rust's `gnu` toolchain, which cannot build it in),
  `desktop-clients.json` and `THIRD_PARTY_NOTICES.md`. The web engine, WebView2, comes with Windows 11;
  where it is missing, the installer downloads it from Microsoft.
- **Version 0.1.x (Electron) is taken away first**, by its own uninstaller; its data stays, and the app takes it over at its
  first start. Both make shortcuts of one name, and the old uninstaller would later delete the new ones. That uninstaller
  empties its whole folder, so if there is anything in it that is not Dayweave's, the installer says so and stops.
- An update installs over the old one. Data is in `%APPDATA%\dayweave.windows` and `%LOCALAPPDATA%\dayweave.windows`, named after
  the identifier: **never change `identifier`**, or everyone starts empty. The uninstaller keeps both unless the user ticks the
  box that deletes them.
- It is not signed, so Windows can warn of an unknown publisher. There are no automatic updates yet (Q-16 of ADR 0008).

## Before publishing

1. `npm run check`, the Rust tests, `npm run verify:design`, and the last two again on the next engine:
   [validation.md](validation.md). The checks that take the screen, with the owner's word.
2. `scripts/check-installer.mjs` on a Windows that can be thrown away: it installs, starts, updates, comes from 0.1.2, and
   removes. **Never on a computer where Dayweave is used**; it refuses there.
3. By hand on a second real computer: what the screen shows, and signing in to a real account.
4. In the installed folder nothing but the files named above; `desktop-clients.json` holds registrations only.
5. With the owner's word: tag the commit that was built, upload the installer and a file with its SHA-256 as a draft, check the
   draft, publish. Then the links in `README.md` and on the website.

## Accounts

Users connect their own accounts and need no project in a cloud. While Google's registration is in testing, each tester is
added there; opening it to everyone needs Google's verification. Administrators of schools can refuse either provider.
Building an installer changes none of that.
