// The windows of the new design (ADR 0007): opening and closing, F-2, places, what a child
// window may do, details, a drag from the panel to the week, the week's size, completing a task,
// moving the panel, Esc, the saved settings.
// Shows the real windows for a few seconds. DAYWEAVE_SHOTS=<folder> keeps pictures.
const assert = require('node:assert/strict')
const { screen, BrowserWindow } = require('electron')
const { readFileSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const { runCheck, feed, at } = require('./app-check.cjs')

runCheck('windows', async ({ page, panel, sheet, text, run, until, pause, shot, directory, press }) => {
  const area = screen.getPrimaryDisplay().workArea
  const sheetRun = code => sheet.webContents.executeJavaScript(code, true)
  const apart = () => {
    const a = panel.getBounds(),
      b = sheet.getBounds()
    for (const box of [a, b])
      assert.ok(
        box.x >= area.x &&
          box.y >= area.y &&
          box.x + box.width <= area.x + area.width &&
          box.y + box.height <= area.y + area.height,
        'inside the work area ' + JSON.stringify(box)
      )
    assert.ok(b.x + b.width <= a.x || a.x + a.width <= b.x, 'never one over the other')
  }

  // First run: the panel comes by itself, on Windows with the hint.
  await until('the panel on the first run', () => panel.isVisible())
  if (process.platform === 'win32') {
    await until('the hint', () => sheet.isVisible())
    apart()
    await shot(sheet, 'hint')
    await sheetRun(`document.querySelector('[aria-label="知道了"]').click()`)
    await until('the hint goes', () => !sheet.isVisible())
    assert.equal(panel.isVisible(), true)
  }
  const hour = Math.min(22, new Date().getHours())
  feed(
    page,
    [
      { title: '高等数学', start: at(0, hour + ':00'), end: at(0, hour + 1 + ':55'), location: '教学楼 A203' },
      { title: '大学英语', start: at(1, '08:00'), end: at(1, '09:35') }
    ],
    ['整理课程笔记', '准备小组讨论']
  )
  await until('the event is in the panel', () => run(`document.querySelector('.lead h4')?.textContent === '高等数学'`))
  await pause(250)
  const height = await run(`document.querySelector('.panel').offsetHeight`)
  assert.ok(Math.abs(panel.getBounds().height - height) <= 1, 'the window is as tall as the panel')
  const own = panel.getBounds()
  assert.ok(Math.abs(own.x + own.width + 14 - area.x - area.width) <= 1, 'above the clock')
  await shot(panel, 'panel')

  // F-2: whatever is pressed last counts, however fast.
  press('icon')
  await until('closed', () => !panel.isVisible())
  for (let round = 0; round < 12; round++) {
    press('icon')
    press('icon')
    press('icon')
    await until('three presses open it', () => panel.isVisible(), 1500)
    press('icon')
    await until('one more closes it', () => !panel.isVisible(), 1500)
  }
  press('toggle-week')
  press('toggle')
  press('toggle')
  await until('open again without the week', () => panel.isVisible() && !sheet.isVisible())

  // The week, the drag of a task across the two windows.
  press('toggle-week')
  await until('the week', () => sheet.isVisible())
  await pause(300)
  apart()
  assert.equal(await sheetRun('typeof window.focusControls'), 'undefined', 'a child window has no bridge')
  assert.equal(await sheetRun(`window.open('about:blank', 'other') === null`), true, 'and opens nothing')
  assert.equal(await run(`window.open('about:blank', 'other') === null`), true, 'nor does the panel, but two names')
  assert.equal(BrowserWindow.getAllWindows().length, 3)
  await shot(sheet, 'week')
  const from = await run(
    `(() => { const box = document.querySelector('.job').getBoundingClientRect(); return { x: Math.round(box.left + 90), y: Math.round(box.top + 14) } })()`
  )
  const column = await sheetRun(
    `(() => { const box = document.querySelector('.day[data-day="6"]').getBoundingClientRect(); return { x: Math.round(box.left + 20), y: Math.round(box.top + 200) } })()`
  )
  const a = panel.getContentBounds(),
    b = sheet.getContentBounds()
  const to = { x: b.x + column.x - a.x, y: b.y + column.y - a.y }
  const mouse = (type, point) =>
    page.sendInputEvent({
      type,
      button: 'left',
      clickCount: 1,
      modifiers: type === 'mouseUp' ? [] : ['leftButtonDown'],
      x: Math.round(point.x),
      y: Math.round(point.y),
      globalX: Math.round(a.x + point.x),
      globalY: Math.round(a.y + point.y)
    })
  mouse('mouseDown', from)
  for (let step = 1; step <= 10; step++) {
    mouse('mouseMove', { x: from.x + ((to.x - from.x) * step) / 10, y: from.y + ((to.y - from.y) * step) / 10 })
    await pause(20)
  }
  await until('the place it would take', () => sheetRun(`Boolean(document.querySelector('.ev.drop'))`))
  await until('the held task is drawn in the week', () => sheetRun(`Boolean(document.querySelector('.held'))`))
  await shot(sheet, 'drag')
  mouse('mouseUp', to)
  await until('it is saved', () => run(`(localStorage.getItem('dayweave.entries.v1') || '').includes('整理课程笔记')`))
  await until('nothing is held any more', () => sheetRun(`!document.querySelector('.held')`))

  // An event's details close alone; the week's edges answer to the arrow keys and are kept.
  await sheetRun(`document.querySelector('.ev[aria-label^="高等数学"]').click()`)
  await until('the details', () =>
    sheetRun(`document.querySelector('.brief')?.textContent.includes('教学楼 A203') ?? false`)
  )
  sheet.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await until('only the details close', () => sheetRun(`!document.querySelector('.brief')`))
  assert.equal(sheet.isVisible(), true)
  const wide = sheet.getBounds().width
  await sheetRun(
    `document.querySelector('.edge.x').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 0`
  )
  await until('another width', () => sheet.getBounds().width !== wide)
  apart()

  // A task is done, and can be taken back.
  const job = `document.querySelector('.job[aria-label^="准备小组讨论"]')`
  await run(`${job}.querySelector('.todo').click()`)
  await until('the finished list', () => run(`!${job} && Boolean(document.querySelector('.fin'))`))
  await run(`document.querySelector('.fin').click()`)
  await until('the finished task', () =>
    run(`document.querySelector('.find')?.textContent.includes('准备小组讨论') ?? false`)
  )
  await run(`document.querySelector('.find button').click()`)
  await until('it is back', () => run(`Boolean(${job})`))

  // Esc: the sheet, then the panel.
  sheet.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })
  await until('Esc closes the week', () => !sheet.isVisible())
  assert.equal(panel.isVisible(), true)
  // Moving with the keyboard stays inside; the week goes with the panel.
  press('toggle-week')
  await until('the week again', () => sheet.isVisible())
  for (let step = 0; step < 8; step++) await run(`window.focusControls.nudgePanel(-100, -100)`)
  await until('moved', () => panel.getBounds().x < own.x - 200)
  await pause(200)
  apart()
  const settings = join(directory, 'panel-window.v1.json')
  await until('the place is saved', () => existsSync(settings) && JSON.parse(readFileSync(settings, 'utf8')).x < own.x)
  await run(`document.querySelector('[aria-label="日历设置"]').click()`)
  await until('the sources', () => sheet.isVisible() && sheet.getBounds().width === 680)
  apart()
  await shot(sheet, 'sources')
  // The look: another one, saved, and the page knows.
  const dark = await run(`matchMedia('(prefers-color-scheme: dark)').matches`)
  await run(`document.querySelector('[aria-label="浅色和深色"]').click()`)
  await until('the other look', async () => (await run(`matchMedia('(prefers-color-scheme: dark)').matches`)) !== dark)
  await pause(400)
  await shot(panel, 'panel-other-look')
  await shot(sheet, 'sources-other-look')
  assert.equal(JSON.parse(readFileSync(settings, 'utf8')).look, dark ? 'light' : 'dark')
  // Alt+F4 on a window is a press, not the end of it.
  sheet.close()
  await until('the sheet is closed', () => !sheet.isVisible())
  panel.close()
  await until('the panel is closed', () => !panel.isVisible())
  assert.equal(BrowserWindow.getAllWindows().length, 3)
  // The page starts anew: its windows go and come back.
  page.reload()
  await until(
    'new child windows',
    () => sheet.isDestroyed() && text.isDestroyed() && BrowserWindow.getAllWindows().length === 3
  )
  press('icon')
  await until('open after a reload', () => panel.isVisible())
})
