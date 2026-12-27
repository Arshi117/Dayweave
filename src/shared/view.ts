import type { IconState } from './now'
import type { Opener, Screen, Sheet } from './screen'

// What the page tells the app around it, and hears from it (ADR 0007, ADR 0008 A-16).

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
/** App → page: what the user did outside the page. */
export type Press = 'icon' | 'icon-twice' | 'toggle' | 'toggle-week' | 'open' | 'close' | 'close-sheet'
/** App → page: what the page needs to know about its windows. */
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

export const isLook = (value: unknown): value is Look => value === 'system' || value === 'light' || value === 'dark'

/** The look button: the other look, and back to following the system when that is the same (P-05). */
export const otherLook = (dark: boolean, systemDark: boolean): Look =>
  !dark === systemDark ? 'system' : dark ? 'light' : 'dark'
