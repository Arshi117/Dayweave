import test from 'node:test'
import assert from 'node:assert/strict'
import { claim, listedIds, nextId, openTask, overview, readStatus } from '../scripts/task-id.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  frontmatterFailures,
  frontmatterProblems,
  indexProblems,
  parseFrontmatter,
  relativeLinks,
  taskIds
} from '../scripts/check-docs.mjs'

const INDEX = `# Task index

| ID | Date | Title | Branch | Record | Status |
| --- | --- | --- | --- | --- | --- |
| DW-001 | 2026-12-05 | One | a | 2026-12-05-dw-001-one.md | done |
| DW-013 | 2026-12-05 | Thirteen | b | 2026-12-05-dw-013-thirteen.md | done |
| DW-004 | 2026-12-06 | Four | c | 2026-12-06-dw-004-four.md | done |
`

test('the next task ID follows the highest listed, not the last row', () => {
  assert.deepEqual(listedIds(INDEX), [1, 13, 4])
  assert.equal(nextId(INDEX), 'DW-014')
  assert.equal(nextId('# empty\n'), 'DW-001')
  assert.equal(nextId(INDEX, '| DW-020 | on another branch |'), 'DW-021')
})

test('claiming appends one row and names the branch and record', () => {
  const result = claim(INDEX, { title: 'Split files', slug: 'split-files', date: '2026-12-17' })
  assert.equal(result.id, 'DW-014')
  assert.equal(result.branch, 'dw-014-split-files')
  assert.equal(result.record, 'docs/progress/2026-12-17-dw-014-split-files.md')
  assert.ok(
    result.text.endsWith(
      '| DW-014 | 2026-12-17 | Split files | dw-014-split-files | 2026-12-17-dw-014-split-files.md | - |\n'
    )
  )
  assert.equal(nextId(result.text), 'DW-015')
})

test('claiming rejects titles and slugs that would break the table or paths', () => {
  assert.throws(() => claim(INDEX, { title: 'a | b', slug: 'ok', date: '2026-12-17' }))
  assert.throws(() => claim(INDEX, { title: 'ok', slug: 'Bad Slug', date: '2026-12-17' }))
  assert.throws(() => claim(INDEX, { title: 'ok', slug: 'ok', date: '17/12/2026' }))
})

test('a branch is open while it has unmerged commits or changed files, and can go once merged', () => {
  const branch = (name, ahead) => ({ name, ahead })
  const { open, done, loose } = overview(
    [
      branch('a-merged', 0),
      branch('b-working', 2),
      branch('c-just-begun', 0),
      branch('gh-pages', 9),
      branch('origin/b-working', 1),
      branch('backup/x', 3)
    ],
    [
      { path: '/c', branch: 'c-just-begun', changes: 1 },
      { path: '/a', branch: 'a-merged', changes: 0 },
      { path: '/lost', changes: 133 }
    ]
  )
  assert.deepEqual(
    open.map(({ name }) => name),
    ['b-working', 'c-just-begun']
  )
  assert.deepEqual(
    done.map(({ name }) => name),
    ['a-merged']
  )
  assert.deepEqual(
    loose.map(({ path }) => path),
    ['/lost']
  )
})

test('tasks opened side by side get their own number and folder, and start from the newest master', () => {
  const root = mkdtempSync(join(tmpdir(), 'dayweave-tasks-'))
  try {
    const run = (folder, ...args) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], {
        cwd: folder,
        encoding: 'utf8',
        stdio: 'pipe'
      }).trim()
    const [remote, here] = ['remote.git', 'here'].map(name => join(root, name))
    run(root, 'init', '-q', '--bare', '-b', 'master', remote)
    run(root, 'clone', '-q', remote, here)
    run(here, 'checkout', '-q', '-b', 'master')
    mkdirSync(join(here, 'docs/progress'), { recursive: true })
    writeFileSync(join(here, 'docs/progress/task-index.md'), INDEX)
    writeFileSync(join(here, '.gitignore'), '.claude/worktrees\n')
    run(here, 'add', '.')
    run(here, 'commit', '-q', '-m', 'start')
    run(here, 'push', '-q', 'origin', 'master')
    const newest = run(here, 'rev-parse', 'HEAD')
    // Unmerged work in the main folder does not get into a new task.
    run(here, 'checkout', '-q', '-b', 'dw-013-unmerged')
    run(here, 'commit', '-q', '--allow-empty', '-m', 'not merged')

    const open = (slug, on) => openTask({ title: slug, slug, date: '2026-12-27', folder: here, on })
    const [first, second] = [open('first'), open('second')]
    assert.deepEqual([first.id, second.id], ['DW-014', 'DW-015'])
    for (const { tree, branch } of [first, second]) {
      assert.equal(run(tree, 'rev-parse', 'HEAD'), newest)
      assert.equal(run(tree, 'branch', '--show-current'), branch)
    }
    assert.deepEqual(listedIds(readFileSync(join(second.tree, 'docs/progress/task-index.md'), 'utf8')), [1, 13, 4, 15])
    assert.ok(!existsSync(join(first.tree, 'docs/progress/task-index.md.tmp')))

    const third = open('third', 'dw-013-unmerged')
    run(third.tree, 'commit', '-q', '--allow-empty', '-m', 'on top')
    const status = readStatus(here)
    assert.deepEqual(
      status.open.map(({ name }) => name).sort(),
      ['dw-013-unmerged', first.branch, second.branch, third.branch].sort()
    )
    assert.deepEqual(status.open.find(({ name }) => name === third.branch).on, 'dw-013-unmerged')
    assert.deepEqual(status.done, [])

    run(here, 'push', '-q', 'origin', 'dw-013-unmerged:master')
    assert.deepEqual(
      readStatus(here).done.map(({ name }) => name),
      ['dw-013-unmerged']
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record names must match the index', () => {
  assert.deepEqual(indexProblems(INDEX, ['2026-12-05-dw-001-one.md', '2026-12-05-dw-013-thirteen.md']), [])
  assert.match(indexProblems(INDEX, ['2026-12-07-dw-099-missing.md']).join(), /no row/)
  assert.match(indexProblems(INDEX, ['notes.md']).join(), /is not YYYY-MM-DD/)
  assert.match(indexProblems(INDEX + '| DW-004 | x | y | z | w | v |\n', []).join(), /twice/)
})

