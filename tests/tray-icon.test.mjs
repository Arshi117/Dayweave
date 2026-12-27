import test from 'node:test'
import assert from 'node:assert/strict'
import { toBgra, trayPixels } from '../src/shared/tray-icon.ts'

const size = 64,
  at = (pixels, x, y) => {
    const o = (Math.floor((y * size) / 16) * size + Math.floor((x * size) / 16)) * 4
    return [...pixels.slice(o, o + 4)]
  }
const icon = (change, dark = false, template = false) =>
  trayPixels({ progress: null, planned: true, problem: false, ...change }, size, dark, template)
const strength = (pixels, x, y) => at(pixels, x, y)[3]

test('at rest a full ring with hands; with nothing planned the ring alone', () => {
  assert.equal(strength(icon({}), 14.6, 8), 255)
  assert.equal(strength(icon({}), 8, 6), 255)
  assert.equal(strength(icon({ planned: false }), 8, 6), 0)
})
test('while something runs the ring is strong up to the part that has passed', () => {
  const half = icon({ progress: 50 })
  assert.equal(strength(half, 14.6, 8), 255)
  assert.ok(strength(half, 1.4, 8) < 110)
  assert.ok(strength(half, 1.4, 8) > 80)
  // Both ends are round: a little of the strong line is left of the top and of the bottom.
  assert.equal(strength(half, 7.6, 1.4), 255)
  assert.equal(strength(half, 7.6, 14.6), 255)
})
test('a problem adds a red dot, readable on both taskbars; the Mac form has no colour', () => {
  assert.deepEqual(at(icon({ problem: true }), 12.7, 12.7), [211, 50, 31, 255])
  assert.deepEqual(at(icon({ problem: true }, true), 12.7, 12.7), [255, 122, 104, 255])
  assert.deepEqual(at(icon({ problem: true }, false, true), 12.7, 12.7), [0, 0, 0, 255])
  assert.equal(strength(icon({}), 12.7, 12.7) === 255 && at(icon({}), 12.7, 12.7)[0] === 211, false)
})
test('light on a dark taskbar, dark on a light one', () => {
  assert.deepEqual(at(icon({}, true), 14.6, 8).slice(0, 3), [230, 233, 236])
  assert.deepEqual(at(icon({}, false), 14.6, 8).slice(0, 3), [34, 39, 45])
})
test('pixels for Electron are premultiplied and in its order', () => {
  assert.deepEqual([...toBgra(new Uint8Array([200, 100, 50, 128, 0, 0, 0, 0]))], [25, 50, 100, 128, 0, 0, 0, 0])
})
