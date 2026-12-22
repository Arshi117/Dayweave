// DW-009 (S6): logo B, the letter D holding a time block, rasterised for the
// tray. Shapes use the 64-unit design grid shared with scripts/create-icon.ps1.
export const LOGO_INK = [43, 44, 39] as const
export const LOGO_PAPER = [251, 249, 245] as const
export const LOGO_AMBER = [224, 168, 120] as const

function inRoundedRect(x: number, y: number, left: number, top: number, width: number, height: number, radius: number) {
  if (x < left || y < top || x > left + width || y > top + height) return false
  const cx = Math.min(Math.max(x, left + radius), left + width - radius)
  const cy = Math.min(Math.max(y, top + radius), top + height - radius)
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}
const inTile = (x: number, y: number) => inRoundedRect(x, y, 0, 0, 64, 64, 16)
// The D: a bar from x 19 to 30 plus a half disc of radius 17 centred at (30, 32).
const inLetter = (x: number, y: number) =>
  y >= 15 && y <= 49 && x >= 19 && (x <= 30 || (x - 30) ** 2 + (y - 32) ** 2 <= 17 ** 2)
const inBlock = (x: number, y: number) => inRoundedRect(x, y, 26, 27, 13, 10, 3)

/**
 * RGBA pixels of the mark at `size` px, 4x4 supersampled. `template` draws the
 * macOS menu-bar form: the D alone in black with the block cut out, so the
 * system can tint it; otherwise the full-colour tile.
 */
export function logoPixels(size: number, template = false): Uint8Array {
  const pixels = new Uint8Array(size * size * 4),
    samples = 4,
    scale = 64 / size
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      let red = 0,
        green = 0,
        blue = 0,
        alpha = 0
      for (let sy = 0; sy < samples; sy++)
        for (let sx = 0; sx < samples; sx++) {
          const x = (px + (sx + 0.5) / samples) * scale,
            y = (py + (sy + 0.5) / samples) * scale
          let color: readonly number[] | null
          if (template) color = inLetter(x, y) && !inBlock(x, y) ? [0, 0, 0] : null
          else color = inBlock(x, y) ? LOGO_AMBER : inLetter(x, y) ? LOGO_PAPER : inTile(x, y) ? LOGO_INK : null
          if (!color) continue
          red += color[0]
          green += color[1]
          blue += color[2]
          alpha++
        }
      const offset = (py * size + px) * 4
      if (alpha) {
        pixels[offset] = red / alpha
        pixels[offset + 1] = green / alpha
        pixels[offset + 2] = blue / alpha
      }
      pixels[offset + 3] = Math.round((alpha * 255) / samples ** 2)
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
