// Where the panel and the sheet beside it stand (ADR 0007 A-12). All sizes are in
// device-independent pixels.

import { isLook, type Look } from './view'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}
export interface Size {
  width: number
  height: number
}
export interface Point {
  x: number
  y: number
}
export const PANEL_WIDTH = 300
/** From the screen's edges and the taskbar. */
export const EDGE = 14
/** Never closer to an edge than this, wherever the panel was moved. */
export const NEAR_EDGE = 6
export const GAP = 10
export const BELOW_MENU_BAR = 8
export const SNAP = 14
export const WEEK_SIZE = { width: 770, height: 614 }
export const WEEK_MIN = { width: 520, height: 430 }
export const WEEK_MAX = { width: 1400, height: 1000 }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
export const clampWeek = (size: Size): Size => ({
  width: Math.round(clamp(size.width, WEEK_MIN.width, WEEK_MAX.width)),
  height: Math.round(clamp(size.height, WEEK_MIN.height, WEEK_MAX.height))
})

export interface PlaceInput {
  /** The screen without the taskbar or menu bar. */
  area: Rect
  panel: Size
  sheet: Size | null
  /** Between the panel and the sheet. */
  gap?: number
  opener: 'icon' | 'text'
  /** Where the user dragged the panel to. */
  moved: Point | null
  /** The menu bar item on a Mac; the panel then hangs below it. */
  menuBarItem?: Rect | null
}
export interface Places {
  panel: Rect
  sheet: Rect | null
  /** The side of the panel the sheet comes out of. */
  sheetSide: 'left' | 'right'
}

/** The panel's own place: above the clock, above the text, or under the menu bar item. */
export function ownPlace({ area, panel, opener, menuBarItem }: Omit<PlaceInput, 'sheet' | 'moved'>): Point {
  if (menuBarItem)
    return {
      // Under the icon at the item's left end, so that switching the text does not move it.
      x: clamp(menuBarItem.x + 16 - panel.width / 2, area.x + NEAR_EDGE, area.x + area.width - EDGE - panel.width),
      y: area.y + BELOW_MENU_BAR
    }
  return {
    x: opener === 'text' ? area.x + EDGE : area.x + area.width - EDGE - panel.width,
    y: area.y + area.height - EDGE - panel.height
  }
}

export function placeWindows(input: PlaceInput): Places {
  const { area, sheet, moved, menuBarItem, gap = GAP } = input
  const right = area.x + area.width - NEAR_EDGE,
    left = area.x + NEAR_EDGE,
    top = area.y + NEAR_EDGE,
    bottom = area.y + area.height - NEAR_EDGE
  const panel = {
    width: Math.min(input.panel.width, right - left),
    height: Math.min(input.panel.height, bottom - top)
  }
  const at = moved ?? ownPlace({ ...input, panel })
  let x = clamp(at.x, left, right - panel.width)
  const y = clamp(at.y, top, bottom - panel.height)
  const round = (rect: Rect): Rect => ({
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  })
  const onLeft = x + panel.width / 2 > area.x + area.width / 2
  if (!sheet) return { panel: round({ x, y, ...panel }), sheet: null, sheetSide: onLeft ? 'left' : 'right' }
  // The sheet takes the emptier side, and the panel makes room for it.
  const width = Math.min(sheet.width, Math.max(0, right - left - panel.width - gap)),
    height = Math.min(sheet.height, bottom - top)
  x = onLeft ? Math.max(x, left + width + gap) : Math.min(x, right - width - gap - panel.width)
  // Feet level when the panel stands low, heads level when it hangs from the top.
  const low = !menuBarItem && y - area.y > 60
  return {
    panel: round({ x, y, ...panel }),
    sheet: round({
      x: onLeft ? x - gap - width : x + panel.width + gap,
      y: clamp(low ? y + panel.height - height : y, top, bottom - height),
      width,
      height
    }),
    sheetSide: onLeft ? 'left' : 'right'
  }
}

/** Of the to-dos in the panel, with the soft edge below them. */
export const TASKS_MAX = 222
const LIST_GAP = 16
/**
 * Which list of the panel scrolls: none, the to-dos when there are many, or all of them together
 * where the screen is too low for that. Heights are those of what is in the lists, 0 for no list.
 * `unfolded`: what is done was asked for, so the to-dos take the room there is instead of scrolling early.
 */
export function listsThatScroll(heights: {
  above: number
  events: number
  tasks: number
  below: number
  most: number
  unfolded: boolean
}): 'none' | 'tasks' | 'all' {
  const { above, events, tasks, below, most, unfolded } = heights,
    tasksMax = unfolded ? Infinity : TASKS_MAX,
    list = (height: number) => (height ? LIST_GAP + height : 0)
  if (above + list(events) + list(Math.min(tasks, tasksMax)) + below > most) return 'all'
  return tasks > tasksMax ? 'tasks' : 'none'
}

/** A panel let go close to one of its own places goes back to it. */
export function settle(
  at: Point,
  input: Omit<PlaceInput, 'sheet' | 'moved' | 'opener'>
): { moved: Point | null; opener: 'icon' | 'text' | null } {
  for (const opener of input.menuBarItem ? (['icon'] as const) : (['icon', 'text'] as const)) {
    const own = ownPlace({ ...input, opener })
    if (Math.abs(own.x - at.x) < SNAP && Math.abs(own.y - at.y) < SNAP) return { moved: null, opener }
  }
  return { moved: { x: Math.round(at.x), y: Math.round(at.y) }, opener: null }
}

/** `panel-window.v1.json`. */
export interface PanelSettings {
  moved: Point | null
  week: Size
  look: Look
}
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
export function readPanelSettings(saved: unknown): PanelSettings {
  if (!saved || typeof saved !== 'object') throw new TypeError('Panel settings are not an object.')
  const { x, y, weekWidth, weekHeight, look } = saved as Record<string, unknown>
  return {
    moved: finite(x) && finite(y) ? { x, y } : null,
    week: clampWeek({
      width: finite(weekWidth) ? weekWidth : WEEK_SIZE.width,
      height: finite(weekHeight) ? weekHeight : WEEK_SIZE.height
    }),
    look: isLook(look) ? look : 'system'
  }
}
/** First start after the redesign: only a week size the user had changed comes along. */
export function fromStripSettings(saved: unknown): PanelSettings {
  const { calendarWidth: width, calendarHeight: height } = (saved ?? {}) as Record<string, unknown>
  const changed = finite(width) && finite(height) && !(width === 760 && height === 620)
  return { moved: null, look: 'system', week: changed ? clampWeek({ width, height }) : { ...WEEK_SIZE } }
}
export const writePanelSettings = ({ moved, week, look }: PanelSettings): string =>
  JSON.stringify({ ...(moved ?? {}), weekWidth: week.width, weekHeight: week.height, look })