test('only relative links outside code are checked', () => {
  const text =
    'See [ADR](../architecture/0001-x.md#why), [site](https://example.com), [top](#a).\n`[not](a.md)`\n```\n[nor](b.md)\n```'
  assert.deepEqual(relativeLinks(text), ['../architecture/0001-x.md'])
})

test('inline triple backticks in prose do not open a fence', () => {
  const text = 'Write ``` to fence code, see [a](a.md).\n```js\n[b](b.md)\n```\nThen [c](c.md).'
  assert.deepEqual(relativeLinks(text), ['a.md', 'c.md'])
})

const RECORD_TEXT = `---
type: progress
status: done
date: 2026-12-22
task: DW-020
scope: Adopt the frontmatter standard
topics: [docs]
---

# DW-020 · Doc frontmatter standard and check
`
const RECORD_INDEX = INDEX + '| DW-020 | 2026-12-22 | Doc frontmatter | d | 2026-12-22-dw-020-x.md | open |\n'
const record = (text, name = '2026-12-22-dw-020-x.md') =>
  frontmatterProblems(text, { name, folder: 'progress', knownTasks: taskIds(RECORD_INDEX), exists: () => false })

test('frontmatter parses scalars, inline lists, block lists and quotes', () => {
  const { fields, body } = parseFrontmatter(
    '\uFEFF---\ntype: "product"\ntopics: [card, \'calendar\']\nalso:\n  - one\n  - two\n---\n# Title'
  )
  assert.deepEqual(fields, { type: 'product', topics: ['card', 'calendar'], also: ['one', 'two'] })
  assert.deepEqual(body, ['# Title'])
  assert.throws(() => parseFrontmatter('# No block'), /missing frontmatter/)
  assert.throws(() => parseFrontmatter('---\ntype: x\n'), /not closed/)
  assert.throws(() => parseFrontmatter('---\nnot a pair\n---\n'), /unreadable/)
})

test('task IDs come from the first column of the index table', () => {
  assert.deepEqual([...taskIds(RECORD_INDEX)], ['DW-001', 'DW-013', 'DW-004', 'DW-020'])
})

test('a correct progress record passes', () => {
  assert.deepEqual(record(RECORD_TEXT), [])
})

test('frontmatter problems name the wrong field', () => {
  assert.match(record('# DW-020 no block').join(), /missing frontmatter/)
  assert.match(record(RECORD_TEXT.replace('scope: Adopt the frontmatter standard\n', '')).join(), /missing key scope/)
  assert.match(record(RECORD_TEXT.replace('type: progress', 'type: product')).join(), /type product not allowed/)
  assert.match(record(RECORD_TEXT.replace('status: done', 'status: done locally')).join(), /status done locally/)
  assert.match(record(RECORD_TEXT.replace('date: 2026-12-22', 'date: 22/12/2026')).join(), /not YYYY-MM-DD/)
  assert.match(record(RECORD_TEXT, '2026-12-21-dw-020-x.md').join(), /differs from the file name/)
  assert.match(record(RECORD_TEXT.replaceAll('DW-020', 'DW-099')).join(), /DW-099 is not in/)
  assert.match(record(RECORD_TEXT.replace('[docs]', 'docs')).join(), /topics must be a list/)
  assert.match(record(RECORD_TEXT.replace('# DW-020 ·', '# Doc')).join(), /first heading must start/)
  assert.match(record(RECORD_TEXT.replace('topics:', 'supersedes: old.md\ntopics:')).join(), /supersedes old.md/)
})

test('a superseded product decision needs superseded_by', () => {
  const text = RECORD_TEXT.replace('type: progress', 'type: product').replace('status: done', 'status: superseded')
  const problems = frontmatterProblems(text, { name: 'p.md', folder: 'product', knownTasks: null, exists: () => true })
  assert.deepEqual(problems, ['status superseded needs superseded_by'])
})

test('the repository walk skips folder indexes and folders outside the table', () => {
  const root = mkdtempSync(join(tmpdir(), 'dayweave-docs-'))
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  try {
    put('docs/progress/task-index.md', RECORD_INDEX)
    put('docs/progress/README.md', '# Progress')
    put('docs/progress/current-status.md', '# Status')
    put('docs/plans/DW-020-x.md', '# Plan')
    put('docs/progress/2026-12-22-dw-020-x.md', RECORD_TEXT)
    put('docs/progress/2026-12-17-dw-001-one.md', '# DW-001 old record')
    put('docs/architecture/prototype/2026-12-22-probe.md', RECORD_TEXT)
    assert.deepEqual(frontmatterFailures(root), [
      'docs/architecture/prototype/2026-12-22-probe.md: type progress not allowed in docs/architecture/prototype/ (use experiment)',
      'docs/progress/2026-12-17-dw-001-one.md: missing frontmatter: the file must start with a --- block'
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
