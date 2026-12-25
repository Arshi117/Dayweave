import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOSED } from '../src/shared/screen.ts'
import { isChildWindow, isLook, otherLook, readStatus, readView, viewOf } from '../src/shared/view.ts'

test('invariant 6: only the two named windows open, and only empty', () => {
  assert.equal(isChildWindow('sheet', 'about:blank'), true)
  assert.equal(isChildWindow('text', 'about:blank'), true)
  for (const [name, url] of [
    ['other', 'about:blank'],
    ['', 'about:blank'],
    ['sheet', 'https://example.com'],
    ['text', 'file:///x'],
    ['sheet', '']
  ])
    assert.equal(isChildWindow(name, url), false)
})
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
  assert.deepEqual(readView(view), view)
})
test('a wrong view or status is refused as a whole', () => {
  const view = { open: true, opener: 'icon', sheet: null, panelHeight: 1, sheetSize: { width: 1, height: 1 } }
  for (const change of [
    { open: 1 },
    { opener: 'x' },
    { sheet: 'other' },
    { panelHeight: NaN },
    { panelHeight: -1 },
    { sheetSize: null },
    { sheetSize: { width: 1e9, height: 1 } }
  ])
    assert.equal(readView({ ...view, ...change }), null)
  const status = { progress: 40, planned: true, problem: false, tip: 'a', line: 'b\nc', text: true }
  assert.equal(readStatus(status).line, 'b c')
  for (const change of [
    { progress: 101 },
    { progress: '4' },
    { planned: 1 },
    { tip: 5 },
    { line: 'x'.repeat(1001) },
    { text: null }
  ])
    assert.equal(readStatus({ ...status, ...change }), null)
  assert.equal(readStatus(null), null)
})
test('the look: every press shows, and back on the system’s own look it follows the system again', () => {
  assert.equal(otherLook(false, false), 'dark')
  assert.equal(otherLook(true, false), 'system')
  assert.equal(otherLook(true, true), 'light')
  assert.equal(otherLook(false, true), 'system')
  assert.equal(isLook('paper'), false)
})
