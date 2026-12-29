# DW-040 Updates

Status: approved by the owner on 2026-12-29 ("全部批准", replying to the question that named the plan, A-23 to A-26 and D-01 to D-05): all
as recommended.

## Goal

An installed Dayweave finds, loads and installs its next version by itself, and only one that the owner signed. Row 17 of
[the list](DW-037-app-changes.md); P-17 in [settings, date and icon](../product/2026-12-27-settings-date-and-icon.md); FL-13 and
S-04.33 to S-04.36 of the mocks; Q-16 of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md).

**0.3.0 cannot update itself.** The first version that can has to be installed by hand once more, by everyone.

Branch `dw-040-updates`, from master 15c253f. Publishing is not part of this task.

## What was found (2026-12-29)

- Tauri's updater does all of P-17 without a change to the mocks; tried with a stand-in for the installer
  ([experiment](../architecture/prototype/2026-12-29-updater-does-p-17.md)).
- GitHub's "latest" does not serve pre-releases: `releases/latest/download/latest.json` answers 404 today, and both releases there
  are marked "Pre-release".
- Without the setting `requireSignedVersion` an old version could be passed off as a new one. It is off unless switched on.
- The branch `dw-038-notices-at-build` has uncommitted changes in `scripts/dist.mjs`, `scripts/notices.mjs`, `THIRD_PARTY_NOTICES.md` and
  `docs/RELEASING.md`, which this plan changes too. Whichever is merged second takes the other in; it is not touched here.
- A second Dayweave under another name cannot run beside the installed one yet: both use one lock. The trial needs that.
- The rows in 通用 come from `api.updates`, which only the made-up data of the checks has. It is a value there, not something that can
  change while the page is open.

## Decisions for the owner

The four questions about how it is built are in [ADR 0009](../architecture/0009-updates.md), with the ways that were rejected:

| ID | Question | Recommended |
| --- | --- | --- |
| A-23 | Which updater, and who may start it | Tauri's, asked by Rust only, with `requireSignedVersion`. **A new dependency**, 36 packages with what it needs |
| A-24 | Who makes the key, where it lives, what if it is lost | The owner makes it in their own terminal, with a password; the key file outside the repository and a copy elsewhere, the password in a password manager. Signing is one command only the owner runs. Lost: installed apps go on working, but everyone installs one version by hand |
| A-25 | Where the app looks | GitHub's newest full release. **So a version for everyone must no longer be marked "Pre-release"** |
| A-26 | An app that is hardly ever closed, and Windows shutting down | 退出 installs at once. After a shutdown, the next start installs first and opens the new version some seconds later. Never while Windows shuts down |

What the user sees and the mocks do not say:

| ID | Question | Recommended |
| --- | --- | --- |
| D-01 | Two moments have no words in the mocks: nobody has looked yet, and a file was refused | Not looked yet: only the button 检查更新, no words, as 已经是最新 would be a guess. Refused: 「新版本有问题，没有安装」 with 重试, in the red of 没连上. The mocks stay as they are |
| D-02 | What is seen after 更新 | No window of the installer. The panel goes, some seconds later the icon is back; the panel stays closed. The mocks show no installer |
| D-03 | 自动更新 cannot reach GitHub | Nothing is said, as nobody asked; it tries again an hour later. What counts as the one look a day is any answer from GitHub. 没连上，稍后再试 comes after a press on 检查更新 |
| D-04 | Version built at the end | 0.4.0, not published |
| D-05 | Seeing it work on the owner's computer | A "Dayweave Trial" with a folder, a name and a test key of its own, 0.4.0 → 0.4.1 from a server on this computer. The installed Dayweave is not touched; the trial is removed afterwards. Asked again before it runs |

Nothing else is missing. Approving the plan also approves that the rows of 通用 appear only in an app that has a public key in it.

## Slices at a glance

| # | Slice | Priority | The owner sees | Waits for |
| --- | --- | --- | --- | --- |
| 1 | 检查更新 | P0 | the rows are real: 正在检查, 已经是最新, 有新版本, 没连上 | approval |
| 2 | 更新 | P0 | 正在下载 %, the app closes and is back as the new version; bad files are refused | 1; the owner's word for the trial |
| 3 | 自动更新 | P1 | the switch works; a new version is there after 退出 or a restart of Windows | 2 |
| 4 | Sign and publish | P1 | one command signs; the release guide has every step | 2; the owner's key |
| 5 | Everything once more | P2 | 0.4.0, all checks | 3, 4 |

