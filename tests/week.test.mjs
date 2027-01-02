import test from 'node:test'
import assert from 'node:assert/strict'
import * as week from '../src/shared/week.ts'
import { mondayOf, nearDay, readClock, shiftDay, weekday } from '../src/shared/days.ts'

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
const event = (id, start, end, extra = {}) => ({ id, title: id, start, end, source: 'subscription', ...extra })
const items = (events, own = () => null) => week.weekItems(events, '2026-12-21', own)

test('the week starts on Monday, also over a new year', () => {
  assert.equal(mondayOf('2026-12-27'), '2026-12-21')
  assert.equal(mondayOf('2026-12-28'), '2026-12-28')
  assert.equal(mondayOf('2027-01-01'), '2026-12-28')
  assert.equal(weekday('2026-12-27'), 6)
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
})
test('one month stands over the week, and a new one where it begins', () => {
  const head = monday => [
    week.weekMonth(monday).join(' '),
    ...[0, 1, 2, 3, 4, 5, 6].map(day => week.dayNumber(monday, day))
  ]
  assert.deepEqual(head('2026-12-21'), ['12 月', '21', '22', '23', '24', '25', '26', '27'])
  assert.deepEqual(head('2026-12-28'), ['12 月', '28', '29', '30', '31', '1/1', '2', '3'])
  assert.deepEqual(head('2027-02-01'), ['2 月', '1', '2', '3', '4', '5', '6', '7'], 'the month over it says it already')
})
test('near days have names, far ones a date', () => {
  assert.deepEqual(
    ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-27', '2027-01-04'].map(day => nearDay(day, '2026-12-23')),
    ['昨天', '今天', '明天', '周日', '1 月 4 日']
  )
})
test('typed times: a Chinese colon is fine, 24:00 is the end of a day, nonsense is refused', () => {
  assert.equal(readClock('9:05'), 545)
  assert.equal(readClock(' 14：00 '), 840)
  assert.equal(readClock('24:00'), 1440)
  for (const text of ['24:15', '09:75', '9', '', '下午']) assert.equal(readClock(text), null)
})
test('an event over midnight is on both days and keeps its own times', () => {
  const found = items([event('film', at(25, 22, 10), at(26, 0, 30))])
  assert.deepEqual(
    found.map(({ day, start, end, times }) => [day, start, end, times]),
    [
      [4, 1330, 1440, '22:10 – 次日 00:30'],
      [5, 0, 30, '22:10 – 次日 00:30']
    ]
  )
  assert.notEqual(found[0].key, found[1].key)
  assert.equal(items([event('late', at(25, 23), at(26, 0))])[0].times, '23:00 – 24:00')
})
test('an event brings along everything its details show', () => {
  const extra = {
    title: 'CS101 · 程序设计 1班',
    location: '教学楼 301',
    calendarName: '课表',
    description: '带电脑'
  }
  const shown = ({ title, place, calendar, notes }) => [title, place, calendar, notes],
    all = ['CS101 · 程序设计 1班', '教学楼 301', '课表', '带电脑']
  const timed = event('x', at(21, 9), at(21, 11), extra)
  assert.deepEqual(shown(items([timed])[0]), all)
  assert.equal(items([timed], () => 'mine')[0].calendar, '', 'an own event comes from no calendar')
  const [whole] = week.importedAllDay([event('y', at(24, 0), at(25, 0), { ...extra, allDay: true })])
  assert.deepEqual(shown(whole), all)
})
test('events outside the week, all-day ones and empty ones have no block', () => {
  assert.deepEqual(
    items([
      event('a', at(20, 8), at(20, 9)),
      event('b', at(28, 0), at(28, 9)),
      event('c', at(23, 0), at(24, 0), { allDay: true }),
      event('d', at(23, 9), at(23, 9))
    ]),
    []
  )
})
test('own events are known by their own id', () => {
  const [item] = items([event('local:x:2026-12-23', at(23, 8), at(23, 9))], () => 'x')
  assert.equal(item.own, true)
  assert.equal(item.id, 'x')
})
test('overlapping blocks stand side by side; blocks that only touch share a lane', () => {
  const block = (id, start, end) => ({ id, start, end })
  const lanes = Object.fromEntries(
    week
      .inLanes([block('a', 540, 660), block('b', 600, 630), block('c', 630, 720), block('d', 720, 780)])
      .map(item => [item.id, [item.lane, item.lanes]])
  )
  assert.deepEqual(lanes, { a: [0, 2], b: [1, 2], c: [1, 2], d: [0, 1] })
})
test('two very short blocks after each other are not drawn over each other, also before midnight', () => {
  const pair = (a, b) =>
    week
      .inLanes(
        [
          { id: 'a', start: a, end: a + 1 },
          { id: 'b', start: b, end: b + 1 }
        ],
        30
      )
      .map(item => item.lane)
  assert.deepEqual(pair(540, 541), [0, 1])
  assert.deepEqual(pair(540, 580), [0, 0])
  assert.deepEqual(pair(1437, 1439), [0, 1])
})
test('the page: 8 to 22 unless the event starts earlier or ends later', () => {
  assert.deepEqual([week.pageOf(120, 180), week.pageOf(480, 1320), week.pageOf(1300, 1400)], [0, 480, 600])
  assert.deepEqual([week.openingPage(100), week.openingPage(700), week.openingPage(1400)], [0, 480, 600])
  assert.equal(week.pageToShow(480, 540, 600), null)
  assert.equal(week.pageToShow(480, 120, 180), 0)
  assert.equal(week.pageToShow(0, 1380, 1440), 600)
  assert.equal(week.nextPage(480, -1), 0)
  assert.equal(week.nextPage(0, -1), null)
  assert.equal(week.nextPage(600, 1), null)
})
test('each day announces the first thing above and below the page', () => {
  const found = week.peeks(
    items([
      event('run', at(24, 6, 30), at(24, 7, 15)),
      event('later', at(24, 7, 20), at(24, 7, 50)),
      event('film', at(25, 22, 10), at(25, 23)),
      event('noon', at(24, 12), at(24, 13))
    ]),
    480
  )
  assert.deepEqual(
    found.map(({ day, way, item }) => [day, way, item.id]),
    [
      [3, 'up', 'run'],
      [4, 'down', 'film']
    ]
  )
})
test('a block is at least 17 px high and never leaves its column', () => {
  for (const [start, end] of [
    [540, 541],
    [540, 555],
    [1439, 1440],
    [1435, 1440]
  ]) {
    const box = week.blockBox({ start, end }, start > 1300 ? 600 : 480, 336)
    assert.ok(box.height >= 17)
    assert.ok(box.top + box.height <= 336)
  }
  assert.deepEqual(week.blockBox({ start: 480, end: 900 }, 480, 420), { top: 0, height: 208 })
  assert.deepEqual(week.blockBox({ start: 420, end: 540 }, 480, 840), { top: 0, height: 58 })
})
test('dragging: quarter hours, the length stays, midnight is never crossed', () => {
  assert.deepEqual(week.movedTo(45, 2, 607), { day: 2, start: 600, end: 645 })
  assert.deepEqual(week.movedTo(60, 2, 1430), { day: 2, start: 1380, end: 1440 })
  assert.deepEqual(week.movedTo(60, 2, -20), { day: 2, start: 0, end: 60 })
  assert.deepEqual(week.resizedTo({ day: 1, start: 780, end: 795 }, 700), { day: 1, start: 780, end: 795 })
  assert.deepEqual(week.resizedTo({ day: 1, start: 780, end: 795 }, 838), { day: 1, start: 780, end: 840 })
  assert.deepEqual(week.drawnFrom(0, 610, 700), { day: 0, start: 600, end: 705 })
  assert.deepEqual(week.drawnFrom(0, 610, 500), { day: 0, start: 495, end: 615 })
  assert.deepEqual(week.taskSlot(4, 1433), { day: 4, start: 1425, end: 1440 })
  assert.deepEqual(week.nextHour(642), { start: 660, end: 720 })
  assert.deepEqual(week.nextHour(1430), { start: 1380, end: 1440 })
})
test('all-day bars join days with the same events and split where they differ', () => {
  const item = (id, first, last) => ({ id, title: id, first, last, own: false, place: '', notes: '' })
  const holiday = item('holiday', '2026-12-25', '2026-12-29'),
    closed = item('closed', '2026-12-26', '2026-12-26')
  const bars = week.allDayBars([holiday, closed], '2026-12-21')
  assert.deepEqual(
    bars.map(({ from, to, items }) => [from, to, items.map(x => x.id)]).filter(bar => bar[2].length),
    [
      [4, 4, ['holiday']],
      [5, 5, ['holiday', 'closed']],
      [6, 6, ['holiday']]
    ]
  )
  assert.deepEqual(week.allDayBars([holiday], '2026-12-21').at(-1), { from: 4, to: 6, items: [holiday] })
  assert.equal(week.allDayBars([], '2026-12-21').length, 7)
})
test('the details of a listed all-day event stand on the right while the list still covers its bar', () => {
  const bar = (day, width) => ({ left: 41 + ((width - 52) / 7) * day, width: (width - 52) / 7 - 6 })
  for (const width of [520, 770, 1400])
    for (let day = 0; day < 7; day++) {
      const { list, details, way } = week.besideList(width, bar(day, width), 220, 250)
      assert.ok(
        Math.min(list, details) >= 8 && Math.max(list + 220, details + 250) <= width - 6,
        `${width}, ${day}: inside`
      )
      assert.equal(way === 'right' ? list + 226 : list - 256, details, 'side by side')
    }
  const ways = [0, 1, 2, 3, 4, 5, 6].map(day => week.besideList(770, bar(day, 770), 220, 250).way)
  assert.deepEqual(ways, ['right', 'right', 'right', 'right', 'left', 'left', 'left'])
})
test('an imported all-day event ends on the day before its closing midnight', () => {
  const [item] = week.importedAllDay([event('x', at(24, 0), at(26, 0), { allDay: true })])
  assert.deepEqual([item.first, item.last], ['2026-12-24', '2026-12-25'])
})

