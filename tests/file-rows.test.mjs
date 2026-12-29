import test from 'node:test'
import assert from 'node:assert/strict'
import { fileRows } from '../src/shared/calendar-files.ts'

const event = (title, month, day, hour = 9, more = {}) => ({
  title,
  start: new Date(2026, month - 1, day, hour).getTime(),
  allDay: false,
  ...more
})
const file = (events, tasks = [], more = {}) => ({
  events,
  tasks,
  eventCount: events.length,
  taskCount: tasks.length,
  ...more
})
const headings = rows => rows.filter(row => row.kind === 'heading').map(row => row.title)

test('a few are listed as they are: three first, then all, and the words say how many are left out', () => {
  const { few, all, rest } = fileRows(
    file([event('高数', 1, 11), event('放假', 1, 12, 0, { allDay: true })], ['还书', '报名']),
    null
  )
  assert.deepEqual(
    few.map(row => [row.kind, row.title, row.when]),
    [
      ['event', '高数', '1 月 11 日 09:00'],
      ['event', '放假', '1 月 12 日 全天'],
      ['task', '还书', undefined]
    ]
  )
  assert.equal(rest, '还有 1 项')
  assert.deepEqual([all.length, headings(all)], [4, []])
})
test('three or fewer need no button; only to-dos are listed too', () => {
  assert.equal(fileRows(file([], ['还书', '报名', '寄信']), null).rest, '')
  assert.deepEqual(
    fileRows(file([], ['还书']), null).few.map(row => row.title),
    ['还书']
  )
})
test('many are listed by month, to-dos last', () => {
  const events = Array.from({ length: 80 }, (_, index) => event('例会 ' + index, 11, 1 + index))
  const { all, rest } = fileRows(file(events, ['还书']), null)
  assert.deepEqual(headings(all), ['2026 年 11 月', '2026 年 12 月', '2027 年 1 月', '待办'])
  assert.equal(rest, '还有 78 项')
})
test('a term is listed by its weeks, counted from the Monday of week 1', () => {
  const lessons = [event('a', 9, 7), event('b', 9, 13), event('c', 9, 14), event('d', 9, 28)]
  const { all, rest } = fileRows(file(lessons, ['形势']), { weeks: 3, firstMonday: '2026-09-07' })
  assert.deepEqual(headings(all), ['第 1 周，9 月 7 日起', '第 2 周，9 月 14 日起', '第 4 周，9 月 28 日起', '待办'])
  assert.equal(rest, '还有 1 节')
  // All lessons are on show and only a to-do is left.
  assert.equal(fileRows(file(lessons.slice(0, 3), ['形势']), { weeks: 2, firstMonday: '2026-09-07' }).rest, '还有 1 项')
})
test('what is counted but not listed is said', () => {
  const { all, rest } = fileRows(file([event('a', 9, 7)], [], { eventCount: 2500 }), null)
  assert.equal(all.at(-1).title, '另外 2499 项没有列出，也会导入')
  assert.equal(rest, '还有 2499 项')
})