Slice 2 is the riskiest: a real installer that replaces a running app was not tried from the updater, and if it fails, 3 to 5
are worth nothing. It comes as early as it can; 1 is what it needs to be started from.

## How it runs

- One session, one branch, slices in order, at least one local commit each with `[DW-040]`. After each: `npm run check`, the Rust tests,
  and `verify:design` when the page changed.
- Test keys and everything of the trial: `prototype/dw-040/` (git-ignored). Tests in the repository get small files signed once by a
  throwaway key, and its public half; the private half is not kept.
- The trial has the identifier `dayweave.trial` and the product name "Dayweave Trial". `dayweave.windows` is never used for it.
- An app started with `DAYWEAVE_PROFILE` (all checks) never looks for updates by itself.

## The slices

### 1 · 检查更新

1. **Status**: done 2026-12-29. Not checked: GitHub's own answer, as no release has a list yet; the size of the installer comes with the
   trial of slice 2. The switch is drawn and does nothing before slice 3.
2. **Waits for**: A-23, A-25, D-01, D-03.
3. **Files**: `src-tauri/Cargo.toml`, `Cargo.lock`, `tauri.conf.json`, `src/main.rs`, `src/ipc.rs`; new `src-tauri/src/updates/`
   (`mod.rs` the work, `rule.rs` what is decided); `src/shared/{view,bridge,shell-ipc}.ts`, `src/tauri/{rust,shell}.ts`,
   `src/renderer/src/App.tsx`, `ui/Settings.tsx`, `scripts/design/pretend.mjs`, `tests/shell-ipc.test.mjs`,
   `THIRD_PARTY_NOTICES.md` (by `scripts/notices.mjs`).
4. **Change**: the updater goes in; Rust keeps how things stand and tells the page. 检查更新 and 重试 ask once.
5. **Done when**: against a server on this computer each of the four texts appears, also without a network; everything else in the
   app goes on meanwhile. An app without a public key shows only 版本, as today.
6. **Checked by**: `verify:design` with 0 differences (S-04.33 to .36); Rust tests with a small server for newer, same, older, 404,
   nobody there, no answer; the size of the installer before and after.
7. **At the same time as another**: no, the later ones build on it.

### 2 · 更新

1. **Status**: built 2026-12-29. In the trial 更新 made 0.4.1 of 0.4.0 and opened it, and the installed Dayweave stayed as it was.
   From 0.4.1 to 0.4.2 an event of the owner's stayed. The file is kept on the disk from slice 3 on, which needs it;
   更新 installs what it has just loaded.
2. **Waits for**: 1; D-02, D-05; the owner's word before the trial runs, as it runs installers and shows windows.
3. **Files**: `src-tauri/src/updates/`, `sources/store.rs` (writes a file that is not JSON, in the same way: first `.tmp`),
   `src-tauri/tests/updates/` (new: signed files), `src/shell/win/around.rs` and `main.rs` (a copy with another identifier has its own
   lock and takes nothing over from 0.1), `scripts/dist.mjs` (`--trial`), new `scripts/trial.mjs` (builds both, signs, serves), `vite.tauri.config.ts` (its version).
4. **Change**: 更新 loads with progress, checks, keeps the file, closes the app, installs without a window and opens it again.
5. **Done when**: the owner presses 更新 in Dayweave Trial 0.4.0 and some seconds later has 0.4.1 with the same events, look and
   sources. A refused file says so, and the old version goes on.
6. **Checked by**: Rust tests that unsigned, other key, damaged, older, older under a newer number, and changed on the disk are refused
   and start nothing, each failing when its check is taken out; the trial, with the files of its folder compared before and after,
   with 开机时启动 and the text in the taskbar on.
7. **At the same time as another**: no.

### 3 · 自动更新

1. **Status**: done 2026-12-29. In the trial a version came by itself after a hard end and a new start, and another after 退出.
2. **Waits for**: 2; A-26.
3. **Files**: `src-tauri/src/updates/`, `shell/win/tray.rs` (退出), `main.rs` (the next start), `src/ipc.rs`, `src/shared/shell-ipc.ts`,
   `src/tauri/{rust,shell}.ts`, `ui/Settings.tsx`.
4. **Change**: the switch, on at first, kept in `updates.v1.json`. On: a first look some minutes after the start, then one a day by the
   calendar's clock, also after sleep; what is found is loaded quietly. Installed at 退出, or at the next start. Each file once at most.
   Off: no look, and nothing loaded before is installed.
