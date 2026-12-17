const { app, screen } = require('electron')
const { mkdtempSync, readFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const assert = require('node:assert/strict')
const directory = mkdtempSync(join(tmpdir(), 'dayweave-dock-'))
app.commandLine.appendSwitch('user-data-dir', directory)
const timeout = setTimeout(() => app.exit(1), 30000)
app.on('browser-window-created', (_, win) => {
  win.setFocusable(false)
  win.setIgnoreMouseEvents(true)
  win.setOpacity(0)
  win.webContents.once('did-finish-load', async () => {
    const evaluate = text => win.webContents.executeJavaScript(text)
    const wait = async check => {
      const until = Date.now() + 10000
      while (Date.now() < until) {
        if (await check()) return
        await new Promise(r => setTimeout(r, 50))
      }
      throw Error('Native dock check timed out')
    }
    const docked = () => evaluate('Boolean(document.querySelector(".focus-shell.is-docked"))')
    // DW-013 S1: the card itself flips open; the back face closes with its own button.
    const expand = () => evaluate('document.querySelector(".focus-pill").click()')
    const collapse = () => evaluate('document.querySelector("[aria-label=\\"收起面板\\"]").click()')
    const move = async (x, y) => {
      let prevented = false
      win.emit(
        'will-move',
        {
          preventDefault() {
            prevented = true
          }
        },
        { x, y, width: win.getBounds().width, height: win.getBounds().height }
      )
      if (!prevented) win.setPosition(x, y)
      await new Promise(r => setTimeout(r, 100))
      win.emit('moved')
    }
    try {
      await wait(docked)
      const display = screen.getDisplayMatching(win.getBounds()),
        area = display.workArea
      const dock = win.getContentBounds()
      const reserved = display.bounds.y + display.bounds.height - (area.y + area.height)
      if (reserved > 0 && reserved <= 120)
        assert.ok(dock.y + dock.height > area.y + area.height, 'native dock must occupy taskbar bounds')
      assert.equal(win.isAlwaysOnTop(), true)
      await expand()
      await wait(() => evaluate('Boolean(document.querySelector(".focus-details"))'))
      assert.equal(await evaluate('document.querySelector(".focus-shell").classList.contains("opens-above")'), true)
      await collapse()
      await wait(() => evaluate('!document.querySelector(".focus-details")'))
      await move(area.x + 180, area.y + Math.round(area.height * 0.45))
      await wait(async () => !(await docked()))
      assert.equal(JSON.parse(readFileSync(join(directory, 'focus-window.json'), 'utf8')).docked, false)
      await expand()
      await wait(() => evaluate('Boolean(document.querySelector(".focus-details"))'))
      assert.equal(await evaluate('document.querySelector(".focus-shell").classList.contains("opens-above")'), false)
      await collapse()
      await wait(() => evaluate('!document.querySelector(".focus-details")'))
      await move(area.x + 300, area.y + area.height - 44)
      await wait(docked)
      assert.equal(JSON.parse(readFileSync(join(directory, 'focus-window.json'), 'utf8')).docked, true)
      assert.ok(Math.abs(win.getContentBounds().x - (area.x + 300)) <= 1)
      const bottom = win.getContentBounds().y + win.getContentBounds().height
      await move(area.x + area.width - 400, win.getContentBounds().y - 10)
      await wait(docked)
      assert.ok(Math.abs(win.getContentBounds().x - (area.x + area.width - 400)) <= 1)
      assert.ok(
        Math.abs(win.getContentBounds().y + win.getContentBounds().height - bottom) <= 1,
        'horizontal dragging must keep the taskbar height'
      )
      assert.ok(
        Math.abs(
          JSON.parse(readFileSync(join(directory, 'focus-window.json'), 'utf8')).x - (area.x + area.width - 400)
        ) <= 1
      )
      win.webContents.send('focus:open-calendar')
      await wait(() => evaluate('Boolean(document.querySelector(".week-calendar"))'))
      await wait(() => evaluate('document.querySelector(".focus-shell").classList.contains("calendar-left")'))
      await evaluate(
        'document.querySelector(".focus-details-header").dispatchEvent(new PointerEvent("pointerdown", {bubbles:true,button:0}))'
      )
      assert.equal(
        await evaluate('Boolean(document.querySelector(".week-calendar"))'),
        true,
        'inside controls must not dismiss the calendar'
      )
      // Outside-click dismissal was removed in 596aa09; panels close through their own controls.
      win.webContents.send('focus:open-calendar')
      await wait(() => evaluate('Boolean(document.querySelector(".week-calendar"))'))
      win.webContents.send('focus:open-settings')
      await wait(() =>
        evaluate('Boolean(document.querySelector(".import-connections")) && !document.querySelector(".week-calendar")')
      )
      // DW-005: connections and appearance live in the "更多" popover; appearance has no page.
      await evaluate('document.querySelector("button[aria-label=更多]").click()')
      assert.equal(
        await evaluate('document.querySelector("button[aria-label=连接与导入]")?.getAttribute("aria-pressed")'),
        'true'
      )
      await evaluate('document.querySelector("button[aria-label=连接与导入]").click()')
      await wait(() =>
        evaluate('!document.querySelector(".import-connections") && !document.querySelector(".focus-more-menu")')
      )
      win.webContents.send('focus:open-calendar')
      await wait(() => evaluate('Boolean(document.querySelector(".week-calendar"))'))
      await evaluate('document.querySelector("button[aria-label=更多]").click()')
      await evaluate('document.querySelector(".focus-swatch[data-preview=graphite]").click()')
      await wait(() =>
        evaluate(
          'document.querySelector(".focus-shell").dataset.appearance === "graphite" && Boolean(document.querySelector(".week-calendar")) && Boolean(document.querySelector(".focus-more-menu"))'
        )
      )
      win.webContents.send('focus:open-settings')
      await wait(() =>
        evaluate(
          'Boolean(document.querySelector(".import-connections")) && !document.querySelector(".focus-more-menu")'
        )
      )
      win.webContents.send('focus:collapse')
      await wait(() => evaluate('!document.querySelector(".focus-details")'))
      console.log(
        JSON.stringify({
          passed: true,
          directory,
          checks: [
            'native taskbar bounds',
            'topmost dock',
            'upward dock expansion',
            'native drag detach',
            'downward floating expansion',
            'snap at chosen x',
            'horizontal taskbar sliding',
            'locked taskbar height',
            'persisted horizontal position',
            'calendar opens left near right edge',
            'inside controls keep the calendar open',
            'calendar/settings switch exclusively',
            'appearance applies from the more popover without leaving the calendar',
            'connections entry in the more popover reflects selection',
            'collapse event closes details'
          ],
          display: display.bounds,
          workArea: area,
          dock: win.getContentBounds()
        })
      )
      clearTimeout(timeout)
      app.exit(0)
    } catch (error) {
      console.error(error)
      clearTimeout(timeout)
      app.exit(1)
    }
  })
})
require(
  process.env.DAYWEAVE_TEST_APP_ROOT
    ? join(process.env.DAYWEAVE_TEST_APP_ROOT, 'out/main/index.js')
    : resolve(__dirname, '../out/main/index.js')
)
