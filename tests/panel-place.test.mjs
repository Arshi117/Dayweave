import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clampWeek,
  fromStripSettings,
  placeWindows,
  readPanelSettings,
  settle,
  WEEK_SIZE,
  writePanelSettings,
  listsThatScroll,
  HINT_GAP
} from '../src/shared/panel-place.ts'

const area = { x: 0, y: 0, width: 1707, height: 912 },
  panel = { width: 300, height: 500 }
const input = (change = {}) => ({ area, panel, sheet: null, opener: 'icon', moved: null, ...change })
const inside = (rect, area) =>
  rect.x >= area.x &&
  rect.y >= area.y &&
  rect.x + rect.width <= area.x + area.width &&
  rect.y + rect.height <= area.y + area.height
const apart = (a, b) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y

test('from the icon the panel stands above the clock, from the text above the text, 14 from the edges', () => {
  assert.deepEqual(placeWindows(input()).panel, { x: 1393, y: 398, width: 300, height: 500 })
  assert.deepEqual(placeWindows(input({ opener: 'text' })).panel, { x: 14, y: 398, width: 300, height: 500 })
})
test('the sheet stands on the emptier side, 10 away, with feet level', () => {
  const right = placeWindows(input({ sheet: WEEK_SIZE }))
  assert.deepEqual([right.sheetSide, right.sheet], ['left', { x: 613, y: 284, ...WEEK_SIZE }])
  const left = placeWindows(input({ sheet: WEEK_SIZE, opener: 'text' }))
  assert.deepEqual([left.sheetSide, left.sheet.x], ['right', 324])
})
test('wherever the panel is, on any screen, both stay inside and never overlap', () => {
  for (const area of [
    { x: 0, y: 0, width: 1707, height: 912 },
    { x: -1920, y: 200, width: 1920, height: 1040 },
    { x: 0, y: 25, width: 1280, height: 640 },
    { x: 0, y: 0, width: 1024, height: 552 }
  ])
    for (const x of [-3000, area.x, area.x + 300, area.x + area.width / 2, area.x + area.width, 5000])
      for (const y of [-900, area.y, area.y + 200, area.y + area.height, 4000])
        for (const sheet of [WEEK_SIZE, { width: 1400, height: 1000 }, { width: 680, height: 300 }]) {
          const places = placeWindows(input({ area, sheet, moved: { x, y } }))
          assert.ok(inside(places.panel, area) && inside(places.sheet, area), JSON.stringify([area, x, y, places]))
          assert.ok(apart(places.panel, places.sheet), JSON.stringify([area, x, y, places]))
        }
})
test('a panel taller than the screen is cut to it', () => {
  const { panel: rect } = placeWindows(input({ panel: { width: 300, height: 2000 } }))
  assert.deepEqual([rect.y, rect.height], [6, 900])
})
test('on a Mac the panel hangs below its item, the sheet to its left with heads level', () => {
  const places = placeWindows(
    input({
      area: { x: 0, y: 30, width: 1440, height: 870 },
      menuBarItem: { x: 1200, y: 0, width: 200, height: 30 },
      sheet: { width: 680, height: 400 }
    })
  )
  assert.deepEqual([places.panel.x, places.panel.y, places.sheet.y, places.sheetSide], [1066, 38, 38, 'left'])
})
test('let go near its own place the panel goes back to it; elsewhere it stays', () => {
  assert.deepEqual(settle({ x: 1385, y: 405 }, { area, panel }), { moved: null, opener: 'icon' })
  assert.deepEqual(settle({ x: 20, y: 390 }, { area, panel }), { moved: null, opener: 'text' })
  assert.deepEqual(settle({ x: 600.4, y: 100 }, { area, panel }), { moved: { x: 600, y: 100 }, opener: null })
})
test('saved settings survive a round trip; damaged ones fall back', () => {
  const saved = { moved: { x: 5, y: 9 }, week: { width: 900, height: 700 }, look: 'dark' }
  assert.deepEqual(readPanelSettings(JSON.parse(writePanelSettings(saved))), saved)
  assert.deepEqual(readPanelSettings({ x: 'a', weekWidth: 99999, look: 'paper' }), {
    moved: null,
    week: { width: 1400, height: 614 },
    look: 'system'
  })
  assert.throws(() => readPanelSettings(null))
  assert.deepEqual(clampWeek({ width: 1, height: 1 }), { width: 520, height: 430 })
})
test('from the strip only a week size the user had changed comes along, never its place', () => {
  assert.deepEqual(fromStripSettings({ x: 8, y: 1000, calendarWidth: 760, calendarHeight: 620 }), {
    moved: null,
    week: WEEK_SIZE,
    look: 'system'
  })
  assert.deepEqual(fromStripSettings({ calendarWidth: 1000, calendarHeight: 700 }).week, { width: 1000, height: 700 })
  assert.deepEqual(fromStripSettings(null).week, WEEK_SIZE)
})
test('the hint of the first start stands further from the panel than the week', () => {
  const { panel, sheet } = placeWindows({
    area: { x: 0, y: 0, width: 1707, height: 923 },
    panel: { width: 300, height: 400 },
    sheet: { width: 324, height: 64 },
    gap: HINT_GAP,
    opener: 'icon',
    moved: null
  })
  assert.equal(panel.x - sheet.x - sheet.width, 18)
})
test('only the to-dos scroll when there are many, and every list on a low screen', () => {
  const heights = { above: 120, events: 80, tasks: 200, below: 60, most: 900 }
  assert.equal(listsThatScroll(heights), 'none')
  assert.equal(listsThatScroll({ ...heights, tasks: 400 }), 'tasks')
  assert.equal(listsThatScroll({ ...heights, tasks: 400, most: 400 }), 'all')
  assert.equal(listsThatScroll({ ...heights, most: 400 }), 'all')
  assert.equal(listsThatScroll({ ...heights, events: 0, most: 400 }), 'none')
})
