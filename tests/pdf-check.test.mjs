import test from 'node:test'
import assert from 'node:assert/strict'
import {
  coursesOf,
  emptyRow,
  firstMondayIsWrong,
  readDay,
  readWeekday,
  rowOf,
  whyNot,
  wrongFields,
  weeksWithClasses
} from '../src/shared/pdf-check.ts'
import { setLanguage } from '../src/shared/language.ts'
import { teachingWeeks, timetableCalendar } from '../src/shared/calendar-files.ts'

const maths = { id: 'a', title: '高等数学', day: '周一', weeks: '1-16', start: '8:00', end: '09:35', place: 'A203' }

test('the plan of the term stays off while a field is missing, and says how many', () => {
  assert.equal(whyNot([maths], '2026-09-07', 0), '')
  assert.equal(whyNot([maths, { ...maths, end: '' }], '2026-09-07', 0), '还有 1 处没填')
  assert.equal(whyNot([{ ...maths, day: '周八', end: '' }], '2026-09-07', 0), '还有 2 处要改')
  assert.equal(whyNot([maths], '', 0), '先填第 1 周的周一')
  assert.match(whyNot([maths], '2026-09-08', 0), /^第 1 周的周一/)
  assert.equal(whyNot([emptyRow('x')], '2026-09-07', 0), '先填一节课')
  assert.equal(whyNot([], '2026-09-07', 1), '', 'classes without fixed hours are enough')
})

test('the room may stay empty, an end before the start may not', () => {
  assert.deepEqual(wrongFields({ ...maths, place: '' }), [])
  assert.deepEqual(wrongFields({ ...maths, end: '07:00' }), ['end'])
  assert.deepEqual(wrongFields(emptyRow('x')), [], 'an untouched row is not a mistake')
  assert.deepEqual(wrongFields({ ...emptyRow('x'), place: 'A1' }), ['title', 'day', 'weeks', 'start', 'end'])
})

test('days are read the way people write them', () => {
  assert.equal(readWeekday('星期天'), 7)
  assert.equal(readWeekday('三'), 3)
  assert.equal(readWeekday('8'), 0)
  assert.equal(readDay('2026/9/7'), '2026-09-07')
  assert.equal(readDay('2026年9月7日'), '2026-09-07')
  assert.equal(readDay('2026-02-30'), null)
  assert.equal(firstMondayIsWrong('2026-09-07'), false)
})

test('what is typed becomes the calendar, and a recognised course survives the table', () => {
  const [course] = coursesOf([maths, emptyRow('x')])
  assert.deepEqual([course.weekday, course.startTime, course.endTime], [1, '08:00', '09:35'])
  assert.deepEqual(coursesOf([rowOf(course)]), [course])
  assert.match(timetableCalendar('课表', '2026-09-07', [course]), /DTSTART[^\n]*20260907T080000/)
})
test('the weeks of the term with a class are counted once, blank rows not at all', () => {
  const row = weeks => ({ ...emptyRow('r'), title: '高等数学', weeks })
  assert.equal(weeksWithClasses([row('1-4'), row('3-6'), emptyRow('b')]), 6)
  assert.equal(weeksWithClasses([]), 0)
})

test('days and weeks can be typed in English too', () => {
  for (const [text, day] of [
    ['Mon', 1],
    ['thursday', 4],
    ['Thurs', 4],
    ['Sun', 7],
    ['T', 0],
    ['Mo', 0],
    ['Monk', 0]
  ])
    assert.equal(readWeekday(text), day, text)
  setLanguage('en')
  const read = rowOf({
    id: 'a',
    title: '高等数学',
    weekday: 2,
    weeks: '1-6双',
    startTime: '08:00',
    endTime: '09:35',
    location: ''
  })
  setLanguage('zh')
  assert.deepEqual([read.day, read.weeks, wrongFields(read)], ['Tue', '1-6 even', []])
  assert.deepEqual(teachingWeeks('1-6 odd'), [1, 3, 5])
  assert.deepEqual(teachingWeeks('1-6even, 9'), [2, 4, 6, 9])
})
