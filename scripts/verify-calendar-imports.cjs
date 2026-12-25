// 日历设置 in the built app: links, files, a PDF timetable, accounts, names, switches, removal,
// and that nothing is saved before 导入. The network is a made-up school; nothing real is asked.
// DAYWEAVE_TEST_PDF=<file> also reads a real timetable (12 classes, 1 without a time).
const { app, session } = require('electron')
const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')
const { runCheck } = require('./app-check.cjs')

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
  const offsets = []
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(text))
    text += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`
  }
  const xref = Buffer.byteLength(text)
  text += `xref\n0 6\n0000000000 65535 f \n${offsets
    .map(offset => String(offset).padStart(10, '0') + ' 00000 n ')
    .join('\n')}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(text).toString('base64')
}
const calendarFixture =
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:smoke-test\r\nDTSTART;TZID=Asia/Shanghai:20261106T080500\r\nDTEND;TZID=Asia/Shanghai:20261106T094000\r\nRRULE:FREQ=WEEKLY;COUNT=16\r\nSUMMARY:Smoke Mathematics\r\nEND:VEVENT\r\nEND:VCALENDAR'
const requests = new Map()
app.whenReady().then(() =>
  session.defaultSession.protocol.handle('https', request => {
    const url = new URL(request.url),
      reply = (body, type, more = {}) => new Response(body, { headers: { 'content-type': type, ...more } })
    if (url.hostname === 'calendar.ticktick.com') return reply(calendarFixture, 'text/calendar')
    if (url.hostname !== 'school.dayweave.test') return new Response(null, { status: 404 })
    requests.set(url.pathname, (requests.get(url.pathname) || 0) + 1)
    if (url.pathname === '/calendar') return reply(calendarFixture, 'application/octet-stream')
    if (url.pathname === '/unsupported') return reply('{"type":"unsupported"}', 'application/json')
    if (url.pathname === '/missing') return new Response(null, { status: 404 })
    if (url.pathname === '/forbidden') return new Response(null, { status: 403 })
    if (url.pathname === '/download')
      return reply(Buffer.from(pdfFixture(), 'base64'), 'application/octet-stream', {
        'content-disposition': 'attachment; filename="campus.pdf"'
      })
    return reply('<!DOCTYPE html><html><body>School login</body></html>', 'text/html')
  })
)

const account = {
  configured: true,
  connected: false,
  authorizing: false,
  refreshing: false,
  reconnectRequired: false,
  lastSynced: null,
  error: ''
}
const googleOff = { ...account, calendars: [], events: [] }
const googleOn = {
  ...googleOff,
  connected: true,
  lastSynced: Date.now(),
  calendars: [
    { id: 'main', name: '课程日历', selected: true, primary: true, accessRole: 'reader' },
    { id: 'busy', name: '同学共享', selected: false, primary: false, accessRole: 'freeBusyReader' }
  ]
}

