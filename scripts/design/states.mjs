// Every numbered picture of the final mocks (docs/plans/DW-027-mocks), and how the app gets there
// by itself: from the mocks' own made-up data and by real presses, drags and typing. A picture that
// is missing here fails the check.
import { plainPdf, timetable } from './pdf.mjs'

const DAY = 86_400_000,
  MINUTE = 60_000
const pad = value => String(value).padStart(2, '0')
const clock = minute => pad(Math.floor(minute / 60)) + ':' + pad(minute % 60)
export const WEDNESDAY = new Date(2026, 11, 23).getTime()
const MONDAY = WEDNESDAY - 2 * DAY
const key = time => {
  const day = new Date(time)
  return [day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join('-')
}
const id = number => `link-00000000-0000-4000-8000-${String(number).padStart(12, '0')}`
const SCHOOL = id(1),
  FILE = id(2)
const PANEL = '.panel',
  WEEK = '.week'

// ---- the mocks' data as the app gets it ----
/** `昨天`, `周五`, `1 月 4 日`, `今天 18:00` as the days they are on the mocks' Wednesday. */
function dueOf(text) {
  if (!text) return {}
  const [, time] = / (\d\d:\d\d)$/.exec(text) ?? [],
    word = text.replace(/ \d\d:\d\d$/, ''),
    date = /^(\d+) 月 (\d+) 日$/.exec(word),
    near = { 昨天: -1, 今天: 0, 明天: 1 }[word]
  const day = date
    ? new Date(date[1] === '12' ? 2026 : 2027, date[1] - 1, date[2]).getTime()
    : near !== undefined
      ? WEDNESDAY + near * DAY
      : MONDAY + '一二三四五六日'.indexOf(word.at(-1)) * DAY
  const dueAt = time && day + (Number(time.slice(0, 2)) * 60 + Number(time.slice(3))) * MINUTE
  return { dueDate: key(day), ...(dueAt ? { dueAt } : {}) }
}
const task = ([title, due]) => ({
  id: 'task-' + title,
  title,
  provider: 'microsoft-todo',
  listId: 'l0',
  listName: '任务',
  ...dueOf(due)
})
const EMPTY = {
  configured: false,
  sourceLabel: '',
  events: [],
  tasks: [],
  lastSynced: null,
  refreshing: false,
  error: ''
}

/**
 * `weeks`: the mocks' lists of seven days, by how many weeks they are ahead. What they call the
 * user's own goes to the storage, the rest to the school's calendar.
 */
export function world(mock, options = {}) {
  const { at = 642, weeks = { 0: mock.WEEK }, allDay = {}, todo = [], done = [], storage = {}, answers = {} } = options
  const {
    google,
    file,
    school = {},
    microsoft = {},
    links = [],
    notes = {},
    none = false,
    startup,
    updates,
    shortcuts
  } = options
  const now = WEDNESDAY + at * MINUTE,
    entries = [],
    events = [],
    whole = []
  for (const [ahead, days] of Object.entries(weeks))
    days.forEach((list, index) => {
      const day = MONDAY + (7 * ahead + index) * DAY
      for (const [order, { s, e, title, place }] of list.entries()) {
        const name = `${ahead}-${index}-${order}`
        if (mock.OWN.includes(title))
          entries.push({
            id: 'own-' + name,
            title,
            date: key(day),
            kind: 'block',
            startTime: clock(s),
            endTime: clock(e),
            completed: false,
            ...(place && { location: place })
          })
        else
          events.push({
            id: 'class-' + name,
            title,
            start: day + s * MINUTE,
            end: day + e * MINUTE,
            source: 'subscription',
            calendarName: '学校课表',
            location: place,
            description: notes[title]
          })
      }
    })
  for (const [ahead, list] of Object.entries(allDay))
    for (const { id: name, title, d, n, src, place, notes: text } of list) {
      const [first, last] = [d, n].map(index => MONDAY + (7 * ahead + index) * DAY)
      if (src === 'own') whole.push({ id: 'own-' + name, title, first: key(first), last: key(last) })
      else
        events.push({
          id: 'day-' + name,
          title,
          start: first,
          end: last + DAY,
          allDay: true,
          source: 'subscription',
          calendarName: '学校课表',
          location: place,
          description: text
        })
    }
  const ago = minutes => now - minutes * MINUTE
  const feed = (name, more = {}, kind = 'feed') => ({
    provider: 'ical',
    kind,
    snapshot: { ...EMPTY, configured: true, calendarName: name, sourceLabel: name, lastSynced: ago(3), ...more }
  })
  const account = {
    configured: true,
    connected: false,
    authorizing: false,
    refreshing: false,
    reconnectRequired: false
  }
  const state = {
    feed: EMPTY,
    ticktick: EMPTY,
    google: {
      ...account,
      calendars: [],
      events: [],
      lastSynced: null,
      error: '',
      ...(google && { connected: true, lastSynced: ago(3), calendars: calendars(mock.GCAL), ...google })
    },
    microsoft: {
      ...account,
      lists: [],
      tasks: [],
      lastSynced: null,
      error: '',
      ...(!none &&
        microsoft && {
          connected: true,
          lastSynced: ago(1),
          lists: mock.MLIST.map(([name, on], index) => ({ id: 'l' + index, name, selected: Boolean(on) })),
          tasks: [...todo, ...done].map(task),
          ...microsoft
        })
    },
    links: {
      error: '',
      sources: [
        ...(none || !school ? [] : [{ id: SCHOOL, ...feed('学校课表', { events, ...school }) }]),
        ...(file ? [{ id: FILE, ...feed('考试安排.ics', { events: exams(mock, 6), ...file }, 'file') }] : []),
        ...links.map(({ name, file = false }, index) => ({
          id: id(index + 10),
          ...feed(
            name,
            { lastSynced: ago(8), sourceLabel: name.startsWith('Google') ? 'calendar.google.com' : name },
            file ? 'file' : 'feed'
          )
        }))
      ]
    }
  }
  return {
    now,
    storage: {
      'dayweave.entries.v1': none ? [] : entries,
      'dayweave.all-day.v1': whole,
      'dayweave.hints.seen.v1': { icon: true },
      'dayweave.sources.order.v1': [SCHOOL, 'google', FILE, 'microsoft'],
      'dayweave.tasks.completed.v1': Object.fromEntries(
        done.map((item, index) => ['task-' + item[0], now - (index + 1) * MINUTE])
      ),
      ...storage
    },
    sources: { state, answers, startup, updates, shortcuts }
  }
}
const calendars = list =>
  list.map(([name, on, off], index) => ({
    id: 'g' + index,
    name: name.replace(/（.*）$/, ''),
    selected: Boolean(on),
    primary: !index,
    accessRole: off ? 'freeBusyReader' : 'owner'
  }))
/** `9 月 7 日 08:00`: from September on it is 2026, before that 2027. */
const startOf = when => {
  const [month, day, hour, minute] = when.match(/\d+/g).map(Number)
  return new Date(month > 8 ? 2026 : 2027, month - 1, day, hour, minute).getTime()
}
/** What Rust would say of a file with the lines the mocks draw. Their headings are the page's own work. */
const looked = (name, lines) => {
  const all = lines.filter(([title]) => title),
    tasks = all.filter(([, when]) => when === '待办').map(([title]) => title),
    events = all
      .filter(([, when]) => when !== '待办')
      .map(([title, when]) => ({ title, start: startOf(when), allDay: false }))
  return {
    token: 'looked',
    name,
    eventCount: events.length,
    taskCount: tasks.length,
    events,
    tasks,
    warnings: [],
    error: ''
  }
}
/** The exams of the mocks as events of a file that is taken in; past three they come again a month later. */
const exams = ({ EXAMS2 }, count) => {
  const { events } = looked('', EXAMS2.slice(0, 3))
  return Array.from({ length: count }, (_, index) => {
    const { title, start } = events[index % 3],
      at = start + (index > 2 ? 30 * DAY : 0)
    return { id: 'exam-' + index, title, start: at, end: at + 120 * MINUTE, source: 'subscription' }
  })
}
const ownId = (day, start) => `local:own-0-${day}:${key(MONDAY + Number(day[0]) * DAY)}:${clock(start)}`

// ---- presses ----
const openPanel = async app => {
  await app.press('icon')
  await app.until('the panel', `Number(getComputedStyle(document.querySelector('.panel')).opacity) === 1`)
}
const openWeek = async (app, ahead = 0) => {
  await app.press('toggle-week')
  await app.until('the week', `document.querySelector('.beside .week .day')?.offsetHeight > 0`)
  await app.fit()
  for (let i = 0; i < ahead; i++) await app.click('.whead .ctl | 下一周')
}
const openSources = async app => {
  await openPanel(app)
  await app.click('.foot .ctl:nth-child(2)')
  await app.until('设置', `document.querySelector('.beside .conn')?.offsetHeight > 0`)
  await app.fit()
}
/** A place in the hours of a day; `page`: the first minute on show. */
const slot = async (app, day, minute, page = 480) => {
  const { x, top, height } = await app.where(`.day[data-day="${day}"]`)
  return { x, y: top + ((minute - page) / 840) * height + 1 }
}
const tap = async (app, day, minute, page) => app.click(await slot(app, day, minute, page))
const refuse = app => app.run('void (window.checks.refuse = true)')
const fill = async (app, { title, start, end }) => {
  if (title !== undefined) await app.type('.pop .fld | 名称', title)
  if (start) await app.type('.pop .fld | 开始', start)
  if (end) await app.type('.pop .fld | 结束', end)
}
const openMonth = app => app.click('.pop .ctl | 打开月历')
const pickDay = (app, name) => app.click('.mdays button | ' + name)
const save = app => app.click('.pop .ctl | 保存')
const LINK = 'https://a.example/cal.ic',
  WRONG = 'https://ticktick.com/web'
const paste = async (app, address) => {
  await app.type('.paste input', address)
  await app.click('.paste .ctl')
}
const chooseFile = async (app, name, type, base64, opener = '.box6') => {
  if (opener.startsWith('.con ')) await app.hover('.con | 考试安排.ics')
  await app.click(opener)
  await app.do((...args) => window.checks.file(...args), name, type, base64)
}
const ICS = Buffer.from('BEGIN:VCALENDAR\r\nEND:VCALENDAR').toString('base64')
const choosePdf = async (app, base64) => {
  await openSources(app)
  await chooseFile(app, '课表.pdf', 'application/pdf', base64)
  await app.until('核对课表', `document.querySelector('.pdf .whead')?.offsetHeight > 0`)
}
const pdfRead = app => app.until('the PDF is read', `Boolean(document.querySelector('.row.add'))`, 15000)
/** What is wrong in the table is typed anew, as the user would. */
const fillTable = async (app, rows) => {
  // The timetable needs a larger window: Rust gives it as soon as the page asks, here `fit` does.
  await app.until(
    'the timetable beside the panel',
    `document.querySelector('.pdf').getBoundingClientRect().right <= document.querySelector('.panel').getBoundingClientRect().left`
  )
  await app.fit()
  const cells = rows.flat(),
    now = await app.run(`[...document.querySelectorAll('.cells input')].map(input => input.value)`)
  for (const [index, value] of cells.entries())
    if (value !== now[index])
      await app.type(`.cells:nth-of-type(${Math.floor(index / 6) + 1}) input >> ${index % 6}`, value)
}

// ---- the table ----
const only = (days, wanted) => days.map(day => day.filter(wanted))
const not = reason => ({ reason })
const SCREEN = 'only the real screen shows it: check_shell'
const EMPTY_WEEK = [[], [], [], [], [], [], []]

export function states(mock) {
  const { WEEK: days, NEXT, TODO, LONG, ALLDAY } = mock
  const full = { google: {}, file: {} }
  const list = {}
  /** `parts`: what is compared, the first gives the corner. `apart`: inside them, not compared, with the reason. */
  const state = (name, options, go, more = {}) =>
    (list[name] = { parts: [PANEL], go, ...more, world: () => world(mock, options) })
  const panel = (name, options, more, then = async () => {}) =>
    state(
      name,
      options,
      async app => {
        await openPanel(app)
        await then(app)
      },
      more
    )
  const week = (name, options, then = async () => {}, more = {}, ahead = 0) =>
    state(
      name,
      options,
      async app => {
        await openWeek(app, ahead)
        await then(app)
      },
      { parts: [WEEK], ...more }
    )
  const sources = (name, options, then = async () => {}, more = {}) =>
    state(
      name,
      options,
      async app => {
        await openSources(app)
        await then(app)
      },
      { parts: ['.conn'], ...more }
    )
  const text = (name, options, then, more = {}) =>
    state(
      name,
      { ...options, storage: { 'dayweave.words.v1': true, ...options.storage } },
      async app => {
        await app.until('the text', `Boolean(window.checks.text?.document.querySelector('.tbt'))`)
        if (then) await then(app)
      },
      { parts: ['.tbt'], page: 'text', ...more }
    )
  const without = wanted => days.map((day, index) => (index === 2 ? day.filter(wanted) : day)),
    nothing = { weeks: { 0: EMPTY_WEEK } }

  // S-01 the text in the taskbar
  text('S-01.01', {})
  text('S-01.02', { at: 912 })
  text('S-01.03', { at: 700 })
  text('S-01.04', { at: 1260 })
  text('S-01.05', { ...nothing, todo: [['还实验室钥匙', '今天']] })
  text('S-01.06', { ...nothing, todo: [TODO[1]] })
  list['S-01.08'] = {
    parts: [],
    world: () => world(mock, { ...nothing, storage: { 'dayweave.words.v1': true } }),
    go: app => app.until('the icon', 'Boolean(window.checks.status)'),
    noText: true
  }
  text('S-01.09', { none: true })
  text('S-01.11', { school: { error: '没有网络，先显示上次的内容' } })
  text('S-01.14', { ...nothing, todo: [['交概率论作业', '昨天']] })
  text('S-01.15', { ...nothing, todo: [['整理课程笔记', '']] })
  text('S-01.17', {}, app => app.textPointer('hover'))
  text('S-01.18', {}, app => app.textPointer('focus'))
  text('S-01.19', {}, app => app.textPointer('press'))
  // The icon: its pixels against the mock's drawing.
  const icon = (name, options, more = {}) =>
    (list[name] = {
      parts: [],
      icon: true,
      world: () => world(mock, options),
      go: app => app.until('the icon', 'Boolean(window.checks.status)'),
      ...more
    })
  icon('S-01.21', { at: 700 })
  icon('S-01.22', {})
  icon('S-01.23', { school: { error: '没有网络' } })
  icon('S-01.24', nothing)
  icon('S-01.25', {}, { tip: true })
  panel('S-01.26', { todo: TODO }, { corner: true })
  list['S-01.27'] = not('the menu is the system’s own')
  // The first start: the panel comes by itself, and Rust is asked to put the icon outside ^.
  state('S-01.28', { none: true, storage: { 'dayweave.hints.seen.v1': {} } }, async app => {
    await app.until('the panel', `Number(getComputedStyle(document.querySelector('.panel')).opacity) === 1`)
    await app.until('the icon outside ^', 'window.checks.outside === 1')
  })
  for (const number of [29, 30, 31, 32, 33, 34, 35, 36]) list['S-01.' + number] = not(SCREEN)
  state(
    'S-01.37',
    { todo: TODO, storage: { 'dayweave.words.v1': true } },
    async app => {
      await app.until('the text', `Boolean(window.checks.place && window.checks.text?.document.querySelector('.tbt'))`)
      await app.run(`window.checks.text.document.querySelector('.tbt').click()`)
      await app.until('the panel', `Number(getComputedStyle(document.querySelector('.panel')).opacity) === 1`)
    },
    { corner: true }
  )
  panel('S-01.38', { weeks: { 0: without(event => event.title === '数据结构与算法') } }, { dark: 'S-01.38 dark' })

  // S-02 the panel
  panel('S-02.01', { todo: TODO })
  const long = days.map((day, index) =>
    index === 2 ? day.map(event => (event.title === '复习概率论第六章' ? { ...event, s: 965, e: 1055 } : event)) : day
  )
  panel('S-02.02', {
    at: 958,
    weeks: { 0: long },
    todo: TODO.slice(1),
    storage: { 'dayweave.focus.extended.v1': { [ownId('2-3', 900)]: WEDNESDAY + 975 * MINUTE } }
  })
  panel('S-02.03', { at: 912, todo: TODO.slice(0, 4) })
  panel('S-02.04', { at: 700, todo: TODO.slice(2) })
  panel('S-02.05', { at: 760, todo: TODO }, {}, app => app.click('.job > b | ' + TODO[1][0]))
  const three = [
    ['买实验报告纸', ''],
    ['还图书馆的书', ''],
    ['交体测表', '']
  ]
  panel('S-02.06', { todo: LONG, done: three }, { panelMax: true })
  panel(
    'S-02.07',
    {
      weeks: { 0: days },
      todo: [['英语演讲稿第二版', '周六']],
      done: [
        ['交概率论作业', '昨天'],
        ['准备下周的小组讨论', '周五'],
        ['整理课程笔记', '']
      ],
      storage: { 'dayweave.focus.completed.v1': { 'class-0-2-0': WEDNESDAY + 642 * MINUTE - 2.5 * MINUTE } }
    },
    {},
    app => app.click('.row.fin')
  )
  panel('S-02.08', { none: true })
  panel('S-02.09', { todo: TODO, school: { error: '没有网络，先显示上次的内容' } })
  const alone = { 0: without(event => event.title === '数据结构与算法') }
  panel('S-02.10', { weeks: alone, todo: TODO }, { pointer: true }, app => app.hover('.job | ' + TODO[2][0]))
  panel('S-02.11', { todo: TODO.slice(0, 4), done: [['还图书馆的书', '']] })
  panel('S-02.12', { todo: TODO }, {}, async app => {
    await refuse(app)
    await app.click(`.job .mk.ctl | 完成 ${TODO[1][0]}`)
  })
  panel('S-02.13', { none: true, answers: { getGoogle: 'never' } })
  panel('S-02.15', { at: 1260, todo: TODO.slice(3) })
  const guitar = { s: 870, e: 990, title: '吉他社排练', place: '活动中心' }
  panel('S-02.16', { at: 912, weeks: { 0: days.map((day, index) => (index === 2 ? [...day, guitar] : day)) } })
  panel('S-02.17', {
    ...nothing,
    todo: [
      ['交概率论作业', '今天 23:59'],
      ['给社团发排练通知', '今天 18:00'],
      ['办理寒假留校登记', '1 月 8 日']
    ],
    storage: { 'dayweave.focus.task.v1': 'task-交概率论作业' }
  })
  panel('S-02.18', { todo: LONG }, { panelMax: true })
  panel('S-02.20', { todo: TODO.slice(0, 3) }, {}, app => app.click('.row[aria-expanded] | 概率论与数理统计习题课'))
  panel('S-02.21', nothing)
  panel('S-02.22', { todo: TODO.slice(0, 3) }, { pointer: true }, async app => {
    const { x, top } = await app.where(PANEL)
    await app.hover({ x, y: top + 10 })
  })

  const longer = { 'dayweave.focus.extended.v1': { 'class-0-2-1': WEDNESDAY + 710 * MINUTE } }
  panel('S-02.23', { todo: TODO.slice(0, 3), storage: longer })

  // S-03 the week
  const both = { 0: days, 1: NEXT }
  week('S-03.01', {})
  week('S-03.02', { weeks: both, allDay: { 1: ALLDAY[0] } }, undefined, {}, 1)
  week('S-03.03', {}, undefined, {}, 4)
  week(
    'S-03.04',
    {
      weeks: { 0: days, 1: only(NEXT, event => mock.OWN.includes(event.title)) },
      todo: TODO,
      google: { lastSynced: null, refreshing: true }
    },
    undefined,
    { parts: [WEEK, PANEL] },
    1
  )
  week('S-03.05', { todo: TODO, school: { error: '没有网络，先显示上次的内容' } }, undefined, { parts: [WEEK, PANEL] })
  week('S-03.06', {}, app => app.click('.ev | 计算机组成原理实验'))
  week('S-03.07', {}, app => app.click('.ev | 英语角'))
  week('S-03.08', {}, async app => {
    await tap(app, 4, 960)
    await fill(app, { title: '看电影', start: '18:00', end: '17:00' })
    await save(app)
  })
  const dragJob = drop => async app => {
    const from = await app.where('.job > b | 准备下周的小组讨论')
    await app.drag(from, await slot(app, 3, 1140), drop)
  }
  // The chip hangs on the pointer: its place is compared with the mocks' working part below.
  week('S-03.09', { todo: TODO }, dragJob(false), { apart: ['.held'], pointer: true })
  week('S-03.10', { todo: TODO }, dragJob(true))
  week('S-03.11', { todo: TODO }, async app => {
    await refuse(app)
    await dragJob(true)(app)
  })
  const small = async app => {
    const corner = await app.where('.pull.xy'),
      { width, height } = await app.where(WEEK)
    await app.drag(
      corner,
      { x: corner.x + width - app.mock[WEEK].width, y: corner.y + height - app.mock[WEEK].height },
      true
    )
  }
  week('S-03.12', {}, small)
  const { EARLY, NIGHT } = mock
  week('S-03.13', { weeks: { 0: EARLY } })
  week('S-03.14', { weeks: { 0: EARLY } }, app => app.click('.hours .ctl | 更早'))
  week('S-03.15', {}, async app => app.drag(await slot(app, 4, 960), await slot(app, 4, 1080), false), {
    pointer: true
  })
  const move = (title, day, minute) => async app => {
    const { x, top } = await app.where('.ev | ' + title),
      to = await slot(app, day, minute)
    await app.drag({ x, y: top + 3 }, { x: to.x, y: to.y + 2 }, false)
  }
  const stretch = (title, day, minute) => async app => {
    const { x, top, height } = await app.where('.ev | ' + title)
    await app.drag({ x, y: top + height - 3 }, await slot(app, day, minute), false)
  }
  week('S-03.16', {}, move('英语角', 5, 840), { pointer: true })
  week('S-03.17', {}, stretch('英语角', 5, 750), { pointer: true })
  week('S-03.18', {}, async app => app.click(await slot(app, 1, 750), 'right'))
  week('S-03.20', { notes: { 计算机组成原理实验: mock.NOTES } }, app => app.click('.ev | 计算机组成原理实验'))
  week('S-03.21', { weeks: both, allDay: { 1: ALLDAY[0] } }, app => app.click('.ad .ev'), {}, 1)
  week('S-03.22', { allDay: { 0: ALLDAY[1] } }, async app => {
    await app.click('.ad .ev')
    await app.click('.titles button | 英语四级报名截止')
  })
  // A to-do gets its time by the keyboard: Thursday, picked in the month.
  const planned =
    (then = async () => {}) =>
    async app => {
      await app.hover('.job | 英语演讲稿第二版')
      await app.click('.job .ctl | 给 英语演讲稿第二版 排时间')
      await fill(app, { start: '15:00', end: '16:00' })
      await openMonth(app)
      await pickDay(app, '12 月 24 日 周四')
      await then(app)
    }
  week('S-03.23', { todo: TODO }, planned())
  week('S-03.25', {}, async app => {
    await tap(app, 4, 840)
    await fill(app, { start: '16:00', end: '17:00' })
    await save(app)
  })
  week('S-03.26', {
    weeks: {
      0: days.map(day =>
        day.map(event => (mock.OWN.includes(event.title) ? event : { ...event, title: '忙碌', place: '' }))
      )
    }
  })
  week('S-03.28', {}, async app => {
    const edge = await app.where('.pull.y'),
      { height } = await app.where(WEEK)
    await app.drag(edge, { x: edge.x, y: edge.y + height - app.mock[WEEK].height }, true)
  })
  week('S-03.29', { todo: TODO }, app => app.click('.whead .ctl | 新建日程'), { parts: [WEEK, PANEL] })
  week('S-03.30', {}, async app => {
    await app.click('.ev | 英语角')
    await app.click('.pop .ctl | 删除')
  })
  const night = NIGHT.map(day => day.map(event => ({ ...event, lit: 0 })))
  week('S-03.31', {}, async app => {
    await tap(app, 3, 720)
    await fill(app, { title: '看球赛', start: '02:00', end: '03:00' })
    await save(app)
  })
  week('S-03.32', { weeks: { 0: night } })
  week('S-03.33', { weeks: { 0: EARLY } }, app => app.click('.hours .ctl | 更晚'))
  const threeDays = { 0: ALLDAY[1].slice(0, 3) }
  const friday = async app => {
    await app.click('.adnew >> 3')
    await fill(app, { title: '回家' })
    await openMonth(app)
  }
  const home = async app => {
    await friday(app)
    await pickDay(app, '12 月 27 日 周日')
  }
  week('S-03.34', { allDay: threeDays }, home)
  week('S-03.35', { allDay: threeDays }, async app => {
    await home(app)
    await save(app)
  })
  week('S-03.36', {}, stretch('还书', 4, 840), { pointer: true })
  week('S-03.37', { todo: TODO }, planned(openMonth))
  week(
    'S-03.38',
    { todo: TODO },
    planned(async app => {
      await openMonth(app)
      await app.click('.mname')
    })
  )
  week('S-03.39', { allDay: threeDays }, friday)
  week('S-03.40', { todo: TODO }, async app => {
    await small(app)
    await planned(openMonth)(app)
  })

  // An own all-day event, dragged from Friday to Tuesday: in the row of the days, and over the hours.
  const dinner = {
    allDay: { 0: ALLDAY[1] },
    storage: {
      'dayweave.all-day.v1': [{ id: 'dinner', title: '回家吃饭', first: '2026-12-25', last: '2026-12-25' }]
    }
  }
  const carried = { apart: ['.held'], pointer: true }
  week(
    'S-03.41',
    dinner,
    async app => {
      const from = await app.where('.ad .ev | 回家吃饭')
      await app.drag(from, { x: (await slot(app, 1, 840)).x, y: from.y }, false)
    },
    carried
  )
  week(
    'S-03.42',
    dinner,
    async app => app.drag(await app.where('.ad .ev | 回家吃饭'), await slot(app, 1, 840), false),
    carried
  )
  // The other way, and one of a calendar.
  week(
    'S-03.43',
    { allDay: { 0: ALLDAY[1] } },
    async app => {
      const { x, top } = await app.where('.ev | 英语角'),
        { y } = await app.where('.ad .ev | 校运会')
      await app.drag({ x, y: top + 3 }, { x: (await slot(app, 1, 840)).x, y }, false)
    },
    { pointer: true }
  )
  week(
    'S-03.44',
    { allDay: { 0: ALLDAY[1] } },
    async app => app.drag(await app.where('.ad .ev | 校运会'), await slot(app, 1, 840), false),
    carried
  )

  // S-04 settings
  sources('S-04.01', { none: true }, undefined, { parts: ['.conn', PANEL] })
  sources('S-04.02', { ...full, todo: TODO }, undefined, { parts: ['.conn', PANEL] })
  sources('S-04.03', full, app => app.hover('.con | 学校课表'), { pointer: true })
  const one = mock.GCAL.map(([name, , off], index) => [name, index === 0, off])
  const signedIn = google => ({ ...google, connected: true, calendars: calendars(one) })
  const base = world(mock, {})
  sources(
    'S-04.04',
    { microsoft: false, answers: { connectGoogle: signedIn({ ...base.sources.state.google, lastSynced: base.now }) } },
    app => app.click('.ways .row | Google 日历')
  )
  sources('S-04.05', { answers: { addCalendarLink: 'never' } }, app => paste(app, LINK))
  sources('S-04.06', { answers: { connectGoogle: 'never' } }, app => app.click('.ways .row | Google 日历'))
  sources('S-04.07', { microsoft: false }, app => paste(app, WRONG))
  sources('S-04.08', {
    google: { reconnectRequired: true, lastSynced: base.now - DAY },
    microsoft: { error: '服务器没有回应，先显示上次的内容', lastSynced: base.now - 300 * MINUTE }
  })
  const stale = { error: '没有网络，先显示上次的内容', lastSynced: base.now - 120 * MINUTE }
  sources('S-04.09', { google: stale, file: {}, school: stale, microsoft: stale }, undefined, { offline: true })
  const exam = looked('考试安排.ics', mock.EXAMS2),
    semester = looked('2026 秋季课表', mock.TERM)
  sources('S-04.10', { answers: { previewCalendarFile: exam } }, app =>
    chooseFile(app, '考试安排.ics', 'text/calendar', ICS)
  )
  sources('S-04.11', { ...full, storage: { 'dayweave.calendar.hidden-sources.v1': [FILE] } })
  sources('S-04.13', full, async app => {
    await app.hover('.con | 学校课表')
    await app.click('.con .ctl | 改名 学校课表')
  })
  sources('S-04.14', full, async app => {
    await app.hover('.con | 考试安排.ics')
    await app.click('.con .ctl | 移除 考试安排.ics')
  })
  const added = base.sources.state.links.sources[0]
  sources(
    'S-04.15',
    {
      answers: {
        addCalendarLink: {
          error: '',
          addedId: id(3),
          sources: [
            added,
            {
              ...added,
              id: id(3),
              snapshot: { ...added.snapshot, events: [], calendarName: '教务日历', lastSynced: base.now }
            }
          ]
        }
      }
    },
    app => paste(app, LINK)
  )
  const many = [
    ...mock.GCAL.slice(0, 4),
    ...Array.from({ length: 18 }, (_, index) => ['班级日历 ' + (index + 1), index < 17])
  ]
  sources('S-04.17', { microsoft: false, google: { calendars: calendars(many) } }, app => app.click('.cal5 | 生日'))
  sources('S-04.18', { microsoft: false, google: { calendars: [], lastSynced: null } })
  sources('S-04.19', { microsoft: false, google: { connected: false, configured: false } }, app =>
    app.click('.ways .row | Google 日历')
  )
  const others = ['社团日历', '图书馆讲座', 'Google 日历 2', '校历.ics', '实习安排', '校队训练.ics'].map(name => ({
    name,
    file: name.endsWith('.ics')
  }))
  sources('S-04.20', { ...full, links: others })
  sources('S-04.21', { school: { importWarnings: ['有 2 项重复日程认不了，没有显示'] } })
  sources('S-04.22', { microsoft: false, answers: { previewCalendarFile: 'never' } }, app =>
    chooseFile(app, '考试安排.ics', 'text/calendar', ICS)
  )
  sources('S-04.23', { microsoft: false }, app => chooseFile(app, '课表.docx', 'application/msword', ICS))
  const six = mock.EXAMS2.slice(0, 6),
    exchanged = looked('考试安排.ics', [...six, ...six.slice(0, 2)])
  sources('S-04.24', { ...full, answers: { previewCalendarFile: exchanged } }, app =>
    chooseFile(app, '考试安排.ics', 'text/calendar', ICS, '.con .ctl | 换成新文件 考试安排.ics')
  )
  const term = async app => {
    await choosePdf(app, timetable(mock.FULL))
    await pdfRead(app)
    await fillTable(app, mock.FULL)
    await app.type('.pdf .whead .fld', '2026-09-07')
    await app.click('.pdf .main')
    await app.until('the plan of the term', `document.querySelector('.conn')?.offsetHeight > 0`)
    await app.fit()
  }
  state('S-04.25', { answers: { previewCalendarFile: semester } }, term, {
    parts: ['.conn']
  })
  sources('S-04.26', {
    school: { importWarnings: ['这个链接不带课程名称。请在学校日历里改成共享“全部详情”，再复制一次'] }
  })
  sources('S-04.27', { ...full, links: others.slice(0, 4) })
  const expired = { reconnectRequired: true, lastSynced: base.now - DAY }
  const page = (name, then) => async app => {
    await app.click('.seg button | ' + name)
    if (then) await then(app)
  }
  sources('S-04.28', { google: expired, file: {} }, page('外观'))
  const whole = { ...full, todo: TODO },
    both2 = { parts: ['.conn', PANEL] }
  sources('S-04.29', whole, page('外观'), both2)
  /** To one end, by the keyboard. */
  const slide = async (app, name, key) => {
    await app.run(`document.querySelector('.srow input[aria-label="${name}"]').focus()`)
    await app.key(key)
  }
  sources(
    'S-04.30',
    whole,
    page('外观', async app => {
      await slide(app, '透明度', 'End')
      await slide(app, '颜色浓淡', 'End')
    }),
    both2
  )
  sources(
    'S-04.31',
    whole,
    page('外观', app => slide(app, '透明度', 'Home')),
    both2
  )
  sources('S-04.32', whole, page('外观'), { ...both2, glassOff: true })
  const general = (now, more, startup) => ({ ...whole, startup, updates: { auto: true, now, ...more } })
  const boot = { on: true, blocked: false }
  sources('S-04.33', general('newest'), page('通用'), both2)
  sources('S-04.34', general('found', { version: '0.4.0' }, boot), page('通用'))
  sources('S-04.35', general('loading', { percent: 40 }, boot), page('通用'))
  sources('S-04.36', general('failed', {}, { on: true, blocked: true }), page('通用'))
  const unfold = async app => {
    await app.until('what the file holds', `Boolean(document.querySelector('.rest6'))`)
    await app.click('.rest6')
  }
  const lookedAt = (name, options, answer, then, more) =>
    sources(
      name,
      { ...options, answers: { previewCalendarFile: answer } },
      async app => {
        await chooseFile(app, answer.name, 'text/calendar', ICS)
        if (then) await then(app)
      },
      more
    )
  lookedAt('S-04.37', {}, exam, unfold)
  lookedAt('S-04.38', {}, looked('下学期活动.ics', mock.TERM2), unfold)
  lookedAt('S-04.39', { none: true }, exam)
  state(
    'S-04.40',
    { none: true, answers: { previewCalendarFile: semester } },
    async app => {
      await term(app)
      await unfold(app)
    },
    { parts: ['.conn'] }
  )
  const held = { apart: ['.deskf'] }
  sources('S-04.41', {}, app => app.do(() => window.checks.over('.conn')), held)
  panel('S-04.42', { todo: TODO }, held, app => app.do(() => window.checks.over('.panel')))
  sources('S-04.43', { ...full, links: others }, app => app.do(() => window.checks.over('.conn')), held)
  sources(
    'S-04.44',
    { ...full, school: { lastSynced: base.now }, answers: { refreshGoogle: 'never', refreshMicrosoft: 'never' } },
    app => app.click('.conn .whead .ctl | 全部同步')
  )
  sources('S-04.45', { ...full, storage: { 'dayweave.sources.folded.v1': ['google'] } })
  /** What goes down and stays down; the page only hears of it, so no keys of this computer are meant. */
  const down = (app, keyCode, key) =>
    app.do(
      (keyCode, key) =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key, keyCode, ctrlKey: true, altKey: true })),
      keyCode,
      key
    )
  const record = app => app.click('.keys')
  sources(
    'S-04.46',
    general('newest'),
    page('通用', async app => {
      await record(app)
      await down(app, 18, 'Alt')
    })
  )
  sources(
    'S-04.47',
    { ...general('newest'), shortcuts: { taken: ['toggle-week'] } },
    page('通用', async app => {
      await record(app)
      await down(app, 68, 'd')
      await app.do(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'd', keyCode: 68 })))
    })
  )
  // The original on the left is another file than the mocks' drawing: only its frame counts.
  const pdf = (name, options, then, more = {}) =>
    state(
      name,
      options,
      async app => {
        await then(app)
        await app.fit()
      },
      { parts: ['.pdf'], apart: ['.paper > *'], ...more }
    )
  pdf('S-04.P1', {}, async app => {
    await choosePdf(app, timetable(mock.CLASSES))
    await pdfRead(app)
    await fillTable(app, mock.CLASSES)
    await app.type('.pdf .whead .fld', '2026-09-07')
  })
  pdf(
    'S-04.P2',
    {},
    async app => {
      await choosePdf(app, timetable(mock.CLASSES))
      await app.until('two pages', `Boolean(document.querySelector('.pgs'))`, 10000)
    },
    { held: true }
  )
  pdf('S-04.P3', {}, async app => {
    await choosePdf(app, plainPdf())
    await pdfRead(app)
  })
  pdf('S-04.P4', {}, async app => {
    await choosePdf(app, timetable(mock.FULL, ['形势与政策', '劳动教育']))
    await pdfRead(app)
    await fillTable(app, mock.FULL)
    await app.click('.unt .line | 劳动教育')
  })
  // 回去改 finds everything as it was filled in.
  pdf('S-04.P5', { answers: { previewCalendarFile: semester } }, async app => {
    await term(app)
    await app.click('.acts4 .pill | 回去改')
    await app.until('the table again', `document.querySelector('.pdf .whead')?.offsetHeight > 0`)
  })
  return list
}

