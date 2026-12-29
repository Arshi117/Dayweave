import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOSED } from '../src/shared/screen.ts'
import { isLook, pickedLook, viewOf } from '../src/shared/view.ts'

test('the view follows the screen value', () => {
  assert.equal(viewOf(CLOSED, 1, { width: 0, height: 0 }).open, false)
  const view = viewOf({ kind: 'open', opener: 'text', page: 'now', sheet: { kind: 'settings', page: 'look' } }, 400, {
    width: 680,
    height: 300
  })
  assert.deepEqual(view, {
    open: true,
    opener: 'text',
    sheet: 'settings',
    panelHeight: 400,
    sheetSize: { width: 680, height: 300 }
  })
})
test('主题: the picked look shows; the one Windows has itself follows Windows again', () => {
  assert.equal(pickedLook(true, false), 'dark')
  assert.equal(pickedLook(false, false), 'system')
  assert.equal(pickedLook(false, true), 'light')
  assert.equal(pickedLook(true, true), 'system')
  assert.equal(isLook('paper'), false)
})
