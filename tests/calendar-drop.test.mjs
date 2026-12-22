import test from 'node:test'
import assert from 'node:assert/strict'
import { dropSlot, isoWeek, minuteLabel, popoverPosition, taskBlock } from '../src/shared/calendar-drop.ts'

test('a dropped task takes the 15-minute slot under the pointer for one hour', () => {
  assert.deepEqual(dropSlot(9 * 60 + 14), { start: 540, end: 600 })
  assert.deepEqual(dropSlot(9 * 60 + 15), { start: 555, end: 615 })
  assert.deepEqual(dropSlot(-30), { start: 0, end: 60 })
  assert.deepEqual(dropSlot(Number.NaN), { start: 0, end: 60 })
})

test('a drop near midnight is shortened, never crossing into the next day', () => {
  assert.deepEqual(dropSlot(23 * 60 + 20), { start: 1395, end: 1440 })
  assert.deepEqual(dropSlot(2000), { start: 1425, end: 1440 })
  assert.equal(minuteLabel(1440), '24:00')
})

test('the saved block uses the existing local entry shape and leaves the task alone', () => {
  const task = { id: 'tick-1', title: '  整理课程笔记  ' }
  const block = taskBlock(task, '2026-12-07', 14 * 60 + 40, 'new-id')
  assert.deepEqual(block, {
    id: 'new-id',
    title: '整理课程笔记',
    date: '2026-12-07',
    kind: 'block',
    startTime: '14:30',
    endTime: '15:30',
    completed: false,
    color: 'amber'
  })
  assert.deepEqual(task, { id: 'tick-1', title: '  整理课程笔记  ' })
  assert.equal(taskBlock(task, '7 Dec', 600, 'x'), null)
  assert.equal(taskBlock({ title: '   ' }, '2026-12-07', 600, 'x'), null)
})

test('week numbers follow ISO 8601', () => {
  assert.equal(isoWeek(new Date(2026, 11, 6)), 49)
  assert.equal(isoWeek(new Date(2026, 11, 7)), 50)
  assert.equal(isoWeek(new Date(2027, 0, 1)), 53)
  assert.equal(isoWeek(new Date(2026, 0, 1)), 1)
})

test('the event popover sits beside the event and stays inside the panel', () => {
  const container = { width: 700, height: 500 },
    size = { width: 240, height: 180 }
  assert.deepEqual(popoverPosition({ left: 100, top: 120, width: 80, height: 40 }, size, container), {
    left: 188,
    top: 120,
    side: 'right'
  })
  assert.deepEqual(popoverPosition({ left: 600, top: 120, width: 80, height: 40 }, size, container), {
    left: 352,
    top: 120,
    side: 'left'
  })
  assert.deepEqual(popoverPosition({ left: 600, top: 460, width: 80, height: 40 }, size, container).top, 312)
  assert.equal(
    popoverPosition({ left: 200, top: 10, width: 300, height: 40 }, size, { width: 520, height: 500 }).side,
    'over'
  )
})
