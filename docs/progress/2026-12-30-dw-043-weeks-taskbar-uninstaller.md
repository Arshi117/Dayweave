---
type: progress
status: done
date: 2026-12-30
task: DW-043
scope: Weeks near this one are there at once, the taskbar text comes back in time, the uninstaller says what it deletes
topics: [calendar, taskbar, windows]
---

# DW-043 · Earlier weeks at once, taskbar text, uninstaller

Branch: `dw-043-weeks-taskbar-uninstaller`

## Request

Lines 3, 4 and 5 of the 0.4.0 trial: part B (B1 to B3) of the plan `docs/plans/DW-042-fix-plan.md`, which is on the branch
`dw-042-small-problems-0-4-0` until that is merged. The owner approved it with D-01 to D-06 on 2026-12-30 ("全部批准").
Accepted by the owner on 2026-12-30 ("验收").

## B1 · Earlier weeks are there at once

- `Span` in `kinds.rs`: events are kept for 8 weeks back and 12 ahead, from Monday to Monday, each of these weeks whole on every weekday.
- Google: a week further away is read alone, without the list of calendars, only from the calendars it is not there of yet, and kept in
  memory until the app is closed. A refresh reads the span and the week that is looked at.
- Links and files: the same span from the text in memory. Without that text (just started, server slow) a saved week asks nobody.
- To-dos that repeat keep the old three weeks and the week that is looked at.
- More than 5000 items in the span: the old three weeks, and each other week when it is opened. Google is then asked only for those until
  the choice of calendars changes or the app is closed.
- The saved files have a new field `span`. A file without it (0.4.0) is read as before and not trusted for other weeks. Google's file no
  longer has the week that was looked at, nor `range`.

| Done when | Proof |
| --- | --- |
| Slow server, eight weeks back without a question | `eight_weeks_back_and_twelve_ahead_are_there_and_nobody_is_asked`, `a_link_has_the_same_weeks_ready_also_after_a_restart_with_a_slow_server`: every week from -8 to 12, also after a restart |
| Week nine asks once, for that week only | `a_week_further_away_is_asked_for_alone_and_once` |
| The to-dos in the panel are the same | `a_to_do_that_repeats_does_not_fill_the_panel`; the answers of the old app in `tests/golden/calendar.json`, not rewritten |
| More than 5000 is no failure | `more_than_5000_in_the_wide_span_are_no_fault`, `a_week_that_makes_it_too_many_leaves_the_few_weeks_and_itself`, `a_link_with_more_than_5000_in_the_wide_span_shows_the_few_weeks` |
| Fast steps while a refresh runs | `fast_steps_while_a_refresh_runs_show_what_is_there_and_ask_for_the_last`, `a_refresh_asked_for_while_a_week_is_read_comes_after_it` |

Run against the code of before, 9 tests of `sources/tests.rs` fail. With five safeguards taken out on purpose (three weeks for to-dos, both
ways back to three weeks, a refresh during a week, no trust in an old file), 6 fail.

`check_shell sources`: all pass. At rest: see "Load at rest" below. A step back with a made-up file of 4641 events in the span took 0.23 to
0.30 s, in 0.4.0 (663 events) 0.05 s; the events are on the page before it ends.

## B2 · The taskbar text is back in time

`AGAIN_MS` looks after 30, 100, 300, 450, 650 and 900 ms; before, nothing was seen between 300 and 900. The look at 650 is beyond the
plan's "between 300 and 500": without it, a taskbar that rises just after 450 ms could cover the text for almost the whole limit.
`a_taskbar_that_rises_late_is_noticed_before_the_limit` fails with the four looks of before.

| Done when | Proof |
| --- | --- |
| Never covered for more than 500 ms in 20 presses | `check_shell text` four times, 2026-12-30, on the owner's computer with their word: 20 of 20 presses reached the taskbar; covered for 0 to 112 ms, once 317 and once 335 |

