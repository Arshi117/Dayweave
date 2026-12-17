import test from 'node:test'
import assert from 'node:assert/strict'
import { isStripClick, STRIP_CLICK_SLOP } from '../src/shared/focus-window-layout.ts'
import { edgeLightLength } from '../src/shared/focus.ts'

// DW-013 S1: one gesture on the card either flips it or moves the window.
test('a press that travels less than the slop is a click; anything longer is a drag', () => {
  assert.equal(STRIP_CLICK_SLOP, 4)
  assert.equal(isStripClick(0, 0), true)
  assert.equal(isStripClick(2, 2), true)
  assert.equal(isStripClick(3.9, 0), true)
  assert.equal(isStripClick(4, 0), false, 'the main-process drag starts at exactly the slop')
  assert.equal(isStripClick(0, -5), false)
  assert.equal(isStripClick(Number.NaN, 0), false)
})

test('the edge light covers the elapsed share of the card perimeter', () => {
  assert.equal(edgeLightLength(0), 0)
  assert.equal(edgeLightLength(0.5), 50)
  assert.equal(edgeLightLength(1 / 3), 33.33)
  assert.equal(edgeLightLength(1), 100)
  assert.equal(edgeLightLength(-0.2), 0)
  assert.equal(edgeLightLength(4), 100)
  assert.equal(edgeLightLength(Number.NaN), 0)
})
