import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOSED } from '../src/shared/screen.ts'
import { isLook, otherLook, viewOf } from '../src/shared/view.ts'

test('the view follows the screen value', () => {
  assert.equal(viewOf(CLOSED, 1, { width: 0, height: 0 }).open, false)
  const view = viewOf({ kind: 'open', opener: 'text', page: 'now', sheet: { kind: 'sources' } }, 400, {
    width: 680,
    height: 300
  })
  assert.deepEqual(view, {
    open: true,
    opener: 'text',
    sheet: 'sources',
    panelHeight: 400,
    sheetSize: { width: 680, height: 300 }
  })
})
test('the look: every press shows, and back on the system’s own look it follows the system again', () => {
  assert.equal(otherLook(false, false), 'dark')
  assert.equal(otherLook(true, false), 'system')
  assert.equal(otherLook(true, true), 'light')
  assert.equal(otherLook(false, true), 'system')
  assert.equal(isLook('paper'), false)
})
