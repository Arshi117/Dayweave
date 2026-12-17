import test from 'node:test'
import assert from 'node:assert/strict'
import { clockTime, nextArrangementLabel, nextDayPrefix, overlapNote } from '../src/shared/focus-labels.ts'

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
const event = (title, start) => ({ id: title, title, start, end: start + 3_600_000, source: 'local' })

test('clock time is 24-hour with two digits', () => {
  assert.equal(clockTime(at(17, 9, 5)), '09:05')
  assert.equal(clockTime(at(17, 21, 30)), '21:30')
})

test('the day prefix appears only for another day', () => {
  assert.equal(nextDayPrefix(at(17, 23), at(17, 8)), '')
  assert.equal(nextDayPrefix(at(18, 9), at(17, 8)), '12月18日 ')
})

test('next label names day, time and title, or says there is none', () => {
  assert.equal(nextArrangementLabel(event('站会', at(17, 10)), at(17, 9)), '10:00 站会')
  assert.equal(nextArrangementLabel(event('复盘', at(18, 10)), at(17, 9)), '12月18日 10:00 复盘')
  assert.equal(nextArrangementLabel(null, at(17, 9)), '暂无后续安排')
})

test('only a conflict that has not started yet is named', () => {
  const now = at(17, 9, 30)
  assert.equal(overlapNote([event('已开始', at(17, 9)), event('稍后', at(17, 10))], now), '将与“稍后”时间重叠')
  assert.equal(overlapNote([event('已开始', at(17, 9))], now), '')
})
