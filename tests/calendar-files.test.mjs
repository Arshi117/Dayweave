import test from 'node:test'
import assert from 'node:assert/strict'
import { teachingWeeks, timetableCalendar } from '../src/shared/calendar-files.ts'
import { golden } from './golden.mjs'

const monday = '2026-09-07'
const course = (patch = {}) => ({
  id: 'math-1',
  title: '高等数学',
  weekday: 1,
  startTime: '08:05',
  endTime: '09:40',
  weeks: '1-16单',
  location: '教学楼 301',
  ...patch
})

test('Chinese teaching weeks handle ranges, odd/even weeks and explicit exceptions', () => {
  assert.deepEqual(teachingWeeks('1-6单,8,10-12双'), [1, 3, 5, 8, 10, 12])
  assert.deepEqual(teachingWeeks('2～6双周、9'), [2, 4, 6, 9])
  for (const invalid of ['', '0-16', '16-1', '1-31', '第1周', '2-2单', '1-2,'])
    assert.throws(() => teachingWeeks(invalid))
})
test('a term is anchored to its first Monday, and what is wrong is refused', () => {
  const text = timetableCalendar('学期课表', monday, [course()])
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 8)
  // src-tauri/src/sources/calendar.rs reads the same text and says when and where the classes are.
  assert.equal(text, golden('term', text))
  assert.throws(() => timetableCalendar('课表', '2026-09-08', [course()]), /周一/)
  assert.throws(() => timetableCalendar('课表', '2026-02-30', [course()]))
  assert.throws(() => timetableCalendar('课表', monday, [course({ endTime: '08:00' })]))
})
test('calendar text cannot inject components through course names or classrooms', () => {
  const title = '线性代数, A;B\r\nBEGIN:VEVENT'
  const text = timetableCalendar('名称\rEND:VCALENDAR', monday, [course({ title, weeks: '1' })])
  assert.equal((text.match(/^BEGIN:VEVENT$/gm) || []).length, 1)
  assert.equal(text, golden('injection', text))
})
