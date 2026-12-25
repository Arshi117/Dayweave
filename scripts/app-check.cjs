// Starts the built app for a check: its own temporary profile, made-up data, nothing real.
// Run a check with Electron after `npm run build`.
const { app, BrowserWindow, ipcMain } = require('electron')
const { mkdtempSync, mkdirSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')

const DAY = 86_400_000
/**
 * `check` gets the app's windows and helpers; a check that throws or hangs fails the run, and so
 * does an error in the page's console that is not `allowed`. `root` is the app to start.
 */
exports.runCheck = (
  name,
  check,
  { quiet = false, limit = 50_000, before, root = resolve(__dirname, '..'), allowed } = {}
) => {
  const directory = mkdtempSync(join(tmpdir(), `dayweave-${name}-`))
  app.commandLine.appendSwitch('user-data-dir', directory)
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
  before?.(directory)
  const fail = reason => {
    console.error(name + ' failed:', reason)
    app.exit(1)
  }
  setTimeout(() => fail('timed out'), limit)
  const problems = []
  app.on('browser-window-created', (_event, window) => {
    // Out of the way of whoever is at this computer.
    if (quiet) {
      window.setFocusable(false)
      window.setIgnoreMouseEvents(true)
      window.setOpacity(0)
    }
    window.webContents.on('console-message', event => {
      if (event.level === 'error' && !allowed?.test(event.message)) problems.push(event.message)
    })
  })
  const pause = ms => new Promise(done => setTimeout(done, ms))
  const until = async (what, look, within = 8000) => {
    const end = Date.now() + within
    while (Date.now() < end) {
      if (await look()) return
      await pause(25)
    }
    throw new Error('never: ' + what)
  }
  ipcMain.once('focus:view', async event => {
    const page = event.sender,
      panel = BrowserWindow.fromWebContents(page)
    const run = code => page.executeJavaScript(code, true)
    const shot = async (window, file) => {
      if (!process.env.DAYWEAVE_SHOTS) return
      mkdirSync(process.env.DAYWEAVE_SHOTS, { recursive: true })
      writeFileSync(join(process.env.DAYWEAVE_SHOTS, file + '.png'), (await window.webContents.capturePage()).toPNG())
    }
    try {
      await until('three windows', () => BrowserWindow.getAllWindows().length === 3)
      // By name: a quiet run makes every window unfocusable.
      const [sheet, text] = await Promise.all(
        ['is-sheet', 'is-text'].map(async wanted => {
          for (const window of BrowserWindow.getAllWindows())
            if (
              window !== panel &&
              (await window.webContents.executeJavaScript('document.body.className')).includes(wanted)
            )
              return window
          throw new Error('no window ' + wanted)
        })
      )
      await check({
        page,
        panel,
        sheet,
        text,
        run,
        until,
        pause,
        shot,
        directory,
        press: p => page.send('focus:press', p)
      })
      if (problems.length) throw new Error('console errors: ' + problems.join(' | '))
      console.log(name + ' passed')
      app.exit(0)
    } catch (error) {
      fail(error)
    }
  })
  require(join(root, 'out/main/index.js'))
}

const at = (days, clock) => {
  const [hour, minute] = clock.split(':').map(Number),
    now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, minute).getTime()
}
exports.at = at
exports.DAY = DAY
/** One Google calendar and one Microsoft list, as the main process would send them. */
exports.feed = (page, events, tasks = []) => {
  page.send('focus:google-state', {
    configured: true,
    connected: true,
    authorizing: false,
    refreshing: false,
    reconnectRequired: false,
    lastSynced: Date.now(),
    error: '',
    calendars: [{ id: 'c', name: '课程日历', selected: true, primary: true, accessRole: 'reader' }],
    events: events.map((event, index) => ({
      id: 'event-' + index,
      source: 'subscription',
      calendarName: '课程日历',
      ...event
    }))
  })
  page.send('focus:microsoft-state', {
    configured: true,
    connected: true,
    authorizing: false,
    refreshing: false,
    reconnectRequired: false,
    lists: [{ id: 'l', name: '学习', selected: true }],
    tasks: tasks.map((title, index) => ({
      id: 'task-' + index,
      title,
      provider: 'microsoft-todo',
      listId: 'l',
      listName: '学习'
    })),
    lastSynced: Date.now(),
    error: ''
  })
}
