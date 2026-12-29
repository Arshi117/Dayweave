import test from 'node:test'
import assert from 'node:assert/strict'
import { AS_MADE, isTuned, readGlass, saturation } from '../src/shared/glass.ts'

test('the sliders start at today’s look, and what is stored badly is read as that', () => {
  assert.deepEqual(readGlass(null), AS_MADE)
  assert.deepEqual(readGlass('60'), AS_MADE)
  assert.deepEqual(readGlass({ clear: 80, tone: '3' }), { clear: 80, tone: 50 })
  assert.deepEqual(readGlass({ clear: 101, tone: -1 }), AS_MADE)
  assert.deepEqual(readGlass({ clear: NaN, tone: 0 }), { clear: 50, tone: 0 })
})
test('恢复默认 is there only when a slider was moved', () => {
  assert.equal(isTuned(AS_MADE), false)
  assert.equal(isTuned({ clear: 0, tone: 50 }), true)
  assert.equal(isTuned({ clear: 50, tone: 52 }), true)
})
test('颜色浓淡 goes from grey over the 1.6 of the mocks to 3', () => {
  assert.deepEqual(
    [0, 25, 50, 75, 100].map(saturation).map(value => Math.round(value * 100) / 100),
    [0, 0.8, 1.6, 2.3, 3]
  )
})
