import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { trayPixels } from '../src/shared/tray-icon.ts'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const tokens = block => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v]))
const block = (css, start) => {
  const from = css.indexOf(start)
  assert.notEqual(from, -1, start)
  return css.slice(from, css.indexOf('}', from))
}
const same = value => value.replace(/^#ffffff$/, '#fff')

// The panel once let far more of the desktop through than the final mocks (62 % cover instead of 86 %).
test('the app has the colours of the final mocks, in light and dark', () => {
  const mocks = read('docs/plans/DW-027-mocks/mocks.css'),
    app = read('src/renderer/src/app.css')
  const dark = app.slice(app.indexOf('@media (prefers-color-scheme: dark)'))
  for (const [wanted, got] of [
    [tokens(block(mocks, '\n.d4 { --t:')), tokens(block(app, ':root {'))],
    [tokens(block(mocks, '\n[data-mode=dark] .d4 { --t:')), tokens(block(dark, ':root {'))]
  ]) {
    assert.equal(got.veil, wanted.glass, 'the glass')
    for (const name of ['t', 'm', 'opaque', 'edge', 'rim', 'face', 'track', 'lit', 'w', 'on', 'run', 'chip', 'sh'])
      assert.equal(same(got[name]), same(wanted[name]), name)
  }
})
// Product P-05: the text is in the colour of the taskbar's own clock, and the icon stands beside it.
test('the text and the icon in the taskbar have the colour of the clock in the final mocks', () => {
  const mocks = read('docs/plans/DW-027-mocks/mocks.css'),
    app = read('src/renderer/src/app.css')
  const colour = start => /\bcolor: (#\w+)/.exec(block(app, start))[1]
  const icon = onDark =>
    '#' +
    [...trayPixels({ progress: null, planned: true, problem: false }, 16, onDark)]
      .slice((8 * 16 + 1) * 4, (8 * 16 + 1) * 4 + 3)
      .map(part => part.toString(16).padStart(2, '0'))
      .join('')
  const light = tokens(block(mocks, 'html {')).taskt,
    dark = tokens(block(mocks, 'html[data-mode=dark] {')).taskt
  assert.deepEqual([colour('\n.is-text {'), colour('\n.tbt {'), icon(false)], [light, light, light])
  assert.deepEqual([colour('\n.tbt.tdark {'), icon(true)], [dark, dark])
})
