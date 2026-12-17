import test from 'node:test'
import assert from 'node:assert/strict'
import { claim, listedIds, nextId } from '../scripts/task-id.mjs'
import { indexProblems, relativeLinks } from '../scripts/check-docs.mjs'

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
})

test('claiming appends one open row and names the branch and record', () => {
  const result = claim(INDEX, { title: 'Split files', slug: 'split-files', date: '2026-12-17' })
  assert.equal(result.id, 'DW-014')
  assert.equal(result.branch, 'dw-014-split-files')
  assert.equal(result.record, 'docs/progress/2026-12-17-dw-014-split-files.md')
  assert.ok(
    result.text.endsWith(
      '| DW-014 | 2026-12-17 | Split files | dw-014-split-files | 2026-12-17-dw-014-split-files.md | open |\n'
    )
  )
  assert.equal(nextId(result.text), 'DW-015')
})

test('claiming rejects titles and slugs that would break the table or paths', () => {
  assert.throws(() => claim(INDEX, { title: 'a | b', slug: 'ok', date: '2026-12-17' }))
  assert.throws(() => claim(INDEX, { title: 'ok', slug: 'Bad Slug', date: '2026-12-17' }))
  assert.throws(() => claim(INDEX, { title: 'ok', slug: 'ok', date: '17/12/2026' }))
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
