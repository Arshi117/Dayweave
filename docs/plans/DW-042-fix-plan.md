# DW-042 · Fixing the small problems

Status: approved by the owner on 2026-12-30 ("全部批准", replying to the question that named the plan and D-01 to D-06): all as
recommended.

## Goal

The six lines of [the list](DW-042-small-problems.md) are fixed and the owner has them in one installer, 0.4.1.

Builds on P-06, P-10, P-12 and S-02, S-03, S-04 of [product v2](../product/2026-12-23-product-v2.md), P-10 and P-17 of
[settings, date and icon](../product/2026-12-27-settings-date-and-icon.md), and ADR 0008. It overturns one thing: 已完成 is no longer a
page of its own (the owner's note 8 of 2026-12-23 in [DW-027](DW-027-interface-redesign.md), S-02.07). The curved arrow that puts an
item back stays.

## For the owner to decide

| ID | Line | Question | Recommended | Otherwise |
| --- | --- | --- | --- | --- |
| D-01 | 1 | Where one syncs by hand | One round button at the top of 设置 › 日历 for all sources. It turns while it reads; each source says 正在读取, and what fails says so at its own place, as today | One button at each source |
| D-02 | 2 | How calendars under an account fold | An arrow at each account folds all its calendars and unfolds them all; the choice is kept. 还有 N 个 goes. At first they are unfolded | Only 收起 at the end of a long list; up to 5 always show |
| D-03 | 5 | The box in the uninstaller | It stays, unticked, and says what goes: 「同时删除我加的日程、账号登录和设置（找不回来）」 | No such box; or a copy is kept |

Approving the plan also decides:

| ID | Line | What |
| --- | --- | --- |
| D-04 | 6 | 已完成 unfolds below its row and folds with the same press. All items show; a long list scrolls with the tasks. It is folded again when the panel is opened the next time |
| D-05 | 4 | The events of 8 weeks back and 12 ahead are kept ready, today 3 weeks in all. A week further away is read when it is opened, by itself, and stays until the app is closed |
| D-06 | all | The mocks change together with the app. The owner sees pictures of the result before 验收, not sketches first |

Line 3 needs no choice. Whether 0.4.0 is published before 0.4.1 is asked at A4; no fix waits for it.

## At a glance

Two sessions side by side: A changes the page, B only Rust and the installer. Their files do not overlap.

| # | Line | Slice | Priority | The owner sees | Waits for |
| --- | --- | --- | --- | --- | --- |
| B1 | 4 | Earlier weeks are there at once | P0 | eight presses on 上一周, each week full at once | D-05 |
| A1 | 6 | 已完成 unfolds in place | P1 | the finished items below the row, no other page | D-04 |
| A2 | 1 | Sync by hand | P1 | the button, turning, then 刚刚 at each source | D-01 |
| A3 | 2 | Calendars fold | P1 | the arrow; still folded after a restart | D-02 |
| B2 | 3 | The taskbar text is back in time | P2 | a press on the taskbar covers the text for less than half a second | B1 (same session) |
| B3 | 5 | The uninstaller says what it deletes | P2 | the new words at the box | D-03 |
| A4 | all | 0.4.1 | P2 | one installer with everything | A1 to A3; B merged; DW-041 merged |

B1 is the riskiest: more is read at every refresh, a source with more than 5000 items fails as a whole today (`MOST`), and it could
work the computer at rest. If it fails, D-05 has to change, so it comes first.

More than two sessions would not be faster: A1 to A3 share the mocks, `app.css` and the design check, and B1 to B3 share one Rust
build.

## How it runs

- **A**: this session, branch `dw-042-small-problems-0-4-0`. **B**: a new session with a task ID, branch and folder of its own from the
  newest master (title "Earlier weeks at once, taskbar text, uninstaller", slug `weeks-taskbar-uninstaller`).
- One slice, one commit. After each: `npm run check`; A also `verify:design`, B also `node scripts/cargo.mjs test`.
- `verify:design` gives up after 100 s and can fail only because Rust compiles beside it (found in DW-040). If it runs out of time, A
  repeats it once no `cargo` or `rustc` runs. No limit is raised.
- B does not touch what DW-041 or A changes: `CHANGELOG.md`, `README.md`, `current-status.md`, `docs/RELEASING.md`,
  `docs/validation.md`, `scripts/check-installer.mjs`, `src-tauri/examples/check_shell/`, versions, and the list. Both add a row to
  `task-index.md`; the later merge keeps both rows.
- Order at the end: B is accepted and merged, A takes in master, builds 0.4.1, and the owner tries all of it at once.
- Checks that take the screen (`check_shell text`) and every installer run wait for the owner's word, together, once.

## A · The page (this session)

### A1 · 已完成 unfolds in place

1. **Status**: not started.
2. **Waits for**: D-04.
3. **Files**: `src/renderer/src/ui/Panel.tsx`, `App.tsx`, `app.css`, `src/shared/screen.ts`, `tests/screen.test.mjs`;
   `docs/plans/DW-027-mocks/` (`screens.js`, `states.js`, `live.js`, `spec.js`), `scripts/design/{states,touch,motion}.mjs`; new
   `docs/product/2026-12-30-small-changes.md` and one line in product v2 that points to it.
4. **Change**: the page `done` goes out of `Screen`; the row 已完成 opens and closes its items below it.
5. **Done when**: a press shows the finished items below the row and the panel grows; with many, the list scrolls and the foot stays;
   the arrow puts one back at once; a second press folds; Esc closes the panel.
6. **Checked by**: `npm run check` with the changed screen test; `verify:design` with 0 differences for S-02.06, .07 and .11.
7. **At the same time as another**: yes, with B.

### A2 · Sync by hand

1. **Status**: not started.
2. **Waits for**: A1 (same mocks), D-01.
3. **Files**: `ui/Sources.tsx`, `ui/Settings.tsx`, `app.css`, the mocks and `scripts/design/states.mjs`, the product document of A1.
4. **Change**: `allAgain` gets a button that is always there when there is a source that can be read. Files are not read again.
5. **Done when**: a press makes the button turn, sources say 正在读取 and then 刚刚; one that fails says why at its own row; a second press
   meanwhile does nothing; without a network the note is the one of today.
6. **Checked by**: `verify:design` with a new state for reading; by hand in the preview with a source that fails and one that never answers.
7. **At the same time as another**: yes, with B.

### A3 · Calendars fold

1. **Status**: not started.
2. **Waits for**: A2 (same file), D-02.
3. **Files**: as A2, `src/shared/` for the stored choice (new key `dayweave.sources.folded.v1`) with a test, `usePlanner.ts`.
4. **Change**: an arrow per account in place of 还有 N 个; the choice is stored.
5. **Done when**: folded, only the account's row is there; unfolded, all calendars; it stays so after a restart; the arrow works by
   keyboard; a fault of the account is seen in both.
6. **Checked by**: a test for the stored value, also damaged; `verify:design` with S-04.17 changed and one new folded state.
7. **At the same time as another**: yes, with B.

### A4 · 0.4.1

1. **Status**: not started.
2. **Waits for**: A1 to A3; B merged; DW-041 merged, as both change `CHANGELOG.md` and `current-status.md`. The owner's word for each.
3. **Files**: `package.json` and the lock file, `CHANGELOG.md`, `current-status.md`, `docs/validation.md`, the list, the records.
4. **Change**: the version; every line of the list gets `done` with its task.
5. **Done when**: the owner installs 0.4.1 over 0.4.0, keeps their events and sign-ins, and finds all six lines fixed.
6. **Checked by**: `npm run check`, all Rust tests, `verify:design`, `check_shell sources`, `rest` and `text`; `npm run dist:win`.
   Signing is the owner's own command.
7. **At the same time as another**: no.

## B · Rust and the installer (a new session)

### B1 · Earlier weeks are there at once

1. **Status**: not started.
2. **Waits for**: D-05.
3. **Files**: `src-tauri/src/sources/{kinds,google,link,links,calendar,tests}.rs`.
4. **Change**: `windows` keeps 8 weeks back and 12 ahead for **events**. A week outside is read alone, without the list of calendars and
   without the rest, and is kept until the app is closed.
   - Repeated to-dos from links are taken from the same span today (`calendar.rs`): they keep the old three weeks, or the panel fills up
     with repeats.
   - With more than 5000 items in the wide span, the source falls back to the old one instead of failing.
   - `tests/golden/calendar.json` holds the answers for the old span: it is read with that span, never rewritten.
5. **Done when**: with a slow server, eight weeks back show their events without a new question to it; week nine asks once for that week
   only, and going there again asks nobody; the to-dos in the panel are the same as before.
6. **Checked by**: Rust tests that count the questions, for the to-dos, for more than 5000 and for fast steps while a refresh runs, each
   failing without the change; `check_shell sources`; `check_shell rest` under 1 % of one core.
7. **At the same time as another**: yes, with A.

### B2 · The taskbar text is back in time

1. **Status**: not started.
2. **Waits for**: B1 (same session).
3. **Files**: `src-tauri/src/shell/win/taskbar.rs`.
4. **Change**: `AGAIN_MS` also looks between 300 and 500 ms, so that a taskbar that rises late is noticed before the limit.
5. **Done when**: in 20 presses on the taskbar the text is never covered for more than 500 ms.
6. **Checked by**: a test that no gap between looks before 500 ms lets the limit pass; `check_shell text` four times, with the
   owner's word; `check_shell rest text`.
7. **At the same time as another**: yes, with A.

### B3 · The uninstaller says what it deletes

1. **Status**: not started.
2. **Waits for**: D-03.
3. **Files**: `src-tauri/tauri.conf.json` (`customLanguageFiles`), new language files beside `installer.nsh`, a test that they have every
   text of Tauri's own.
4. **Change**: the words at the box, in Chinese and English. The box stays unticked.
5. **Done when**: the uninstaller shows the whole sentence, not cut off, and without a tick the events are still there after a new install.
6. **Checked by**: "Dayweave Trial" on the owner's computer with their word (`scripts/trial.mjs`), never the real one. If the sentence is cut
   off, a shorter one is put to the owner.
7. **At the same time as another**: yes, with A.

## Start request for B

```text
Goal: lines 3, 4 and 5 of the 0.4.0 trial are fixed on a branch of its own, ready for the owner's 验收.
Read AGENTS.md, then the plan: git show dw-042-small-problems-0-4-0:docs/plans/DW-042-fix-plan.md (part B, "How it runs" and the
decisions the owner approved there).
Claim a task ID: npm run task-id -- claim --title "Earlier weeks at once, taskbar text, uninstaller" --slug weeks-taskbar-uninstaller.
Work only in the folder that gives; npm ci there.
Do B1, B2, B3 in order: build, check, commit with the ID, next. Change only the files the plan lists for B; anything else you find goes into
your record under "Found on the way".
Ask the owner before anything that takes the screen or the mouse, or runs an installer; ask once for all of it.
Never open, print or commit build/desktop-clients.json, dayweave.key or its password. Do not push, open a PR, merge, or touch a release or
the branches dw-041 and dw-042.
The same check fails after three different fixes, or a decision would have to change: stop and ask.
Done: every "Done when" of B1 to B3 has its proof in the record, or is named as not checked. Then stop and report in short, plain Chinese.
```

## Not in this plan

- Getting back the events that were deleted with 0.3.0: no copy was found.
- Publishing 0.4.0 or 0.4.1, and the website: the owner's word, each a step of its own.
- New lines that the owner finds from now on: they go into the list. One that touches the same files joins its slice if the owner says so.

## What could go wrong

| Risk | Then |
| --- | --- |
| Google answers the wide span much more slowly, or an account has too much in it | Fewer weeks in D-05; the owner is asked |
| The words at the box do not fit | A shorter sentence, or a second question before deleting |
| DW-041 is not merged when A4 begins | A4 waits; A1 to A3 can still be tried in a build without a new version number |

## Limits

Local commits only. Ask first: push, PR, merge, tag, release, installing, taking the screen. No check is loosened.

## Found on the way

- `src-tauri/examples/check_shell/text.rs` is better on the branch of DW-041: it says what stood in the way of a press. B2 can run the
  program built there.
