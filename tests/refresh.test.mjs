import test from 'node:test'
import assert from 'node:assert/strict'
import { settleRefresh } from '../src/shared/refresh.ts'

const old = { a: ['old a'], b: ['old b'] }
const settle = parts => {
  const result = settleRefresh(parts, { value: id => old[id] ?? [], lastSynced: 1 }, 2)
  return { ...result, items: result.parts.flatMap(part => part.value) }
}

test('what a refresh keeps, case by case (ADR 0006 A-08)', () => {
  const cases = [
    [
      'everything loaded',
      [
        { id: 'a', value: ['new a'] },
        { id: 'b', value: ['new b'] }
      ],
      ['new a', 'new b'],
      2,
      []
    ],
    [
      'one part failed',
      [
        { id: 'a', value: ['new a'] },
        { id: 'b', error: 'down' }
      ],
      ['new a', 'old b'],
      2,
      ['down']
    ],
    [
      'everything failed',
      [
        { id: 'a', error: 'x' },
        { id: 'b', error: 'y' }
      ],
      ['old a', 'old b'],
      1,
      ['x', 'y']
    ],
    [
      'a part loaded empty',
      [
        { id: 'a', value: [] },
        { id: 'b', value: ['new b'] }
      ],
      ['new b'],
      2,
      []
    ],
    ['a part was turned off', [{ id: 'a', value: ['new a'] }], ['new a'], 2, []],
    ['a part was turned off, the other failed', [{ id: 'a', error: 'x' }], ['old a'], 1, ['x']],
    ['every part was turned off', [], [], 2, []],
    ['a new part failed the first time', [{ id: 'c', error: 'x' }], [], 1, ['x']]
  ]
  for (const [name, parts, items, lastSynced, errors] of cases) {
    const result = settle(parts)
    assert.deepEqual(result.items, items, name)
    assert.equal(result.lastSynced, lastSynced, name)
    assert.deepEqual(result.errors, errors, name)
  }
})

test('kept values are marked, and parts stay in the given order', () => {
  const { parts } = settle([
    { id: 'b', error: 'down' },
    { id: 'a', value: ['new a'] }
  ])
  assert.deepEqual(parts, [
    { id: 'b', value: ['old b'], kept: true },
    { id: 'a', value: ['new a'], kept: false }
  ])
})
