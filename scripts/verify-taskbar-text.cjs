// The text in the Windows taskbar (ADR 0007 A-14): in its place, above the taskbar, opening
// the panel above itself, out of the way of a full-screen window, gone with 显示文字.
// Needs a Windows desktop with a taskbar; looks at places and window classes only.
const assert = require('node:assert/strict')
const { screen, BrowserWindow } = require('electron')
const { runCheck, feed, at } = require('./app-check.cjs')

if (process.platform !== 'win32') {
  console.log('taskbar-text skipped: Windows only')
  process.exit(0)
}
runCheck('taskbar-text', async ({ page, panel, text, run, until, pause, shot, press }) => {
  const { bounds, workArea } = screen.getPrimaryDisplay()
  const words = () => run(`document.querySelector('[aria-label="显示文字"]').click()`)
  const click = window => {
    const { width, height } = window.getBounds()
    for (const type of ['mouseDown', 'mouseUp'])
      window.webContents.sendInputEvent({
        type,
        button: 'left',
        clickCount: 1,
        x: Math.round(width / 3),
        y: Math.round(height / 2)
      })
  }
  await until('the panel on the first run', () => panel.isVisible())
  const hour = Math.min(22, new Date().getHours())
  feed(page, [
    { title: '高等数学', start: at(0, hour + ':00'), end: at(0, hour + 1 + ':55') },
    { title: '小组讨论', start: at(0, hour + ':00'), end: at(0, hour + 1 + ':25') }
  ])
  await until('the event', () => run(`document.querySelectorAll('.lead h4').length === 2`))
  assert.equal(text.isVisible(), false, 'off at first')
  await words()
  await until('the text', () => text.isVisible())
  await pause(300)
  const box = text.getBounds()
  assert.ok(box.y >= workArea.y + workArea.height - 2, 'in the taskbar ' + JSON.stringify([box, workArea]))
  assert.ok(box.y + box.height <= bounds.y + bounds.height + 1)
  assert.match(await text.webContents.executeJavaScript('document.body.textContent'), /小组讨论.*高等数学/)
  await shot(text, 'text')
  if (process.env.DAYWEAVE_GRAB) require(process.env.DAYWEAVE_GRAB)(text, panel)

  press('icon')
  await until('closed', () => !panel.isVisible())
  click(text)
  await until('opened from the text', () => panel.isVisible())
  assert.ok(Math.abs(panel.getBounds().x - workArea.x - 14) <= 1, 'above the text')
  click(text)
  await until('and closed from it', () => !panel.isVisible())
  // A window over the whole screen takes the text away, and gives it back.
  const film = new BrowserWindow({ ...bounds, frame: false, backgroundColor: '#000000' })
  film.setFullScreen(true)
  film.focus()
  await until('no text over a full screen', () => !text.isVisible())
  film.destroy()
  await until('the text is back', () => text.isVisible())
  // 显示文字 off: what was opened from the text goes with it.
  click(text)
  await until('open again', () => panel.isVisible())
  await words()
  await until('both are gone', () => !panel.isVisible() && !text.isVisible())
})
