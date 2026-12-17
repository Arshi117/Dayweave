// Run with Electron after `npm run build`. Uses an isolated temporary profile.
const { app, session } = require('electron')
const { mkdtempSync, readFileSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const assert = require('node:assert/strict')
const directory = mkdtempSync(join(tmpdir(), 'dayweave-ui-'))
app.commandLine.appendSwitch('user-data-dir', directory)
const timeout = setTimeout(() => {
  console.error('UI smoke timed out')
  app.exit(1)
}, 45000)
function pdfFixture() {
  const stream =
    'BT /F1 18 Tf 40 720 Td (UNIVERSITY TIMETABLE) Tj 0 -36 Td /F1 12 Tf (Monday - Mathematics - 08:05 to 09:40 - Weeks 1 to 16 odd) Tj ET'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
  ]
  let text = '%PDF-1.4\n'
  const offsets = [0]
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(text))
    text += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`
  }
  const xref = Buffer.byteLength(text)
  text += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map(offset => String(offset).padStart(10, '0') + ' 00000 n ')
    .join('\n')}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(text).toString('base64')
}
const calendarFixture =
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:smoke-test\r\nDTSTART;TZID=Asia/Shanghai:20261106T080500\r\nDTEND;TZID=Asia/Shanghai:20261106T094000\r\nRRULE:FREQ=WEEKLY;COUNT=16\r\nSUMMARY:Smoke Mathematics\r\nEND:VEVENT\r\nEND:VCALENDAR'
const requests = new Map()
app.whenReady().then(() =>
  session.defaultSession.protocol.handle('https', request => {
    const url = new URL(request.url)
    if (url.hostname === 'calendar.ticktick.com')
      return new Response(calendarFixture, { headers: { 'content-type': 'text/calendar' } })
    if (url.hostname !== 'school.dayweave.test') return new Response(null, { status: 404 })
    requests.set(url.pathname, (requests.get(url.pathname) || 0) + 1)
    if (url.pathname === '/calendar')
      return new Response(calendarFixture, { headers: { 'content-type': 'application/octet-stream' } })
    if (url.pathname === '/unsupported')
      return new Response('{"type":"unsupported"}', { headers: { 'content-type': 'application/json' } })
    if (url.pathname === '/missing') return new Response(null, { status: 404 })
    if (url.pathname === '/forbidden') return new Response(null, { status: 403 })
    if (url.pathname === '/download')
      return new Response(Buffer.from(pdfFixture(), 'base64'), {
        headers: {
          'content-type': 'application/octet-stream',
          'content-disposition': 'attachment; filename="campus.pdf"'
        }
      })
    return new Response('<!DOCTYPE html><html><body>School login</body></html>', {
      headers: { 'content-type': 'text/html' }
    })
  })
)
app.on('browser-window-created', (_, win) => {
  // Exercise DOM/IPC in an isolated profile without covering the user's app or
  // receiving their clicks while this desktop regression test is running.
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
        await new Promise(resolve => setTimeout(resolve, 100))
      }
      throw new Error('Timed out: ' + predicate + '\n' + (await evaluate('document.body.innerText')))
    }
    const click = text =>
      evaluate(
        `Array.from(document.querySelectorAll('button')).find(button => button.textContent.trim() === ${JSON.stringify(text)})?.click()`
      )
    const select = (name, type, base64) =>
      evaluate(
        `(() => { const input = document.querySelector('input[type=file]'); const transfer = new DataTransfer(); transfer.items.add(new File([Uint8Array.from(atob(${JSON.stringify(base64)}), value => value.charCodeAt(0))], ${JSON.stringify(name)}, {type:${JSON.stringify(type)}})); input.files = transfer.files; input.dispatchEvent(new Event('change', {bubbles:true})); })()`
      )
    // DW-006: connections are one list; "+" holds file import and account
    // connections, setup opens one sheet with a single close, rows expand in place.
    const openAdd = async label => {
      await evaluate('document.querySelector("button[aria-label=更多添加方式]").click()')
      await wait('Boolean(document.querySelector("#connection-add-menu"))')
      await click(label)
    }
    const closeSheet = async () => {
      assert.equal(await evaluate('document.querySelectorAll(".connection-sheet-close").length'), 1)
      assert.equal(
        await evaluate(
          'Array.from(document.querySelectorAll("button")).some(button => button.textContent.includes("返回"))'
        ),
        false
      )
      await evaluate('document.querySelector(".connection-sheet-close").click()')
      await wait('Boolean(document.querySelector("#import-address"))')
    }
    const rowCount = 'document.querySelectorAll(".unified-source-list > .unified-source-row").length'
    const findRow = name =>
      `Array.from(document.querySelectorAll('.unified-source-row')).find(row => row.querySelector('.unified-source-toggle strong')?.textContent === ${JSON.stringify(name)})`
    const openRow = async name => {
      await wait(`Boolean(${findRow(name)})`)
      await evaluate(
        `(() => { const toggle = ${findRow(name)}.querySelector('.unified-source-toggle'); if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click() })()`
      )
      await wait(`${findRow(name)}?.classList.contains('is-open')`)
    }
    const renameRow = async name => {
      await openRow(name)
      await evaluate(
        `${findRow(name)}.querySelector('.unified-source-toggle').dispatchEvent(new MouseEvent('dblclick', {bubbles:true}))`
      )
      await wait('Boolean(document.querySelector("#source-name-edit"))')
    }
    const openName = 'document.querySelector(".unified-source-row.is-open .unified-source-toggle strong")?.textContent'
    const setInput = (selector, value) =>
      evaluate(
        `(() => { const input = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)}); input.dispatchEvent(new Event('input', {bubbles:true})); input.dispatchEvent(new Event('change', {bubbles:true})); })()`
      )
    try {
      await wait('Boolean(window.focusControls && document.querySelector(".focus-pill"))')
      wc.send('focus:open-settings')
      await wait('Boolean(document.querySelector("#import-address"))')
      assert.equal(await evaluate('Boolean(document.querySelector("button[aria-label=返回当前安排]"))'), false)
      await setInput('#import-address', '不是链接')
      assert.equal(await evaluate('Boolean(document.querySelector("#import-link-feedback[role=alert]"))'), false)
      assert.equal(await evaluate('document.querySelector(".unified-import-input button").disabled'), false)
      await click('添加')
      await wait(
        'Boolean(document.querySelector("#import-link-feedback[role=alert]")?.textContent.includes("格式不正确"))'
      )
      assert.equal(await evaluate('document.querySelector("#import-address").getAttribute("aria-invalid")'), 'true')
      assert.equal(requests.size, 0)
      assert.ok(
        await evaluate(
          `(() => { const input = document.querySelector('#import-address').getBoundingClientRect(), feedback = document.querySelector('#import-link-feedback').getBoundingClientRect(); return feedback.top >= input.bottom && feedback.top - input.bottom < 24; })()`
        )
      )
      writeFileSync(join(directory, 'link-invalid.png'), (await wc.capturePage()).toPNG())
      await setInput('#import-address', 'school.example/calendar.ics')
      assert.equal(await evaluate('Boolean(document.querySelector("#import-link-feedback[role=alert]"))'), false)
      await evaluate(
        'document.querySelector("#import-address").dispatchEvent(new FocusEvent("focusout", {bubbles:true, relatedTarget:document.body}))'
      )
      await wait(
        'Boolean(document.querySelector("#import-link-feedback[role=alert]")?.textContent.includes("链接不完整"))'
      )
      await setInput('#import-address', 'http://school.example/calendar.ics')
      await click('添加')
      await wait(
        'Boolean(document.querySelector("#import-link-feedback[role=alert]")?.textContent.includes("不支持 HTTP"))'
      )
      assert.equal(requests.size, 0)
      await setInput('#import-address', '')
      await openAdd('导入文件（.ics / PDF）')
      await select('smoke.ics', 'text/calendar', Buffer.from(calendarFixture).toString('base64'))
      await wait('Boolean(document.querySelector(".calendar-file-preview"))')
      await click('确认导入')
      await wait('Boolean(document.querySelector(".unified-source-detail"))')
      assert.equal(await evaluate('Boolean(document.querySelector(".calendar-source-view"))'), false)
      let state = await evaluate('window.focusControls.getCalendarLinks()')
      assert.equal(state.sources.length, 1)
      assert.equal(state.sources[0].kind, 'file')
      const original = state.sources[0].id
      await click('替换文件')
      await select('school.pdf', 'application/pdf', pdfFixture())
      await wait(
        'Boolean(document.querySelector("canvas[width]")) && Boolean(document.querySelector(".pdf-timetable input[type=date]")) && !document.body.innerText.includes("正在打开 PDF")'
      )
      await wait('Boolean(document.querySelector(".pdf-reference pre")?.textContent.includes("UNIVERSITY TIMETABLE"))')
      assert.ok(
        await evaluate(
          `(() => { const canvas = document.querySelector('.pdf-reference canvas'); const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data; let dark = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 0 && pixels[i] < 100) dark++; return dark > 100; })()`
        ),
        'PDF canvas must contain rendered text'
      )
      writeFileSync(join(directory, 'pdf-reference.png'), (await wc.capturePage()).toPNG())
      await setInput('.pdf-timetable input[type=date]', '2026-09-07')
      await setInput('.timetable-course input[placeholder="例如 高等数学"]', 'PDF Math')
      await setInput('.timetable-course input[placeholder="1-16 或 1-16单"]', '1-16单')
      await setInput('.timetable-course input[type=time]', '08:05')
      // Both time inputs are the last child of their label: address the second explicitly.
      await evaluate(
        `(() => { const input = document.querySelectorAll('.timetable-course input[type=time]')[1]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '09:40'); input.dispatchEvent(new Event('input', {bubbles:true})); })()`
      )
      await click('预览学期日程')
      await wait('Boolean(document.querySelector(".calendar-file-preview"))')
      assert.ok((await evaluate('document.querySelector(".calendar-file-preview").innerText')).includes('8 条事件'))
      await click('确认替换')
      await wait('Boolean(document.querySelector(".unified-source-detail"))')
      state = await evaluate('window.focusControls.getCalendarLinks()')
      assert.equal(state.sources.length, 1)
      assert.equal(state.sources[0].id, original)
      assert.equal(state.sources[0].snapshot.sourceEventCount, 8)
      assert.ok(
        (await evaluate(`window.focusControls.getCalendarSource(${JSON.stringify(original)})`)).text.includes(
          'PDF Math'
        )
      )
      const screenshot = await wc.capturePage()
      writeFileSync(join(directory, 'file-source.png'), screenshot.toPNG())
      await setInput('#import-address', 'https://school.dayweave.test/timetable.pdf')
      await click('添加')
      await wait('Boolean(document.querySelector(".google-connection-error")?.textContent.includes("教务网页"))')
      assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 1)
      for (const [path, reason] of [
        ['/unsupported', '暂不支持这个链接的内容'],
        ['/missing', '链接不存在或已失效'],
        ['/forbidden', '链接需要登录或没有访问权限']
      ]) {
        await setInput('#import-address', 'https://school.dayweave.test' + path)
        assert.equal(await evaluate('Boolean(document.querySelector("#import-link-feedback[role=alert]"))'), false)
        await click('添加')
        await wait(
          `Boolean(document.querySelector('#import-link-feedback[role=alert]')?.textContent.includes(${JSON.stringify(reason)}))`
        )
        assert.equal(await evaluate('document.querySelector("#import-address").getAttribute("aria-invalid")'), null)
        assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 1)
        if (path === '/unsupported')
          writeFileSync(join(directory, 'link-unsupported.png'), (await wc.capturePage()).toPNG())
      }
      await setInput('#import-address', 'https://school.dayweave.test/calendar')
      await click('添加')
      await wait('Boolean(document.querySelector(".unified-import-success")?.textContent.includes("来源已添加"))')
      assert.equal(requests.get('/calendar'), 1)
      state = await evaluate('window.focusControls.getCalendarLinks()')
      assert.equal(state.sources.length, 2)
      assert.equal(state.sources.find(source => source.id !== original).kind, 'feed')
      await setInput('#import-address', 'https://school.dayweave.test/download?token=private')
      await click('添加')
      await wait('Boolean(document.querySelector(".pdf-reference pre")?.textContent.includes("UNIVERSITY TIMETABLE"))')
      assert.ok((await evaluate('document.body.innerText')).includes('campus.pdf'))
      assert.ok(!(await evaluate('document.body.innerText')).includes('token=private'))
      assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 2)
      writeFileSync(join(directory, 'pdf-link-preview.png'), (await wc.capturePage()).toPNG())
      await closeSheet()
      assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 2)
      await openAdd('连接 Google 日历')
      const googleFixture = {
        configured: true,
        connected: false,
        authorizing: false,
        refreshing: false,
        reconnectRequired: false,
        calendars: [],
        events: [],
        lastSynced: null,
        error: ''
      }
      wc.send('focus:google-state', googleFixture)
      await wait(
        'Boolean(Array.from(document.querySelectorAll(".google-connection button")).find(button => button.textContent.trim() === "连接 Google 账号" && !button.disabled))'
      )
      wc.send('focus:google-state', { ...googleFixture, configured: false })
      await wait(
        'Boolean(document.querySelector(".google-connection [role=alert]")?.textContent.includes("请更新应用"))'
      )
      assert.equal(await evaluate('document.querySelector(".google-connection .google-connect-button").disabled'), true)
      assert.equal(await evaluate('Boolean(document.querySelector(".google-connection .google-setup-help"))'), false)
      wc.send('focus:google-state', {
        ...googleFixture,
        connected: true,
        calendars: [{ id: 'test-calendar', name: '课程日历', selected: true, primary: true, accessRole: 'reader' }]
      })
      await wait('Boolean(document.querySelector(".google-calendar-list input:checked"))')
      assert.equal(
        await evaluate(
          'Boolean(document.querySelector(".google-connection-count, .google-connection-note, .google-connection .google-secondary"))'
        ),
        false
      )
      writeFileSync(join(directory, 'google-clean.png'), (await wc.capturePage()).toPNG())
      await closeSheet()
      await openAdd('连接 Microsoft To Do')
      const microsoftFixture = {
        configured: true,
        connected: false,
        authorizing: false,
        refreshing: false,
        reconnectRequired: false,
        lists: [],
        tasks: [],
        lastSynced: null,
        error: ''
      }
      wc.send('focus:microsoft-state', microsoftFixture)
      await wait(
        'Boolean(Array.from(document.querySelectorAll(".task-connection button")).find(button => button.textContent.trim() === "连接 Microsoft To Do" && !button.disabled))'
      )
      wc.send('focus:microsoft-state', { ...microsoftFixture, configured: false })
      await wait('Boolean(document.querySelector(".task-connection [role=alert]")?.textContent.includes("请更新应用"))')
      assert.equal(
        await evaluate('Boolean(document.querySelector("#microsoft-client-id, .task-connection .google-setup-help"))'),
        false
      )
      await closeSheet()
      // A saved Google availability feed is still manageable while OAuth is
      // connected. Count it in the same list that the user opens from home.
      const savedFeed = await evaluate('window.focusControls.getSubscription()')
      wc.send('focus:subscription', {
        configured: true,
        sourceLabel: 'calendar.google.com',
        calendarName: 'Availability fixture',
        events: [],
        tasks: [],
        lastSynced: Date.now(),
        refreshing: false,
        error: '',
        sourceEventCount: 1,
        sourceBusyCount: 1
      })
      await wait(rowCount + ' === 4')
      assert.equal(
        await evaluate(
          'Boolean(document.querySelector(".unified-source-list")?.textContent.includes("Availability fixture（备用）"))'
        ),
        true
      )
      await openRow('Availability fixture（备用）')
      assert.equal(await evaluate('document.querySelectorAll(".unified-source-detail").length'), 1)
      assert.equal(
        await evaluate('document.querySelector(".unified-source-detail").innerText.includes("来源只提供忙闲信息")'),
        false
      )
      const managedSources = await evaluate(rowCount)
      assert.ok(
        (await evaluate('document.querySelector(".unified-import-summary").textContent')).includes(
          `已连接 ${managedSources} 个来源`
        )
      )
      wc.send('focus:google-state', googleFixture)
      await wait('Boolean(document.querySelector(".unified-import-summary")?.textContent.includes("已连接 3 个来源"))')
      await wait(rowCount + ' === 3')
      assert.equal(
        await evaluate('document.querySelector(".unified-source-list").textContent.includes("（备用）")'),
        false
      )
      wc.send('focus:subscription', savedFeed)
      if (process.env.DAYWEAVE_TEST_PDF) {
        await openAdd('导入文件（.ics / PDF）')
        await select(
          'university.pdf',
          'application/pdf',
          readFileSync(process.env.DAYWEAVE_TEST_PDF).toString('base64')
        )
        await wait('document.querySelector(".pdf-recognition-result")?.dataset.recognizedCount === "12"')
        await wait(
          '!Array.from(document.querySelectorAll("button")).find(button => button.textContent.trim() === "预览学期日程")?.disabled'
        )
        assert.equal(await evaluate('document.querySelector(".pdf-timetable input[type=date]").value'), '')
        assert.equal(await evaluate('document.querySelectorAll(".timetable-course").length'), 12)
        assert.equal(await evaluate('document.querySelectorAll(".timetable-unscheduled input:checked").length'), 1)
        assert.equal(
          await evaluate(
            'Array.from(document.querySelectorAll(".timetable-course input[type=time]")).filter(input => !input.value).length'
          ),
          0
        )
        await click('预览学期日程')
        await wait(
          'Boolean(document.querySelector(".pdf-timetable .google-connection-error")?.textContent.includes("请填写"))'
        )
        // Test fixture date only; production must leave this for the user.
        await setInput('.pdf-timetable input[type=date]', '2026-09-07')
        await click('预览学期日程')
        await wait('Boolean(document.querySelector(".calendar-file-preview"))')
        const report = await evaluate('document.querySelector(".calendar-file-preview").innerText')
        assert.ok(report.includes('164 条事件、1 条待办'))
        assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 2)
        writeFileSync(join(directory, 'recognized-sample.png'), (await wc.capturePage()).toPNG())
        console.log(
          'Actual sample: 3-page CJK timetable, 12 slots, 164 occurrences, 1 untimed course; no default teaching date or auto-save.'
        )
      }
      // Source names are local preferences: remote refreshes and renderer reloads
      // must preserve them without changing provider identities or selections.
      wc.send('focus:open-settings')
      await evaluate('document.querySelector(".connection-sheet-close")?.click()')
      await wait('Boolean(document.querySelector("#import-address"))')
      await setInput('#import-address', 'https://calendar.ticktick.com/ical/fixture.ics')
      assert.equal(await evaluate('document.querySelector("#import-source-name").value'), 'TickTick')
      await setInput('#import-source-name', '   ')
      await click('添加')
      await wait('Boolean(document.querySelector("#import-link-feedback")?.textContent.includes("请填写来源名称"))')
      assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 2)
      await setInput('#import-source-name', '  项目待办  ')
      writeFileSync(join(directory, 'source-name-import.png'), (await wc.capturePage()).toPNG())
      await click('添加')
      await wait('Boolean(document.querySelector(".unified-import-success"))')
      state = await evaluate('window.focusControls.getCalendarLinks()')
      const ticks = state.sources.find(source => source.provider === 'ticktick')
      assert.ok(ticks)
      await openRow('项目待办')
      await renameRow('项目待办')
      await setInput('#source-name-edit', '取消的名称')
      await click('取消')
      await wait(openName + ' === "项目待办"')
      await renameRow('项目待办')
      await setInput('#source-name-edit', '   ')
      assert.equal(await evaluate('document.querySelector(".source-name-editor button[type=submit]").disabled'), true)
      await setInput('#source-name-edit', '工作安排')
      await click('保存')
      await wait(openName + ' === "工作安排"')
      assert.equal(
        await evaluate(
          'Array.from(document.querySelectorAll(".unified-source-detail button")).some(button => /刷新|现在更新|重试/.test(button.textContent))'
        ),
        false
      )
      // Sync is automatic: refresh through the bridge and keep the custom name.
      await evaluate(`window.focusControls.refreshCalendarLink(${JSON.stringify(ticks.id)}).then(() => true)`)
      await wait(openName + ' === "工作安排"')
      // D3: the per-source switch persists under its own key and filters the schedule.
      const visibility = `document.querySelector('#source-detail-${ticks.id} .source-switch')`
      assert.equal(await evaluate(visibility + '.getAttribute("aria-checked")'), 'true')
      await evaluate(visibility + '.click()')
      await wait(visibility + '.getAttribute("aria-checked") === "false"')
      assert.deepEqual(JSON.parse(await evaluate('localStorage.getItem("dayweave.calendar.hidden-sources.v1")')), [
        ticks.id
      ])
      await evaluate(visibility + '.click()')
      await wait(visibility + '.getAttribute("aria-checked") === "true"')
      assert.deepEqual(JSON.parse(await evaluate('localStorage.getItem("dayweave.calendar.hidden-sources.v1")')), [])
      const connectedGoogle = {
        ...googleFixture,
        connected: true,
        calendars: [{ id: 'test-calendar', name: '课程日历', selected: true, primary: true, accessRole: 'reader' }]
      }
      wc.send('focus:google-state', connectedGoogle)
      await renameRow('Google 日历')
      await setInput('#source-name-edit', '私人日历')
      writeFileSync(join(directory, 'source-name-google-edit.png'), (await wc.capturePage()).toPNG())
      await click('保存')
      await wait(openName + ' === "私人日历"')
      await evaluate('document.querySelector("#source-detail-google .source-link").click()')
      await wait('document.querySelector("#connection-sheet-title")?.textContent === "私人日历"')
      assert.equal(await evaluate('document.querySelector(".google-calendar-list input").checked'), true)
      assert.equal(
        await evaluate('document.querySelector(".google-calendar-list span").textContent.includes("课程日历")'),
        true
      )
      writeFileSync(join(directory, 'source-name-google.png'), (await wc.capturePage()).toPNG())
      await closeSheet()
      // DW-005: sync status lives in the header's "更多" popover.
      await evaluate('document.querySelector("button[aria-label=更多]").click()')
      await wait('Boolean(document.querySelector("button[aria-label=同步状态]"))')
      await evaluate('document.querySelector("button[aria-label=同步状态]").click()')
      assert.ok((await evaluate('document.querySelector(".sync-status-panel").textContent')).includes('私人日历'))
      assert.ok((await evaluate('document.querySelector(".sync-status-panel").textContent')).includes('工作安排'))
      wc.reload()
      await wait('Boolean(window.focusControls && document.querySelector(".focus-pill"))')
      wc.send('focus:open-settings')
      await wait('Boolean(document.querySelector(".unified-import-summary")?.textContent.includes("已连接 3 个来源"))')
      await wait('Boolean(document.querySelector(".unified-source-list")?.textContent.includes("工作安排"))')
      wc.send('focus:google-state', connectedGoogle)
      await wait('Boolean(document.querySelector(".unified-source-list")?.textContent.includes("私人日历"))')
      await openRow('私人日历')
      await wait('Boolean(document.querySelector("#source-detail-google"))')
      await openRow('工作安排')
      await click('移除')
      await wait('!document.querySelector(".unified-source-list").textContent.includes("工作安排")')
      assert.equal((await evaluate('window.focusControls.getCalendarLinks()')).sources.length, 2)
      console.log(
        JSON.stringify({
          passed: true,
          directory,
          checks: [
            'ICS UI preview + commit',
            'PDF worker + rendered canvas',
            'PDF semester preview + replacement',
            'real safeStorage persistence',
            'HTML link export guidance',
            'extensionless calendar link subscribes with one fetch',
            'extensionless PDF link opens preview without persistence',
            'backup source count matches management list',
            'busy-only source detail stays minimal',
            'TickTick default and custom import name',
            'rename, cancel and blank validation',
            'refresh and reload preserve source names',
            'Google rename preserves calendar selections',
            'sync status uses custom source names',
            'one list with in-place rows and a single sheet close',
            'per-source calendar visibility persists'
          ],
          sources: 2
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
