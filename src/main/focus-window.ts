import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import { Sources } from './sources'
import { registerIpcRoutes, type FocusWindowControls } from './ipc-routes'
import { loadWindowSettings, saveWindowSettings } from './window-settings'
import { createTaskbarProbe } from './taskbar-visibility'
import { createPointerReader, type PointerSample } from './pointer-state'
import { shouldRecoverDock } from '../shared/dock-visibility'
import { IpcEvent } from '../shared/ipc'
import { log } from './logger'
import type { FocusMenuStatus } from '../shared/focus-menu'
import {
  FOCUS_WIDTH,
  FOCUS_COMPACT_HEIGHT,
  FOCUS_GAP,
  FOCUS_PADDING,
  DEFAULT_FOCUS_DIMENSIONS,
  STRIP_CLICK_SLOP,
  focusDimensions,
  focusWindowLayout,
  bottomDockLayout,
  menuBarWindowLayout,
  isBottomDockCandidate,
  type FocusAnchor,
  type FocusDimensions,
  type ResizeTarget,
  type ResizeEdge
} from '../shared/focus-window-layout'

interface DimensionGesture {
  target: ResizeTarget
  edge: ResizeEdge
  x: number
  y: number
  dimensions: FocusDimensions
  anchor: FocusAnchor
  left: boolean
  above: boolean
}

