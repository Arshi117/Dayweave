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
- Release 0.4.1 is in Chinese only. DW-049 adds English and shortcuts the user records; it is neither merged nor released (looked up on
  2027-01-02). Its decisions are P-19 and P-20 too, so those of this task became P-24 and P-25.

## Directions

Three first pages with real text, light and dark, Chinese and English, wide and on a phone:
[sketches](../plans/DW-048-sketches/index.html). 1 the desktop (recommended), 2 the timetable, 3 one thread. The pictures in them are the
app's own page with made-up data.

The owner chose direction 1 on 2027-01-01.

## Pages

The first draft carried direction 1 over all pages. The owner, 2027-01-01: 「很丑，没有之前网页的简约，还有我说了试用页面做成和真windows一样」. The second draft
goes back to the plain look of the published site and makes the trial a Windows 11 desktop: [pictures](../plans/DW-048-pages/README.md). The
three notices above the download button went to help, on the owner's word the same day (P-23). The decisions are [P-21 to P-25 and N-08](../product/2027-01-01-website.md),
approved with the pages on 2027-01-02 (「定稿，全部批准」). The text of help and privacy
was written anew and settled by the owner on 2027-01-02: [text](../plans/DW-048-help-privacy-text.md). It stands in the draft pages, in both
languages. No link is underlined any more.

Tried on the second draft in headless Edge, without an error on any page: 14 steps by mouse and keyboard (the icon and the text open and close
the panel, a task dragged into the week, two windows opened, one moved and closed, Start, the month, the bin, the dark theme, Enter and Esc with
the focus back at the icon); pages at 1440, 1280, 920 and 390 px. Not tried yet: the full screen, reduced motion, a real phone, another browser.
The links were checked on 2027-01-02, with help and privacy in: 66 local ones, none missing; the four to GitHub answer. The 14 steps passed again.

## Built

`marketing/` is new: [how it is built, checked and published](../../marketing/README.md). The old page, its made-up bridge and its scripts are
gone. The trial leaves out the PDF reader (two megabytes it never opens). `tsconfig.json` also covers `marketing/`, so a change of the bridge
that the trial does not answer is found by `npm run check`. Nothing in `src/` or `src-tauri/` changed.

On the English pages the desktop, the made-up names and the app are in English. The owner tried this on a copy built from DW-049's folder before
it was merged; since 2027-01-02 DW-049 is merged into this branch and the trial answers `setLanguage` and `shortcuts`.

## Checked on 2027-01-02

- `npm run check`: exit 0, 183 tests pass, three of them new (`tests/website.test.mjs`).
- `node marketing/check.mjs`, on the build of this branch and on the copy with DW-049: ALL PASS. Both languages: the trial by mouse and by
  keyboard, full screen, six pages at 390 and 1440 px, light and dark, with reduced motion; no console error, nothing at the side, no
  underlined link, nothing from elsewhere, no cookie.
- Firefox 162, without a window and with an empty profile, after the owner saw sliders without a line there (their browser; only Edge had been
  tried). The app draws its sliders for Edge's engine alone; `marketing/trial/trial.css` now does the same for Firefox, the app is unchanged. Beside
  Edge's: panel, week, the three pages of the settings look the same; the icon, windows, month and a to-do dragged into the week work. The
  blur of the glass cannot be seen in Firefox's own pictures, not even on a plain test page: unverified there.
- Against the approved pictures (`docs/plans/DW-048-pages/`): help and privacy and the Chinese first page are the same but for what the next
  line names; the English first page differs where it now is in English.
- Against the app and its final mocks, asked for by the owner: `npm run verify:design` 0 differences in 129 pictures, and the trial's page beside
  the app's own in nine states, light and dark, 0 pixels apart. Around that page the site had three things of its own, now as in the app:
  the hairline and the dark shadow of the glass, and the weight, colour and lit ground of the text in the taskbar.
- Again with DW-049 merged in: `marketing/check.mjs` ALL PASS, 18 pairs of trial and app 0 pixels apart, the English trial in Firefox without
  an error, `npm run check` exit 0.
- Not run: a real phone; Safari; a screen reader; the public address and the download's SHA-256 (at publication).

## Left before it can be published

1. A release that holds DW-049 (P-24), named in `RELEASE`, and the pictures taken again. That release is a task of its own.
2. The owner's word to publish, asked for right before. They tried the site at the local address on 2027-01-02: 「可以」. That is neither this word
   nor 验收.

## Old versions

The owner wants 0.4.1 to be the first version a visitor sees, and on 2027-01-02 said yes (「可以，隐藏」) to these steps, **not done yet**. They
come after the new website is public, because the download buttons of the present one lead to 0.1.2:

1. Turn the releases 0.1.1 and 0.1.2 back into drafts. Visitors then neither see nor load them; it can be undone. 0.4.0 is a draft already.
2. Take the mentions of 0.1 out of the notes of release 0.4.1 ("Coming from 0.1, …" and the link to the last Mac version).
3. Take them out of `README.md`: done on this branch, public with its merge. `docs/RELEASING.md` names the tag and no longer links to the page.

Accepted cost: nobody can download a Mac version any more. The tags, the source and `CHANGELOG.md` keep the old versions. The app's updater
reads only the newest release, so it is not affected. The version stays 0.4.1.
