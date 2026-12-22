---
type: architecture
status: accepted
date: 2026-12-22
task: DW-024
scope: The order in which Dayweave is cleaned up, made safe and redesigned, and what must not break
topics: [refactor, refresh, redesign, cleanup]
---

# 0006 Refactor by guarantees

Status: Accepted, 2026-12-22 (DW-024). The owner approved A-06 to A-09 and
answered Q-04, Q-06 and Q-07 as recommended ("批准，都按建议", replying to the
question that named these IDs).

## In short

1. **Clean up.** Delete the old wallpaper calendar that the app no longer uses.
2. **Protect the plan.** Test and tidy the rule "a failed refresh never loses
   the user's schedule".
3. **Redesign the interface.** Find what is ugly or hard to use, draw a few
   directions, and let the owner choose. No interface code before that.
4. **Build the new interface.** Tidy the interface code as part of this step,
   so it is not done twice.
5. **Use it for real.** Check every screen in the running app, then start the
   four-week trial.

The idea behind the order: first say what the product must guarantee, then
keep the code that serves it, delete the code that does not, and design before
building.

Builds on product decisions P-01 to P-07 and ADR 0001 to 0005, which stay in
force. IDs continue ADR 0004 (A-01 to A-05).

## What we found

Checked in the repository on 2026-12-22 at `master` 62481f8.

- **Unused code.** Ten files (1,123 lines) of the old wallpaper calendar are
  never loaded by the app. Six tests cover only them.
- **The most important rule has no direct test.** "A failed refresh keeps the
  old schedule" is written three times, once each for calendar links, Google
  and Microsoft, mixed with download and save code (Q-05).
- **The card tracks its screen with six on/off values** in `FocusBar.tsx`
  (`expanded`, `closing`, `settings`, `calendar`, `moreOpen`, `syncOpen`). Five
  places must set them correctly together. Missing one shows a wrong screen.
- **The owner finds the interface ugly** and wants it redesigned (2026-12-22).

Two likely bugs, found by reading the code and **not reproduced yet**:

- **F-1** A broken calendar download replaces the saved copy of the last good
  source file. The schedule itself is kept.
- **F-2** Opening the calendar from the tray within 0.17 seconds of closing the
  card may close it again.

## What must not break

- The product promises P-01 to P-07. In short: the card shows the user's own
  plan, never changes the source calendars, and never loses the plan.
- The main process alone holds sign-in tokens, feed addresses and calendar
  files. They stay encrypted and never appear in logs or messages (ADR 0002,
  0003). The interface gets only what it displays (ADR 0001).
- Saved data keeps its file names, keys and formats.

The redesign may propose changing how the product looks and moves, including
P-05 and the design choices D1 to D5. That needs its own approved product
decision; this ADR does not change them.

## Decisions

### A-06 · Improve the project in small steps, not a rewrite

- Guarantee: after each step the app still works, and that step can be undone
  on its own.
- Options: (a) small steps; (b) rewrite everything, perhaps in another
  language; (c) change nothing.
- Why: the promises, the technology and Mac support all stay. The reference
  project was rewritten because its promise had changed.
- Rejected: (b) risks every working part at once; (c) leaves the most
  important rule without a direct test.
- Revisit when: an approved product decision makes most of the code useless.
- Consequences: steps 1 and 2 bring nothing the user can see.

### A-07 · Delete the old wallpaper calendar

- Guarantee: everything the app uses today works as before, and no saved user
  data is touched.
- Options: (a) delete it; (b) keep it for reference; (c) move it to an archive
  folder.
- Why: N-06 already leaves the wallpaper out. Unused code costs reading and
  checking time and misleads anyone working on the project.
- Rejected: (b) and (c) keep that cost. Git history keeps the old code anyway.
- Revisit when: N-06 is reopened.
- Consequences: seeing the old code needs Git history.

### A-08 · One shared, tested rule for what a refresh keeps

- Guarantee: a failed refresh never removes good schedule data (P-06).
- Options: (a) one small function without network or file access
  (`settleRefresh()` in `src/shared/`), used by all three sources; (b) one
  shared base class for the sources; (c) keep three copies and only add tests.
- Why: the rule then lives in one place, and every case can be tested quickly.
- Rejected: (b) the sources differ too much, as A-02 already found; (c) the
  copies can drift apart again.
- Revisit when: a source starts sending only what changed since last time.
- Consequences: this is the riskiest step, because one mistake would affect all
  three sources. Tests of today's behaviour therefore come first. Approving
  A-08 also answers Q-05 with yes.

