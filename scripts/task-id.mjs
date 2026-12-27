#!/usr/bin/env node
// Task numbers, and a branch and folder of its own for every task, so that several sessions can
// work at once. Whether something is merged is asked of git, never written down by hand. Usage:
//   node scripts/task-id.mjs next
//   node scripts/task-id.mjs status
//   node scripts/task-id.mjs claim --title "Short title" --slug short-slug [--on branch]
// A task starts from the newest origin/master. `--on` starts it from an unmerged branch instead,
// which only the owner decides: that branch must then be merged first.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..')
const INDEX = 'docs/progress/task-index.md'
const TRUNK = 'origin/master'
/** Not tasks: the trunk, the website, and copies kept from before history was rewritten. */
const KEPT = /^(origin\/)?(HEAD|master|gh-pages|backup\/.*)$/
const ROW = /^\|\s*DW-(\d{3,})\s*\|/

/** Task numbers listed in the index, in file order. */
export function listedIds(text) {
  return text
    .split(/\r?\n/)
    .map(line => ROW.exec(line))
    .filter(Boolean)
    .map(match => Number(match[1]))
}

export function formatId(number) {
  return 'DW-' + String(number).padStart(3, '0')
}

/** Follows the highest number in any of these copies of the index. */
export function nextId(...texts) {
  return formatId(Math.max(0, ...texts.flatMap(listedIds)) + 1)
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Returns the index text with one new row, and the paths the task should use. */
export function claim(text, { title, slug, date, id = nextId(text) }) {
  if (!title || /[|\r\n]/.test(title) || title.length > 100)
    throw new Error('title must be 1-100 characters without | or line breaks')
  if (!SLUG.test(slug || '') || slug.length > 60) throw new Error('slug must be lowercase words joined by -')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('date must be YYYY-MM-DD')
  const branch = `${id.toLowerCase()}-${slug}`
  const record = `${date}-${branch}.md`
  const row = `| ${id} | ${date} | ${title} | ${branch} | ${record} | - |`
  return { id, record: `docs/progress/${record}`, branch, text: text.replace(/\s*$/, '') + '\n' + row + '\n' }
}

/**
 * Sorts branches by what is left to do.
 * `branches`: { name, ahead, unpushed, on } - commits not on the trunk, those only on this computer, and the
 * unmerged branch it is built on.
 * `trees`: { path, branch, changes } - folders, and how many files in them are not committed.
 */
export function overview(branches, trees) {
  const tasks = branches
    .filter(({ name }) => !KEPT.test(name))
    // One line for a branch that is here and on GitHub, as long as there is something to do.
    .filter(({ name, ahead }) => !ahead || !branches.some(local => 'origin/' + local.name === name))
    .map(branch => ({ ...branch, tree: trees.find(tree => tree.branch === branch.name) }))
  // A new task has no commit yet, only its row in the index: that is not merged work.
  const open = tasks.filter(({ ahead, tree }) => ahead || tree?.changes)
  return {
    open,
    done: tasks.filter(task => !open.includes(task)),
    loose: trees.filter(({ branch, changes }) => !branch && changes)
  }
}

function gitIn(folder) {
  return (...args) =>
    execFileSync('git', args, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
}
/** Says so when GitHub cannot be reached; what is known here is used then. */
function refresh(git) {
  try {
    git('fetch', '--quiet', '--prune', 'origin')
  } catch {
    console.error('Could not reach GitHub: this is what was known at the last fetch.')
  }
}
function branchNames(git) {
  return git('for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads', 'refs/remotes/origin').split('\n')
}
/** The index as every branch has it: another session's task may not be merged yet. */
function allIndexes(git) {
  return branchNames(git).flatMap(name => {
    try {
      return [git('show', `${name}:${INDEX}`)]
    } catch {
      return []
    }
  })
}

/** A number no other session gets, and a branch in a folder of its own. */
export function openTask({ title, slug, date, on = TRUNK, folder = HERE }) {
  const git = gitIn(folder)
  claim('', { title, slug, date })
  refresh(git)
  const shared = resolve(folder, git('rev-parse', '--git-common-dir'))
  let number = Number(nextId(...allIndexes(git)).slice(3))
  mkdirSync(join(shared, 'task-ids'), { recursive: true })
  // Making a folder either works or fails, so of two sessions only one gets the number.
  for (; ; number++) {
    try {
      mkdirSync(join(shared, 'task-ids', formatId(number)))
      break
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  const { branch } = claim('', { title, slug, date, id: formatId(number) })
  const tree = join(dirname(shared), '.claude', 'worktrees', branch)
  git('worktree', 'add', '--quiet', '--no-track', '-b', branch, tree, on)
  const index = join(tree, INDEX)
  const result = claim(readFileSync(index, 'utf8'), { title, slug, date, id: formatId(number) })
  writeFileSync(index + '.tmp', result.text)
  renameSync(index + '.tmp', index)
  return { ...result, tree }
}

function readTrees(git) {
  return git('worktree', 'list', '--porcelain')
    .split('\n\n')
    .filter(Boolean)
    .map(block => {
      const path = /^worktree (.*)$/m.exec(block)[1]
      let changes = 0
      try {
        changes = gitIn(path)('status', '--porcelain').split('\n').filter(Boolean).length
      } catch {
        // Its folder is gone; git still lists it.
      }
      return { path, branch: /^branch refs\/heads\/(.*)$/m.exec(block)?.[1], changes }
    })
}
export function readStatus(folder = HERE) {
  const git = gitIn(folder)
  refresh(git)
  const count = (...what) => Number(git('rev-list', '--count', ...what))
  const branches = branchNames(git)
    .filter(name => !KEPT.test(name) && name !== 'origin')
    .map(name => ({ name, ahead: count(`${TRUNK}..${name}`), unpushed: count(name, '--not', '--remotes=origin') }))
  for (const branch of branches) {
    const below = branch.ahead ? git('branch', '--format=%(refname:short)', '--merged', branch.name).split('\n') : []
    // The nearest one: it holds those below it.
    branch.on = branches
      .filter(({ name, ahead }) => name !== branch.name && ahead && below.includes(name))
      .sort((a, b) => b.ahead - a.ahead)[0]?.name
  }
  return overview(branches, readTrees(git))
}

function report({ open, done, loose }) {
  const lines = (title, list, line) =>
    console.log([title, ...list.map(line), ...(list.length ? [] : ['  none'])].join('\n'))
  lines('Not merged:', open, ({ name, ahead, unpushed, on, tree }) => {
    const more = [`${ahead} commits`]
    if (unpushed) more.push(`${unpushed} only on this computer`)
    if (on) more.push('built on ' + on)
    if (tree?.changes) more.push(`${tree.changes} files not committed`)
    return `  ${name}: ${more.join('; ')}`
  })
  lines('Merged, can be deleted:', done, ({ name, tree }) => `  ${name}${tree ? ' (has a folder)' : ''}`)
  if (loose.length)
    lines('Folders without a branch:', loose, ({ path, changes }) => `  ${path}: ${changes} files not committed`)
}

function main(args) {
  const argument = name => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : undefined)
  if (args[0] === 'next') return console.log(nextId(...allIndexes(gitIn(HERE))))
  if (args[0] === 'status') return report(readStatus())
  if (args[0] !== 'claim')
    throw new Error('usage: task-id.mjs next | status | claim --title "..." --slug ... [--on branch]')
  const { id, branch, tree, record } = openTask({
    title: argument('title'),
    slug: argument('slug'),
    on: argument('on'),
    date: new Date().toLocaleDateString('sv-SE')
  })
  console.log(`${id}\nbranch: ${branch}\nfolder: ${tree}\nrecord: ${record}\nfirst, in that folder: npm ci`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
