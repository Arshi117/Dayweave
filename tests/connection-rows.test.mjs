import test from 'node:test'
import assert from 'node:assert/strict'
import { connectionRows, exchangeNote, removalNote } from '../src/shared/connection-rows.ts'
import { EMPTY_GOOGLE } from '../src/shared/google-calendar.ts'
import { EMPTY_MICROSOFT, EMPTY_SUBSCRIPTION } from '../src/shared/imports.ts'

const none = {
  google: EMPTY_GOOGLE,
  feed: EMPTY_SUBSCRIPTION,
  ticktick: EMPTY_SUBSCRIPTION,
  microsoft: EMPTY_MICROSOFT,
  links: []
}
const link = (id, kind, extra = {}) => ({
  id,
  provider: 'ical',
  kind,
  snapshot: { ...EMPTY_SUBSCRIPTION, configured: true, calendarName: '课表', error: '', ...extra }
})

test('no connections give no rows', () => {
  assert.deepEqual(connectionRows(none, {}), [])
})

test('rows follow the fixed order with counts and custom names', () => {
  const rows = connectionRows(
    {
      google: {
        ...EMPTY_GOOGLE,
        connected: true,
        calendars: [
          { id: 'a', name: 'A', selected: true, primary: true, accessRole: 'owner' },
          { id: 'b', name: 'B', selected: false, primary: false, accessRole: 'reader' }
        ]
      },
      feed: { ...EMPTY_SUBSCRIPTION, configured: true, sourceLabel: 'calendar.google.com', calendarName: '旧订阅' },
      ticktick: { ...EMPTY_SUBSCRIPTION, configured: true },
      microsoft: { ...EMPTY_MICROSOFT, connected: true, lists: [{ id: 'l', name: 'L', selected: true }] },
      links: [link('link-1', 'feed'), link('file-1', 'file')]
    },
    { ticktick: '滴答', 'file-1': '我的课表' }
  )
  assert.deepEqual(
    rows.map(row => [row.id, row.kind]),
    [
      ['google', 'google'],
      ['legacy', 'feed'],
      ['ticktick', 'feed'],
      ['microsoft', 'microsoft'],
      ['link-1', 'feed'],
      ['file-1', 'file']
    ]
  )
  assert.equal(rows[0].count, 1)
  assert.equal(rows[1].name, '旧订阅（备用）', 'a Google-hosted legacy feed is the backup of the account')
  assert.equal(rows[2].name, '滴答')
  assert.equal(rows[3].count, 1)
  assert.equal(rows[5].name, '我的课表')
})

test('a legacy feed is not a backup without a connected Google account', () => {
  const rows = connectionRows(
    { ...none, feed: { ...EMPTY_SUBSCRIPTION, configured: true, sourceLabel: 'calendar.google.com' } },
    {}
  )
  assert.equal(rows[0].name, '日历订阅')
})

test('removing a source says what goes with it', () => {
  assert.equal(removalNote({ events: 6, tasks: 0 }), '里面的 6 项日程也会从周历上消失')
  assert.equal(removalNote({ events: 6, tasks: 2 }), '里面的 6 项日程和 2 条待办也会消失')
  assert.equal(removalNote({ events: 0, tasks: 0 }), '里面的安排也会从周历上消失')
})
test('a new file is set against what is there', () => {
  assert.equal(exchangeNote({ events: 8, tasks: 0 }, { events: 6, tasks: 0 }), '新文件有 8 项日程，原来有 6 项')
  assert.equal(
    exchangeNote({ events: 8, tasks: 1 }, { events: 6, tasks: 0 }),
    '新文件有 8 项日程和 1 条待办，原来有 6 项日程'
  )
  assert.equal(exchangeNote({ events: 0, tasks: 0 }, { events: 6, tasks: 0 }), '新文件是空的，原来有 6 项日程')
})
