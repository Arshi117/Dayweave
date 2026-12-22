import { app, globalShortcut, Menu, nativeImage, screen, Tray, type MenuItemConstructorOptions } from 'electron'
import { isAbsolute, join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { FocusWindow } from './focus-window'
import { focusMenuLabel } from '../shared/focus-menu'
import { logoPixels, toBgra } from '../shared/logo-mark'
import { initLogging, log } from './logger'

let focus: FocusWindow | null = null
let tray: Tray | null = null
let quitting = false

// Preserve the existing profile across development and installed releases.
const development = process.env.DAYWEAVE_DEV === '1'
if (development) app.setName('Dayweave Dev')
const profile = app.commandLine.getSwitchValue('user-data-dir')
const profileDirectory =
  profile && isAbsolute(profile)
    ? profile
    : join(app.getPath('appData'), development ? 'dayweave-dev' : 'dayweave-desktop')
mkdirSync(profileDirectory, { recursive: true })
app.setPath('userData', profileDirectory)

// Diagnostics: one redacted JSON-lines log per profile (docs/architecture/0003-diagnostics-logging.md).
const logDirectory = initLogging(profileDirectory)
log.info('app.start', {
  version: app.getVersion(),
  electron: process.versions.electron,
  platform: process.platform,
  arch: process.arch,
  development,
  logDirectory
})
// Record instead of showing Electron's modal crash dialog; the app keeps running as before.
process.on('uncaughtException', error => log.error('process.uncaught-exception', { error }))
process.on('unhandledRejection', reason => log.error('process.unhandled-rejection', { error: reason }))
app.on('render-process-gone', (_event, _contents, details) =>
  log.error('renderer.gone', { reason: details.reason, exitCode: details.exitCode })
)
app.on('child-process-gone', (_event, details) =>
  log.warn('child-process.gone', {
    type: details.type,
    reason: details.reason,
    exitCode: details.exitCode,
    name: details.name
  })
)

function trayMenu() {
  const items: MenuItemConstructorOptions[] = []
  if (process.platform === 'darwin')
    items.push(
      { label: '顶部菜单栏', type: 'radio', checked: focus?.isMenuBarMode() ?? true, click: () => focus?.useMenuBar() },
      { label: '桌面悬浮条', type: 'radio', checked: !focus?.isMenuBarMode(), click: () => focus?.useFloatingStrip() },
      { type: 'separator' }
    )
  items.push({
    label: process.platform === 'darwin' ? '显示／隐藏当前安排' : '显示／隐藏悬浮条',
    click: () => focus?.toggle()
  })
  if (process.platform === 'win32') items.push({ label: '停靠到底部', click: () => focus?.dockToBottom() })
  if (process.platform === 'darwin')
    items.push({
      label: '始终置顶',
      type: 'checkbox',
      checked: focus?.isAlwaysOnTop() ?? true,
      click: item => focus?.setAlwaysOnTop(item.checked)
    })
  items.push(
    { label: '展开日历', click: () => focus?.openCalendar() },
    { label: '连接与导入', click: () => focus?.openSettings() },
    { type: 'separator' },
    { label: '退出 Dayweave', click: () => app.quit() }
  )
  return Menu.buildFromTemplate(items)
}

function createTray() {
  // DW-009 (S6): logo B. Windows shows the colour tile; macOS a template D.
  const mac = process.platform === 'darwin',
    size = mac ? 36 : 32
  const image = nativeImage.createFromBitmap(Buffer.from(toBgra(logoPixels(size, mac))), {
    width: size,
    height: size,
    scaleFactor: mac ? 2 : 1
  })
  if (mac) image.setTemplateImage(true)
  tray = new Tray(image)
  tray.setToolTip((development ? 'Dayweave 开发版' : 'Dayweave') + ' · 当前安排')
  if (process.platform === 'darwin') {
    tray.setIgnoreDoubleClickEvents(true)
    focus?.setMenuBarAnchor(() => tray?.getBounds())
    focus?.onMenuStatus(status => {
      const menuBar = focus?.isMenuBarMode() ?? true
      tray?.setTitle(menuBar ? focusMenuLabel(status) : '', { fontType: 'monospacedDigit' })
      tray?.setToolTip(
        menuBar
          ? 'Dayweave · ' + status.title + (status.timer ? ' · ' + status.timer : '')
          : 'Dayweave · 显示或隐藏悬浮条'
      )
      if (focus?.isMenuBarMode()) focus.keepVisible()
    })
    tray.on('mouse-down', (_event, point) => focus?.beginStripDrag('tray', point))
    tray.on('click', () => focus?.toggleFromMenuBar())
    tray.on('right-click', () => tray?.popUpContextMenu(trayMenu()))
  } else {
    tray.setContextMenu(trayMenu())
    tray.on('click', () => focus?.toggle())
    tray.on('double-click', () => focus?.openCalendar())
  }
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => focus?.show())
  app
    .whenReady()
    .then(async () => {
      if (process.platform === 'win32') app.setAppUserModelId(development ? 'Dayweave.Development' : 'Dayweave.Desktop')
      if (process.platform === 'darwin') {
        Menu.setApplicationMenu(
          Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
        )
        app.dock?.hide()
      }
      focus = new FocusWindow(app.getPath('userData'), join(__dirname, '../preload/index.js'))
      await focus.create()
      createTray()
      for (const [accelerator, action] of [
        ['CommandOrControl+Alt+F', () => focus?.toggle()],
        ['CommandOrControl+Alt+D', () => focus?.openCalendar()]
      ] as const) {
        // Another application may already own the shortcut; the tray menu still works.
        if (!globalShortcut.register(accelerator, action)) log.warn('shortcut.unavailable', { accelerator })
      }
      const fit = () => focus?.keepVisible()
      screen.on('display-metrics-changed', fit)
      screen.on('display-added', fit)
      screen.on('display-removed', fit)
      app.on('activate', () => focus?.show())
      log.info('app.ready')
    })
    .catch(error => {
      log.error('app.startup-failed', { error })
      app.quit()
    })
}
app.on('before-quit', () => {
  if (quitting) return
  quitting = true
  log.info('app.quit')
  globalShortcut.unregisterAll()
  focus?.stop()
})
app.on('window-all-closed', () => {
  if (!quitting) app.quit()
})
app.on('will-quit', () => tray?.destroy())
