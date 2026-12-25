import { screen, utilityProcess, type BrowserWindow, type UtilityProcess } from 'electron'
import { join } from 'node:path'
import { placeText, readParts, type TaskbarPart } from '../shared/taskbar-text'
import { log } from './logger'

const LOOK_MS = 50
/** An answer older than this counts as none. */
const STALE_MS = 3000
const RESTART_MS = 5000
const RESTARTS = 5

interface Shell {
  /** The class of the top window at a point of the screen. */
  classAt(x: number, y: number): string
  /** Whether the window in front covers all of this, in real pixels. */
  coveredByFront(area: { x: number; y: number; width: number; height: number }): boolean
}
/** Asks where windows are and of which class. Titles are never read. */
function openShell(): Shell {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- the native module loads only when the text is shown
  const koffi = require('koffi') as typeof import('koffi')
  const user32 = koffi.load('user32.dll')
  const point = koffi.struct({ x: 'long', y: 'long' }),
    rect = koffi.struct({ left: 'long', top: 'long', right: 'long', bottom: 'long' })
  const fromPoint = user32.func('__stdcall', 'WindowFromPoint', 'uintptr_t', [point]),
    ancestor = user32.func('uintptr_t __stdcall GetAncestor(uintptr_t, uint32_t)'),
    className = user32.func('int __stdcall GetClassNameW(uintptr_t, _Out_ char16_t *, int)'),
    front = user32.func('uintptr_t __stdcall GetForegroundWindow()'),
    bounds = user32.func('__stdcall', 'GetWindowRect', 'int', ['uintptr_t', koffi.out(koffi.pointer(rect))])
  const classOf = (window: unknown) => {
    const text = Buffer.alloc(512)
    className(window, text, 256)
    return text.toString('utf16le').split('\0')[0]
  }
  return {
    classAt(x, y) {
      const window = fromPoint({ x: Math.round(x), y: Math.round(y) })
      return window ? classOf(ancestor(window, 2)) : ''
    },
    coveredByFront(area) {
      const window = front(),
        box = { left: 0, top: 0, right: 0, bottom: 0 }
      if (!window || /^(WorkerW|Progman|Shell_TrayWnd)$/.test(classOf(window)) || !bounds(window, box)) return false
      return (
        box.left <= area.x &&
        box.top <= area.y &&
        box.right >= area.x + area.width - 2 &&
        box.bottom >= area.y + area.height - 2
      )
    }
  }
}

/**
 * Keeps the text window in the free part of the Windows taskbar (ADR 0007 A-14): out of the
 * way of icons, above the taskbar, gone in full screen. Runs only while the text is on.
 */
export class TaskbarText {
  private reader: UtilityProcess | null = null
  private timer: NodeJS.Timeout | null = null
  private again: NodeJS.Timeout | null = null
  private restarts = 0
  private parts: TaskbarPart[] | null = null
  private readAt = 0
  private shell: Shell | null = null
  private place = ''
  private on = false
  constructor(private readonly window: () => BrowserWindow | null) {}

  set(on: boolean) {
    if (process.platform !== 'win32' || on === this.on) return
    this.on = on
    if (!on) return this.stop()
    this.restarts = 0
    this.startReader()
    this.timer = setInterval(() => this.look(), LOOK_MS)
  }
  stop() {
    this.on = false
    if (this.timer) clearInterval(this.timer)
    if (this.again) clearTimeout(this.again)
    this.timer = this.again = null
    const { reader } = this
    this.reader = null
    reader?.kill()
    this.parts = null
    this.hide()
  }
  private startReader() {
    const reader = utilityProcess.fork(join(__dirname, 'taskbar-reader.js'), [], {
      serviceName: 'Dayweave taskbar reader',
      stdio: 'ignore'
    })
    this.reader = reader
    reader.on('message', value => {
      this.parts = readParts(value)
      this.readAt = Date.now()
      if (this.parts) this.restarts = 0
    })
    reader.on('exit', code => {
      if (this.reader !== reader) return
      this.reader = null
      this.parts = null
      log.warn('taskbar-reader.gone', { exitCode: code })
      if (this.on && this.restarts++ < RESTARTS) this.again = setTimeout(() => this.startReader(), RESTART_MS)
    })
  }
  private hide() {
    this.place = ''
    const window = this.window()
    if (window?.isVisible()) window.hide()
  }
  private look() {
    const window = this.window()
    if (!window) return
    try {
      this.shell ??= openShell()
      const { bounds, scaleFactor } = screen.getPrimaryDisplay(),
        area = {
          x: 0,
          y: 0,
          width: Math.round(bounds.width * scaleFactor),
          height: Math.round(bounds.height * scaleFactor)
        }
      const parts = Date.now() - this.readAt < STALE_MS ? this.parts : null,
        box = this.shell.coveredByFront(area) ? null : placeText(parts, area, scaleFactor)
      if (!box) return this.hide()
      const place = JSON.stringify([box, scaleFactor])
      if (place !== this.place) {
        this.place = place
        window.setBounds(screen.screenToDipRect(null, box))
      }
      if (!window.isVisible()) window.showInactive()
      // A press on the taskbar brings it forward, over the text.
      const middle = box.y + box.height / 2
      if ([0.2, 0.5, 0.8].some(part => this.shell!.classAt(box.x + box.width * part, middle) === 'Shell_TrayWnd'))
        window.moveTop()
    } catch (error) {
      log.warn('taskbar-text.failed', { error })
      this.stop()
    }
  }
}