/** Run in the mocks' page: every numbered picture, and the data the states above are made of. */
export function readMocks() {
  /* global NEXT, EARLY, NIGHT, TODO, LONG, ALLDAY, GCAL, MLIST, EXAMS2, TERM2, LESSONS, OWN, cls6, full6, WEEKS */
  const ids = [...document.querySelectorAll('[id^="S-"]')].map(element => element.id)
  for (const id of ids) {
    const at = document.getElementById(id),
      place = at.matches('figure') ? at : at.nextElementSibling
    const box = place.querySelector('.desk > .dw:not(.mbar)') ?? place.querySelector('.dw') ?? place
    box.setAttribute('data-check', id)
    // Both looks side by side.
    if (id === 'S-01.38') place.querySelectorAll('.d4')[1].setAttribute('data-check', id + ' dark')
  }
  const box = document.createElement('div')
  box.innerHTML = WEEKS[19][1]()
  const day = title => list => list.map(events => events.map(event => ({ ...event, title: event.title ?? title })))
  return {
    ids,
    WEEK: day('')(WEEK),
    NEXT,
    EARLY,
    NIGHT,
    TODO,
    LONG,
    ALLDAY,
    GCAL,
    MLIST,
    EXAMS2,
    TERM2,
    TERM: [...LESSONS, ['形势与政策', '待办']],
    OWN: [...OWN],
    CLASSES: cls6,
    FULL: full6,
    NOTES: box.querySelector('.desc').textContent
  }
}
