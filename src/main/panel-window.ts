import {
  BrowserWindow,
  nativeTheme,
  screen,
  type BrowserWindowConstructorOptions,
  type Rectangle,
  type WebContents
} from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { IpcEvent } from '../shared/ipc'
import {
  clampWeek,
  EDGE,
  fromStripSettings,
  GAP,
  NEAR_EDGE,
  PANEL_WIDTH,
  placeWindows,
  readPanelSettings,
  settle,
  WEEK_MIN,
  writePanelSettings,
  type PanelSettings,
  type Point
} from '../shared/panel-place'
import type { Opener } from '../shared/screen'
import {
  isChildWindow,
  otherLook,
  type ChildWindow,
  type Press,
  type Status,
  type Surroundings,
  type View
} from '../shared/view'
import { writeFileAtomicSync } from './atomic-file'
import { glassOptions, glassWorks, keepGlass, setGlass } from './glass'
import { registerIpcRoutes, type PanelControls } from './ipc-routes'
import { log } from './logger'
import { Sources } from './sources'
import { TaskbarText } from './taskbar-text'

const mac = process.platform === 'darwin',
  windows = process.platform === 'win32'

/**
 * The panel and the two windows its page opens: the sheet beside it and the text in the
 * taskbar (ADR 0007). The page says what is on screen; this shows, hides and places windows
 * to match and holds no rule of its own.
 */
export class PanelWindow implements PanelControls {
  private window: BrowserWindow | null = null
  private readonly children = new Map<ChildWindow, BrowserWindow>()
  private readonly sources: Sources
  private readonly text = new TaskbarText(() => this.child('text'))
  private readonly file: string
  private settings: PanelSettings
  private view: View = {
    open: false,
    opener: 'icon',
    sheet: null,
    panelHeight: 0,
    sheetSize: { width: 0, height: 0 }
  }
  private glass = glassWorks()
  private around = ''
  private sheetSide: Surroundings['sheetSide'] = 'left'
  /** Presses from before the page listens; `null` once it does. */
  private early: Press[] | null = []
  /** Between the pointer and the panel's corner while the panel is dragged. */
  private held: Point | null = null
  /** The panel was dragged back to one of its own places, for as long as it is open. */
  private settledAt: Opener | null = null
  /** The menu bar item on a Mac. */
  menuBarItem: () => Rectangle | null = () => null
  onStatus: (status: Status) => void = () => {}
  onQuitMenu: (at: Point | undefined) => void = () => {}

