---
type: progress
status: done
date: 2026-12-24
task: DW-030
scope: Change the architecture so that the app draws the approved mocks exactly
topics: [architecture, glass, mocks]
---

# DW-030 · Architecture that draws the design exactly

Branch: `dw-030-exact-design-architecture`, on top of DW-029 · pushed 2026-12-25, not merged

## Request

Owner, 2026-12-24: "推送" (DW-027 to DW-029), "移除" (`lucide-react`), and "我们的app就是按照已经确定的设计稿来做，不可更改凑合，既然目前不好实现，那么就开始写架构文档，改技术架构方向".
The same day, after the first draft of ADR 0008: "对于技术，我可以接受重新选，重新写代码，我们要选择最合适的技术，windows / mac都要写出来，好维护，高效的写".

2026-12-25: "这几个技术选型，能通过spike测得全部测了，然后再给我结论，其中代码成本不记录考虑，我可以接受全部重写".

The same day, to running the Mac spike from a temporary public branch: "可以可以"; and "测完直接给我最终结论".
After the result: "那我们可以先不做mac版本的", "windows用Tauri吧", "改成 Tauri".

Approval, 2026-12-25: "全部批准", to A-15 to A-21, A-11, A-12 and A-14, and the recommended answers to Q-14
(take both extras out) and Q-16 (updates from inside the app, after step 6).

## Done

- [ADR 0008](../architecture/0008-the-design-decides-the-technology.md) follows the owner's choice: **Tauri, Windows
  only for now; the Mac waits** (A-15). Accepted. New: Q-16 (updates from
  inside the app). Looked up: WebView2 updates itself, can be fixed at 180 to 250 MB, and can be
  tested ahead on a preview channel.

- [The panel on a Mac](../architecture/prototype/2026-12-25-mac-glass-and-text.md), macOS 15 and 26: the
  glass is right in both; Tauri misses the mocks (5.0 %; its engine alone, corrected, 1.8 % on ordinary and 0.9 % on sharp
  screens), Electron does not (0.00 %). The Mac's glass is paler than the mocks in both (Q-15). Two
  independent checks against the raw data did not overturn it; their corrections are in. ADR 0008 said Electron for a while. The branch `tmp-mac-spike` was pushed three times and is deleted; the three runs
  still show on GitHub's Actions page.
- [Four technologies tried](../architecture/prototype/2026-12-24-four-technologies.md) with one
  panel and one measure: Electron 45 and Tauri 2 draw the mock exactly, WinUI 3 and Avalonia
  do not. ADR 0008 then proposed Tauri, until the Mac was tried.
- First version of [ADR 0008](../architecture/0008-the-design-decides-the-technology.md), `proposed`: A-15 to
  A-21, Q-14 and Q-15 wait for the owner. Written again after the second request: five
  technologies compared without counting existing code; Avalonia tried in a window of its own.
- F-6 found: the app keeps a thread busy at rest. Not fixed; cause not known.
- [Experiment](../architecture/prototype/2026-12-24-own-glass-layer.md): supports. Code in
  `prototype/dw-030/`, which Git ignores.
- `lucide-react` removed, on the DW-029 branch.
- No app code changed.

## Next

Step 1 of ADR 0008, with its own task ID: the Tauri shell with made-up data. It asks the riskiest question
first: clicks with a real mouse through the clear parts of one window.

## Push

The owner had the reference project taken out of the unpushed commits first ("先清掉再推送",
2026-12-25): its name, file names and commit, and the brief about it. DW-027 to DW-030 have new
hashes for that reason. All outgoing text was searched and all 47 pictures were looked at; nothing private is left.

## Checks

- The six parts of `npm run check` passed after `lucide-react` was removed (179 tests).
- `npm run check` passed again on 2026-12-25, after the approval was recorded.
- Not run: Electron verifiers and Mac checks; no app code changed.