runCheck(
  'calendar-imports',
  async ({ page, sheet, run, until, shot, press }) => {
    const see = code => sheet.webContents.executeJavaScript(code, true)
    const text = () => see('document.querySelector(".week:not([hidden] *)")?.innerText ?? ""')
    const saw = words => until(words, async () => (await text()).includes(words))
    const saved = () => run('window.focusControls.getCalendarLinks()')
    const click = name =>
      see(
        `(() => { const found = [...document.querySelectorAll('button')].find(button => !button.closest('[hidden]') && (button.getAttribute('aria-label') === ${JSON.stringify(name)} || button.textContent.trim() === ${JSON.stringify(name)})); found?.click(); return Boolean(found) })()`
      ).then(found => assert.ok(found, 'a button ' + name))
    const type = (selector, value, index = 0) =>
      see(
        `(() => { const input = document.querySelectorAll(${JSON.stringify(selector)})[${index}]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)}); input.dispatchEvent(new Event('input', { bubbles: true })) })()`
      )
    const choose = (name, mime, base64) =>
      see(
        `(() => { const input = document.querySelector('input[type=file]'), transfer = new DataTransfer(); transfer.items.add(new File([Uint8Array.from(atob(${JSON.stringify(base64)}), value => value.charCodeAt(0))], ${JSON.stringify(name)}, { type: ${JSON.stringify(mime)} })); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true })) })()`
      )
    const link = '[aria-label="日历链接"]'
    const add = async value => {
      await type(link, value)
      await see(`document.querySelector('.paste').requestSubmit()`)
    }
    const refused = async (value, reason) => {
      await add(value)
      await until('refused: ' + reason, () =>
        see(`document.querySelector('.paste + .err')?.textContent.includes(${JSON.stringify(reason)}) ?? false`)
      )
    }
    const openSources = async () => {
      if (!(await see('Boolean(document.querySelector(".conn"))')))
        await run(`document.querySelector('[aria-label="日历设置"]').click()`)
      await until('日历设置', () => see(`Boolean(document.querySelector('.conn'))`))
    }
    // The file picker belongs to the system: the check hands over the file itself.
    await see(
      `HTMLInputElement.prototype.click = function () { if (this.type !== 'file') HTMLElement.prototype.click.call(this) }; 0`
    )
    await openSources()

    // Links that never leave this computer.
    for (const [value, reason] of [
      ['不是链接', '链接不完整'],
      ['school.example/calendar.ics', '链接不完整'],
      ['http://school.example/calendar.ics', '只支持 https'],
      ['https://user:secret@school.example/', '带着密码']
    ])
      await refused(value, reason)
    assert.equal(requests.size, 0)
    assert.equal(
      await see(`document.querySelector(${JSON.stringify(link)}).type`),
      'password',
      'a pasted link shows as dots'
    )
    await type(link, '')

    // A calendar file: looked at first, then imported.
    await choose('smoke.ics', 'text/calendar', Buffer.from(calendarFixture).toString('base64'))
    await saw('项日程')
    assert.equal((await saved()).sources.length, 0, 'nothing is saved before 导入')
    await click('导入')
    await until('the file is a source', async () => (await saved()).sources.length === 1)
    const file = (await saved()).sources[0]
    assert.equal(file.kind, 'file')

    // The same source gets a new file: a PDF timetable, checked by hand.
    await see(`document.querySelector('[aria-label^="换成新文件"]').click()`)
    await choose('school.pdf', 'application/pdf', pdfFixture())
    await until('the PDF is drawn', () =>
      see(
        `(() => { const canvas = document.querySelector('.paper canvas'); if (!canvas?.width) return false; const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height); let dark = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 3] && data[i] < 100) dark++; return dark > 100 })()`
      )
    )
    await until('a row to fill in', () => see(`document.querySelectorAll('.cells').length === 1`))
    await click('看学期安排')
    assert.ok(
      await see(`Boolean(document.querySelector('.pdf .main[aria-disabled=true]')?.dataset.tip)`),
      'says what is missing'
    )
    await type('[aria-label="第 1 周的周一"]', '2026-09-07')
    for (const [index, value] of ['PDF Math', '一', '1-16单', '08:05', '09:40', 'A203'].entries())
      await type('.cells input', value, index)
    await until('nothing is missing', () => see(`Boolean(document.querySelector('.pdf .main[aria-disabled=false]'))`))
    await shot(sheet, 'pdf-check')
    await click('看学期安排')
    await saw('新文件有 8 项日程')
    await click('换掉')
    await until('replaced in place', async () => {
      const { sources } = await saved()
      return sources.length === 1 && sources[0].id === file.id && sources[0].snapshot.sourceEventCount === 8
    })

    // Links that are asked for.
    for (const [path, reason] of [
      ['/timetable.pdf', '这是网页'],
      ['/unsupported', '不是日历'],
      ['/missing', '已经失效'],
      ['/forbidden', '没有权限']
    ])
      await refused('https://school.dayweave.test' + path, reason)
    assert.equal((await saved()).sources.length, 1)
    await add('https://school.dayweave.test/calendar')
    await until('the link is a source', async () => (await saved()).sources.length === 2)
    assert.equal(requests.get('/calendar'), 1, 'asked for once')
    // A link to a PDF opens the check; its private part is shown nowhere and nothing is saved.
    await add('https://school.dayweave.test/download?token=private')
    await until('the PDF of the link', () => see(`Boolean(document.querySelector('.pdf .cells'))`))
    assert.ok(!(await see('document.documentElement.outerHTML')).includes('token=private'))
    await click('取消')
    await until('back', () => see(`!document.querySelector('.pdf')`))
    assert.equal((await saved()).sources.length, 2)

    // Accounts.
    page.send('focus:google-state', { ...googleOff, configured: false })
    page.send('focus:microsoft-state', { ...account, configured: false, lists: [], tasks: [] })
    await until('both not set up', () => see(`document.querySelectorAll('.ways .row:not([disabled])').length === 3`))
    await click('Google 日历')
    await saw('这个版本连不了 Google')
    page.send('focus:google-state', googleOn)
    await until('its calendars', () => see(`document.querySelectorAll('[data-source=google] .cal5').length === 2`))
    assert.deepEqual(
      await see(
        `[...document.querySelectorAll('[data-source=google] .cal5')].map(item => [item.ariaPressed, item.disabled])`
      ),
      [
        ['true', false],
        ['false', true]
      ],
      'a busy-only calendar cannot be chosen'
    )
    page.send('focus:google-state', { ...googleOn, reconnectRequired: true })
    await saw('重新登录')
    page.send('focus:google-state', { ...googleOn, error: '没有网络，先显示上次的内容' })
    await saw('先显示上次的内容')
    await until('a red dot on the button', () => run(`Boolean(document.querySelector('.foot [data-dot]'))`))
    page.send('focus:google-state', googleOn)
    await until('no dot any more', () => run(`!document.querySelector('.foot [data-dot]')`))

    // Names: Esc keeps the old one, an empty one is refused, F2 and Enter work.
    await add('https://calendar.ticktick.com/ical/fixture.ics')
    await until('TickTick', async () => (await saved()).sources.length === 3)
    const tick = (await saved()).sources.find(source => source.provider === 'ticktick').id
    const row = `document.querySelector('[data-source="${tick}"]')`
    const field = `[data-source="${tick}"] input`
    const key = (selector, name) =>
      see(
        `document.querySelector(${JSON.stringify(selector)}).dispatchEvent(new KeyboardEvent('keydown', { key: '${name}', bubbles: true }))`
      )
    await until('its row', () => see(`Boolean(${row})`))
    const rename = async (value, end) => {
      await key(`[data-source="${tick}"] .sw`, 'F2')
      await until('the name field', () => see(`Boolean(document.querySelector(${JSON.stringify(field)}))`))
      await type(field, value)
      await key(field, end)
    }
    const named = name => until(name, () => see(`${row}.querySelector('b')?.textContent === ${JSON.stringify(name)}`))
    await rename('不要的名称', 'Escape')
    await named('TickTick')
    await rename('   ', 'Enter')
    await saw('写个名称')
    await type(field, '  工作安排 ')
    await key(field, 'Enter')
    await named('工作安排')
    assert.ok(!(await text()).includes('写个名称'), 'the message goes with the mistake')
    await run(`window.focusControls.refreshCalendarLink('${tick}').then(() => true)`)
    await named('工作安排')

    // The switch hides a source and is kept.
    const hidden = () => run(`JSON.parse(localStorage.getItem('dayweave.calendar.hidden-sources.v1') ?? '[]')`)
    await see(`${row}.querySelector('.sw').click()`)
    await until('hidden', async () => (await hidden()).includes(tick))
    await see(`${row}.querySelector('.sw').click()`)
    await until('shown', async () => !(await hidden()).includes(tick))
    await shot(sheet, 'sources-full')

    if (process.env.DAYWEAVE_TEST_PDF) {
      await choose('university.pdf', 'application/pdf', readFileSync(process.env.DAYWEAVE_TEST_PDF).toString('base64'))
      await until('12 classes', () => see(`document.querySelectorAll('.cells').length === 12`))
      assert.equal(
        await see(`document.querySelector('[aria-label="第 1 周的周一"]').value`),
        '',
        'the date is never guessed'
      )
      assert.equal(await see(`document.querySelectorAll('.unt [aria-checked=true]').length`), 1)
      await type('[aria-label="第 1 周的周一"]', '2026-09-07')
      await click('看学期安排')
      await saw('164 项日程')
      await saw('1 条待办')
      await click('取消')
    }

    // Removal asks first, and 留着 keeps it.
    await click('移除 工作安排')
    await saw('也会消失')
    await click('留着')
    assert.equal((await saved()).sources.length, 3)
    await click('移除 工作安排')
    await click('移除')
    await until('removed', async () => (await saved()).sources.length === 2)
    page.send('focus:google-state', googleOff)
    await until('Google is gone', () => see(`!document.querySelector('[data-source=google]')`))
    await see(`document.querySelectorAll('[aria-label^="改名"]')[0].click()`)
    await until('the name field', () => see(`Boolean(document.querySelector('.conh input'))`))
    await type('.conh input', '我的课表')
    await key('.conh input', 'Enter')
    await saw('我的课表')

    // Names are kept on this computer.
    const names = await run(`localStorage.getItem('dayweave.source-names.v1')`)
    assert.match(names ?? '', /我的课表/)
    press('close')
  },
  { quiet: true }
)