5. **Done when**: the switch stands as it was left after a restart; in the trial a new version is there after 退出 and a new start, and
   after the app was ended the way a shutdown does it.
6. **Checked by**: Rust tests of the rule with a clock of their own (30 days: 30 looks at most; off: none; offline: again after an hour;
   a file that did not work: not twice); the trial; `check_shell rest`, under 1 % of one core.
7. **At the same time as another**: no, the same files as 2.

### 4 · Sign and publish

1. **Status**: done 2026-12-29, tried with the test key. The public half of the owner's key is in `tauri.conf.json`.
2. **Waits for**: 2; A-24; the owner makes the key with a command they are given, and tells only that it is done. The public half
   (`dayweave.key.pub`) is read from the file beside it, nothing else.
3. **Files**: new `scripts/sign.mjs` and `scripts/signature.mjs` with a test, `package.json` (`sign:win`), `scripts/dist.mjs`, `tauri.conf.json` (the public key),
   `docs/RELEASING.md`.
4. **Change**: `npm run sign:win` asks for the password unseen, signs, checks the result against the public key in the app, and writes
   `release/latest.json`. `dist.mjs` refuses to build an installer for people with a test key, without a key or with an address that
   is not `https`.
5. **Done when**: with a test key the whole way from build to a served update runs by the guide alone. The owner can sign 0.4.0
   with the real one; that is their choice and not needed for the task.
6. **Checked by**: tests for a wrong key, a file changed after signing and a version that does not fit; the guide read once as a list
   of commands.
7. **At the same time as another**: no.

### 5 · Everything once more

1. **Status**: done 2026-12-29; the record names what was not checked. The installer was built without registrations.
2. **Waits for**: 3 and 4.
3. **Files**: `package.json` (0.4.0), `scripts/check-installer.mjs` (an update by the app itself), `CHANGELOG.md`, `README.md`,
   `docs/validation.md`, the profile, `current-status.md`, the record.
4. **Change**: the version, and the documents say what is true now.
5. **Done when**: every line of the task's success criteria has its proof in the record, or is named as not checked.
6. **Checked by**: `npm run check`, all Rust tests, `verify:design` with 0 differences, `check_shell sources` and `rest`;
   `npm run dist:win` builds 0.4.0. `check-installer.mjs` needs a Windows that can be thrown away: only if the owner wants it.
7. **At the same time as another**: no.

## Not in this plan

- Publishing 0.4.0, and installing it on the owner's computer: on their word, after this task.
- What is new in a version (release notes in the app): the mocks do not have it.
- Going back to an older version: the mocks say that this is not possible. A bad version is answered by a newer one.
- A Microsoft or paid certificate against Windows' warning about an unknown publisher: another matter than this signature.

## What could go wrong

| Risk | Then |
| --- | --- |
| The installer cannot replace the running app, or the app does not come back | Stop after slice 2 and ask. The next to try is Tauri's own small progress window (`/P`), which would change D-02 |
| The installer gives up silently because something holds the app's file | The old version is still there and starts by hand; 通用 offers the update again |
| The computer is switched off while files are copied, right after 退出 | The app can be broken until it is installed again by hand. A moment of some seconds, as with every installer |
| A bad version is published | Its release is taken back, so no one else gets it; a newer one repairs those who have it |

## Limits

Local commits on this branch only. Ask first: push, PR, merge, tag, release or anything else on GitHub; installing or running an
installer; opening windows or taking the mouse; changing the mocks or an approved decision; CI; deleting data. The private key and its
password are never made, opened, read, printed or committed here. `build/desktop-clients.json` is never opened. No check is loosened.

## Stop when

A trial fails, a decision has to change, and when every criterion is met, for the owner's 验收.

## Found on the way

- The updater leaves a folder with the installer in `%TEMP%` after every update; Windows clears it away in its own time.
- The installer closes the program at its own path, not every program of that name, so a trial cannot end the real Dayweave.
- A trial stays out of the registry, so 开机时启动 cannot be on in it. That an update leaves the line under `Run` alone is to be seen
  with `check-installer.mjs` on a Windows that can be thrown away.
- The installer grows from 4.46 MB (0.3.0) to 4.76 MB (the trial, without registrations).
- `verify:design` gives up after 100 s. While something is being compiled beside it, it takes 98 s instead of 79 and can fail for that
  reason alone: it runs by itself.
