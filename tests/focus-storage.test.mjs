import test from 'node:test'
import assert from 'node:assert/strict'
import {
  COMPLETED_RETENTION_MS,
  completedFromStorage,
  FOCUS_STORAGE_KEYS,
  parseStored,
  selectedTaskFromStorage,
  sessionFromStorage
} from '../src/shared/focus-storage.ts'

test('focus strip storage keys stay on their v1 names', () => {
  assert.deepEqual(FOCUS_STORAGE_KEYS, {
    entries: 'dayweave.entries.v1',
    session: 'dayweave.focus.session.v1',
    completed: 'dayweave.focus.completed.v1',
    selectedTask: 'dayweave.focus.task.v1'
  })
})

test('missing, null and damaged JSON fall back', () => {
  assert.deepEqual(parseStored(null, []), [])
  assert.deepEqual(parseStored('null', {}), {})
  assert.equal(parseStored('{oops', 'fallback'), 'fallback')
  assert.deepEqual(parseStored('[1]', []), [1])
})

test('sessions keep only the selection and a finite extension', () => {
  assert.deepEqual(sessionFromStorage({ eventId: 'a', startedAt: 5 }), { eventId: 'a' })
  assert.deepEqual(sessionFromStorage({ eventId: 'a', extendedUntil: 10 }), { eventId: 'a', extendedUntil: 10 })
  for (const damaged of [
    null,
    {},
    { eventId: 3 },
    { eventId: 'a', extendedUntil: 'later' },
    { eventId: 'a', extendedUntil: Number.POSITIVE_INFINITY }
  ])
    assert.equal(sessionFromStorage(damaged), null)
})

test('completed events expire after three days and ignore non-numbers', () => {
  const now = 10 * COMPLETED_RETENTION_MS
  assert.deepEqual(completedFromStorage({ fresh: now - 1000, old: now - COMPLETED_RETENTION_MS, text: 'x' }, now), {
    fresh: now - 1000
  })
  assert.deepEqual(completedFromStorage(null, now), {})
  assert.deepEqual(completedFromStorage(42, now), {})
})

test('a selected task id must be a string', () => {
  assert.equal(selectedTaskFromStorage('task-1'), 'task-1')
  assert.equal(selectedTaskFromStorage(7), null)
})
