import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HIDDEN_SOURCES_KEY,
  HIDDEN_SOURCES_LIMIT,
  hiddenSourcesFromStorage,
  setSourceVisible
} from '../src/shared/source-visibility.ts'
import { combinedImports, EMPTY_MICROSOFT, EMPTY_SUBSCRIPTION } from '../src/shared/imports.ts'
import { EMPTY_GOOGLE } from '../src/shared/google-calendar.ts'

const id = 'link-12345678-1234-1234-1234-123456789abc'
const event = (key, title) => ({ id: key, title, start: 1, end: 2 })
const task = key => ({ id: key, title: key, provider: 'ical', listId: 'l', listName: 'l' })

test('hidden-source storage keeps a stable key and drops invalid or duplicate ids', () => {
  assert.equal(HIDDEN_SOURCES_KEY, 'dayweave.calendar.hidden-sources.v1')
  assert.deepEqual(hiddenSourcesFromStorage(['google', 'google', id, 'unknown', 7, null]), ['google', id])
  assert.deepEqual(hiddenSourcesFromStorage({ google: true }), [])
  assert.deepEqual(hiddenSourcesFromStorage(null), [])
  const many = Array.from(
    { length: HIDDEN_SOURCES_LIMIT + 5 },
    (_, index) => `link-${String(index).padStart(8, '0')}-1234-1234-1234-123456789abc`
  )
  assert.equal(hiddenSourcesFromStorage(many).length, HIDDEN_SOURCES_LIMIT)
})

test('the switch hides and shows one source without touching the others', () => {
  const hidden = setSourceVisible([], 'google', false)
  assert.deepEqual(hidden, ['google'])
  assert.deepEqual(setSourceVisible(hidden, 'google', false), ['google'])
  assert.deepEqual(setSourceVisible([...hidden, id], 'google', true), [id])
  assert.deepEqual(setSourceVisible(hidden, 'not-a-source', false), ['google'])
})

test('hidden sources add no events or tasks but still report errors', () => {
  const google = { ...EMPTY_GOOGLE, connected: true, events: [event('g1', 'Google 课')], error: '读取失败' }
  const microsoft = { ...EMPTY_MICROSOFT, connected: true, tasks: [task('m1')] }
  const link = {
    id,
    provider: 'ical',
    snapshot: {
      ...EMPTY_SUBSCRIPTION,
      configured: true,
      calendarName: '课表',
      events: [event('l1', '链接课')],
      tasks: [task('l-task')]
    }
  }
  const all = combinedImports(google, EMPTY_SUBSCRIPTION, EMPTY_SUBSCRIPTION, microsoft, [link])
  assert.deepEqual(all.events.map(item => item.id).sort(), ['g1', 'l1'])
  assert.deepEqual(all.tasks.map(item => item.id).sort(), ['l-task', 'm1'])
  const some = combinedImports(google, EMPTY_SUBSCRIPTION, EMPTY_SUBSCRIPTION, microsoft, [link], {}, [
    'google',
    'microsoft'
  ])
  assert.deepEqual(
    some.events.map(item => item.id),
    ['l1']
  )
  assert.deepEqual(
    some.tasks.map(item => item.id),
    ['l-task']
  )
  assert.match(some.error, /读取失败/)
  const none = combinedImports(google, EMPTY_SUBSCRIPTION, EMPTY_SUBSCRIPTION, microsoft, [link], {}, [
    'google',
    'microsoft',
    id
  ])
  assert.equal(none.events.length, 0)
  assert.equal(none.tasks.length, 0)
  assert.equal(none.configured, true)
})
