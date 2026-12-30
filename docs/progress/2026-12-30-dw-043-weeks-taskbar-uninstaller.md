---
type: progress
status: in progress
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