  constructor(
    private readonly directory: string,
    private readonly preload: string
  ) {
    this.file = join(directory, 'panel-window.v1.json')
    this.settings = this.load()
    nativeTheme.themeSource = this.settings.look
    this.sources = new Sources(directory, (channel, state) => this.publish(channel, state))
    registerIpcRoutes(this, this.sources)
  }
  async create() {
    await this.sources.load()
    const window = new BrowserWindow({
      ...this.frame(),
      ...glassOptions(this.glass),
      width: PANEL_WIDTH,
      height: 300,
      title: (process.env.DAYWEAVE_DEV === '1' ? 'Dayweave 开发版' : 'Dayweave') + ' · 当前安排',
      webPreferences: {
        preload: this.preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })
    this.window = window
    this.guard(window, 'close')
    this.keepInFront(window)
    keepGlass(window)
    const page = window.webContents
    page.setWindowOpenHandler(({ frameName, url }) =>
      isChildWindow(frameName, url)
        ? { action: 'allow', overrideBrowserWindowOptions: this.childOptions(frameName) }
        : { action: 'deny' }
    )
    page.on('did-create-window', (child, { frameName }) => this.adopt(frameName as ChildWindow, child))
    // The page starts anew: what it had opened belongs to the page before.
    page.on('did-start-navigation', details => {
      if (!details.isMainFrame || details.isSameDocument) return
      this.early ??= []
      this.dropChildren()
    })
    page.on('render-process-gone', (_event, details) => {
      log.error('panel.renderer-gone', { reason: details?.reason, exitCode: details?.exitCode })
      this.dropChildren()
      if (!window.isDestroyed()) window.reload()
    })
    nativeTheme.on('updated', this.themeChanged)
    if (process.env.ELECTRON_RENDERER_URL) await window.loadURL(process.env.ELECTRON_RENDERER_URL)
    else await window.loadFile(join(__dirname, '../renderer/index.html'))
    this.apply()
  }
  stop() {
    nativeTheme.off('updated', this.themeChanged)
    this.text.stop()
    this.sources.stop()
    this.dropChildren()
    this.window?.destroy()
    this.window = null
  }
  page(): WebContents | null {
    return this.window && !this.window.isDestroyed() ? this.window.webContents : null
  }
  press(press: Press) {
    if (this.early) this.early.push(press)
    else this.publish(IpcEvent.press, press)
  }
  pageReady(): Surroundings {
    const { early } = this
    this.early = null
    for (const press of early ?? []) this.press(press)
    return this.surroundings()
  }
  /** Displays came, went or changed. */
  fit() {
    this.apply()
  }

  // ---- what the page asks for ----
  setView(view: View) {
    if (!view.open || (this.view.open && view.opener !== this.view.opener)) this.settledAt = null
    this.view = view
    this.apply()
  }
  setStatus(status: Status) {
    this.onStatus(status)
    this.text.set(status.text)
  }
  dragPanel(phase: 'start' | 'move' | 'end') {
    if (!this.window || !this.view.open) return
    const pointer = screen.getCursorScreenPoint(),
      { x, y } = this.window.getBounds()
    if (phase === 'start') this.held = { x: pointer.x - x, y: pointer.y - y }
    if (!this.held) return
    this.settings.moved = { x: pointer.x - this.held.x, y: pointer.y - this.held.y }
    this.settledAt = null
    if (phase === 'end') {
      this.held = null
      const { moved, opener } = settle(this.settings.moved, this.standing())
      this.settings.moved = moved
      this.settledAt = opener
      this.save()
    }
    this.apply()
  }
  nudgePanel(dx: number, dy: number) {
    if (!this.window || !this.view.open) return
    const { x, y } = this.window.getBounds()
    this.settings.moved = { x: x + dx, y: y + dy }
    this.apply()
    // Kept where it really went, not beyond the edge.
    const now = this.window.getBounds()
    this.settings.moved = { x: now.x, y: now.y }
    this.save()
  }
  sizeWeek(dx: number, dy: number) {
    const { width, height } = this.settings.week
    this.settings.week = clampWeek({ width: width + dx, height: height + dy })
    this.save()
    this.apply()
  }
  flipLook() {
    const dark = nativeTheme.shouldUseDarkColors
    nativeTheme.themeSource = 'system'
    const look = otherLook(dark, nativeTheme.shouldUseDarkColors)
    nativeTheme.themeSource = look
    this.settings.look = look
    this.save()
  }
  quitMenu() {
    this.onQuitMenu(windows ? screen.getCursorScreenPoint() : undefined)
  }
  private surroundings(): Surroundings {
    const { width, height } = this.area()
    return {
      panelMax: height - EDGE - NEAR_EDGE,
      sheetMax: { width: width - PANEL_WIDTH - GAP - 2 * NEAR_EDGE, height: height - 2 * NEAR_EDGE },
      sheetSide: this.sheetSide,
      glass: this.glass,
      taskbarDark: nativeTheme.shouldUseDarkColorsForSystemIntegratedUI,
      platform: windows ? 'win32' : mac ? 'darwin' : 'other'
    }
  }

  // ---- windows ----
  private frame(): BrowserWindowConstructorOptions {
    return {
      show: false,
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      autoHideMenuBar: true
    }
  }
  private childOptions(name: ChildWindow): BrowserWindowConstructorOptions {
    const webPreferences = {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
    return name === 'text'
      ? {
          ...this.frame(),
          transparent: true,
          backgroundColor: '#00000000',
          hasShadow: false,
          focusable: false,
          width: 240,
          height: 48,
          webPreferences
        }
      : { ...this.frame(), ...glassOptions(this.glass), width: 770, height: 614, webPreferences }
  }
  private child(name: ChildWindow) {
    const child = this.children.get(name)
    return child && !child.isDestroyed() ? child : null
  }
  private adopt(name: ChildWindow, child: BrowserWindow) {
    this.children.get(name)?.destroy()
    this.children.set(name, child)
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    this.guard(child, name === 'sheet' ? 'close-sheet' : null)
    this.keepInFront(child)
    if (name === 'sheet') {
      keepGlass(child)
      child.on('will-resize', (event, _bounds, { edge }) => {
        // The edges at the panel stay where they are.
        if (!edge || edge.includes(this.sheetSide === 'left' ? 'right' : 'left') || edge.includes(this.stillEdge()))
          event.preventDefault()
      })
      child.on('resized', () => {
        const { width, height } = child.getBounds()
        this.settings.week = clampWeek({ width, height })
        this.save()
        this.apply()
      })
    }
    this.apply()
  }
  private dropChildren() {
    for (const child of this.children.values()) if (!child.isDestroyed()) child.destroy()
    this.children.clear()
  }
  /** Rules for every window: it goes nowhere else, and closing it (Alt+F4) is a press. */
  private guard(window: BrowserWindow, closed: Press | null) {
    window.webContents.on('will-navigate', event => event.preventDefault())
    window.on('page-title-updated', event => event.preventDefault())
    window.on('close', event => {
      event.preventDefault()
      if (closed) this.press(closed)
    })
    // Warnings and errors of a page are otherwise invisible in packaged builds.
    window.webContents.on('console-message', event => {
      if (event.level === 'warning' || event.level === 'error')
        log.warn('renderer.console', {
          consoleLevel: event.level,
          message: event.message,
          line: event.lineNumber,
          source: event.sourceId
        })
    })
  }
  private keepInFront(window: BrowserWindow) {
    window.setAlwaysOnTop(true, mac ? 'floating' : 'pop-up-menu')
    if (mac) window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  }

  // ---- places ----
  private area() {
    const { moved } = this.settings,
      item = this.menuBarItem()
    const display = moved
      ? screen.getDisplayNearestPoint({ x: moved.x + PANEL_WIDTH / 2, y: moved.y + 20 })
      : item
        ? screen.getDisplayMatching(item)
        : screen.getPrimaryDisplay()
    return display.workArea
  }
  private standing() {
    return {
      area: this.area(),
      panel: { width: PANEL_WIDTH, height: this.view.panelHeight },
      menuBarItem: this.menuBarItem()
    }
  }
  /** The upper or lower edge that stands level with the panel's. */
  private stillEdge() {
    const panel = this.window?.getBounds(),
      sheet = this.child('sheet')?.getBounds()
    return panel && sheet && Math.abs(panel.y - sheet.y) < 2 && panel.height !== sheet.height ? 'top' : 'bottom'
  }
  private apply() {
    const { window, view } = this
    if (!window) return
    const sheet = this.child('sheet'),
      week = view.sheet === 'week',
      size = week ? this.settings.week : view.sheetSize
    const places = placeWindows({
      ...this.standing(),
      sheet: view.sheet && size.width ? size : null,
      opener: this.settledAt ?? view.opener,
      moved: this.settings.moved
    })
    this.sheetSide = places.sheetSide
    this.tellSurroundings()
    if (!view.open) {
      sheet?.hide()
      if (window.isVisible()) window.hide()
      return
    }
    place(window, places.panel)
    if (sheet && places.sheet) {
      if (sheet.isResizable() !== week) sheet.setResizable(week)
      const { sheetMax } = this.surroundings()
      sheet.setMinimumSize(
        ...(week
          ? ([Math.min(WEEK_MIN.width, places.sheet.width), Math.min(WEEK_MIN.height, places.sheet.height)] as const)
          : ([0, 0] as const))
      )
      sheet.setMaximumSize(...(week ? ([sheetMax.width, sheetMax.height] as const) : ([0, 0] as const)))
      place(sheet, places.sheet)
    }
    // The focus goes to what was just opened, and back to the panel after it.
    if (!window.isVisible()) window.show()
    if (sheet && places.sheet) {
      if (!sheet.isVisible()) sheet.show()
    } else if (sheet?.isVisible()) {
      sheet.hide()
      window.focus()
    }
  }
  private tellSurroundings() {
    const around = JSON.stringify(this.surroundings())
    if (around === this.around) return
    this.around = around
    this.publish(IpcEvent.surroundings, this.surroundings())
  }
  private readonly themeChanged = () => {
    const glass = glassWorks()
    for (const window of [this.window, this.child('sheet')])
      if (window && (glass !== this.glass || !glass)) setGlass(window, glass)
    this.glass = glass
    this.tellSurroundings()
  }

  private publish(channel: Parameters<WebContents['send']>[0], value: unknown) {
    const { window } = this
    if (window && !window.isDestroyed()) window.webContents.send(channel, value)
  }
  private load(): PanelSettings {
    const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as unknown
    const missing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === 'ENOENT'
    try {
      return readPanelSettings(read(this.file))
    } catch (error) {
      // No file is the first start; a damaged one is replaced at the next change.
      if (!missing(error)) log.warn('panel.settings-unreadable', { error })
    }
    try {
      return fromStripSettings(read(join(this.directory, 'focus-window.json')))
    } catch {
      return fromStripSettings(null)
    }
  }
  private save() {
    try {
      writeFileAtomicSync(this.file, writePanelSettings(this.settings))
    } catch (error) {
      // Moving and sizing still work until the app is closed.
      log.warn('panel.settings-save-failed', { error })
    }
  }
}

function place(window: BrowserWindow, to: Rectangle) {
  const now = window.getBounds()
  if (now.x !== to.x || now.y !== to.y || now.width !== to.width || now.height !== to.height) window.setBounds(to)
}
