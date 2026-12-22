# DW-016 Format and lint in the check gate

Date: 2026-12-17 · Branch: `refactor/notes-engineering` · Status: done
locally, not pushed

## Request

Owner, 2026-12-17: chose "check 加格式和 lint" (course notes, lesson 2 §45: one
check command covering format, types and small tests, green from day one).

## Changes

- Dev dependencies, exact versions: `prettier` 3.10.3, `eslint` 9.39.5,
  `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `globals`.
  Development only, so no ADR (AGENTS.md requires one for runtime
  dependencies).
- `npm run check` = docs → format:check → lint → typecheck → test → build.
- `eslint.config.mjs`: recommended JS/TS rules, `rules-of-hooks`, and
  `no-console` in `src/main/` (turns an AGENTS.md rule into a check).
- Lint findings fixed: `src/main/desktop-host.ts` logged unexpected helper
  output with `console.warn` (bypassing redaction); it now logs
  `desktop-host.unexpected-output` with the length only. Dead variables in
  the marketing demo and scripts removed. Two lazy `require('koffi')` and one
  control-character regex carry a reasoned disable comment.
- `d791617` is a formatting-only Prettier pass over 138 files (Markdown and
  `docs/` excluded); listed in `.git-blame-ignore-revs`.
- Rules deliberately left out, with reasons and triggers: `docs/validation.md`.

## Evidence

`npm run check` after the pass: docs check passed, Prettier clean, ESLint
clean, typecheck clean, 107/107 tests, build ok.

## Not run

Electron UI verifiers after the formatting pass: run once at the end of this
branch (DW-017 record), since every later task touches the same files.
