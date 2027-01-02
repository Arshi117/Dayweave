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
  typed: null,
  month: null,
  placed: false,
  was: null,
  opened: 1,
  at: { day: '2026-12-25', minute: 540 }
}
const form = { type: 'form', draft, page: null, start }

test('a press on the icon opens the panel, and a second press closes it with all that is open', () => {
  assert.deepEqual(run(press), { kind: 'open', opener: 'icon', finished: false, sheet: null })
  assert.deepEqual(run(press, week, press), CLOSED)
})
test('every press counts: two quick ones open the panel and put it away, however it stood (P-05)', () => {
  assert.deepEqual(run(press, press), CLOSED)
  assert.deepEqual(run(press, week, press), CLOSED)
  assert.equal(run(press, press, press).kind, 'open')
})
test('the week and the settings take each other’s place; the same button puts either away', () => {
  assert.equal(run(press, week, { type: 'toggle-settings' }).sheet.kind, 'settings')
  assert.equal(run(press, { type: 'toggle-settings' }, week).sheet.kind, 'week')
  assert.equal(run(press, week, week).sheet, null)
  assert.equal(run(press, { type: 'toggle-settings' }, { type: 'toggle-settings' }).sheet, null)
})
test('设置 has three pages, and opens at 日历 however it was left', () => {
  const settings = { type: 'toggle-settings' },
    look = { type: 'settings-page', page: 'look' }
  assert.deepEqual(run(press, settings).sheet, { kind: 'settings', page: 'calendars' })
  assert.deepEqual(run(press, settings, look).sheet, { kind: 'settings', page: 'look' })
  assert.equal(run(press, settings, look, { type: 'show-settings' }).sheet.page, 'calendars')
  assert.equal(run(press, settings, look, settings, settings).sheet.page, 'calendars')
  assert.equal(run(press, week, look).sheet.kind, 'week')
  assert.equal(run(look), CLOSED)
})
test('the first start opens the panel alone, and leaves alone what is open', () => {
  assert.deepEqual(run({ type: 'open' }), { kind: 'open', opener: 'icon', finished: false, sheet: null })
  assert.equal(run(press, week, { type: 'open' }).sheet.kind, 'week')
})
test('Esc goes back one step at a time: form, sheet, panel', () => {
  const esc = { type: 'escape' }
  let screen = run(press, week, { type: 'finished', open: true }, form)
  screen = nextScreen(screen, esc)
  assert.equal(screen.sheet.popup, null)
  screen = nextScreen(screen, esc)
  assert.equal(screen.sheet, null)
  assert.deepEqual(nextScreen(screen, esc), CLOSED)
  assert.deepEqual(nextScreen(CLOSED, esc), CLOSED)
})
test('已完成 unfolds in the panel beside whatever is open, and is folded when the panel opens again', () => {
  const unfold = { type: 'finished', open: true }
  const screen = run(press, week, unfold)
  assert.deepEqual([screen.finished, screen.sheet.kind], [true, 'week'])
  assert.equal(nextScreen(screen, { type: 'finished', open: false }).finished, false)
  assert.equal(run(press, unfold, press, press).finished, false)
  assert.equal(run(unfold), CLOSED)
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
test('in a list of all-day events a title opens its details, and the same title or Esc puts only them away', () => {
  const list = { kind: 'all-day', day: '2026-12-25' },
    show = item => ({ type: 'popup', popup: { ...list, item } }),
    bar = { type: 'popup', popup: list }
  assert.equal(run(press, week, bar, show('a')).sheet.popup.item, 'a')
  assert.equal(run(press, week, bar, show('a'), show('b')).sheet.popup.item, 'b')
  assert.deepEqual(run(press, week, bar, show('a'), show('a')).sheet.popup, list)
  assert.deepEqual(run(press, week, bar, show('a'), { type: 'escape' }).sheet.popup, list)
  assert.equal(run(press, week, bar, show('a'), { type: 'escape' }, { type: 'escape' }).sheet.popup, null)
  assert.equal(run(press, week, bar, show('a'), bar).sheet.popup, null, 'the bar closes both')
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

test('the form goes to a day in another week, and the week goes with it', () => {
  const next = run(form, { type: 'type', change: { first: '2027-01-05', at: { day: '2027-01-05', minute: 540 } } })
  assert.equal(next.sheet.monday, '2027-01-04')
  assert.equal(run(form, { type: 'type', change: { title: 'x' } }).sheet.monday, '2026-12-21')
})
