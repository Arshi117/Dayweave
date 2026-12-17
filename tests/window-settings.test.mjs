import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_FOCUS_DIMENSIONS } from '../src/shared/focus-window-layout.ts'
import {
  defaultFocusWindowSettings,
  readFocusWindowSettings,
  serializeFocusWindowSettings
} from '../src/shared/focus-window-settings.ts'

test('first use docks on Windows and starts in the macOS menu bar', () => {
  assert.deepEqual(defaultFocusWindowSettings('win32'), {
    position: undefined,
    docked: true,
    alwaysOnTop: true,
    menuBar: false,
    dimensions: DEFAULT_FOCUS_DIMENSIONS
  })
  assert.deepEqual(defaultFocusWindowSettings('darwin'), {
    position: undefined,
    docked: false,
    alwaysOnTop: true,
    menuBar: true,
    dimensions: DEFAULT_FOCUS_DIMENSIONS
  })
})

test('saved choices apply only on the platform that offers them', () => {
  const saved = { x: 10, y: 20, docked: false, alwaysOnTop: false, menuBar: false }
  assert.deepEqual(readFocusWindowSettings(saved, 'win32'), {
    position: { x: 10, y: 20 },
    docked: false,
    alwaysOnTop: true,
    menuBar: false,
    dimensions: DEFAULT_FOCUS_DIMENSIONS
  })
  assert.deepEqual(readFocusWindowSettings(saved, 'darwin'), {
    position: { x: 10, y: 20 },
    docked: false,
    alwaysOnTop: false,
    menuBar: false,
    dimensions: DEFAULT_FOCUS_DIMENSIONS
  })
  assert.equal(readFocusWindowSettings({ docked: true }, 'darwin').docked, false)
})

test('damaged values fall back without discarding the rest', () => {
  const settings = readFocusWindowSettings({ x: 'left', y: 5, stripWidth: 9999, calendarHeight: Number.NaN }, 'win32')
  assert.equal(settings.position, undefined)
  assert.equal(settings.dimensions.stripWidth, 600)
  assert.equal(settings.dimensions.calendarHeight, DEFAULT_FOCUS_DIMENSIONS.calendarHeight)
  for (const damaged of [null, 'text', 3]) assert.throws(() => readFocusWindowSettings(damaged, 'win32'))
})

test('the saved file keeps its v1 key order and round-trips', () => {
  const dimensions = { stripWidth: 320, calendarWidth: 800, calendarHeight: 640 }
  const text = serializeFocusWindowSettings(
    { x: 1, y: 2 },
    { docked: true, alwaysOnTop: true, menuBar: false, dimensions }
  )
  assert.equal(
    text,
    '{"x":1,"y":2,"docked":true,"alwaysOnTop":true,"menuBar":false,"stripWidth":320,"calendarWidth":800,"calendarHeight":640}'
  )
  assert.deepEqual(readFocusWindowSettings(JSON.parse(text), 'win32'), {
    position: { x: 1, y: 2 },
    docked: true,
    alwaysOnTop: true,
    menuBar: false,
    dimensions
  })
})