Each of the four runs says NOT ALL PASS because of one other point, "never on an icon". It needs more than 50 looks and got 25, 29, 18 and 48:
the computer was busy with other projects (up to 100 %), so reading the taskbar took about a second. In the first run one of those looks
found the text on a button for a moment while new buttons were pushed in; in the other three none. DW-031 saw the same once in 710 looks.
Nothing of this task decides where the text goes. A fifth run did not start at 100 % load.

## B3 · The uninstaller says what it deletes

The sentence beside the box is now 「同时删除我加的日程、账号登录和设置（找不回来）」 / "Also delete my events, sign-ins and settings (can't be
undone)". The box stays unticked and does what it did. Tauri takes only whole language files, so `installer-SimpChinese.nsh` and
`installer-English.nsh` hold its 28 texts, 27 of them word for word. `tests/installer-texts.test.mjs` compares them with the texts inside
the installed Tauri, so an update of Tauri that changes or adds one fails there.

Tried on 2026-12-30 with "Dayweave Trial" 0.4.1 on the owner's computer (150 % scale), with their word:

| Done when | Proof |
| --- | --- |
| The whole sentence, not cut off | Seen in both languages. The words need 437 px (Chinese) and 486 px (English) of the 600 px of the control |
| Without a tick the events are there after a new install | Event added in the page, uninstalled without a tick: app gone, both data folders there; installed again: the event is there |
| With the tick (not asked for) | App, both data folders and registry entries are gone |

The trial and its data are removed. The installed Dayweave 0.4.0 ran on through all of it; its version and sign-in line are the same.

## Load at rest

`check_shell rest`, 60 s each, limit 1 % of one core, on a computer that other projects used on and off up to 100 %:

| Text in the taskbar | 0.4.0 | This branch |
| --- | --- | --- |
| Off, computer fairly quiet | 2.53, 1.46 | **0.60, 0.68, 0.65**, 0.44, once 1.15 |
| Off, computer at 100 % | 16.61, once no start | 5.26, 3.64, once no start |
| Off, a file with 4641 events | 1.30, 1.12 | 1.04, 1.46 |
| On | 2.16, 1.85 | **1.64, 1.69, 1.04, once 7.53** |

- Off: under the limit in four of five runs, the last two one after the other. DW-040 measured 0.16 % for 0.4.0 on a quiet computer.
- **On: over the limit, in 0.4.0 as well.** Most of it is the process that reads the places of the icons (0.55 to 0.96 % here, 1.30 and
  1.46 % in 0.4.0), which this task does not touch. The app's own process, where the new looks run, used 0.05 to 0.26 %, in 0.4.0 0.10 and
  0.16 %. In the run with 7.53 % the reader took 3.49 and the page's engine 3.41 %; why is not known, and it did not come again.

## Checks

- `npm run check`: exit 0; 178 tests of the page and the scripts pass, 0 fail.
- `node scripts/cargo.mjs test`: 155 passed, 0 failed, 2 ignored.
- Not run: a real Google account with the wide span (how long the first read takes, how much comes); `verify:design`, as the page did not
  change; `scripts/check-installer.mjs`, which needs a Windows that can be thrown away.

## Found on the way, not changed

- 已完成 in the panel is made from all known events (`finished` in `App.tsx`), so it can now show ticked-off ones of up to 8 weeks back.
  This concerns D-04 of DW-042.
- With nothing planned soon, the panel and the taskbar text can name an event up to 12 weeks ahead (`coming[0]` in `now.ts`), before about 3.
- On a Sunday the old three weeks did not cover the week the page shows. Mended for events; still so for to-dos that repeat.
- Each step to another week sends all events to the page about three times; it only matters with thousands of them.
- With the text in the taskbar the app is over its limit of 1 % at rest, since before this task (see "Load at rest").
- After a silent installation (`/S`) the uninstaller first asks for a language, as none was stored. Not from this change.
- `npm ci` names 4 vulnerabilities (2 moderate, 2 critical); not looked into.
