import { nativeTheme, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'
import { release } from 'node:os'

// Real glass behind a window (ADR 0007 A-13): acrylic on Windows 11 22H2 and later, vibrancy
// on a Mac. Everything else gets the solid version from the page's own style sheet.
const windowsBuild = process.platform === 'win32' ? Number(release().split('.')[2]) : 0

export const glassWorks = () =>
  (process.platform === 'darwin' || windowsBuild >= 22621) &&
  !nativeTheme.prefersReducedTransparency &&
  !nativeTheme.inForcedColorsMode &&
  !nativeTheme.shouldUseHighContrastColors

const solid = () => (nativeTheme.shouldUseDarkColors ? '#1d202a' : '#f3f5f9')

export function glassOptions(glass: boolean): BrowserWindowConstructorOptions {
  if (!glass) return { backgroundColor: solid() }
  return process.platform === 'darwin'
    ? { vibrancy: 'popover', visualEffectState: 'active', backgroundColor: '#00000000' }
    : { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' }
}
/** Transparency was switched on or off while the app runs. */
export function setGlass(window: BrowserWindow, glass: boolean) {
  if (process.platform === 'darwin') window.setVibrancy(glass ? 'popover' : null)
  else if (windowsBuild >= 22621) window.setBackgroundMaterial(glass ? 'acrylic' : 'none')
  window.setBackgroundColor(glass ? '#00000000' : solid())
}

const WM_NCACTIVATE = 0x86,
  DWMWA_BORDER_COLOR = 34,
  DWMWA_COLOR_NONE = 0xfffffffe
type Native = {
  send: (handle: bigint, message: number, on: number, value: number) => unknown
  attribute: (handle: bigint, name: number, value: Buffer, size: number) => number
}
let native: Native | null = null
function load(): Native {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the native module loads only where it is used
  const koffi = require('koffi') as typeof import('koffi')
  return {
    send: koffi
      .load('user32.dll')
      .func('intptr_t __stdcall SendMessageW(uintptr_t, uint32_t, uintptr_t, intptr_t)') as unknown as Native['send'],
    attribute: koffi
      .load('dwmapi.dll')
      .func(
        'int32_t __stdcall DwmSetWindowAttribute(uintptr_t, uint32_t, void *, uint32_t)'
      ) as unknown as Native['attribute']
  }
}
/**
 * Windows turns acrylic grey when the window loses the focus, unless it is told it did not.
 * It also draws a dark line around the window; the page draws the light one of the design.
 */
export function keepGlass(window: BrowserWindow) {
  if (windowsBuild < 22621) return
  native ??= load()
  const { send, attribute } = native,
    handle = () => window.getNativeWindowHandle().readBigUInt64LE()
  const none = Buffer.alloc(4)
  none.writeUInt32LE(DWMWA_COLOR_NONE)
  const keep = () => {
    if (window.isDestroyed() || !window.isVisible()) return
    if (glassWorks()) send(handle(), WM_NCACTIVATE, 1, 0)
    attribute(handle(), DWMWA_BORDER_COLOR, none, none.length)
  }
  // Once now, and once after Windows has finished the change. A new size brings the line back.
  const twice = () => {
    keep()
    setTimeout(keep, 30)
  }
  window.on('blur', twice)
  window.on('show', twice)
  window.on('resize', twice)
}
