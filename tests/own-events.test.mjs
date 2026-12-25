import test from 'node:test'
import assert from 'node:assert/strict'
import { allDayFromStorage, draftError, withDraft, withoutEvent } from '../src/shared/own-events.ts'

const draft = (change = {}) => ({
  id: null,
  allDay: false,
  first: '2026-12-25',
  last: '2026-12-25',
  start: '18:00',
  end: '19:00',
  title: ' 看电影 ',
  place: '',
  error: '',
  askedAt: 0,
  at: { day: '2026-12-25', minute: 0 },
  ...change
})
const empty = { timed: [], allDay: [] }

test('the form says what is missing, one thing at a time', () => {
  assert.equal(draftError(draft({ title: ' ' })), '写个名称')
  assert.equal(draftError(draft({ end: '17:00' })), '结束要晚于开始')
  assert.equal(draftError(draft({ end: '18:00' })), '结束要晚于开始')
  assert.equal(draftError(draft({ start: '六点' })), '时间写成 14:00 这样')
  assert.equal(draftError(draft({ end: '24:00' })), '')
  assert.equal(draftError(draft({ allDay: true, start: '', end: '' })), '')
})
test('a new event is stored in the format of today', () => {
  assert.deepEqual(withDraft(empty, draft({ start: '9:00' }), 'n').timed, [
    {
      title: '看电影',
      kind: 'block',
      completed: false,
      id: 'n',
      date: '2026-12-25',
      startTime: '09:00',
      endTime: '19:00'
    }
  ])
})
test('changing an event keeps what the form does not show', () => {
  const old = {
    id: 'a',
    title: 'x',
    date: '2026-12-24',
    kind: 'block',
    startTime: '08:00',
    endTime: '09:00',
    completed: false,
    color: 'rose'
  }
  const next = withDraft({ timed: [{ id: 'other' }, old], allDay: [] }, draft({ id: 'a' }), 'n')
  assert.equal(next.timed.length, 2)
  assert.equal(next.timed[1].color, 'rose')
  assert.equal(next.timed[1].date, '2026-12-25')
})
test('an event moves between the two lists with its id, and is never in both', () => {
  const timed = withDraft(empty, draft(), 'n')
  const day = withDraft(timed, draft({ id: 'n', allDay: true, last: '2026-12-27' }), '-')
  assert.deepEqual(
    [day.timed.length, day.allDay],
    [0, [{ id: 'n', title: '看电影', first: '2026-12-25', last: '2026-12-27' }]]
  )
  const back = withDraft(day, draft({ id: 'n' }), '-')
  assert.deepEqual([back.timed.length, back.allDay.length], [1, 0])
  assert.deepEqual(withoutEvent(back, 'n'), empty)
})
test('damaged all-day entries are left out', () => {
  const good = { id: 'a', title: 'x', first: '2026-12-25', last: '2026-12-27' }
  assert.deepEqual(
    allDayFromStorage([
      good,
      { ...good, last: '2026-12-01' },
      { ...good, first: '2026-02-30' },
      null,
      'x',
      { ...good, title: ' ' }
    ]),
    [good]
  )
  assert.deepEqual(allDayFromStorage({}), [])
})
