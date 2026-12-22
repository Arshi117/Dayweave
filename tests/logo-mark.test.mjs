import test from 'node:test'
import assert from 'node:assert/strict'
import { LOGO_AMBER, LOGO_INK, LOGO_PAPER, logoPixels, toBgra } from '../src/shared/logo-mark.ts'

// Pixel at design-grid point (x, y) of a size-px mark.
const at = (pixels, size, x, y) => {
  const px = Math.floor((x * size) / 64),
    py = Math.floor((y * size) / 64),
    o = (py * size + px) * 4
  return Array.from(pixels.slice(o, o + 4))
}

test('colour mark: dark tile, paper D, amber block, transparent outside the rounded corner', () => {
  for (const size of [16, 32, 64]) {
    const pixels = logoPixels(size)
    assert.equal(pixels.length, size * size * 4)
    assert.deepEqual(at(pixels, size, 32, 32), [...LOGO_AMBER, 255], 'block sits inside the D')
    assert.deepEqual(at(pixels, size, 21, 20), [...LOGO_PAPER, 255], 'the D stem')
    assert.deepEqual(at(pixels, size, 8, 32), [...LOGO_INK, 255], 'tile left of the D')
    assert.deepEqual(at(pixels, size, 56, 32), [...LOGO_INK, 255], 'tile right of the bowl')
    assert.equal(at(pixels, size, 0.2, 0.2)[3], 0, 'rounded corner is transparent')
  }
})

test('template mark: the D alone, with the block cut out, for macOS tinting', () => {
  const size = 36,
    pixels = logoPixels(size, true)
  assert.deepEqual(at(pixels, size, 21, 20), [0, 0, 0, 255])
  assert.equal(at(pixels, size, 32, 32)[3], 0, 'block is a hole')
  assert.equal(at(pixels, size, 8, 32)[3], 0, 'no tile')
})

test('toBgra swaps channels and premultiplies alpha', () => {
  assert.deepEqual(
    Array.from(toBgra(Uint8Array.from([200, 100, 50, 255, 200, 100, 50, 0, 200, 100, 50, 128]))),
    [50, 100, 200, 255, 0, 0, 0, 0, 25, 50, 100, 128]
  )
})
