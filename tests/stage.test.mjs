import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { placeWindows, WEEK_SIZE } from '../src/shared/panel-place.ts'
import {
  along,
  atPanel,
  backwards,
  between,
  CLOSING,
  HERE,
  IN_ICON,
  OPENING,
  RADIUS,
  ROOM,
  SHEET_IN,
  SHEET_OUT,
  standAt
} from '../src/shared/stage.ts'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const area = { x: 0, y: 0, width: 1707, height: 912 }
const at = (height, sheet, moved = null) =>
  placeWindows({ area, panel: { width: 300, height }, sheet, opener: 'icon', moved })
const usual = at(290, WEEK_SIZE)
const whole = rect => Object.values(rect).every(Number.isInteger)
/** Back on the screen, in the page's pixels. */
const seen = ({ window }, piece, scale) => ({ x: window.x / scale + piece.x, y: window.y / scale + piece.y })

test('the pieces stand on the screen where the places say, at any scale', () => {
  for (const scale of [1, 1.25, 1.5, 2.25]) {
    const places = at(290, WEEK_SIZE),
      stand = standAt(places, usual, area, scale, null)
    assert.ok(whole(stand.window))
    for (const name of ['panel', 'sheet']) {
      const { x, y } = seen(stand, stand[name], scale)
      assert.ok(
        Math.abs(x - places[name].x) <= 0.5 / scale + 1e-9 && Math.abs(y - places[name].y) <= 0.5 / scale + 1e-9
      )
      // Whole real pixels: page and glass round nothing on their own.
      for (const side of ['x', 'y'])
        assert.ok(Math.abs(stand[name][side] * scale - Math.round(stand[name][side] * scale)) < 1e-6)
      assert.deepEqual([stand[name].width, stand[name].height], [places[name].width, places[name].height])
    }
  }
})
test('the window has room for the week and all shadows before the week opens', () => {
  const alone = standAt(at(290, null), usual, area, 1.5, null),
    both = standAt(at(290, WEEK_SIZE), usual, area, 1.5, alone.window)
  assert.deepEqual(both.window, alone.window)
  assert.equal(alone.sheet, null)
  assert.ok(both.sheet.x >= ROOM - 1 && both.sheet.y >= ROOM - 1)
  assert.deepEqual(both.panel, alone.panel)
})
test('a panel that outgrows the window gets the whole work area once, and keeps it', () => {
  const first = standAt(at(290, null), usual, area, 1.5, null),
    tall = standAt(at(850, null), usual, area, 1.5, first.window),
    small = standAt(at(290, null), usual, area, 1.5, tall.window)
  assert.notDeepEqual(tall.window, first.window)
  assert.ok(tall.window.x <= area.x && tall.window.width >= area.width * 1.5)
  assert.deepEqual(small.window, tall.window)
})
test('while it is dragged the window goes along and does not change its size', () => {
  const first = standAt(at(290, null), usual, area, 1.5, null),
    gone = { ...first.window, x: first.window.x - 900 },
    moved = standAt(at(290, null, { x: 793, y: 608 }), usual, area, 1.5, gone, true)
  assert.deepEqual(moved.window, gone)
})

test('the motion has the times and curves of the final mocks', () => {
  const live = read('docs/plans/DW-027-mocks/live.js'),
    css = read('docs/plans/DW-027-mocks/mocks.css'),
    curve = text => text.split(',').map(Number)
  const icon = live.slice(live.indexOf('function toIcon'), live.indexOf('const shut'))
  assert.match(icon, /opacity: 0, transform: 'scale\(\.9\)'/)
  assert.deepEqual([IN_ICON.opacity, IN_ICON.scale], [0, 0.9])
  const times = icon.match(/duration: \w+ \? (\d+) : (\d+)/)
  assert.deepEqual([CLOSING.ms, OPENING.ms], times.slice(1).map(Number))
  const curves = [...icon.matchAll(/cubic-bezier\(([^)]+)\)/g)].map(([, text]) => curve(text))
  // The closing is written as an opening that is played backwards.
  assert.match(icon, /direction: \w+ \? 'reverse'/)
  assert.deepEqual(curves, [backwards(CLOSING.curve), [...OPENING.curve]])

  const ease = curve(css.match(/--ease: cubic-bezier\(([^)]+)\)/)[1])
  const [, come, go] = css.match(
    /\.week\.come \{ animation: slide \.(\d+)s var\(--ease\); \} .*?slide \.(\d+)s ease-in reverse/
  )
  assert.deepEqual([SHEET_IN.ms, SHEET_OUT.ms], [come * 10, go * 10])
  assert.deepEqual([...SHEET_IN.curve], ease)
  assert.deepEqual(backwards(SHEET_OUT.curve), [0.42, 0, 1, 1])
  assert.match(css, /@keyframes slide \{ from \{ opacity: 0; translate: var\(--from, -16px\)/)
  assert.deepEqual([atPanel('left').x, atPanel('right').x], [16, -16])
})
test('a curve and its values on the way', () => {
  assert.deepEqual([along(OPENING.curve, 0), along(OPENING.curve, 1), along(OPENING.curve, 2)], [0, 1, 1])
  // Backwards is the same way from the other end.
  for (const part of [0.1, 0.35, 0.8])
    assert.ok(Math.abs(along(CLOSING.curve, part) - (1 - along([0.6, 0, 0.8, 0.3], 1 - part))) < 1e-6)
  assert.deepEqual(between(IN_ICON, HERE, 1), HERE)
  assert.equal(between(IN_ICON, HERE, 0.5).opacity, 0.5)
})
test('the page has the same corner', () => {
  assert.match(
    read('src/renderer/src/app.css'),
    new RegExp(`\\.clear \\.beside \\.week \\{\\s*border-radius: ${RADIUS}px`)
  )
})
