import type { IconState } from './now'
import type { Opener, Screen, Sheet } from './screen'

// What the panel's page tells the main process, and the checks on it (ADR 0007).

/** Windows the page may open, by name. Nothing else opens (invariant 6). */
export const CHILD_WINDOWS = ['sheet', 'text'] as const
export type ChildWindow = (typeof CHILD_WINDOWS)[number]
export const isChildWindow = (name: string, url: string): name is ChildWindow =>
  (CHILD_WINDOWS as readonly string[]).includes(name) && url === 'about:blank'

/** The outcome of the screen value: which windows are there, and how large their content is. */
export interface View {
  open: boolean
  opener: Opener
  sheet: Sheet['kind'] | null
  panelHeight: number
  /** For a sheet that is as large as its content; the week has its own size. */
  sheetSize: { width: number; height: number }
}
export const viewOf = (screen: Screen, panelHeight: number, sheetSize: View['sheetSize']): View =>
  screen.kind === 'closed'
    ? { open: false, opener: 'icon', sheet: null, panelHeight, sheetSize }
    : { open: true, opener: screen.opener, sheet: screen.sheet?.kind ?? null, panelHeight, sheetSize }

export interface Status extends IconState {
  tip: string
  /** The one line beside the icon in the Mac menu bar; empty without 显示文字. */
  line: string
  /** Whether the page has something to show in the taskbar. */
  text: boolean
}
export type Look = 'system' | 'light' | 'dark'
/** Main → page: what the user did outside the page. */
export type Press = 'icon' | 'icon-twice' | 'toggle' | 'toggle-week' | 'open' | 'close' | 'close-sheet'
/** Main → page: what the page needs to know about its windows. */
export interface Surroundings {
  /** The tallest the panel can be here. */
  panelMax: number
  sheetMax: { width: number; height: number }
  sheetSide: 'left' | 'right'
  glass: boolean
  /** The taskbar is dark, so the text on it is light. */
  taskbarDark: boolean
  platform: 'win32' | 'darwin' | 'other'
}

const size = (value: unknown, most: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= most
export function readView(value: unknown): View | null {
  if (!value || typeof value !== 'object') return null
  const view = value as View
  if (
    typeof view.open !== 'boolean' ||
    (view.opener !== 'icon' && view.opener !== 'text') ||
    ![null, 'week', 'sources', 'hint'].includes(view.sheet) ||
    !size(view.panelHeight, 10_000) ||
    !view.sheetSize ||
    !size(view.sheetSize.width, 10_000) ||
    !size(view.sheetSize.height, 10_000)
  )
    return null
  return {
    open: view.open,
    opener: view.opener,
    sheet: view.sheet,
    panelHeight: view.panelHeight,
    sheetSize: { width: view.sheetSize.width, height: view.sheetSize.height }
  }
}
export function readStatus(value: unknown): Status | null {
  if (!value || typeof value !== 'object') return null
  const { progress, planned, problem, tip, line, text } = value as Status
  if (
    (progress !== null && !size(progress, 100)) ||
    typeof planned !== 'boolean' ||
    typeof problem !== 'boolean' ||
    typeof text !== 'boolean' ||
    typeof tip !== 'string' ||
    tip.length > 4000 ||
    typeof line !== 'string' ||
    line.length > 1000
  )
    return null
  // Windows shows at most 127 characters of a tip.
  return { progress, planned, problem, text, tip: tip.slice(0, 120), line: line.replace(/\s+/g, ' ').trim() }
}
export const isLook = (value: unknown): value is Look => value === 'system' || value === 'light' || value === 'dark'

/** The look button: the other look, and back to following the system when that is the same (P-05). */
export const otherLook = (dark: boolean, systemDark: boolean): Look =>
  !dark === systemDark ? 'system' : dark ? 'light' : 'dark'
