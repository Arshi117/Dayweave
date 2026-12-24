// The packaged app starts on its platform (the Mac release workflow runs this through
// run-macos-smoke.cjs): its window, bridge, empty profile, account registration, the panel, the
// week and the sources. EXPECTED_ARCH and DAYWEAVE_TEST_APP_ROOT are required;
// EXPECTED_PLATFORM=win32 runs the same on Windows.
const { app, screen } = require('electron')
const { readFileSync } = require('node:fs')
const { join, resolve } = require('node:path')
const assert = require('node:assert/strict')
const { runCheck } = require('./app-check.cjs')

console.log('macOS smoke: bootstrap')
assert.equal(process.platform, process.env.EXPECTED_PLATFORM || 'darwin')
assert.equal(process.arch, process.env.EXPECTED_ARCH)
assert.ok(process.env.DAYWEAVE_TEST_APP_ROOT)
const root = resolve(process.env.DAYWEAVE_TEST_APP_ROOT)
// The check runs under the development Electron. Match the packaged app's path so the bundled
// registration is read from the actual ASAR.
assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, require('../package.json').version)
app.getAppPath = () => root
app.on('ready', () => console.log('macOS smoke: app ready'))

runCheck(
  'platform-smoke',
  async ({ panel, sheet, run, until, press }) => {
    console.log('macOS smoke: page ready')
    const accounts = `Promise.all([window.focusControls.getGoogle(), window.focusControls.getMicrosoft()])`
    await until('both accounts registered', async () => (await run(accounts)).every(item => item?.configured))
    assert.ok((await run(accounts)).every(item => item.connected === false))
    assert.equal((await run('window.focusControls.getCalendarLinks()')).sources.length, 0)
    await until('the panel on the first run', () => panel.isVisible())
    const inside = window => {
      const box = window.getBounds(),
        { workArea } = screen.getDisplayMatching(box)
      assert.ok(box.x >= workArea.x - 1 && box.y >= workArea.y - 1)
      assert.ok(box.x + box.width <= workArea.x + workArea.width + 1)
      assert.ok(box.y + box.height <= workArea.y + workArea.height + 1)
    }
    inside(panel)
    press('toggle-week')
    await until('the week', () =>
      sheet.webContents.executeJavaScript(`Boolean(document.querySelector('[aria-label="周历"]'))`)
    )
    await until('its window', () => sheet.isVisible())
    inside(sheet)
    await run(`document.querySelector('[aria-label="日历设置"]').click()`)
    await until('the sources', () => sheet.webContents.executeJavaScript(`Boolean(document.querySelector('.conn'))`))
    inside(sheet)
    press('close')
    await until('closed', () => !panel.isVisible() && !sheet.isVisible())
  },
  { quiet: true, limit: 30_000, root }
)
