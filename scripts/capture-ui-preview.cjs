// Capture screenshots of the UI preview for design before/after records (DW-013).
// Usage: start `npm run preview:ui` (port 5174), then
//   npx electron scripts/capture-ui-preview.cjs <output-folder> [prefix query url]
// e.g. ... out sketch-paper demo=paper http://localhost:5180/plans/DW-013-sketches/index.html
// The url must be the last argument: Electron 38 on Windows exits with code 127
// when an http(s) argument is followed by another argument.
// Uses the preview's synthetic fixtures and an isolated temporary profile; it
// never touches a real Dayweave profile. With a url other than the preview
// (for example a design sketch), it saves one full-page capture.
const { app, BrowserWindow } = require('electron')
const { mkdirSync, mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')

const output = resolve(process.argv[2] || 'ui-captures')
const target = process.argv[5]
app.commandLine.appendSwitch('user-data-dir', mkdtempSync(join(tmpdir(), 'dayweave-capture-')))
const timeout = setTimeout(() => {
  console.error('capture timed out')
  app.exit(1)
}, 150000)

async function open(url, width, height) {
  const win = new BrowserWindow({
    width,
    height,
    show: true,
    opacity: 0,
    focusable: false,
    skipTaskbar: true,
    webPreferences: { backgroundThrottling: false }
  })
  win.setIgnoreMouseEvents(true) // invisible and click-through while capturing
  await win.loadURL(url)
  const run = code => win.webContents.executeJavaScript(code, true)
  const pause = ms => new Promise(done => setTimeout(done, ms))
  const save = async (name, selector) => {
    await pause(900)
    const rect = selector
      ? await run(
          `(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r && { x: Math.max(0, Math.floor(r.x) - 12), y: Math.max(0, Math.floor(r.y) - 12), width: Math.ceil(r.width) + 24, height: Math.ceil(r.height) + 24 } })()`
        )
      : undefined
    const image = await win.webContents.capturePage(rect || undefined)
    // Sketch pages are large gradients: JPEG keeps evidence small; app captures stay PNG.
    if (target) writeFileSync(join(output, name + '.jpg'), image.toJPEG(85))
    else writeFileSync(join(output, name + '.png'), image.toPNG())
    console.log('saved', name)
  }
  return { win, run, pause, save }
}
const clickLabel = label => `document.querySelector('[aria-label=${JSON.stringify(label)}]')?.click()`

app.on('window-all-closed', () => {}) // keep running between captures
app.whenReady().then(async () => {
  mkdirSync(output, { recursive: true })
  try {
    if (target) {
      // One image per `section.block` (the design sketch layout); else the viewport.
      const page = await open(
        target + (process.argv[4] && process.argv[4] !== '-' ? '?' + process.argv[4] : ''),
        1360,
        1000
      )
      const prefix = process.argv[3] || 'sketch'
      await page.pause(1200)
      const count = await page.run(`document.querySelectorAll('section.block').length`)
      if (!count) await page.save(prefix)
      for (let index = 0; index < count; index++) {
        await page.run(
          `(() => { const s = document.querySelectorAll('section.block')[${index}]; window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 70) })()`
        )
        await page.save(prefix + '-' + String(index + 1).padStart(2, '0'), `section.block:nth-of-type(${index + 1})`)
      }
    } else {
      for (const appearance of ['paper', 'graphite', 'silver']) {
        const base = 'http://127.0.0.1:5174/?preview=1'
        const page = await open(base, 1200, 820)
        await page.run(
          `localStorage.setItem('dayweave.appearance.v1', JSON.stringify(${JSON.stringify(appearance)})); localStorage.setItem('dayweave.hints.seen.v1', JSON.stringify({ move: true, pull: true, completion: true, split: true }))`
        )
        await page.win.loadURL(base)
        await page.pause(1200)
        const shot = (name, selector = '.focus-shell') => page.save(appearance + '-' + name, selector)
        await shot('01-connections-home')
        // DW-006: one list. Expand a row in place, open the "+" menu, open one sheet.
        await page.run(`document.querySelector('.unified-source-toggle')?.click()`)
        await page.pause(300)
        await shot('02-connections-row')
        await page.run(clickLabel('更多添加方式'))
        await page.pause(250)
        await shot('02b-connections-add-menu')
        await page.run(`document.querySelector('.unified-source-detail .source-link')?.click()`)
        await page.pause(300)
        await shot('02c-connections-sheet')
        await page.run(`document.querySelector('.connection-sheet-close')?.click()`)
        await page.run(clickLabel('收起面板'))
        await shot('03-strip', '.focus-strip')
        await page.run(clickLabel('拉开当前安排'))
        await page.pause(1200)
        await shot('04-details')
        await page.run(clickLabel('更多'))
        await shot('05-more-menu')
        await page.run(clickLabel('同步状态'))
        await shot('06-more-sync-status')
        await page.win.loadURL(base)
        await page.pause(1200)
        await page.run(clickLabel('展开日历'))
        await page.pause(1500)
        await shot('07-calendar', 'main')
        // DW-007: event popover beside the event, collapsed tray, short height.
        await page.run(`document.querySelector('.calendar-event.is-subscribed')?.click()`)
        await page.pause(400)
        await shot('07b-calendar-popover', 'main')
        await page.run(
          `document.querySelector('[aria-label="关闭日程详情"]')?.click(); document.querySelector('.calendar-tray-toggle')?.click()`
        )
        await page.pause(400)
        await shot('07c-calendar-tray-closed', 'main')
        await page.win.loadURL(base + '&calendarHeight=480')
        await page.pause(1200)
        await page.run(clickLabel('展开日历'))
        await page.pause(1500)
        await shot('07d-calendar-short', 'main')
        // DW-008: edges are invisible; a drag lights the edge (corner shown).
        await page.run(
          `document.querySelector('.focus-calendar-panel [class*="grip-bottom-"]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 9 }))`
        )
        await page.pause(300)
        await shot('07e-calendar-edge-active', 'main')
        await page.run(
          `document.querySelector('.dimension-grip.is-active')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 9 }))`
        )
        page.win.destroy()
      }
    }
    clearTimeout(timeout)
    app.exit(0)
  } catch (error) {
    console.error(error)
    clearTimeout(timeout)
    app.exit(1)
  }
})
