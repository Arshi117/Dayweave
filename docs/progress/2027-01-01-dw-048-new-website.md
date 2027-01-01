---
type: progress
status: in progress
date: 2027-01-01
task: DW-048
scope: A website that shows and offers Dayweave 0.4.1, in a style and with pages the owner chose
topics: [website, design, downloads]
---

# DW-048 · New website

Branch: `dw-048-new-website`

## Request

The public site offers 0.1.2 and shows the interface before DW-029. The owner wants the style and the pages settled with them first, then the
site built in `marketing/`, tried at a local address, and published to `gh-pages` only after a yes of its own. The app, its icon and its mocks
stay as they are.

## Answers

Asked with a recommendation each, answered by the owner on 2027-01-01:

| Question | Answer | Recommended |
| --- | --- | --- |
| Whom the site is for | university students (as P-02) | the same |
| Language | Chinese and English | Chinese only, as the app |
| Pages | first page, help, privacy | the same |
| Trial or pictures | a trial in the browser stays on the first page | the same |

They become decisions with IDs once the style is final.

## Found

- The trial needs no change of the app: its page already runs in a browser with made-up data (`src/renderer/src/ui-preview.ts`), and the
  website can bring an entry of its own instead of that file, which only works in development.
- The app is in Chinese only, so the English pages have to say so.

## Directions

Three first pages with real text, light and dark, Chinese and English, wide and on a phone:
[sketches](../plans/DW-048-sketches/index.html). 1 the desktop (recommended), 2 the timetable, 3 one thread. The pictures in them are the
app's own page with made-up data.
