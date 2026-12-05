# Instructor design review, 2026-12-05

Source: a screen recording (5:56, screen recording with voice, Chinese),
kept locally in the repository root and ignored by git (`*.mp4`). He walks
through the website's interactive demo ("亲手试一下") in Windows and Mac modes
and annotates it. Transcribed locally with Whisper; timestamps refer to the
video. He stresses these are directions, not specifications ("not necessarily
my way").

## Feedback

| # | Time | Area | Point |
| --- | --- | --- | --- |
| F1 | 0:12–0:57 | Strip progress bar | The thin progress line feels abstract and inelegant: it appears suddenly, its stroke is uneven and it starts from a rounded corner. Idea: an ambient glow that travels around the item and, when done, turns into a check mark and highlight. |
| F2 | 0:57–1:30 | Visual language | Too many lines/dividers. A line must earn its place by showing a real boundary; he does not want the UI to rely on lines. Repeated at 5:11–5:43 (resize, taskbar, Mac menu bar, website). |
| F3 | 1:31–2:05 | Strip shape | The long, thin capsule looks odd. Consider a card that flips to show details and flips back; size and shape are ours to design. |
| F4 | 2:06–2:37 | Expand gesture | Dragging to move and then dragging again to expand conflicts. If expansion is a pull, use a visible tab/bookmark ("pull the curtain") instead of a thin handle; otherwise click-to-flip is better. |
| F5 | 2:41–2:53 | Detail panel | Too many buttons. Question whether users need to change appearance from there at all. |
| F6 | 2:55–3:24 | Navigation | Dropdowns open multi-level menus; the "manage sources" view shows two back buttons and users cannot tell which to press. Avoid nested pages and menus across the product. |
| F7 | 3:24–3:42 | Layout stability | Opening a section makes a scrollbar appear and the rounded panel shrink; expanding a group pushes content so the user must scroll. |
| F8 | 3:43–4:40 | Calendar drawer | Fails as designed: a large grid for little content, unclear date range label, "全部安排" dropdown with unclear purpose, todo area with more buttons, dropdowns and dates, and the week grid pushed below the fold. Cut the top controls and redo it: a minimal, good-looking week view visible at a glance where tasks are dragged to a day and time. |
| F9 | 4:41–5:04 | Appearance switching | Switching appearance should be a small popover with direct choice, not a page with a back button. |
| F10 | 5:05–5:13 | Resize | Resize affordance needs redesign (also lines). |
| F11 | 5:15–5:31 | Taskbar / Mac menu bar | Recommended taskbar dock and the Mac menu-bar presentation are again line-heavy and take up the layout. |
| F12 | 5:43–5:48 | Brand | Logo is not acceptable; redesign as a simple mark. Website follows after the app. |

## Cross-cutting principles

1. Remove lines that do not show a real boundary.
2. No multi-level menus or stacked back buttons; prefer popovers and in-place
   changes.
3. Fewer controls per surface; keep only what the user needs at that moment.
4. Layout must not jump (no surprise scrollbars or shrinking frames).
5. The calendar's job is "see the week, drag a task into a slot".

Status: recorded, no implementation decided yet.
