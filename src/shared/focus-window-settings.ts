import { focusDimensions, type FocusAnchor, type FocusDimensions } from './focus-window-layout'

/** The persisted shape of `focus-window.json`. Keep keys stable (AGENTS.md). */
export interface FocusWindowSettings {
  /** Absent on first use or when the saved point is damaged. */
  position?: FocusAnchor
  docked: boolean
  alwaysOnTop: boolean
  menuBar: boolean
  dimensions: FocusDimensions
}

/**
 * Reads saved settings for one platform. Docking exists only on Windows; menu-bar
 * mode and the always-on-top choice only on macOS. Throws on a non-object so the
 * caller can report a damaged file.
 */
export function readFocusWindowSettings(saved: unknown, platform: string): FocusWindowSettings {
  if (!saved || typeof saved !== 'object') throw new TypeError('Window settings are not an object.')
  const value = saved as Record<string, unknown>
  const x = value.x,
    y = value.y
  return {
    position:
      typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined,
    docked: platform === 'win32' && value.docked !== false,
    alwaysOnTop: platform !== 'darwin' || value.alwaysOnTop !== false,
    menuBar: platform === 'darwin' && value.menuBar !== false,
    dimensions: focusDimensions(value as Partial<FocusDimensions>)
  }
}

export const defaultFocusWindowSettings = (platform: string): FocusWindowSettings =>
  readFocusWindowSettings({}, platform)

export function serializeFocusWindowSettings(
  anchor: FocusAnchor,
  settings: Omit<FocusWindowSettings, 'position'>
): string {
  const { x, y } = anchor
  return JSON.stringify({
    x,
    y,
    docked: settings.docked,
    alwaysOnTop: settings.alwaysOnTop,
    menuBar: settings.menuBar,
    ...settings.dimensions
  })
}
