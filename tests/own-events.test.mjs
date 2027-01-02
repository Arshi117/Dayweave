import test from 'node:test'
import assert from 'node:assert/strict'
import {
  allDayFromStorage,
  atSlot,
  carriedOver,
  draftError,
  overDays,
  pickedDay,
  readTyped,
  withAllDay,
  withDays,
  withDraft,
  withoutEvent,
  withTimed
} from '../src/shared/own-events.ts'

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
  typed: null,
  month: null,
  placed: false,
  was: null,
  opened: 1,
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

test('a day pressed in the month is taken, the month goes away and the form goes to that day', () => {
  const open = draft({ month: { year: 2026, month: 12, view: 'days' }, typed: '1/', error: 'x' })
  const next = { ...open, ...pickedDay(open, '2027-01-05') }
  assert.deepEqual(
    [next.first, next.last, next.month, next.typed, next.error],
    ['2027-01-05', '2027-01-05', null, null, '']
  )
  assert.deepEqual(next.at, { day: '2027-01-05', minute: 0 })
})
test('all day: a second day makes it a stretch, either way round, and a third starts again', () => {
  let now = draft({ allDay: true, month: { year: 2026, month: 12, view: 'days' } })
  const pick = day => (now = { ...now, ...pickedDay(now, day) })
  const span = () => [now.first, now.last, now.at.day]
  pick('2026-12-28')
  assert.deepEqual(span(), ['2026-12-25', '2026-12-28', '2026-12-25'])
  assert.ok(now.month)
  pick('2026-12-30')
  assert.deepEqual(span(), ['2026-12-30', '2026-12-30', '2026-12-30'])
  pick('2026-12-29')
  assert.deepEqual(span(), ['2026-12-29', '2026-12-30', '2026-12-29'])
  pick('2026-12-29')
  pick('2026-12-29')
  assert.deepEqual(span(), ['2026-12-29', '2026-12-29', '2026-12-29'])
})
test('a typed date is read, and one that cannot be read is never saved as another day', () => {
  assert.equal(readTyped(draft(), '2026-12-23'), null)
  assert.equal(readTyped(draft({ typed: '1/15' }), '2026-12-23').first, '2027-01-15')
  assert.equal(readTyped(draft({ typed: '哪天' }), '2026-12-23'), null)
  assert.equal(draftError(draft({ typed: '哪天' })), '日期写成 1/15 这样')
})
test('its item is dragged: day, times and place change, the name stays', () => {
  const old = draft({ typed: '1/', error: 'x', month: { year: 2026, month: 12, view: 'months' } })
  const next = { ...old, ...atSlot(old, '2027-01-02', { start: 600, end: 1440 }) }
  assert.deepEqual(
    [next.first, next.last, next.start, next.end, next.title],
    ['2027-01-02', '2027-01-02', '10:00', '24:00', ' 看电影 ']
  )
  assert.deepEqual([next.typed, next.error, next.at], [null, '', { day: '2027-01-02', minute: 600 }])
  assert.deepEqual(next.month, { year: 2027, month: 1, view: 'days' })
})

test('an own all-day event takes new days, or a time, and keeps its id and title', () => {
  const own = {
    timed: [],
    allDay: [
      { id: 'a', title: '回家', first: '2026-12-25', last: '2026-12-27' },
      { id: 'b', title: '搬家', first: '2026-12-25', last: '2026-12-25' }
    ]
  }
  assert.deepEqual(withDays(own, 'a', { first: '2026-12-22', last: '2026-12-24' }), {
    timed: [],
    allDay: [{ id: 'a', title: '回家', first: '2026-12-22', last: '2026-12-24' }, own.allDay[1]]
  })
  const timed = withTimed(own, { id: 'b', title: '搬家', date: '2026-12-23', startTime: '14:00', endTime: '15:00' })
  assert.deepEqual(timed.allDay, [own.allDay[0]])
  assert.equal(timed.timed.length, 1)
  assert.deepEqual([timed.timed[0].id, timed.timed[0].title, timed.timed[0].date], ['b', '搬家', '2026-12-23'])
})

test('the open form of an all-day event goes along with it, and a closed month stays closed', () => {
  const old = draft({ allDay: true, first: '2026-12-25', last: '2026-12-27', typed: '1/', error: 'x' })
  const next = { ...old, ...overDays(old, { first: '2026-12-31', last: '2027-01-02' }, '2027-01-01') }
  assert.deepEqual([next.first, next.last, next.at.day], ['2026-12-31', '2027-01-02', '2027-01-01'])
  assert.deepEqual([next.typed, next.error, next.month], [null, '', null])
})

test('a timed event becomes an all-day one, once, and keeps its id', () => {
  const own = withTimed(
    { timed: [], allDay: [] },
    { id: 'a', title: '搬家', date: '2026-12-23', startTime: '14:00', endTime: '15:00' }
  )
  const entry = { id: 'a', title: '搬家', first: '2026-12-25', last: '2026-12-25' }
  assert.deepEqual(withAllDay(own, entry), { timed: [], allDay: [entry] })
})

test('dragged up with its form open it is all day, dragged down it has a time, and back', () => {
  const timed = draft()
  const up = { ...timed, ...overDays(timed, { first: '2026-12-24', last: '2026-12-24' }, '2026-12-24') }
  assert.deepEqual([up.allDay, up.first, up.last], [true, '2026-12-24', '2026-12-24'])
  const down = { ...up, ...atSlot(up, '2026-12-23', { start: 600, end: 660 }) }
  assert.deepEqual([down.allDay, down.first, down.last, down.start], [false, '2026-12-23', '2026-12-23', '10:00'])
})

test('while it is held over a day, an event stands there and nothing is stored', () => {
  const entries = [{ id: 'a', title: '回家', first: '2026-12-25', last: '2026-12-25' }],
    days = { first: '2026-12-22', last: '2026-12-22' }
  assert.equal(carriedOver(entries, undefined), entries)
  assert.deepEqual(carriedOver(entries, { id: 'a', ...days }), [{ ...entries[0], ...days }])
  assert.deepEqual(carriedOver(entries, { id: 'b', title: '英语角', ...days }), [
    entries[0],
    { id: 'b', title: '英语角', ...days }
  ])
  assert.equal(entries[0].first, '2026-12-25')
})
