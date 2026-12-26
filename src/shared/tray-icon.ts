import type { IconState } from './now'

// The small clock by the system's clock: a ring for how far the event is, hands while
// something is planned, a red dot when a source is out of date. Drawn on a 16 px grid, in the
// colour of the taskbar's clock like the text beside it.
type Colour = readonly [number, number, number]
const LIGHT: Colour = [230, 233, 236],
  DARK: Colour = [34, 39, 45],
  RED_ON_LIGHT: Colour = [211, 50, 31],
  RED_ON_DARK: Colour = [255, 122, 104]
const LINE = 0.7,
  RING = 6.6

const toSegment = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax,
    dy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

/** RGBA pixels. `template` is the Mac form: black only, so the menu bar can tint it. */
export function trayPixels(state: IconState, size: number, onDark: boolean, template = false): Uint8Array {
  const pixels = new Uint8Array(size * size * 4),
    samples = 4,
    line: Colour = template ? [0, 0, 0] : onDark ? LIGHT : DARK,
    red: Colour = template ? [0, 0, 0] : onDark ? RED_ON_DARK : RED_ON_LIGHT
  const ends = [0, ((state.progress ?? 0) / 100) * 2 * Math.PI].map(turn => [
    RING * Math.sin(turn),
    -RING * Math.cos(turn)
  ])
  // The colour and strength of one point.
  const at = (x: number, y: number): [Colour, number] => {
    if (state.problem) {
      const away = Math.hypot(x - 12.7, y - 12.7)
      if (away <= 2.7) return [red, 1]
      if (away <= 4) return [line, 0]
    }
    const dx = x - 8,
      dy = y - 8
    if (state.planned && Math.min(toSegment(x, y, 8, 4.7, 8, 8), toSegment(x, y, 8, 8, 10.3, 9.5)) <= LINE)
      return [line, 1]
    // The part that has passed has round ends.
    if (state.progress !== null && ends.some(([ex, ey]) => Math.hypot(dx - ex, dy - ey) <= LINE)) return [line, 1]
    if (Math.abs(Math.hypot(dx, dy) - RING) > LINE) return [line, 0]
    if (state.progress === null) return [line, 1]
    const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1) * 100
    return [line, turn <= state.progress ? 1 : 0.38]
  }
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0, 0]
      for (let sy = 0; sy < samples; sy++)
        for (let sx = 0; sx < samples; sx++) {
          const [colour, strength] = at(
            ((px + (sx + 0.5) / samples) * 16) / size,
            ((py + (sy + 0.5) / samples) * 16) / size
          )
          for (let i = 0; i < 3; i++) sum[i] += colour[i] * strength
          sum[3] += strength
        }
      const o = (py * size + px) * 4
      if (sum[3]) for (let i = 0; i < 3; i++) pixels[o + i] = Math.round(sum[i] / sum[3])
      pixels[o + 3] = Math.round((sum[3] * 255) / samples ** 2)
    }
  return pixels
}

/** Electron's createFromBitmap takes premultiplied BGRA (Skia N32) pixels. */
export function toBgra(rgba: Uint8Array): Uint8Array {
  const out = new Uint8Array(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = rgba[i + 3]
    out[i] = Math.round((rgba[i + 2] * alpha) / 255)
    out[i + 1] = Math.round((rgba[i + 1] * alpha) / 255)
    out[i + 2] = Math.round((rgba[i] * alpha) / 255)
    out[i + 3] = alpha
  }
  return out
}