const formOf = (change = {}) => ({
  id: null,
  allDay: false,
  first: '2026-12-25',
  last: '2026-12-25',
  start: '16:00',
  end: '17:00',
  title: '看电影',
  was: null,
  ...change
})
test('the item of the form stands in the week before it is saved', () => {
  const monday = '2026-12-21',
    { DRAFT, withDraftItem } = week
  const own = items([event('a', at(22, 9), at(22, 10), { source: 'local' })], () => 'a')
  assert.deepEqual(withDraftItem(own, null, monday), own)
  const [, made] = withDraftItem(own, formOf(), monday)
  assert.deepEqual([made.key, made.day, made.start, made.end, made.title], [DRAFT, 4, 960, 1020, '看电影'])
  // Its end is not typed yet, or is wrong: an hour. No start, or another week: nothing.
  assert.equal(withDraftItem([], formOf({ end: '1' }), monday)[0].end, 1020)
  assert.equal(withDraftItem([], formOf({ start: '23:30', end: '' }), monday)[0].end, 1440)
  assert.deepEqual(withDraftItem([], formOf({ start: '' }), monday), [])
  assert.deepEqual(withDraftItem([], formOf(), '2026-12-28'), [])
})
test('one that is saved stays where it is until the form has another day; then it is there only once', () => {
  const monday = '2026-12-21',
    { DRAFT, withDraftItem, withDraftDays } = week
  const own = items([event('a', at(22, 9), at(22, 10), { source: 'local' })], () => 'a'),
    was = { first: '2026-12-22', last: '2026-12-22' }
  assert.deepEqual(withDraftItem(own, formOf({ id: 'a', ...was, was }), monday), own)
  assert.deepEqual(
    withDraftItem(own, formOf({ id: 'a', was }), monday).map(item => [item.key, item.id, item.day]),
    [[DRAFT, 'a', 4]]
  )
  const day = { id: 'd', title: '回家', ...was, own: true, place: '', notes: '' },
    school = { ...day, own: false }
  const moved = withDraftDays([day, school], formOf({ id: 'd', allDay: true, was }))
  assert.deepEqual(
    moved.map(item => [item.id, item.own, item.first]),
    [
      ['d', false, '2026-12-22'],
      [DRAFT, true, '2026-12-25']
    ]
  )
})

test('an all-day event that is moved stays as long as it was, over the end of a month too', () => {
  assert.deepEqual(week.daysMoved({ first: '2026-12-30', last: '2027-01-01' }, 3), {
    first: '2027-01-02',
    last: '2027-01-04'
  })
  assert.deepEqual(week.daysMoved({ first: '2026-12-30', last: '2026-12-30' }, -2), {
    first: '2026-12-28',
    last: '2026-12-28'
  })
})
