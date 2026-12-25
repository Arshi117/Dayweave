import test from 'node:test'
import assert from 'node:assert/strict'
import { localFocusEvents } from '../src/shared/focus.ts'

test('local schedules ignore completed, deadline-only and malformed entries, while preserving midnight', () => {
  const base = { id: 'a', title: 'Study', kind: 'block', date: '2026-10-24', startTime: '23:00', endTime: '24:00' }
  const entries = localFocusEvents([
    base,
    { ...base, id: 'done', completed: true },
    { ...base, kind: 'deadline' },
    { ...base, date: '2026-02-30' },
    { ...base, startTime: '25:00' },
    null
  ])
  assert.equal(entries.length, 1)
  assert.equal(new Date(entries[0].end).getDate(), 25)
  assert.equal(localFocusEvents({}).length, 0)
})
