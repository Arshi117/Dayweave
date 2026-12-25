import type { Places, Rect } from './panel-place'

// The one clear window that holds the panel and the sheet (ADR 0008 A-16, A-17): where the
// window and its pieces stand, and how they move. Page and glass both get their rectangles
// and curves from here, so they cannot disagree. Values are the mocks'
// (docs/plans/DW-027-mocks: spec.js, live.js, mocks.css); tests/stage.test.mjs compares them.

/** `border-radius` of both pieces; also written in app.css. */
export const RADIUS = 18
/** Clear room around the pieces: their shadow reaches 34 px, and 12 more below. */
export const ROOM = 48

export interface Stand {
  /** On the screen, in whole real pixels. */
  window: Rect
  /** In the window, in the page's pixels. */
  panel: Rect
  sheet: Rect | null
}

const holds = (outer: Rect, inner: Rect) =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height

/**
 * `places` and `area` are in the page's pixels, `now` and the result's window in real ones.
 * A new window size shows in page and glass at different moments, so there are only two: one that
 * holds what usually opens (`usual`: the panel with the week beside it) from the start, and the
 * whole work area for everything beyond. Not always the whole one, because every pixel of the
 * window costs time in each picture of the motion. The window stays where it is while the pieces
 * fit, and is moved as a whole while the panel is dragged.
 */
export function standAt(
  places: Places,
  usual: Places,
  area: Rect,
  scale: number,
  now: Rect | null,
  dragged = false
): Stand {
  const real = (value: number) => Math.round(value * scale)
  const around = (...pieces: (Rect | null)[]): Rect => {
    const all = pieces.filter(piece => piece !== null),
      left = Math.min(...all.map(piece => piece.x)),
      top = Math.min(...all.map(piece => piece.y)),
      right = Math.max(...all.map(piece => piece.x + piece.width)),
      bottom = Math.max(...all.map(piece => piece.y + piece.height))
    return {
      x: real(left - ROOM),
      y: real(top - ROOM),
      width: real(right - left + 2 * ROOM),
      height: real(bottom - top + 2 * ROOM)
    }
  }
  const needed = around(places.panel, places.sheet)
  const first = around(places.panel, places.sheet, usual.panel, usual.sheet)
  const window = now ? (dragged || holds(now, needed) ? now : around(area, places.panel, places.sheet)) : first
  const inside = (piece: Rect): Rect => ({
    x: (real(piece.x) - window.x) / scale,
    y: (real(piece.y) - window.y) / scale,
    width: piece.width,
    height: piece.height
  })
  return { window, panel: inside(places.panel), sheet: places.sheet && inside(places.sheet) }
}

// ---- motion ----
export type Curve = readonly [number, number, number, number]
/** How a piece is drawn: all of it, or on its way. `x` is a shift to the side, in the page's pixels. */
export interface Look {
  opacity: number
  scale: number
  x: number
}
export interface Move {
  ms: number
  curve: Curve
}
export const HERE: Look = { opacity: 1, scale: 1, x: 0 }
/** Inside the icon it comes out of. */
export const IN_ICON: Look = { opacity: 0, scale: 0.9, x: 0 }
/** Behind the panel's edge, 16 px towards it. */
export const atPanel = (side: 'left' | 'right'): Look => ({ opacity: 0, scale: 1, x: side === 'left' ? 16 : -16 })

/** The mocks play a closing as an opening backwards, so its curve is turned round here. */
export const backwards = ([a, b, c, d]: Curve): Curve =>
  [1 - c, 1 - d, 1 - a, 1 - b].map(value => Number(value.toFixed(4))) as unknown as Curve
const EASE: Curve = [0.2, 0.75, 0.25, 1],
  EASE_IN: Curve = [0.42, 0, 1, 1]
export const OPENING: Move = { ms: 200, curve: EASE }
export const CLOSING: Move = { ms: 150, curve: backwards([0.6, 0, 0.8, 0.3]) }
export const SHEET_IN: Move = { ms: 220, curve: EASE }
export const SHEET_OUT: Move = { ms: 170, curve: backwards(EASE_IN) }

/** How far a curve is at this part of its time, both 0 to 1, as `cubic-bezier()` has it. */
export function along([x1, y1, x2, y2]: Curve, part: number): number {
  if (part <= 0) return 0
  if (part >= 1) return 1
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3
  let low = 0,
    high = 1
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2
    if (at(x1, x2, middle) < part) low = middle
    else high = middle
  }
  return at(y1, y2, (low + high) / 2)
}
export function between(from: Look, to: Look, done: number): Look {
  const mix = (a: number, b: number) => a + (b - a) * done
  return { opacity: mix(from.opacity, to.opacity), scale: mix(from.scale, to.scale), x: mix(from.x, to.x) }
}
