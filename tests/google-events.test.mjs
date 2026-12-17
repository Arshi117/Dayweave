import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchWindows, mapGoogleEvent, mergeEvent, plainText } from '../src/main/google-events.ts'

const calendar = { id: 'cal-1', name: '工作', selected: true, primary: true, accessRole: 'owner' }
const item = (extra = {}) => ({
  id: 'evt-1',
  summary: '评审',
  start: { dateTime: '2026-12-17T10:00:00+08:00' },
  end: { dateTime: '2026-12-17T11:00:00+08:00' },
  ...extra
})

test('a timed event maps with a stable hashed id and its calendar', () => {
  const event = mapGoogleEvent(item({ description: 'a<br>b &amp; c' }), calendar)
  assert.match(event.id, /^subscription:[0-9a-f]{32}$/)
  assert.equal(event.title, '评审')
  assert.equal(event.calendarName, '工作')
  assert.equal(event.description, 'a\nb & c')
  assert.equal(event.end - event.start, 3_600_000)
  // The iCalendar UID, when present, keeps the id across calendars and connection types.
  const viaUid = mapGoogleEvent(item({ iCalUID: 'uid@x' }), calendar)
  assert.equal(mapGoogleEvent(item({ iCalUID: 'uid@x', id: 'other' }), { ...calendar, id: 'cal-2' }).id, viaUid.id)
})

test('cancelled, all-day, reversed and malformed events are dropped', () => {
  assert.equal(mapGoogleEvent(item({ status: 'cancelled' }), calendar), null)
  assert.equal(mapGoogleEvent(item({ start: { date: '2026-12-17' }, end: { date: '2026-12-18' } }), calendar), null)
  assert.equal(mapGoogleEvent(item({ end: { dateTime: '2026-12-17T09:00:00+08:00' } }), calendar), null)
  assert.equal(mapGoogleEvent(item({ id: 42 }), calendar), null)
  assert.equal(mapGoogleEvent(null, calendar), null)
})

test('an untitled event reads as busy and a named copy replaces it', () => {
  const busy = mapGoogleEvent(item({ summary: '' }), calendar)
  assert.equal(busy.title, '忙碌（名称未提供）')
  const events = new Map()
  mergeEvent(events, busy)
  mergeEvent(events, { ...busy, title: '评审', location: '3F' })
  assert.equal(events.get(busy.id).title, '评审')
  mergeEvent(events, { ...busy, location: '' })
  assert.equal(events.get(busy.id).title, '评审', 'a later busy copy never hides the name')
  mergeEvent(events, { ...busy, title: '评审', location: '', webUrl: 'https://x' })
  assert.equal(events.get(busy.id).location, '3F', 'details survive a copy without them')
})

test('fetch windows cover three weeks from Sunday and add a viewed week outside them', () => {
  const now = new Date(2026, 11, 17, 15)
  const [base, ...rest] = fetchWindows(undefined, now)
  assert.equal(new Date(base.from).getDay(), 0)
  assert.equal(new Date(base.from).getDate(), 13)
  assert.equal(new Date(base.to).getDate(), 3)
  assert.equal(rest.length, 0)
  const inside = { from: new Date(2026, 11, 20).getTime(), to: new Date(2026, 11, 27).getTime() }
  assert.equal(fetchWindows(inside, now).length, 1)
  const later = { from: new Date(2027, 0, 10).getTime(), to: new Date(2027, 0, 17).getTime() }
  assert.deepEqual(fetchWindows(later, now)[1], later)
})

test('plain text strips tags and caps length', () => {
  assert.equal(plainText('<p>x</p><div>y</div>'), 'x\ny\n')
  assert.equal(plainText(5), '')
  assert.equal(plainText('a'.repeat(30_000)).length, 12_000)
})
