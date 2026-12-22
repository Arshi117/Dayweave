import test from 'node:test'
import assert from 'node:assert/strict'
import { featuredTask, pendingTasks } from '../src/shared/focus-tasks.ts'

const task = (id, dueDate, extra = {}) => ({
  id,
  title: id,
  provider: 'ticktick',
  listId: 'l',
  listName: 'L',
  dueDate,
  ...extra
})

test('pending tasks drop completed ones and sort by date, time, then title', () => {
  const tasks = [
    task('undated'),
    task('b-late', '2026-12-18', { dueAt: 2 }),
    task('a-early', '2026-12-18', { dueAt: 1 }),
    task('done', '2026-12-17'),
    task('today', '2026-12-17')
  ]
  assert.deepEqual(
    pendingTasks(tasks, { done: 1 }).map(item => item.id),
    ['today', 'a-early', 'b-late', 'undated']
  )
})

test('a running event always wins over tasks', () => {
  assert.equal(
    featuredTask([task('x', '2026-12-17')], { selectedId: 'x', today: '2026-12-17', hasCurrent: true, hasNext: false }),
    null
  )
})

test('the saved pick, then a task due today, is featured even when an event is coming', () => {
  const tasks = [task('later', '2026-12-20'), task('today', '2026-12-17'), task('pick', '2026-12-25')]
  const base = { today: '2026-12-17', hasCurrent: false, hasNext: true }
  assert.equal(featuredTask(tasks, { ...base, selectedId: 'pick' })?.id, 'pick')
  assert.equal(featuredTask(tasks, { ...base, selectedId: 'gone' })?.id, 'today')
  assert.equal(featuredTask([task('later', '2026-12-20')], { ...base, selectedId: null }), null)
})

test('with nothing coming, an undated task beats upcoming, then the nearest upcoming, then any', () => {
  const base = { selectedId: null, today: '2026-12-17', hasCurrent: false, hasNext: false }
  assert.equal(featuredTask([task('soon', '2026-12-18'), task('undated')], base)?.id, 'undated')
  assert.equal(featuredTask([task('overdue', '2026-12-01'), task('soon', '2026-12-18')], base)?.id, 'soon')
  assert.equal(featuredTask([task('overdue', '2026-12-01')], base)?.id, 'overdue')
  assert.equal(featuredTask([], base), null)
})
