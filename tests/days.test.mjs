import test from 'node:test'
import assert from 'node:assert/strict'
import { dateLabel, monthDays, readDay, shiftMonth } from '../src/shared/days.ts'

const today = '2026-12-23'

test('a date is read the way people type it', () => {
  for (const text of ['2026-12-25', '12/25', '12-25', '12 月 25 日', '12月25日 周五', ' 12.25 ', '2026 年 12 月 25 日'])
    assert.equal(readDay(text, today), '2026-12-25', text)
  assert.equal(readDay('2030-1-5', today), '2030-01-05')
})
test('without a year it is the next such day, or one that has just passed', () => {
  assert.equal(readDay('1/15', today), '2027-01-15')
  assert.equal(readDay('12/1', today), '2026-12-01')
  assert.equal(readDay('10/24', today), '2026-10-24')
  assert.equal(readDay('10/23', today), '2027-10-23')
  assert.equal(readDay('12/30', '2027-01-04'), '2026-12-30')
  // Only a year that has it.
  assert.equal(readDay('2/29', today), null)
  assert.equal(readDay('2/29', '2027-06-01'), '2028-02-29')
})
test('what is no date is refused', () => {
  for (const text of [
    '',
    '15',
    '周五',
    '2/30',
    '13/1',
    '0/5',
    '1999-1-1',
    '2101-1-1',
    '2027-2-29',
    '1/15/20',
    '12 月 25 日 – 27 日'
  ])
    assert.equal(readDay(text, today), null, text)
})
test('the line of a date reads back as the same day', () => {
  assert.equal(dateLabel('2026-12-25', '2026-12-25', today), '12 月 25 日 周五')
  assert.equal(dateLabel('2027-01-15', '2027-01-15', today), '2027 年 1 月 15 日 周五')
  assert.equal(dateLabel('2026-12-25', '2027-01-02', today), '12 月 25 日 – 1 月 2 日')
  assert.equal(readDay(dateLabel('2027-01-15', '2027-01-15', today), today), '2027-01-15')
})
test('a month is six weeks from a Monday, and stays within the years that can be picked', () => {
  const days = monthDays({ year: 2026, month: 12 })
  assert.deepEqual([days.length, days[0], days.at(-1)], [42, '2026-11-30', '2027-01-10'])
  assert.equal(new Set(days).size, 42)
  assert.equal(monthDays({ year: 2027, month: 2 })[0], '2027-02-01')
  assert.deepEqual(shiftMonth({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 })
  assert.deepEqual(shiftMonth({ year: 2027, month: 1 }, -1), { year: 2026, month: 12 })
  assert.deepEqual(shiftMonth({ year: 2000, month: 1 }, -1), { year: 2000, month: 1 })
  assert.deepEqual(shiftMonth({ year: 2100, month: 12 }, 1), { year: 2100, month: 12 })
})
