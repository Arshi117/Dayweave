---
type: progress
status: done
date: 2026-12-27
task: DW-036
scope: What the owner's word closes, how tasks run side by side, and who knows what is merged
topics: [git, process, tasks]
---

# DW-036 · Close every task, and let tasks run side by side

## Request

Owner, 2026-12-27: "每次都是commit但是不merge，merge了分支也不删，然后我自己也忘记了". Of four proposals three were
approved as they stood ("可以"): "验收" closes a task, GitHub deletes a branch after its merge, and git is asked what is
merged. The fourth, no new task while one is unmerged, was refused: "我们后续要并行开发，那会有好几个worktree再一起写".

## What was wrong

- No rule said when to merge or delete, or who brings it up. Each task began on the branch of the one before.
- The index said DW-027 to DW-030 were not merged. They were, since 2026-12-25 (PR 5); the owner was told the wrong thing
  from it.
- A number was free if the current branch did not list it, so two sessions could take the same one.

## Changes

- `AGENTS.md`: "验收" approves the privacy check, push, PR, merge and deletion for that task's branch, and says when to stop
  and ask. Every session starts with `status`. Side by side is allowed; only building on an unmerged branch needs the
  owner's word.
- `scripts/task-id.mjs claim` opens the task: a number no branch and no other session here has, and a branch in a folder of
  its own (`.claude/worktrees/`) from the newest `origin/master`. `--on <branch>` starts it elsewhere.
- `scripts/task-id.mjs status` lists what is not merged, what lies only on this computer, what is built on what, and what
  can be deleted. It deletes nothing and leaves `gh-pages` and `backup/*` out.
- The index's Status column no longer says whether something is merged. Rows added side by side are all kept when branches
  are merged here (`merge=union`).
- GitHub setting "automatically delete head branches": on.

## Evidence

- A test opens two tasks in a made-up repository whose main folder holds unmerged work: different numbers, and both start
  from master. It then merges one and sees it move to the list of what can go.
- `npm run check` in the task's own folder: passes, after `npm ci` there. Without it the build does not find the letter
  tables of PDF.js, though everything else is found in the main folder; so `claim` names that step.

## Not checked

- Two computers at once: a number is held back on one computer only, until its branch is pushed.
- Whether GitHub's own merge button heeds `merge=union`; the branch takes in master here first.
- `claim` on a computer without network: it says so and uses the last known master. Not tried.

## Next

- Close DW-031 to DW-034, which the owner accepted before this rule, and delete the merged branches. `current-status.md`
  is put right there, as those branches rewrite it.
