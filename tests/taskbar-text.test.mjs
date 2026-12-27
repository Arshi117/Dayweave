import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HALF_BUTTON, placeText, readParts, TEXT_PAD } from '../src/shared/taskbar-text.ts'

const screen = { x: 0, y: 0, width: 2560, height: 1440 },
  k = 1.5,
  y = 1368
const part = (x, width, change = {}) => ({ kind: 'Button', x, y, width, height: 72, ...change })
const icons = (from, count) => Array.from({ length: count }, (_, i) => part(from + i * 66, 66))
const tray = part(2200, 360)
const free = (box, parts) => parts.every(item => box.x + box.width <= item.x || item.x + item.width <= box.x)

test('with centred icons the text stands at the far left, at most 240 wide', () => {
  assert.deepEqual(placeText([...icons(900, 9), tray], screen, k), { x: 18, y, width: 360, height: 72 })
})
test('it stands right of the weather, and right of icons that are on the left', () => {
  assert.equal(placeText([part(12, 220), ...icons(900, 9), tray], screen, k).x, 250)
  assert.equal(placeText([...icons(0, 8), tray], screen, k).x, 546)
})
test('it gets shorter, then goes away, and never lies over a part', () => {
  for (let from = 30; from < 900; from += 7) {
    const parts = [...icons(from, Math.floor((2200 - from) / 66)), tray],
      box = placeText(parts, screen, k)
    if (box) {
      assert.ok(box.width >= 120 && box.width <= 360)
      assert.ok(free(box, parts))
    } else assert.ok(from - 18 - 18 < 120)
  }
})
test('no answer, no parts, or a taskbar that has slid away: no text', () => {
  assert.equal(placeText(null, screen, k), null)
  assert.equal(placeText([], screen, k), null)
  assert.equal(placeText([part(900, 66, { y: 1437 })], screen, k), null)
})
test('what the reader sends is checked', () => {
  assert.equal(readParts('x'), null)
  assert.deepEqual(readParts([part(1, 2), null, { kind: 'x' }]), [part(1, 2)])
})
test('invariant 7: the reader asks Windows for places and class names, never for names', () => {
  const source = readFileSync(new URL('../src/main/taskbar-reader.ts', import.meta.url), 'utf8')
  const asked = [...source.matchAll(/UIA_[A-Za-z]+ = (\d+)/g)].map(match => Number(match[1])).sort()
  assert.deepEqual(asked, [30001, 30012], 'only the rectangle and the class name properties')
  assert.doesNotMatch(source, /30005|GetWindowText|get_CurrentName|get_CachedName/)
})
// Found on the screen (DW-031): the text lay under the icons until it heard that they had moved.
test('with room to spare, a new button among centred icons does not reach the text', () => {
  const screen = { x: 0, y: 0, width: 2560, height: 1440 },
    scale = 1.5,
    icons = count =>
      Array.from({ length: count }, (_, index) => ({
        kind: 'Button',
        x: 1280 - count * 33 + index * 66,
        y: 1368,
        width: 66,
        height: 72
      }))
  let shown = 0
  for (let count = 10; count < 38; count++) {
    const text = placeText(icons(count), screen, scale, HALF_BUTTON)
    if (!text) continue
    shown++
    assert.ok(text.x + text.width + TEXT_PAD * scale <= icons(count + 1)[0].x + 1e-9, String(count))
  }
  assert.ok(shown > 15)
})
