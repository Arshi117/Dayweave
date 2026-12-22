// DW-007 (S4) calendar drawer: one header row, task tray, drop-to-save with no
// prompt, read-only details as a popover beside the event, no grid lines.
// Run with Electron after `npm run build`. Uses an isolated temporary profile.
const { app } = require('electron')
const { mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const assert = require('node:assert/strict')
const directory = mkdtempSync(join(tmpdir(), 'dayweave-drawer-'))
app.commandLine.appendSwitch('user-data-dir', directory)
const timeout = setTimeout(() => {
  console.error('calendar drawer check timed out')
  app.exit(1)
}, 45000)
app.on('browser-window-created', (_, win) => {
  win.setFocusable(false)
  win.setIgnoreMouseEvents(true)
  win.setOpacity(0)
  const wc = win.webContents
  wc.once('did-finish-load', async () => {
    const evaluate = code => wc.executeJavaScript(code, true)
    const wait = async predicate => {
      const until = Date.now() + 12000
      while (Date.now() < until) {
        if (await evaluate(predicate)) return
        await new Promise(done => setTimeout(done, 100))
      }
      throw new Error('Timed out: ' + predicate)
    }
    try {
      await wait('Boolean(window.focusControls && document.querySelector(".focus-pill"))')
      await evaluate(
        `localStorage.setItem('dayweave.hints.seen.v1', JSON.stringify({ move: true, pull: true, completion: true, split: true })); localStorage.removeItem('dayweave.entries.v1'); localStorage.removeItem('dayweave.tasks.completed.v1')`
      )
      const today = new Date()
      today.setHours(10, 0, 0, 0)
      const tasks = [
        { id: 'drawer-task-1', title: '整理课程笔记', provider: 'microsoft-todo', listId: 'l', listName: '学习' },
        { id: 'drawer-task-2', title: '准备小组讨论', provider: 'microsoft-todo', listId: 'l', listName: '学习' }
      ]
      wc.send('focus:microsoft-state', {
        configured: true,
        connected: true,
        authorizing: false,
        refreshing: false,
        reconnectRequired: false,
        lists: [{ id: 'l', name: '学习', selected: true }],
        tasks,
        lastSynced: Date.now(),
        error: ''
      })
      wc.send('focus:google-state', {
        configured: true,
        connected: true,
        authorizing: false,
        refreshing: false,
        reconnectRequired: false,
        lastSynced: Date.now(),
        error: '',
        calendars: [{ id: 'c', name: '课程日历', selected: true, primary: true, accessRole: 'reader' }],
        events: [
          {
            id: 'drawer-class',
            title: '高等数学',
            start: today.getTime(),
            end: today.getTime() + 95 * 60000,
            source: 'subscription',
            calendarName: '课程日历',
            location: '教学楼 A203'
          }
        ]
      })
      // DW-010: a click on blank space of the back face flips the card back; controls and
      // the press that closes the 更多 popover do not.
      const press = selector =>
        evaluate(
          `(() => { const el = document.querySelector('${selector}'); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); el.click() })()`
        )
      const flipOpen = async () => {
        await evaluate('document.querySelector(".focus-pill").click()')
        await wait('Boolean(document.querySelector("#focus-details"))')
      }
      await flipOpen()
      await press('.focus-details-header .focus-more-trigger')
      await wait('Boolean(document.querySelector("#focus-more-menu"))')
      await press('.focus-main')
      await wait('!document.querySelector("#focus-more-menu")')
      await new Promise(done => setTimeout(done, 300))
      assert.ok(await evaluate('Boolean(document.querySelector("#focus-details"))'), 'closing 更多 keeps the back face')
      await press('.focus-panel-label')
      await wait('!document.querySelector("#focus-details") && Boolean(document.querySelector(".focus-pill"))')
      await flipOpen()
      await press('.focus-main')
      await wait('!document.querySelector("#focus-details")')
      wc.send('focus:open-calendar')
      await wait(
        'Boolean(document.querySelector(".week-calendar")) && document.querySelectorAll(".calendar-tray-task").length === 2'
      )

      // One quiet header row: month and week, previous/next, today; no source filter or date-range line.
      assert.equal(
        await evaluate('Boolean(document.querySelector("select[aria-label=显示哪些日程], .drawer-calendar-source"))'),
        false
      )
      assert.match(await evaluate('document.querySelector(".drawer-calendar-header h2").textContent'), /第 \d+ 周/)
      for (const label of ['上一周', '下一周', '新建日程', '收起日历'])
        assert.ok(
          await evaluate(`Boolean(document.querySelector('.drawer-calendar-header [aria-label="${label}"]'))`),
          label
        )
      assert.ok(
        await evaluate(
          `Array.from(document.querySelectorAll('.drawer-calendar-header button')).some(button => button.textContent.trim() === '今天')`
        )
      )
      // The week is the largest region; no grid lines.
      // The window widens after the drawer opens; wait for the layout to settle.
      await wait(
        `document.querySelector('.calendar-schedule-pane').getBoundingClientRect().width > document.querySelector('.focus-calendar-panel').getBoundingClientRect().width * .6`
      )
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".day-column")).borderLeftWidth'), '0px')
      assert.ok(
        (await evaluate('getComputedStyle(document.querySelector(".day-column")).backgroundImage')).includes(
          'repeating-linear-gradient'
        )
      )
      // The tone tile must span two hours, or only the transparent hour shows.
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".day-column")).backgroundSize'), 'auto')

      // Tray collapses and opens again.
      await evaluate('document.querySelector(".calendar-tray-toggle").click()')
      await wait(
        '!document.querySelector(".calendar-tray").classList.contains("is-open") && !document.querySelector(".calendar-tray-task")'
      )
      await evaluate('document.querySelector(".calendar-tray-toggle").click()')
      await wait('document.querySelectorAll(".calendar-tray-task").length === 2')
      // DW-011: no filter chips or select; completed tasks sit in a fold at the bottom.
      assert.equal(
        await evaluate('document.querySelectorAll(".calendar-tray .task-filter-chip, .calendar-tray select").length'),
        0
      )
      await evaluate(`document.querySelector('.calendar-tray-task input[aria-label="完成待办：准备小组讨论"]').click()`)
      await wait(
        `document.querySelectorAll(".calendar-tray-task").length === 1 && /已完成 1/.test(document.querySelector(".calendar-tray-done-toggle")?.textContent || "")`
      )
      await evaluate('document.querySelector(".calendar-tray-done-toggle").click()')
      await wait('Boolean(document.querySelector(".calendar-tray-task.is-completed"))')
      await evaluate('document.querySelector(".calendar-tray-task.is-completed input").click()')
      await wait(
        'document.querySelectorAll(".calendar-tray-task:not(.is-completed)").length === 2 && !document.querySelector(".calendar-tray-done-toggle")'
      )

      // Drop a task at 14:05 today: saved at once as 14:00–15:00, no editor, task unchanged.
      await evaluate(`(() => {
        const column = document.querySelector('.day-column.today'), content = document.querySelector('.week-content')
        const y = content.getBoundingClientRect().top + (14 + 5 / 60) * parseFloat(getComputedStyle(content).getPropertyValue('--hour-height'))
        const data = new DataTransfer(); data.setData('application/x-dayweave-task', 'drawer-task-1')
        for (const type of ['dragover', 'drop']) column.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX: column.getBoundingClientRect().left + 10, clientY: y, dataTransfer: data }))
      })()`)
      await wait(
        `JSON.parse(localStorage.getItem('dayweave.entries.v1') || '[]').some(entry => entry.title === '整理课程笔记')`
      )
      const saved = JSON.parse(await evaluate(`localStorage.getItem('dayweave.entries.v1')`)).find(
        entry => entry.title === '整理课程笔记'
      )
      assert.equal(saved.startTime, '14:00')
      assert.equal(saved.endTime, '15:00')
      assert.equal(saved.kind, 'block')
      assert.equal(await evaluate('Boolean(document.querySelector("dialog[open], .event-dialog[open]"))'), false)
      await wait(`Boolean(document.querySelector('.calendar-event.is-new'))`)
      assert.equal(await evaluate('document.querySelectorAll(".calendar-tray-task").length'), 2)
      writeFileSync(join(directory, 'drawer-drop.png'), (await wc.capturePage()).toPNG())

      // Read-only details open as a popover beside the event; Escape closes it.
      await evaluate(
        `(() => { const event = document.querySelector('.calendar-event.is-subscribed'); event.scrollIntoView({ block: 'center' }); event.click() })()`
      )
      await wait('Boolean(document.querySelector(".calendar-inspection.is-placed[role=dialog]"))')
      const geometry = await evaluate(
        `(() => { const e = document.querySelector('.calendar-event.is-subscribed').getBoundingClientRect(), p = document.querySelector('.calendar-inspection').getBoundingClientRect(), f = document.querySelector('.focus-calendar-panel').getBoundingClientRect(); return { beside: p.left >= e.right - 1 || p.right <= e.left + 1, inside: p.left >= f.left && p.right <= f.right && p.top >= f.top && p.bottom <= f.bottom, near: Math.abs(p.top - e.top) < 260 } })()`
      )
      assert.deepEqual(geometry, { beside: true, inside: true, near: true })
      assert.ok((await evaluate('document.querySelector(".calendar-inspection").textContent')).includes('高等数学'))
      writeFileSync(join(directory, 'drawer-popover.png'), (await wc.capturePage()).toPNG())
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`)
      await wait('!document.querySelector(".calendar-inspection")')
      assert.ok(await evaluate('Boolean(document.querySelector(".week-calendar"))'), 'Escape closes only the popover')

      // DW-008 (S5): resize edges are invisible at rest and light only while hovered or dragged.
      const grips = await evaluate(
        `Array.from(document.querySelectorAll('.dimension-grip')).map(grip => ({ background: getComputedStyle(grip).backgroundColor, light: getComputedStyle(grip.firstElementChild).opacity, cursor: getComputedStyle(grip).cursor }))`
      )
      assert.equal(grips.length, 3, 'calendar side, height and corner edges exist')
      for (const grip of grips) {
        assert.equal(grip.background, 'rgba(0, 0, 0, 0)')
        assert.equal(grip.light, '0')
        assert.match(grip.cursor, /resize/)
      }
      await evaluate(
        `document.querySelector('.focus-calendar-panel .grip-right, .focus-calendar-panel .grip-left').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 7, pointerType: 'mouse' }))`
      )
      await wait(
        `document.querySelector('.focus-calendar-panel .dimension-grip.is-active') && getComputedStyle(document.querySelector('.focus-calendar-panel .dimension-grip.is-active > span')).opacity === '0.85'`
      )
      await evaluate(
        `document.querySelector('.focus-calendar-panel .dimension-grip.is-active').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 7, pointerType: 'mouse' }))`
      )
      await wait(`!document.querySelector('.dimension-grip.is-active')`)

      console.log(
        JSON.stringify({
          passed: true,
          directory,
          checks: [
            'blank click flips the card back, controls do not',
            'one header row without source filter',
            'week is the largest region',
            'no grid lines, alternating hour tone',
            'task tray collapses and reopens',
            'tray has no filters; completed fold restores',
            'drop saves a local block with no prompt',
            'dropped task stays pending',
            'read-only details popover beside the event',
            'Escape closes only the popover',
            'resize edges invisible at rest, lit while dragging'
          ]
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
require(resolve(__dirname, '../out/main/index.js'))
