import test from 'node:test'
import assert from 'node:assert/strict'
import { foldedAfter, inOrder, orderAfter, sourceOrderFromStorage } from '../src/shared/source-order.ts'

const rows = ['google', 'school', 'file'].map(id => ({ id }))
const ids = list => list.map(({ id }) => id)

test('sources stand in the order they were added in, a new one at the end', () => {
  assert.deepEqual(ids(inOrder(rows, ['school', 'google'])), ['school', 'google', 'file'])
  assert.deepEqual(ids(inOrder(rows, [])), ['google', 'school', 'file'])
})
test('the one just added stands on top, whatever was remembered', () => {
  assert.deepEqual(ids(inOrder(rows, ['google', 'school', 'file'], 'file')), ['file', 'google', 'school'])
})
test('a source that was removed and comes back is a new one', () => {
  const without = orderAfter(['google', 'school'], ['school'])
  assert.deepEqual(without, ['school'])
  assert.deepEqual(orderAfter(without, ['google', 'school']), ['school', 'google'])
})
test('an account is folded once however often it is asked, and the others stay as they are', () => {
  assert.deepEqual(foldedAfter(['google'], 'microsoft', true), ['google', 'microsoft'])
  assert.deepEqual(foldedAfter(['google', 'microsoft'], 'google', true), ['microsoft', 'google'])
  assert.deepEqual(foldedAfter(['google', 'microsoft'], 'google', false), ['microsoft'])
  assert.deepEqual(foldedAfter([], 'google', false), [])
})
test('damaged storage gives no order', () => {
  assert.deepEqual(sourceOrderFromStorage({ a: 1 }), [])
  assert.deepEqual(sourceOrderFromStorage(['a', 2, 'a', null, 'b']), ['a', 'b'])
})