| What happened | Schedule | "Last synced" | User sees |
| --- | --- | --- | --- |
| Everything loaded | all new | now | no error |
| Some calendars failed | new where it worked, old where it failed | now | the reason |
| Everything failed | all old | unchanged | the reason |
| A calendar loaded and is empty | that calendar becomes empty | now | no error |
| The user turned a calendar off | its items go | now | no error |
| The user turned every calendar off | empty | now | no error |
| A newer refresh or a disconnect came in between | this result is ignored | unchanged | nothing |

"Calendar" also means a Microsoft task list or a calendar link.

### A-09 · Redesign first, then tidy the interface code

- Guarantee: interface code is not reworked until the owner has chosen the new
  design. In the new interface the card is always on exactly one screen, never
  a mix of two.
- Options: (a) redesign, then rebuild the interface around one "current
  screen" value; (b) tidy today's interface now and redesign later; (c) change
  only colours and spacing.
- Why: the screens will change, so tidying them now would be done twice.
- Rejected: (b) spends work on screens that will be replaced; (c) decides the
  answer before anyone has looked at what is wrong.
- Revisit when: the redesign is put off, or F-2 turns out to bother users
  before it is ready.
- Consequences: today's look, the six on/off values and F-2 stay until step 4.

## The steps

Each step gets its own task ID, or several if it is large.

| Step | Work | Done when |
| --- | --- | --- |
| 1 Clean up | Delete the parts listed below | `npm run check` and the calendar, imports and CSP window checks pass; card and calendar look the same as before |
| 2 Protect the plan | Test the A-08 table against today's code, then move the rule into one function; fix F-1 (Q-06) | The same tests pass before and after the move; a test confirms that Google and Microsoft access stays read-only |
| 3 Redesign | List today's problems with screenshots; write what each screen shows in each state; draw two or three different directions | The owner has chosen a direction and approved the final mocks |
| 4 Build | Build the chosen design with one "current screen" value; test the switching rule; reproduce F-2 and make sure it is gone | Unit tests and window checks pass; the app matches the approved mocks |
| 5 Real use | Try every screen in the running app, then start the trial (P-07) | The owner has tried it and starts the trial |

Step 3 may start while steps 1 and 2 are under way, because it changes no code.

**Left alone:** window dragging and docking (`focus-window.ts`). A-04 stands,
because Mac behaviour still cannot be checked on demand. If the new design
needs different window behaviour, that is a separate decision.

## Deleted in step 1

| Part | Why |
| --- | --- |
| `src/main/desktop-host.ts`, `src/main/native/DesktopHost.cs`, `src/main/native/desktop-host.ps1` | Attached the calendar to the wallpaper; never started |
| `App.tsx`, `DesktopControl.tsx`, `components/EditModeButton.tsx`, `useCalendarFrame.ts`, `calendar-frame.ts` in `src/renderer/src/` | The old full-window calendar; never shown |
| `src/shared/calendar-frame.ts`, `src/shared/desktop-layout.ts` and their two test files | Used only by the code above |
| `DesktopState` and `desktopControls` in `types.ts` | Connected the code above to the app |
| Styles in `styles.css` used only by those screens | A text search found 24 names; confirm each before deleting |
| The `README.md` paragraph and `.prettierignore` line about them | Describe deleted code |

`src/shared/csp.ts` looks unused too, but the build needs it. It stays.

## How it is checked

- Tests use fake network answers, fake encryption and a temporary folder. They
  never contact a real account or read real user data.
- `npm run check` passes after every step. Checks that open real windows are
  run by hand, as `docs/validation.md` explains.
- The messages between the interface and the main process stay defined in
  `src/shared/ipc.ts`, checked by `tests/ipc-contract.test.mjs`.
- Log event names stay the same, and nothing new is logged.
- No release is part of this ADR. Any step can be undone with Git.

The riskiest decision is A-08. No separate experiment is needed, because step 2
tests today's behaviour before changing it. If those tests show that the three
sources differ on purpose, stop and ask the owner.

## Questions answered by the owner

| ID | Question | Answer (2026-12-22) |
| --- | --- | --- |
| Q-06 | When a broken calendar file arrives, should it replace the saved copy of the last good file? | No, keep the good one. The broken file then cannot be opened in the app. |
| Q-07 | The download works but saving to disk fails. Google and Microsoft show the new data, calendar links show the old. Make them the same? | Not now. The user has a usable schedule either way. |
| Q-04 | When does the four-week trial start? The product doc recommended "now". | After step 4, so the trial tests the new design. |

## Not verified

- F-1, F-2 and Q-07 come from reading the code, not from running it.
- The reference project was read, not built or run. Its link is left out
  because this repository is public and the link identifies a person.