export class FocusWindow implements FocusWindowControls {
  private window: BrowserWindow | null = null
  private readonly sources: Sources
  private positionTimer: NodeJS.Timeout | null = null
  private anchor: FocusAnchor = { x: 0, y: 0 }
  private contentHeight = FOCUS_COMPACT_HEIGHT
  private dimensions: FocusDimensions = { ...DEFAULT_FOCUS_DIMENSIONS }
  private expanded = false
  private calendarOpen = false
  private dimensionGesture: DimensionGesture | null = null
  private above = false
  private left = false
  private applyingBounds = false
  private appliedPosition: FocusAnchor | null = null
  private docked = process.platform === 'win32'
  private alwaysOnTop = true
  private menuBar = process.platform === 'darwin'
  private dragEndedAt = 0
  private stripDrag: { source: 'tray' | 'strip'; origin: FocusAnchor; anchor: FocusAnchor; active: boolean } | null =
    null
  private pointerTimer: NodeJS.Timeout | null = null
  private readPointer: (() => PointerSample) | null = null
  private menuBarBounds: (() => Electron.Rectangle | undefined) | null = null
  private menuStatus: FocusMenuStatus = { title: 'Dayweave', timer: '' }
  private statusListener: ((status: FocusMenuStatus) => void) | null = null
  private nativeMoving = false
  private dockDrag: { cursor: FocusAnchor; anchor: FocusAnchor } | null = null
  private dockVisibilityTimer: NodeJS.Timeout | null = null
  private readonly settingsFile: string
  constructor(
    private directory: string,
    private preload: string
  ) {
    this.settingsFile = join(directory, 'focus-window.json')
    this.sources = new Sources(directory, (channel, state) => this.window?.webContents.send(channel, state))
    registerIpcRoutes(this, this.sources)
  }
  async create() {
    const area = screen.getPrimaryDisplay().workArea
    const settings = loadWindowSettings(this.settingsFile)
    const { x, y } = settings.position ?? {
      x: process.platform === 'win32' ? area.x + 8 : area.x + area.width - FOCUS_WIDTH - 24,
      y: area.y + 88
    }
    this.docked = settings.docked
    this.alwaysOnTop = settings.alwaysOnTop
    this.menuBar = settings.menuBar
    this.dimensions = settings.dimensions
    this.anchor = { x, y }
    const window = new BrowserWindow({
      x,
      y,
      width: this.dimensions.stripWidth,
      height: FOCUS_COMPACT_HEIGHT,
      title: (process.env.DAYWEAVE_DEV === '1' ? 'Dayweave 开发版' : 'Dayweave') + ' · 当前安排',
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      alwaysOnTop: this.alwaysOnTop,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      autoHideMenuBar: true,
      webPreferences: {
        preload: this.preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })
    this.window = window
    if (process.platform === 'darwin') {
      window.setAlwaysOnTop(this.alwaysOnTop, 'floating')
      window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    }
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    window.webContents.on('will-navigate', event => event.preventDefault())
    window.on('page-title-updated', event => event.preventDefault())
    window.on('will-move', (event, proposedBounds) => {
      if (this.menuBar) {
        event.preventDefault()
        return
      }
      this.nativeMoving = true
      if (process.platform === 'win32' && (this.docked || this.dockDrag)) {
        event.preventDefault()
        const cursor = screen.getCursorScreenPoint()
        // Repositioning a docked window changes Windows' next proposed bounds.
        // Keep the original cursor/strip relationship for the whole gesture,
        // so small moves accumulate instead of being reset by the taskbar lock.
        this.dockDrag ??= {
          cursor,
          anchor: {
            x: proposedBounds.x + (this.left ? proposedBounds.width - this.dimensions.stripWidth : 0),
            y: proposedBounds.y + (this.above ? proposedBounds.height - FOCUS_COMPACT_HEIGHT : 0)
          }
        }
        this.updateDockDrag(cursor)
        if (this.positionTimer) clearTimeout(this.positionTimer)
        this.positionTimer = setTimeout(() => this.finishNativeMove(), 300)
        return
      }
      this.docked = false
    })
    window.on('move', () => {
      if (this.applyingBounds) return
      const bounds = window.getContentBounds()
      if (this.appliedPosition && bounds.x === this.appliedPosition.x && bounds.y === this.appliedPosition.y) return
      this.anchor = {
        x: bounds.x + (this.left ? bounds.width - this.dimensions.stripWidth : 0),
        y: bounds.y + (this.above ? bounds.height - FOCUS_COMPACT_HEIGHT : 0)
      }
      if (this.positionTimer) clearTimeout(this.positionTimer)
      this.positionTimer = setTimeout(() => {
        if (this.nativeMoving) this.finishNativeMove()
        else this.savePosition()
      }, 300)
    })
    // On macOS `moved` aliases every `move`, rather than ending the drag.
    // Let the quiet-period timer finish it so snapping does not fight each move.
    window.on('moved', () => {
      if (!this.applyingBounds && process.platform !== 'darwin' && this.nativeMoving) this.finishNativeMove()
    })
    window.on('close', event => {
      event.preventDefault()
      window.hide()
    })
    window.on('blur', () => this.finishDimensionResize())
    window.webContents.on('render-process-gone', (_event, details) => {
      log.error('focus-window.renderer-gone', { reason: details?.reason, exitCode: details?.exitCode })
      if (!window.isDestroyed()) window.reload()
    })
    // Renderer warnings and errors are otherwise invisible in packaged builds.
    window.webContents.on('console-message', event => {
      if (event.level === 'warning' || event.level === 'error')
        log.warn('renderer.console', {
          consoleLevel: event.level,
          message: event.message,
          source: event.sourceId,
          line: event.lineNumber
        })
    })
    // The card moves by manual drag on both systems so a short press can flip it.
    // Without a pointer reader the renderer falls back to a native drag region.
    try {
      this.readPointer = createPointerReader()
    } catch (error) {
      log.warn('pointer-monitor.unavailable', { error })
    }
    if (process.env.ELECTRON_RENDERER_URL) {
      const url = new URL(process.env.ELECTRON_RENDERER_URL)
      url.searchParams.set('surface', 'focus')
      await window.loadURL(url.href)
    } else await window.loadFile(join(__dirname, '../renderer/index.html'), { query: { surface: 'focus' } })
    this.keepVisible()
    await this.sources.load()
    if (!this.menuBar) this.show()
    if (this.readPointer) this.pointerTimer = setInterval(() => this.pollPointer(), 32)
    if (process.platform === 'win32') {
      try {
        const probe = createTaskbarProbe(window)
        if (probe)
          this.dockVisibilityTimer = setInterval(() => {
            if (
              window.isDestroyed() ||
              !this.docked ||
              !window.isVisible() ||
              window.isMinimized() ||
              this.nativeMoving ||
              this.dimensionGesture ||
              window.getOpacity() === 0
            )
              return
            try {
              if (
                shouldRecoverDock({
                  docked: this.docked,
                  visible: true,
                  minimized: false,
                  moving: false,
                  samples: probe()
                })
              ) {
                window.setAlwaysOnTop(true, 'pop-up-menu')
                window.moveTop() // Z-order only: preserve the user's foreground app.
              }
            } catch {
              /* A destroyed or changing foreign HWND is transient. */
            }
          }, 500)
      } catch (error) {
        log.warn('taskbar-monitor.unavailable', { error })
      }
    }
  }
  private savePosition() {
    if (!this.window || this.window.isDestroyed()) return
    saveWindowSettings(this.settingsFile, this.anchor, {
      docked: this.docked,
      alwaysOnTop: this.alwaysOnTop,
      menuBar: this.menuBar,
      dimensions: this.dimensions
    })
  }
  private finishNativeMove() {
    if (!this.window || this.window.isDestroyed()) return
    if (this.dockDrag && this.readPointer?.().down) return
    this.nativeMoving = false
    this.dockDrag = null
    if (this.positionTimer) {
      clearTimeout(this.positionTimer)
      this.positionTimer = null
    }
    const display = screen.getDisplayMatching({
      ...this.anchor,
      width: this.dimensions.stripWidth,
      height: FOCUS_COMPACT_HEIGHT
    })
    this.docked = process.platform === 'win32' && isBottomDockCandidate(this.anchor, display.workArea)
    this.keepVisible()
    this.savePosition()
  }
  private updateDockDrag(cursor: FocusAnchor) {
    if (!this.dockDrag) return
    this.anchor = {
      x: this.dockDrag.anchor.x + cursor.x - this.dockDrag.cursor.x,
      y: this.dockDrag.anchor.y + cursor.y - this.dockDrag.cursor.y
    }
    const display = screen.getDisplayMatching({
      ...this.anchor,
      width: this.dimensions.stripWidth,
      height: FOCUS_COMPACT_HEIGHT
    })
    this.docked = isBottomDockCandidate(this.anchor, display.workArea)
    this.keepVisible()
  }
  dockToBottom() {
    if (process.platform !== 'win32') return
    this.docked = true
    this.keepVisible()
    this.savePosition()
    this.window?.showInactive()
    this.statusListener?.(this.menuStatus)
  }
  isMenuBarMode() {
    return this.menuBar
  }
  beginStripDrag(source: 'tray' | 'strip', point = screen.getCursorScreenPoint()) {
    if ((process.platform !== 'darwin' && process.platform !== 'win32') || !this.readPointer || !this.window) return
    if (source === 'tray' && process.platform !== 'darwin') return
    const bounds = this.window.getContentBounds()
    const anchor =
      source === 'tray'
        ? { x: point.x - this.dimensions.stripWidth / 2, y: point.y - 16 }
        : { x: bounds.x + (this.left ? bounds.width - this.dimensions.stripWidth : 0), y: bounds.y }
    this.stripDrag = { source, origin: point, anchor, active: false }
  }
  private pollPointer() {
    if (!this.readPointer || !this.window || this.window.isDestroyed()) return
    const { point, down } = this.readPointer()
    if (process.platform === 'win32' && this.dockDrag) {
      if (down) this.updateDockDrag(point)
      else this.finishNativeMove()
      return
    }
    const drag = this.stripDrag
    if (drag) {
      const dx = point.x - drag.origin.x,
        dy = point.y - drag.origin.y
      if (down && !drag.active && Math.hypot(dx, dy) >= STRIP_CLICK_SLOP) {
        drag.active = true
        if (process.platform === 'darwin') this.menuBar = false
        this.docked = false
        this.expanded = false
        this.calendarOpen = false
        this.contentHeight = FOCUS_COMPACT_HEIGHT
        this.window.webContents.send(IpcEvent.collapse)
        this.window.showInactive()
        this.statusListener?.(this.menuStatus)
      }
      if (drag.active) {
        this.anchor = { x: drag.anchor.x + dx, y: drag.anchor.y + dy }
        // Windows: the taskbar dock engages while the card is held near the bottom edge.
        if (process.platform === 'win32')
          this.docked = isBottomDockCandidate(
            this.anchor,
            screen.getDisplayMatching({
              ...this.anchor,
              width: this.dimensions.stripWidth,
              height: FOCUS_COMPACT_HEIGHT
            }).workArea
          )
        this.keepVisible()
      }
      if (!down) {
        this.stripDrag = null
        if (drag.active) {
          this.dragEndedAt = Date.now()
          const display = screen.getDisplayMatching({ ...point, width: 1, height: 1 })
          if (process.platform === 'darwin' && point.y <= display.workArea.y + 12) this.useMenuBar()
          else this.savePosition()
        }
      }
      return
    }
  }
  useFloatingStrip() {
    if (process.platform !== 'darwin') return
    this.finishDimensionResize()
    this.menuBar = false
    this.docked = false
    this.expanded = false
    this.calendarOpen = false
    this.contentHeight = FOCUS_COMPACT_HEIGHT
    this.keepVisible()
    this.window?.webContents.send(IpcEvent.collapse)
    this.savePosition()
    this.window?.showInactive()
    this.statusListener?.(this.menuStatus)
  }
  useMenuBar() {
    if (process.platform !== 'darwin') return
    this.finishDimensionResize()
    this.menuBar = true
    this.keepVisible()
    this.window?.webContents.send(IpcEvent.collapse)
    this.savePosition()
    this.window?.hide()
    this.statusListener?.(this.menuStatus)
  }
  toggleFromMenuBar() {
    if (this.stripDrag?.active || Date.now() - this.dragEndedAt < 200) return
    this.toggle()
  }
  setMenuBarAnchor(provider: () => Electron.Rectangle | undefined) {
    this.menuBarBounds = provider
    if (this.menuBar) this.keepVisible()
  }
  onMenuStatus(listener: (status: FocusMenuStatus) => void) {
    this.statusListener = listener
    listener(this.menuStatus)
  }
  isAlwaysOnTop() {
    return this.alwaysOnTop
  }
  setAlwaysOnTop(value: boolean) {
    if (process.platform !== 'darwin') return
    this.alwaysOnTop = value
    this.window?.setAlwaysOnTop(value, 'floating')
    this.savePosition()
  }
  browserWindow() {
    return this.window
  }
  hide() {
    this.window?.hide()
  }
  setMenuStatus(status: FocusMenuStatus) {
    if (process.platform !== 'darwin') return
    this.menuStatus = status
    this.statusListener?.(status)
  }
  contentResized(height: number, calendar: boolean, expanded: boolean) {
    if (!this.window) return
    this.contentHeight = Math.max(FOCUS_COMPACT_HEIGHT, Math.min(1000, Math.ceil(height)))
    this.calendarOpen = calendar
    this.expanded = expanded || this.calendarOpen
    this.keepVisible()
  }
  startResize(target: ResizeTarget, edge: ResizeEdge) {
    if (this.resizeAllowed(target, edge)) this.dimensionGesture = this.dimensionStart(target, edge)
  }
  moveResize() {
    if (!this.dimensionGesture) return
    const point = screen.getCursorScreenPoint()
    this.applyDimensions(this.dimensionGesture, point.x - this.dimensionGesture.x, point.y - this.dimensionGesture.y)
  }
  endResize() {
    this.finishDimensionResize()
  }
  stepResize(target: ResizeTarget, edge: ResizeEdge, dx: number, dy: number) {
    if (!this.resizeAllowed(target, edge)) return
    this.applyDimensions(this.dimensionStart(target, edge), dx, dy)
    this.savePosition()
  }
  /** The strip resizes sideways while collapsed; the calendar only while open. */
  private resizeAllowed(target: ResizeTarget, edge: ResizeEdge) {
    return target === 'strip'
      ? !this.menuBar && !this.expanded && (edge === 'left' || edge === 'right')
      : this.calendarOpen
  }
  private dimensionStart(target: ResizeTarget, edge: ResizeEdge): DimensionGesture {
    const point = screen.getCursorScreenPoint()
    const dimensions = { ...this.dimensions }
    if (target === 'calendar' && this.window)
      dimensions.calendarWidth =
        this.window.getContentBounds().width - Math.max(FOCUS_WIDTH, dimensions.stripWidth) - FOCUS_GAP
    const bounds = this.window?.getContentBounds()
    const anchor =
      this.menuBar && bounds
        ? { x: bounds.x + (this.left ? bounds.width - dimensions.stripWidth : 0), y: bounds.y }
        : { ...this.anchor }
    return { target, edge, x: point.x, y: point.y, dimensions, anchor, left: this.left, above: this.above }
  }
  private applyDimensions(gesture: DimensionGesture, dx: number, dy: number) {
    const area = screen.getDisplayMatching({
      ...gesture.anchor,
      width: gesture.dimensions.stripWidth,
      height: FOCUS_COMPACT_HEIGHT
    }).workArea
    const horizontal = gesture.edge.includes('left') ? -dx : gesture.edge.includes('right') ? dx : 0
    const vertical = gesture.edge.includes('top') ? -dy : gesture.edge.includes('bottom') ? dy : 0
    const requested =
      gesture.target === 'strip'
        ? { ...gesture.dimensions, stripWidth: Math.min(area.width, gesture.dimensions.stripWidth + horizontal) }
        : {
            ...gesture.dimensions,
            calendarWidth: Math.min(
              Math.max(400, area.width - Math.max(FOCUS_WIDTH, gesture.dimensions.stripWidth) - FOCUS_GAP),
              gesture.dimensions.calendarWidth + horizontal
            ),
            calendarHeight: Math.min(area.height - FOCUS_PADDING, gesture.dimensions.calendarHeight + vertical)
          }
    this.dimensions = focusDimensions(requested)
    if (!this.menuBar) {
      this.anchor = { ...gesture.anchor }
      if (gesture.target === 'strip' && gesture.edge === 'left')
        this.anchor.x += gesture.dimensions.stripWidth - this.dimensions.stripWidth
    }
    this.keepVisible()
  }
  private finishDimensionResize() {
    if (!this.dimensionGesture) return
    this.dimensionGesture = null
    this.savePosition()
  }
  keepVisible() {
    if (!this.window || this.window.isDestroyed()) return
    const tray = this.menuBar ? this.menuBarBounds?.() : undefined
    const display = screen.getDisplayMatching(
      tray ?? { ...this.anchor, width: this.dimensions.stripWidth, height: FOCUS_COMPACT_HEIGHT }
    )
    const area = display.workArea
    const sidebarWidth = this.expanded ? Math.max(FOCUS_WIDTH, this.dimensions.stripWidth) : this.dimensions.stripWidth
    const width = sidebarWidth + (this.calendarOpen ? FOCUS_GAP + this.dimensions.calendarWidth : 0)
    const layout = this.menuBar
      ? menuBarWindowLayout(
          tray ?? { x: area.x + area.width - 24, y: area.y, width: 24, height: 0 },
          this.contentHeight,
          area,
          width,
          this.dimensions.stripWidth
        )
      : this.docked
        ? bottomDockLayout(this.contentHeight, display.bounds, area, width, this.dimensions.stripWidth, this.anchor.x)
        : focusWindowLayout(
            this.anchor,
            this.contentHeight,
            area,
            width,
            this.dimensions.stripWidth,
            this.dimensionGesture?.left,
            this.dimensionGesture?.above ?? false
          )
    if (!this.menuBar) this.anchor = layout.anchor
    this.above = layout.above
    this.left = layout.left
    if (process.platform === 'win32') this.window.setAlwaysOnTop(true, this.docked ? 'pop-up-menu' : 'floating')
    const availableHeight = this.menuBar
      ? area.y + area.height - layout.anchor.y
      : this.docked
        ? this.anchor.y - (process.platform === 'darwin' ? area.y : display.bounds.y) + FOCUS_COMPACT_HEIGHT
        : area.height
    this.window.webContents.send(IpcEvent.placement, {
      above: this.above,
      left: this.left,
      docked: !this.menuBar && this.docked,
      menuBar: this.menuBar,
      availableHeight,
      availableWidth: area.width,
      dimensions: this.dimensions,
      manualDrag: Boolean(this.readPointer) && (process.platform === 'darwin' || process.platform === 'win32')
    })
    const current = this.window.getContentBounds()
    if (
      current.x === layout.bounds.x &&
      current.y === layout.bounds.y &&
      current.width === layout.bounds.width &&
      current.height === layout.bounds.height
    )
      return
    this.applyingBounds = true
    try {
      this.window.setContentBounds(layout.bounds)
      const bounds = this.window.getContentBounds()
      this.appliedPosition = { x: bounds.x, y: bounds.y }
    } finally {
      this.applyingBounds = false
    }
  }
  show() {
    if (!this.window || this.window.isDestroyed()) return
    this.keepVisible()
    if (this.menuBar) {
      this.window.webContents.send(IpcEvent.openDetails)
      this.window.show()
    } else this.window.showInactive()
  }
  toggle() {
    if (this.window?.isVisible()) this.window.hide()
    else this.show()
  }
  openCalendar() {
    this.show()
    this.window?.webContents.send(IpcEvent.openCalendar)
  }
  openSettings() {
    this.show()
    this.window?.webContents.send(IpcEvent.openSettings)
  }
  stop() {
    if (this.pointerTimer) clearInterval(this.pointerTimer)
    if (this.dockVisibilityTimer) clearInterval(this.dockVisibilityTimer)
    if (this.positionTimer) clearTimeout(this.positionTimer)
    this.savePosition()
    this.sources.stop()
    this.window?.destroy()
    this.window = null
  }
}
