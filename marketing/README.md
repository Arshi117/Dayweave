# The website

Public address: https://arshi117.github.io/Dayweave/ (Chinese) and `/en/` (English). GitHub Pages serves the branch `gh-pages`. What the site
shows and why: [P-21 to P-25 and N-08](../docs/product/2027-01-01-website.md). The words of help and privacy are
[the owner's](../docs/plans/DW-048-help-privacy-text.md); change them there and here together.

## Parts

- `pages.mjs`: the three pages, each sentence in Chinese and English side by side, and `RELEASE`, all that changes with a release.
- `site/`: the style, the drawn Windows desktop around the trial (`desk.js`), and the pictures.
- `trial/`: the app's own page from `src/renderer` with made-up data, in a frame on that desktop. The app is not changed for it. What the
  page asks of Rust is answered here; a new member of `src/shared/bridge.ts` therefore needs one in `trial.tsx` (`npm run typecheck` says
  so). `names.ts` has the English names of the made-up data. Nothing is kept after the visit, no account is connected, no file is read.
- `pictures/`: `take.mjs` takes the panel's pictures, which phones and narrow windows get instead of the trial; `wallpaper.py` computed the
  wallpaper. Wallpaper and icons are our own; Microsoft's may not be shipped.
- `dist/` is output and ignored by git.

## Build, look, check

From the repository root, after `npm ci`:

```sh
node marketing/build.mjs
node marketing/preview.mjs
```

The site is then at http://127.0.0.1:4173/Dayweave/. With it running, in a second terminal:

```sh
node marketing/check.mjs
```

It goes through both languages in Edge or Chrome without a window: the trial by mouse and by keyboard, full screen, every page narrow and wide,
errors, underlined links, and anything loaded from elsewhere. `npm run check` tests the links between the pages and that only one version is
offered.

## A new release

1. Change `RELEASE` in `pages.mjs`. Read every sentence again: is it still true?
2. Build, preview, `node marketing/pictures/take.mjs`, build again, `node marketing/check.mjs`.
3. Load the installer from the link and compare its SHA-256 with the one on the release page.

## Publish

Only on the owner's word, asked for right before. Commit the source first. Look through `dist/` for private information. Then put the
contents of `marketing/dist` in place of everything in a worktree of `gh-pages` of its own, commit, and push without force. Wait for GitHub
Pages, then check the public address from outside:

```sh
SITE=https://arshi117.github.io/Dayweave/ node marketing/check.mjs
```

and the download as in step 3 above.
