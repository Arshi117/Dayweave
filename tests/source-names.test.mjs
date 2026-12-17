import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calendarLinkName,
  SOURCE_NAME_LIMIT,
  sourceNameError,
  sourceNamesFromStorage
} from '../src/shared/source-names.ts'
import { combinedImports, EMPTY_MICROSOFT, EMPTY_SUBSCRIPTION } from '../src/shared/imports.ts'
import { EMPTY_GOOGLE } from '../src/shared/google-calendar.ts'

const id = 'link-12345678-1234-1234-1234-123456789abc'
const snapshot = {
  ...EMPTY_SUBSCRIPTION,
  configured: true,
  calendarName: '远端名称',
  sourceLabel: 'calendar.ticktick.com'
}

test('saved source names round-trip independently of remote names and reject invalid storage', () => {
  const saved = {
    google: '  私人日历  ',
    [id]: '工作待办',
    microsoft: '',
    legacy: 'x'.repeat(SOURCE_NAME_LIMIT + 1),
    ticktick: 12,
    unknown: '忽略'
  }
  assert.deepEqual(sourceNamesFromStorage(JSON.parse(JSON.stringify(saved))), { google: '私人日历', [id]: '工作待办' })
  for (const value of [null, [], 'invalid']) assert.deepEqual(sourceNamesFromStorage(value), {})
  assert.ok(sourceNameError(' \n '))
  assert.equal(sourceNameError('x'.repeat(SOURCE_NAME_LIMIT)), '')
  assert.ok(sourceNameError('x'.repeat(SOURCE_NAME_LIMIT + 1)))
  assert.equal(calendarLinkName({ id, provider: 'ticktick', snapshot }), 'TickTick')
  assert.equal(calendarLinkName({ id, provider: 'ical', snapshot }), '远端名称')
})

test('custom names stay associated with source IDs across refreshes without changing provider data', () => {
  const names = { google: '个人安排', microsoft: '购物清单', [id]: '项目任务' }
  const google = { ...EMPTY_GOOGLE, connected: true, calendars: [{ id: 'primary', name: '主日历', selected: true }] }
  const microsoft = { ...EMPTY_MICROSOFT, connected: true, error: '连接失败' }
  const source = { id, provider: 'ticktick', snapshot: { ...snapshot, error: '读取失败' } }
  const before = structuredClone(source)
  const first = combinedImports(google, EMPTY_SUBSCRIPTION, EMPTY_SUBSCRIPTION, microsoft, [source], names)
  const refreshed = combinedImports(
    google,
    EMPTY_SUBSCRIPTION,
    EMPTY_SUBSCRIPTION,
    microsoft,
    [{ ...source, snapshot: { ...source.snapshot, calendarName: '刷新后的名称' } }],
    names
  )
  assert.equal(first.calendarName, '个人安排 · 主日历、项目任务、购物清单')
  assert.equal(refreshed.calendarName, first.calendarName)
  assert.match(first.error, /项目任务：读取失败/)
  assert.match(first.error, /购物清单：连接失败/)
  assert.deepEqual(source, before)
})
