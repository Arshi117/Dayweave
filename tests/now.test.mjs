import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dueLabel,
  iconState,
  iconTip,
  moreTime,
  nowText,
  openTasks,
  lanes,
  planAt,
  settled
} from '../src/shared/now.ts'
import { extraFromStorage } from '../src/shared/extra-time.ts'

// Wednesday 23 December 2026.
const at = (hour, minute = 0, day = 23) => new Date(2026, 11, day, hour, minute).getTime()
const event = (id, start, end, extra = {}) => ({ id, title: id, start, end, source: 'subscription', ...extra })
const task = (id, dueDate, extra = {}) => ({
  id,
  title: id,
  provider: 'ticktick',
  listId: 'l',
  listName: 'L',
  dueDate,
  ...extra
})
const plan = (now, input = {}) =>
  planAt({ events: [], tasks: [], completedEvents: {}, completedTasks: {}, extended: {}, picked: null, now, ...input })
const ids = list => list.map(item => (item.event ?? item).id)

test('an event becomes current at its start and leaves at its end with no click', () => {
  const events = [event('a', at(14), at(15)), event('b', at(15), at(16))]
  assert.deepEqual(ids(plan(at(13, 59), { events }).running), [])
  assert.deepEqual(ids(plan(at(14), { events }).running), ['a'])
  assert.deepEqual(ids(plan(at(15), { events }).running), ['b'])
  assert.ok(Math.abs(plan(at(14, 20), { events }).running[0].progress - 1 / 3) < 1e-9)
})
test('everything going on now is shown, the one that started last first', () => {
  const events = [
    event('a', at(14), at(16)),
    event('b', at(15), at(16)),
    event('c', at(15, 10), at(17)),
    event('d', at(18), at(19))
  ]
  const now = plan(at(15, 30), { events })
  assert.deepEqual(ids(now.running), ['c', 'b', 'a'])
  assert.deepEqual(ids(now.later), ['d'])
  assert.deepEqual(nowText(now, at(15, 30)), {
    lines: [
      { title: 'c', time: '到 17:00' },
      { title: 'b', time: '到 16:00' }
    ],
    more: 1
  })
})
test('all-day, finished and damaged events are never now', () => {
  const events = [
    event('day', at(0), at(0, 0, 24), { allDay: true }),
    event('done', at(10), at(12)),
    event('back', at(12), at(10)),
    event('nan', NaN, at(12))
  ]
  const now = plan(at(11), { events, completedEvents: { done: 1 } })
  assert.deepEqual([now.running, now.later, now.lead], [[], [], null])
})
test('extra time moves the end that is shown, not the event, and names the one it runs into', () => {
  const a = Object.freeze(event('a', at(15), at(16))),
    b = Object.freeze(event('b', at(16, 5), at(17)))
  const extended = { a: moreTime(plan(at(15, 58), { events: [a, b] }).running[0], at(15, 58)) }
  assert.equal(extended.a, at(16, 15))
  const now = plan(at(15, 58), { events: [a, b], extended })
  assert.equal(now.running[0].extended, true)
  assert.equal(now.running[0].into, b)
  assert.deepEqual(now.later, [b])
  assert.equal(a.end, at(16))
  assert.deepEqual(ids(plan(at(16, 10), { events: [a, b], extended }).running), ['b', 'a'])
  assert.deepEqual(ids(plan(at(16, 15), { events: [a, b], extended }).running), ['b'])
})
test('only extra time runs into another one, and only into one that has not begun', () => {
  const a = event('a', at(15), at(16, 10)),
    b = event('b', at(16, 5), at(17)),
    c = event('c', at(17), at(18))
  assert.equal(plan(at(15, 30), { events: [a, b, c] }).running[0].into, null)
  assert.equal(plan(at(15, 30), { events: [a, c], extended: { a: at(17) } }).running[0].into, null)
  const both = plan(at(16, 6), { events: [a, b], extended: { a: at(16, 30) } })
  assert.deepEqual(
    both.running.map(item => item.into),
    [null, null]
  )
  // Over midnight as well.
  const late = event('late', at(23), at(23, 55)),
    early = event('early', at(0, 5, 24), at(1, 0, 24))
  assert.equal(plan(at(23, 50), { events: [late, early], extended: { late: at(0, 10, 24) } }).running[0].into, early)
})
test('both bars are on one scale of time, and their times have room', () => {
  const item = { event: event('a', at(15), at(16)), end: at(16, 15) }
  const near = (got, want) => assert.deepEqual(got.map(Math.round), want)
  const usual = lanes(item, event('b', at(16, 5), at(17, 35)))
  near(usual.own, [42, 151])
  near(usual.into, [137, 268])
  near(usual.shared, [137, 151])
  assert.equal(usual.minutes, 10)
  // One that is over before the longer one: the room for the time after the bar decides.
  const short = lanes(item, event('b', at(16, 5), at(16, 10)))
  near(short.own, [42, 226])
  near(short.shared, short.into.map(Math.round))
  assert.equal(short.minutes, 5)
})
test('extending after the end counts from now', () => {
  const item = { event: event('a', at(14), at(15)), end: at(15), extended: false, progress: 1 }
  assert.equal(moreTime(item, at(15, 5)), at(15, 20))
})
test('with nothing running the order is: picked, next today, due today, tomorrow, overdue, dated, undated, later', () => {
  const today = event('today', at(14), at(15)),
    tomorrow = event('tomorrow', at(8, 0, 24), at(9, 0, 24)),
    friday = event('friday', at(8, 0, 25), at(9, 0, 25))
  const due = task('due', '2026-12-23'),
    late = task('late', '2026-12-22'),
    soon = task('soon', '2026-12-25'),
    undated = task('undated')
  const lead = (events, tasks, picked = null) => {
    const { lead } = plan(at(12), { events, tasks, picked })
    return lead && (lead.event ?? lead.task).id
  }
  assert.equal(lead([today], [due, soon], 'soon'), 'soon')
  assert.equal(lead([today, tomorrow], [due, late]), 'today')
  assert.equal(lead([tomorrow], [due, late]), 'due')
  assert.equal(lead([tomorrow], [late, soon, undated]), 'tomorrow')
  assert.equal(lead([friday], [undated, soon, late]), 'late')
  assert.equal(lead([friday], [undated, soon]), 'soon')
  assert.equal(lead([friday], [undated]), 'undated')
  assert.equal(lead([friday], []), 'friday')
  assert.equal(lead([], []), null)
})
test('a picked task stands on top beside what runs, but the text names what runs', () => {
  const now = plan(at(14, 30), { events: [event('a', at(14), at(15))], tasks: [task('t')], picked: 't' })
  assert.equal(now.lead.task.id, 't')
  assert.deepEqual(now.tasks, [])
  assert.equal(nowText(now, at(14, 30)).lines[0].title, 'a')
})
test('what stands on top is not in the lists as well', () => {
  const now = plan(at(12), { events: [event('a', at(14), at(15)), event('b', at(16), at(17))] })
  assert.deepEqual(ids(now.later), ['b'])
})
test('open tasks: overdue first and the latest of them on top, then by date and hour, undated last', () => {
  const tasks = [
    task('undated'),
    task('late-hour', '2026-12-25', { dueAt: 2 }),
    task('early-hour', '2026-12-25', { dueAt: 1 }),
    task('done', '2026-12-20'),
    task('monday', '2026-12-21'),
    task('yesterday', '2026-12-22'),
    task('today', '2026-12-23')
  ]
  assert.deepEqual(ids(openTasks(tasks, { done: 1 }, '2026-12-23')), [
    'yesterday',
    'monday',
    'today',
    'early-hour',
    'late-hour',
    'undated'
  ])
})
test('tasks of one day stay in the order of their list', () => {
  const tasks = [task('b', '2026-12-23', { title: 'b' }), task('a', '2026-12-23', { title: 'a' })]
  assert.deepEqual(ids(openTasks(tasks, {}, '2026-12-23')), ['b', 'a'])
})
test('a due day never gets an invented hour', () => {
  assert.deepEqual(dueLabel(task('a', '2026-12-23'), at(12)), { text: '今天', clock: '', late: false })
  assert.deepEqual(dueLabel(task('a', '2026-12-23', { dueAt: at(0) }), at(12)), {
    text: '今天',
    clock: '',
    late: false
  })
  assert.deepEqual(dueLabel(task('a', '2026-12-23', { dueAt: at(23, 59) }), at(12)), {
    text: '今天',
    clock: '23:59',
    late: false
  })
  assert.equal(dueLabel(task('a', '2026-12-23', { dueAt: at(9) }), at(12)).late, true)
  assert.deepEqual(dueLabel(task('a', '2026-12-22'), at(12)), { text: '昨天', clock: '', late: true })
  assert.equal(dueLabel(task('a', '2026-12-25'), at(12)).text, '周五')
  assert.equal(dueLabel(task('a', '2027-01-04'), at(12)).text, '1 月 4 日')
  assert.equal(dueLabel(task('a'), at(12)).text, '')
})
test('the text says when: to an end, from a start, tomorrow, or a due day', () => {
  const time = input => nowText(plan(at(12), input), at(12))?.lines[0].time
  assert.equal(time({ events: [event('a', at(11), at(12, 35))] }), '到 12:35')
  assert.equal(time({ events: [event('a', at(14), at(15))] }), '14:00 起')
  assert.equal(time({ events: [event('a', at(8, 0, 24), at(9, 0, 24))] }), '明天 08:00 起')
  assert.equal(time({ tasks: [task('t', '2026-12-23', { dueAt: at(23, 59) })] }), '今天 23:59')
  assert.equal(time({ tasks: [task('t')] }), '')
  assert.equal(nowText(plan(at(12)), at(12)), null)
})
test('the icon: a ring while something runs, hands while something is planned, a dot for a problem', () => {
  const events = [event('a', at(10), at(12))]
  assert.deepEqual(iconState(plan(at(11), { events }), false), { progress: 50, planned: true, problem: false })
  assert.deepEqual(iconState(plan(at(9), { events }), true), { progress: null, planned: true, problem: true })
  assert.deepEqual(iconState(plan(at(13), { events }), false), { progress: null, planned: false, problem: false })
  assert.equal(iconTip(plan(at(11), { events }), true), 'a，到 12:00\n有日历没更新')
  assert.equal(iconTip(plan(at(13), { events }), false), 'Dayweave')
})
test('extra time from the old session counts until the new key exists; damaged data counts as none', () => {
  const old = { eventId: 'a', extendedUntil: 2000 }
  assert.deepEqual(extraFromStorage(null, old, 1000), { a: 2000 })
  assert.deepEqual(extraFromStorage(null, old, 3000), {})
  assert.deepEqual(extraFromStorage({}, old, 1000), {})
  assert.deepEqual(extraFromStorage({ a: 5, b: 'x', c: 200_000_000 }, null, 200_000_000), { c: 200_000_000 })
  assert.deepEqual(extraFromStorage([1], null, 1), {})
})
test('what was just completed stays where it is until its ring is closed', () => {
  const done = { a: 1, b: 2 },
    tasks = [task('a', '2026-12-23'), task('b', '2026-12-23')]
  assert.deepEqual(settled(done, []), done)
  assert.deepEqual(ids(openTasks(tasks, settled(done, ['b']), '2026-12-23')), ['b'])
  assert.deepEqual(ids(openTasks(tasks, settled(done, []), '2026-12-23')), [])
})
