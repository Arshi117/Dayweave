import { app, globalShortcut, Menu, nativeTheme, screen } from 'electron'
import { isAbsolute, join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { PanelWindow } from './panel-window'
import { TrayIcon } from './tray'
import { initLogging, log } from './logger'

let panel: PanelWindow | null = null
let tray: TrayIcon | null = null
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

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => panel?.press('open'))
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
      const windows = new PanelWindow(app.getPath('userData'), join(__dirname, '../preload/index.js'))
      panel = windows
      const icon = new TrayIcon(press => windows.press(press))
      tray = icon
      windows.onStatus = status => icon.show(status)
      windows.onQuitMenu = at => icon.menu(at)
      if (process.platform === 'darwin') windows.menuBarItem = () => icon.bounds()
      await windows.create()
      for (const [accelerator, press] of [
        ['CommandOrControl+Alt+F', 'toggle'],
        ['CommandOrControl+Alt+D', 'toggle-week']
      ] as const) {
        // Another application may already own the shortcut; the icon still works.
        if (!globalShortcut.register(accelerator, () => windows.press(press)))
          log.warn('shortcut.unavailable', { accelerator })
      }
      const fit = () => {
        icon.draw()
        windows.fit()
      }
      screen.on('display-metrics-changed', fit)
      screen.on('display-added', fit)
      screen.on('display-removed', fit)
      nativeTheme.on('updated', () => icon.draw())
      app.on('activate', () => windows.press('open'))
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
  panel?.stop()
})
app.on('window-all-closed', () => {
  if (!quitting) app.quit()
})
app.on('will-quit', () => tray?.destroy())
