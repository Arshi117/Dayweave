---
type: architecture
status: accepted
date: 2026-12-29
task: DW-040
scope: How an installed Dayweave finds, checks and installs its next version, and who can make one
topics: [updates, security, windows, release]
---

# 0009 Updates

Status: Accepted, 2026-12-29 (DW-040). The owner approved A-23 to A-26 as recommended ("全部批准"). Q-16 of [ADR 0008](0008-the-design-decides-the-technology.md) approved the task: Tauri's updater, signed
updates only. This record says how. What the user sees is P-17 in
[settings, date and icon](../product/2026-12-27-settings-date-and-icon.md).

## Facts

Checked 2026-12-29. What was tried: [experiment](prototype/2026-12-29-updater-does-p-17.md).

- The updater [1] checks a signature over the whole file before it hands it out, and again before it installs. This cannot be
  switched off.
- The list of the newest version (`latest.json`) is not signed. With a real signature of an old version and a made-up number,
  whoever controls the list could bring an old version back. The setting `requireSignedVersion` closes that: the number is then
  part of what is signed. It is off unless switched on.
- Since 2.14.0 (2026-10-14) a loaded file can be kept and installed in a later run, without the network.
- On Windows, installing ends the app at once. Tauri's installer then closes what still runs of it, copies the files and, only if
  asked, opens the app again. It keeps shortcuts as they are, and also the line for 开机时启动 (DW-038, DW-039).
- GitHub's `releases/latest` never means a pre-release or a draft [2]. All releases of Dayweave so far are pre-releases, so today
  `releases/latest/download/latest.json` answers 404.
- `tauri signer` does not ask for the password; it takes it from the environment.

## Trust boundary

- T5: GitHub, the network and the folder the file is kept in are not trusted. The only thing that is: the public key inside the
  installed app. So whoever takes over the GitHub account can stop updates, but not put a program on anyone's computer.

## Decisions

### A-23 · Tauri's updater, called from Rust only

- Guarantee: only a file signed with the owner's key, for the version it says it is, and newer than the installed one, is run.
- Options: (a) `tauri-plugin-updater`, asked by Rust; (b) the same, asked by the page; (c) our own, on the app's network code
  with a small package for the signature.
- What: `tauri-plugin-updater` 2.14, fixed to that minor version, with `native-tls` (Windows' own encryption and certificates, as
  the rest of the app) and without its archive formats. `requireSignedVersion` is on. The page gets no permission of the plugin; it
  has two messages of ours: how things stand, and a press.
- Why: approved as Q-16, maintained with Tauri, and it does all of P-17 (experiment).
- Rejected: (b) opens a way from the page to installing. (c) is less code in the app, but the part that must not be wrong would
  be ours.
- Revisit when: the plugin is given up, or an update of it needs a second try to pass our tests of refusal.
- Consequences: a second way to the network beside `sources/net.rs`, for this only. 36 more
  packages beside today's 200; how much larger the installer gets is measured in the first slice.

### A-24 · The key is the owner's, and signing is a step of its own

- Guarantee: no build, no agent and no computer of GitHub ever holds the private key or its password.
- Options: (a) sign in a command of its own that the owner runs; (b) let `tauri build` sign; (c) sign on GitHub with a secret there.
- What: the owner makes the key once, in their own terminal, into `%USERPROFILE%\.tauri\dayweave.key`, with a password. The
  password goes into their password manager, and a copy of the key file to a second place that is not this computer. The public
  half goes into `tauri.conf.json`. `npm run sign:win` asks for the password without showing it, signs the finished installer,
  checks the result against the public key **inside the app**, and writes `latest.json`.
- Why: with (a) everything but one command can be done by others.
- Rejected: (b) puts the password into the environment of a build that runs the code of some 200 packages. (c) makes the GitHub account
  enough to sign, which is what the signature is there to prevent.
- If the key or its password is lost: installed apps go on working, but never take an update again. A new key is made, and
  everyone installs one version by hand.
- If it is stolen: the thief also needs the GitHub account. A version signed with the old key brings a new public key; who
  misses it installs by hand.
- Revisit when: someone else than the owner publishes.

### A-25 · The app asks GitHub's newest full release

- Guarantee: publishing a release is all it takes, and a draft or a pre-release reaches nobody.
- Options: (a) `https://github.com/Arshi117/Dayweave/releases/latest/download/latest.json`; (b) a file on the website (GitHub
  Pages); (c) GitHub's list of all releases, which has the pre-releases too.
- Why: one place, one step. A pre-release stays useful: it can be tried by hand before it goes to everyone.
- Rejected: (b) is a second place that must be changed in step with the first. (c) needs code of ours to choose, and GitHub limits how
  often it may be asked.
- Cost: **from the first version that updates itself, a release for everyone must not be marked "Pre-release"**. Its title can
  still say Beta. The address is inside every installed app: the repository keeps its name, or GitHub's redirect must hold.
- Revisit when: there are two groups of users, one for early versions.

### A-26 · Kept in the app's folder, installed when nobody is using it

- Guarantee: Windows shutting down never meets an installer that is copying files.
- Options, for an app that is hardly ever closed by hand: (a) install at 退出, and what a shutdown left undone at the next start;
  (b) only at 退出; (c) also while the computer is shutting down.
- What: the file and its list lie in the app's folder, `updates/`. 退出 installs and does not open the app again. If Windows shut
  down instead, the next start installs first, before anything is shown, and then opens the new version: a few seconds later than
  usual. Each file is installed by itself once at most; if the version did not change after that, 通用 offers it and nothing
  happens without a press. So a bad installer cannot make the app start and stop forever.
- Why: P-17 says "when the program is closed", and a shutdown is how most people close it.
- Rejected: (b): who never presses 退出 would never get an update. (c): Windows does not wait long for a program that is in
  its way, and half-copied files are a broken app (not tried).
- Consequences: who only ever lets the computer sleep gets the new version by 更新 or at the next restart.
- Revisit when: people are found on old versions although they have loaded newer ones.

## Invariants

| # | Always true | Held by |
| --- | --- | --- |
| 1 | Unsigned, signed with another key, damaged, older, or older under a newer number: not kept, not run | Rust tests with files signed by a throwaway key, against the real plugin |
| 2 | A file changed on the disk after it was loaded is not run | the same tests |
| 3 | 自动更新 off: no call and no installing without a press | Rust test of the rule, with a clock and a recording fake |
| 4 | On: at most one look a day | the same |
| 5 | A shipped app has the owner's public key and an `https` address | `scripts/dist.mjs` refuses otherwise; test |
| 6 | The page cannot name an address, a file or a version | `ipc.rs`: the message takes one of a few fixed words |

## Sources

Read 2026-12-29.

1. [Tauri, updater](https://v2.tauri.app/plugin/updater/), and the source of `tauri-plugin-updater` 2.14.1
2. [GitHub, releases](https://docs.github.com/en/rest/releases/releases#get-the-latest-release)
3. [Tauri's installer script](https://github.com/tauri-apps/tauri/blob/tauri-cli-v2.13.1/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi), version 2.13.1
