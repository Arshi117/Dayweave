export const FOCUS_WIDTH = 300
export const FOCUS_COMPACT_HEIGHT = 44
export const FOCUS_CALENDAR_WIDTH = 1068
export const FOCUS_GAP = 8
export const FOCUS_PADDING = 12
export interface FocusDimensions {
  stripWidth: number
  calendarWidth: number
  calendarHeight: number
}
export type ResizeTarget = 'strip' | 'calendar'
export type ResizeEdge = 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export const RESIZE_EDGES: readonly ResizeEdge[] = [
  'left',
  'right',
  'top',
  'bottom',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right'
]
export const DEFAULT_FOCUS_DIMENSIONS: FocusDimensions = {
  stripWidth: FOCUS_WIDTH,
  calendarWidth: FOCUS_CALENDAR_WIDTH - FOCUS_WIDTH - FOCUS_GAP,
  calendarHeight: 620
}
export interface FocusPlacement {
  above: boolean
  left: boolean
  availableHeight: number
  availableWidth?: number
  dimensions?: FocusDimensions
  docked?: boolean
  menuBar?: boolean
  manualDrag?: boolean
}
// A press on the card that travels less than this many pixels is a click
// (flip the card); anything longer moves the window (DW-013 D1).
export const STRIP_CLICK_SLOP = 4
export function isStripClick(dx: number, dy: number) {
  return Number.isFinite(dx) && Number.isFinite(dy) && Math.hypot(dx, dy) < STRIP_CLICK_SLOP
}
export interface FocusAnchor {
  x: number
  y: number
}
interface Area {
  x: number
  y: number
  width: number
  height: number
}
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
// Electron's workArea excludes the taskbar. Dock against display bounds so the
// compact strip can occupy the bottom taskbar region instead of stopping above it.
export function bottomDockAnchor(
  bounds: Area,
  workArea: Area,
  compactWidth = FOCUS_WIDTH,
  requestedX?: number
): FocusAnchor {
  const reserved = bounds.y + bounds.height - (workArea.y + workArea.height)
  const bottom = reserved > 0 && reserved <= 120 ? bounds.y + bounds.height : workArea.y + workArea.height
  const inset =
    reserved >= FOCUS_COMPACT_HEIGHT && reserved <= 120 ? Math.floor((reserved - FOCUS_COMPACT_HEIGHT) / 2) : 0
  const x = typeof requestedX === 'number' && Number.isFinite(requestedX) ? requestedX : workArea.x + 8
  return {
    x: clamp(x, bounds.x, bounds.x + bounds.width - Math.min(compactWidth, bounds.width)),
    y: bottom - FOCUS_COMPACT_HEIGHT - inset
  }
}
export function isBottomDockCandidate(anchor: FocusAnchor, workArea: Area) {
  const bottom = workArea.y + workArea.height
  return anchor.y + FOCUS_COMPACT_HEIGHT >= bottom - 64 && anchor.y <= bottom + 120
}
export function bottomDockLayout(
  requestedHeight: number,
  bounds: Area,
  workArea: Area,
  requestedWidth = FOCUS_WIDTH,
  compactWidth = FOCUS_WIDTH,
  requestedX?: number
) {
  const anchor = bottomDockAnchor(bounds, workArea, compactWidth, requestedX)
  return focusWindowLayout(
    anchor,
    Math.min(requestedHeight, anchor.y - bounds.y + FOCUS_COMPACT_HEIGHT),
    bounds,
    requestedWidth,
    compactWidth,
    undefined,
    true
  )
}
export function menuBarWindowLayout(
  tray: Area,
  requestedHeight: number,
  workArea: Area,
  requestedWidth = FOCUS_WIDTH,
  compactWidth = FOCUS_WIDTH
) {
  const bottom = workArea.y + workArea.height
  const anchor = {
    x: tray.x + tray.width - compactWidth,
    y: clamp(tray.y + tray.height + 6, workArea.y, bottom - Math.min(FOCUS_COMPACT_HEIGHT, workArea.height))
  }
  return focusWindowLayout(
    anchor,
    Math.min(requestedHeight, bottom - anchor.y),
    workArea,
    requestedWidth,
    compactWidth,
    true,
    false
  )
}
export function focusDimensions(value: Partial<FocusDimensions> = {}): FocusDimensions {
  const size = (key: keyof FocusDimensions, low: number, high: number) => {
    const saved = value[key]
    return typeof saved === 'number' && Number.isFinite(saved)
      ? Math.round(clamp(saved, low, high))
      : DEFAULT_FOCUS_DIMENSIONS[key]
  }
  return {
    stripWidth: size('stripWidth', 180, 600),
    calendarWidth: size('calendarWidth', 400, 1400),
    calendarHeight: size('calendarHeight', 420, 1000)
  }
}

// Anchor the small task strip while its details open above or below it.
export function focusWindowLayout(
  anchor: FocusAnchor,
  requestedHeight: number,
  area: Area,
  requestedWidth = FOCUS_WIDTH,
  compactWidth = FOCUS_WIDTH,
  preferredLeft?: boolean,
  preferredAbove?: boolean
) {
  compactWidth = Math.min(compactWidth, area.width)
  const width = Math.min(Math.max(compactWidth, requestedWidth), area.width)
  const height = clamp(Math.ceil(requestedHeight), Math.min(FOCUS_COMPACT_HEIGHT, area.height), area.height)
  const compactX = clamp(anchor.x, area.x, area.x + area.width - compactWidth)
  const left = width > compactWidth && (preferredLeft ?? compactX + width > area.x + area.width)
  const x = clamp(left ? compactX - (width - compactWidth) : compactX, area.x, area.x + area.width - width)
  const compactY = clamp(anchor.y, area.y, area.y + area.height - Math.min(FOCUS_COMPACT_HEIGHT, height))
  const above =
    preferredAbove ?? (compactY + height > area.y + area.height && compactY - (height - FOCUS_COMPACT_HEIGHT) >= area.y)
  const y = above ? compactY - (height - FOCUS_COMPACT_HEIGHT) : clamp(compactY, area.y, area.y + area.height - height)
  return {
    bounds: { x: Math.round(x), y: Math.round(y), width, height },
    above,
    left,
    anchor: {
      x: Math.round(left ? x + width - compactWidth : x),
      y: Math.round(above ? y + height - FOCUS_COMPACT_HEIGHT : y)
    }
  }
}
