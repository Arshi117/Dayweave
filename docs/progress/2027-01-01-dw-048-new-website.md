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

The owner chose direction 1 on 2027-01-01. 定稿 is not said yet.

## Pages

The first draft carried direction 1 over all pages. The owner, 2027-01-01: 「很丑，没有之前网页的简约，还有我说了试用页面做成和真windows一样」. The second draft
goes back to the plain look of the published site and makes the trial a Windows 11 desktop: [pictures](../plans/DW-048-pages/README.md). The
three notices above the download button went to help, on the owner's word the same day (P-23). The decisions are [P-19 to P-23 and N-08](../product/2027-01-01-website.md), proposed. Nothing is in `marketing/` yet. The text of help and privacy
is written anew and waits for 定稿: [draft](../plans/DW-048-help-privacy-text.md). No link is underlined any more.

Tried on the second draft in headless Edge, without an error on any page: 14 steps by mouse and keyboard (the icon and the text open and close
the panel, a task dragged into the week, two windows opened, one moved and closed, Start, the month, the bin, the dark theme, Enter and Esc with
the focus back at the icon); pages at 1440, 1280, 920 and 390 px. Not tried yet: the full screen, reduced motion, a real phone, another browser,
the links.
