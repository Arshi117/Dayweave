---
type: progress
status: done
date: 2026-12-24
task: DW-028
scope: Two experiments that settle how step 4 builds the glass and the text in the taskbar
topics: [experiment, glass, taskbar]
---

# DW-028 · Try real glass and taskbar text before building (ADR 0006 step 4)

Branch: `dw-028-glass-and-taskbar-text`, on top of DW-027 · local, not pushed

## Request

Owner, 2026-12-24: "开始实验". The two experiments that product v2 asks for before step 4
builds the look: Q-08 and Q-12. The owner sees the results before the app changes.

## Results

| Question | Verdict | Conclusion |
| --- | --- | --- |
| Q-08 real glass | supports | [real glass](../architecture/prototype/2026-12-24-real-glass.md) |
| Q-12 text beside the taskbar's icons | refutes, on read time only | [taskbar text](../architecture/prototype/2026-12-24-taskbar-text.md) |

## For the owner to decide

- Glass has Windows' own small corner, not the 18 px of the mocks. Glass with the small
  corner, or the solid version with the large one? Recommended: glass.
- A read of the taskbar is slower than the limit set beforehand, but can be kept out of
  the app's own process. Build the text anyway? Recommended: yes.

> Answered by the owner, 2026-12-24: "按建议开始改", as recommended on both. Built in
> [DW-029](2026-12-24-dw-029-build-the-design.md).

## Checks

- `npm run check`: exit 0 (docs, Prettier, ESLint, types, tests, build).
- `.gitignore` now ignores only the `prototype/` folder at the root. Before, it also hid
  `docs/architecture/prototype/`, so the conclusions would never have been committed.
- No app code changed, so no Electron verifier and no Mac check was run.
- The experiment code is in `prototype/dw-028/`, which Git ignores. No setting of this PC
  was changed. Names of taskbar buttons were not read; they hold window titles.
