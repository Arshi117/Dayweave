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
- It is not signed, so Windows can warn of an unknown publisher. The app itself takes an
  update only with the owner's signature, below.

## Updates and the key

An installed Dayweave reads `latest.json` of the newest release on GitHub and takes only an installer signed with the owner's key
([ADR 0009](architecture/0009-updates.md)). `npm run dist:win` refuses to build for people without the public half of that key.

**The key, once.** Only the owner makes and uses it, in their own terminal, never through an agent or on GitHub:

```powershell
node node_modules/@tauri-apps/cli/tauri.js signer generate -w "$env:USERPROFILE\.tauri\dayweave.key"
```

Run it in this folder, after `npm ci`. (`node` and not `npx` or `npm`: Windows' PowerShell can refuse those two as scripts. In the
same way `node scripts/sign.mjs` is `npm run sign:win`.) It asks for a password; type it only when it asks, as whatever is typed at
the prompt itself is kept in PowerShell's history. Put it into a password manager, and a copy of `dayweave.key` in a second place that is not this
computer. The content of `dayweave.key.pub` goes into `src-tauri/tauri.conf.json`, `plugins.updater.pubkey`. **If the key or the
password is lost, no installed Dayweave ever takes an update again**: everyone has to install one version by hand.

**Each version**, after the build:

```powershell
npm run sign:win
```

It asks for the password without showing it, signs `release/Dayweave-Setup-<version>-x64.exe`, checks the result against the public
key in the app, and writes `release/latest.json`. An installer that is built again has to be signed again.

**Who gets it.** The release needs three files: the installer, the file with its SHA-256, and `latest.json`. The app reads
`releases/latest`, which leaves out drafts and whatever is ticked as "pre-release": published like that, nobody gets it. As soon as
it is published without the tick, everyone's app takes it within a day, so `latest.json` goes up with the installer it names, and
the installer is not exchanged afterwards. To stop a version, delete its release or tick "pre-release": apps that have not
installed it yet throw it away at their next look.

Versions up to 0.3.0 cannot update themselves. Whoever has one installs the next by hand, once.

To see an update without publishing: `scripts/trial.mjs` ([validation.md](validation.md)).

## Before publishing

1. `npm run check`, the Rust tests, `npm run verify:design`, and the last two again on the next engine:
   [validation.md](validation.md). The checks that take the screen, with the owner's word.
2. `scripts/check-installer.mjs` on a Windows that can be thrown away: it installs, starts, updates, comes from 0.1.2, and
   removes. **Never on a computer where Dayweave is used**; it refuses there.
3. By hand on a second real computer: what the screen shows, and signing in to a real account.
4. In the installed folder nothing but the files named above; `desktop-clients.json` holds registrations only.
5. With the owner's word: tag the commit that was built, upload the installer, a file with its SHA-256 and
   `latest.json` as a draft named `v<version>`, check the draft, publish it without "pre-release". Then the links in `README.md` and on the website.

## Accounts

Users connect their own accounts and need no project in a cloud. While Google's registration is in testing, each tester is
added there; opening it to everyone needs Google's verification. Administrators of schools can refuse either provider.
Building an installer changes none of that.
