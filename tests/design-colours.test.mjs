import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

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
