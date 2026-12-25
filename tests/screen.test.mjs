import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOSED, mayDelete, nextScreen } from '../src/shared/screen.ts'

const start = { today: '2026-12-23', page: 480 }
const run = (...actions) => actions.reduce(nextScreen, CLOSED)
const press = { type: 'press', opener: 'icon' },
  week = { type: 'toggle-week', start }
const draft = {
  id: null,
  allDay: false,
  first: '2026-12-25',
  last: '2026-12-25',
  start: '09:00',
  end: '10:00',
  title: '',
  place: '',
  error: '',
  askedAt: 0,
  at: { day: '2026-12-25', minute: 540 }
}
const form = { type: 'form', draft, page: null, start }

test('a press on the icon opens the panel, and a second press closes it with all that is open', () => {
  assert.deepEqual(run(press), { kind: 'open', opener: 'icon', page: 'now', sheet: null })
  assert.deepEqual(run(press, week, press), CLOSED)
})
test('F-2: opening the week right after closing the panel is never lost', () => {
  // A double click on the icon of an open panel arrives as a press, a press, then "twice".
  const screen = run(press, press, { type: 'show-week', start })
  assert.equal(screen.kind, 'open')
  assert.equal(screen.sheet.kind, 'week')
  assert.equal(screen.sheet.monday, '2026-12-21')
})
test('F-2 as it was: a delayed close undoes the opening; the new value has no delay to lose to', () => {
  // The old card in small: closing waited 170 ms and then cleared every flag.
  const old = { expanded: true, calendar: false }
  let pending = null
  const flipClose = () => (pending = () => Object.assign(old, { expanded: false, calendar: false }))
  const openCalendar = () => Object.assign(old, { expanded: true, calendar: true })
  flipClose()
  openCalendar()
  pending()
  assert.deepEqual(old, { expanded: false, calendar: false }, 'the opening is lost')
  assert.equal(run(press, { type: 'close' }, { type: 'show-week', start }).sheet.kind, 'week')
})
test('the week and the settings take each other’s place; the same button puts either away', () => {
  assert.equal(run(press, week, { type: 'toggle-sources' }).sheet.kind, 'sources')
  assert.equal(run(press, { type: 'toggle-sources' }, week).sheet.kind, 'week')
  assert.equal(run(press, week, week).sheet, null)
  assert.equal(run(press, { type: 'toggle-sources' }, { type: 'toggle-sources' }).sheet, null)
})
test('the hint gives way to whatever is opened, and never replaces something open', () => {
  assert.equal(run({ type: 'open', hint: true }).sheet.kind, 'hint')
  assert.equal(run({ type: 'open', hint: true }, week).sheet.kind, 'week')
  assert.equal(run(press, week, { type: 'open', hint: true }).sheet.kind, 'week')
})
test('Esc goes back one step at a time: form, finished page, sheet, panel', () => {
  const esc = { type: 'escape' }
  let screen = run(press, week, { type: 'page', page: 'done' }, form)
  screen = nextScreen(screen, esc)
  assert.equal(screen.sheet.popup, null)
  screen = nextScreen(screen, esc)
  assert.equal(screen.page, 'now')
  screen = nextScreen(screen, esc)
  assert.equal(screen.sheet, null)
  assert.deepEqual(nextScreen(screen, esc), CLOSED)
  assert.deepEqual(nextScreen(CLOSED, esc), CLOSED)
})
test('switching the text off closes only what was opened from the text', () => {
  const off = { type: 'words-off' }
  assert.deepEqual(run({ type: 'press', opener: 'text' }, week, off), CLOSED)
  assert.equal(run(press, week, off).sheet.kind, 'week')
})
test('the same block pressed again closes its details; another one replaces them', () => {
  const show = id => ({ type: 'popup', popup: { kind: 'event', id } })
  assert.equal(run(press, week, show('a')).sheet.popup.id, 'a')
  assert.equal(run(press, week, show('a'), show('a')).sheet.popup, null)
  assert.equal(run(press, week, show('a'), show('b')).sheet.popup.id, 'b')
})
test('turning the week or the hours closes details but keeps the form', () => {
  const show = { type: 'popup', popup: { kind: 'event', id: 'a' } },
    turn = { type: 'turn-week', weeks: 1 }
  assert.equal(run(press, week, show, turn).sheet.popup, null)
  const kept = run(press, week, form, { type: 'type', change: { title: '回家' } }, turn)
  assert.equal(kept.sheet.monday, '2026-12-28')
  assert.equal(kept.sheet.popup.draft.title, '回家')
})
test('a form opens the panel and the week of its day when nothing is open', () => {
  const screen = run({ ...form, draft: { ...draft, at: { day: '2027-01-04', minute: 0 } }, page: 0 })
  assert.equal(screen.kind, 'open')
  assert.equal(screen.sheet.monday, '2027-01-04')
  assert.equal(screen.sheet.page, 0)
})
test('saving closes the form and brings the week to the day and page of the event', () => {
  const sheet = run(press, week, form, { type: 'saved', day: '2027-01-09', page: 600 }).sheet
  assert.deepEqual(sheet, { kind: 'week', monday: '2027-01-04', page: 600, popup: null })
})
test('actions for a week that is not there change nothing', () => {
  for (const action of [
    { type: 'turn-week', weeks: 1 },
    { type: 'close-popup' },
    { type: 'type', change: { title: 'x' } },
    { type: 'saved', day: '2026-12-23', page: 0 }
  ])
    assert.equal(nextScreen(CLOSED, action), CLOSED)
})
test('one press or a double click on 删除 deletes nothing', () => {
  assert.equal(mayDelete(0, 10_000), false)
  assert.equal(mayDelete(10_000, 10_200), false)
  assert.equal(mayDelete(10_000, 10_400), true)
})
