import type { FocusControls } from '../../shared/bridge'
import { dayKey, dayStart, shiftDay, mondayOf } from '../../shared/days'
import type { FocusEvent, SubscriptionSnapshot } from '../../shared/focus'
import { EMPTY_GOOGLE, type GoogleCalendarState } from '../../shared/google-calendar'
import type { CalendarLinksState } from '../../shared/import-links'
import { EMPTY_MICROSOFT, EMPTY_SUBSCRIPTION, type MicrosoftTodoState } from '../../shared/imports'

// Made-up calendars and tasks for the browser preview. No account and no
// network.

export const at = (day: string, clock: string) => dayStart(day)!.getTime() + minutes(clock) * 60_000
const minutes = (clock: string) => Number(clock.split(':')[0]) * 60 + Number(clock.split(':')[1])

function classes(monday: string): FocusEvent[] {
  const lessons: [number, string, string, string, string][] = [
    [0, '8:00', '9:35', '高等数学', '教学楼 A203'],
    [0, '10:00', '11:35', '概率论与数理统计', '教学楼 B102'],
    [0, '14:00', '15:35', '数据结构与算法', '机房 2'],
    [1, '8:00', '9:35', '大学英语', '教学楼 C301'],
    [1, '10:00', '11:35', '计算机组成原理', '信息楼 305'],
    [1, '16:00', '17:00', '体育', '体育馆'],
    [2, '8:00', '9:35', '高等数学', '教学楼 A203'],
    [2, '10:00', '11:35', '数据结构与算法', '信息楼 305'],
    [2, '14:00', '15:35', '概率论与数理统计习题课', '教学楼 B102'],
    [3, '8:00', '9:35', '大学英语', '教学楼 C301'],
    [3, '10:00', '11:35', '计算机组成原理', '信息楼 305'],
    [3, '14:00', '17:35', '计算机组成原理实验', '机房 4'],
    [4, '8:00', '9:35', '高等数学', '教学楼 A203'],
    [4, '10:00', '11:35', '概率论与数理统计', '教学楼 B102'],
    [5, '22:10', '24:30', '电影：放映会', '礼堂']
  ]
  const events: FocusEvent[] = lessons.map(([day, start, end, title, location], index) => ({
    id: `class-${monday}-${index}`,
    title,
    start: at(shiftDay(monday, day), start),
    end: at(shiftDay(monday, day), end),
    source: 'subscription',
    calendarName: '学校课表',
    location,
    description: index === 11 ? '第 8 周起在机房 4 上课。\n带上实验报告和学生证，迟到 15 分钟不能进机房。' : undefined
  }))
  for (const [from, to, title, location, description] of [
    [2, 3, '图书馆闭馆'],
    [4, 4, '交实验报告', '机房 4', '纸质版交给助教，封面写学号。电子版同时传到课程网站。'],
    [4, 4, '选课截止']
  ] as [number, number, string, string?, string?][])
    events.push({
      id: `day-${monday}-${title}`,
      title,
      start: dayStart(shiftDay(monday, from))!.getTime(),
      end: dayStart(shiftDay(monday, to + 1))!.getTime(),
      allDay: true,
      location,
      description,
      source: 'subscription',
      calendarName: '学校课表'
    })
  return events
}

type Shell =
  | 'preview'
  | 'setView'
  | 'setStatus'
  | 'dragPanel'
  | 'nudgePanel'
  | 'sizeWeek'
  | 'setLook'
  | 'setGlass'
  | 'openWindowsPage'
  | 'startup'
  | 'setLanguage'
  | 'shortcuts'
  | 'updates'
  | 'onUpdates'
  | 'showIcon'
  | 'quitMenu'
  | 'getSurroundings'
  | 'onSurroundings'
  | 'onPress'

/** Everything about sources. With `none` nothing is connected, as on a first run. */
export function madeUpSources(none = false): Omit<FocusControls, Shell> {
  const today = dayKey(Date.now()),
    monday = mondayOf(today)
  if (!localStorage.getItem('dayweave.entries.v1') && !none) {
    const entry = (id: string, day: string, startTime: string, endTime: string, title: string) => ({
      id,
      title,
      date: day,
      kind: 'block',
      startTime,
      endTime,
      completed: false
    })
    localStorage.setItem(
      'dayweave.entries.v1',
      JSON.stringify([
        entry('own-1', shiftDay(monday, 0), '19:00', '20:30', '吉他社排练'),
        entry('own-2', shiftDay(monday, 2), '15:00', '16:00', '小组讨论'),
        entry('own-3', shiftDay(monday, 4), '13:00', '13:15', '还书'),
        entry('own-4', shiftDay(monday, 5), '09:30', '11:30', '英语角')
      ])
    )
  }
  const school: SubscriptionSnapshot = {
    ...EMPTY_SUBSCRIPTION,
    configured: true,
    calendarName: '学校课表',
    sourceLabel: '课程日历',
    lastSynced: Date.now() - 3 * 60_000,
    events: [-7, 0, 7].flatMap(days => classes(shiftDay(monday, days)))
  }
  let google: GoogleCalendarState = none
    ? { ...EMPTY_GOOGLE, configured: true }
    : {
        ...EMPTY_GOOGLE,
        configured: true,
        connected: true,
        lastSynced: Date.now() - 3 * 60_000,
        calendars: [
          ['主日历', 'owner'],
          ['社团活动', 'reader'],
          ['生日', 'reader'],
          ['同学共享', 'freeBusyReader']
        ].map(([name, accessRole], index) => ({
          id: 'g' + index,
          name,
          selected: index < 2,
          primary: !index,
          accessRole
        }))
      }
  const task = (id: string, title: string, days: number | null) => ({
    id,
    title,
    provider: 'microsoft-todo' as const,
    listId: 'list',
    listName: '任务',
    ...(days === null ? {} : { dueDate: shiftDay(today, days) })
  })
  let microsoft: MicrosoftTodoState = none
    ? { ...EMPTY_MICROSOFT, configured: true }
    : {
        ...EMPTY_MICROSOFT,
        configured: true,
        connected: true,
        lastSynced: Date.now() - 60_000,
        lists: [
          { id: 'list', name: '任务', selected: true },
          { id: 'buy', name: '购物', selected: false }
        ],
        tasks: [
          task('t1', '交概率论作业', -1),
          task('t2', '数据结构实验报告三：平衡二叉树的插入与删除', 0),
          task('t3', '准备下周的小组讨论', 2),
          task('t4', '整理课程笔记', null)
        ]
      }
  let links: CalendarLinksState = {
    sources: none ? [] : [{ id: 'link-school', provider: 'ical', kind: 'feed', snapshot: school }],
    error: ''
  }
  const refused = '这是界面预览，连不了真实的账号'
  const later = <T>(value: T) => new Promise<T>(done => setTimeout(() => done(value), 600))
  const quiet = () => () => {}
  return {
    getSubscription: async () => EMPTY_SUBSCRIPTION,
    refreshSubscription: async () => EMPTY_SUBSCRIPTION,
    removeSubscription: async () => EMPTY_SUBSCRIPTION,
    setCalendarRange: async () => EMPTY_SUBSCRIPTION,
    onSubscription: quiet,
    getGoogle: async () => google,
    connectGoogle: () => later({ ...google, error: refused }),
    cancelGoogle: async () => google,
    refreshGoogle: () => later(google),
    disconnectGoogle: async () => (google = { ...EMPTY_GOOGLE, configured: true }),
    selectGoogleCalendars: async ids =>
      (google = { ...google, calendars: google.calendars.map(item => ({ ...item, selected: ids.includes(item.id) })) }),
    setGoogleRange: async () => google,
    onGoogle: quiet,
    getTickTick: async () => EMPTY_SUBSCRIPTION,
    refreshTickTick: async () => EMPTY_SUBSCRIPTION,
    removeTickTick: async () => EMPTY_SUBSCRIPTION,
    setTickTickRange: async () => EMPTY_SUBSCRIPTION,
    onTickTick: quiet,
    getMicrosoft: async () => microsoft,
    connectMicrosoft: () => later({ ...microsoft, error: refused }),
    cancelMicrosoft: async () => microsoft,
    refreshMicrosoft: () => later(microsoft),
    disconnectMicrosoft: async () => (microsoft = { ...EMPTY_MICROSOFT, configured: true }),
    selectMicrosoftLists: async ids =>
      (microsoft = {
        ...microsoft,
        lists: microsoft.lists.map(item => ({ ...item, selected: ids.includes(item.id) }))
      }),
    onMicrosoft: quiet,
    getCalendarLinks: async () => links,
    addCalendarLink: () => later({ ...links, error: refused }),
    refreshCalendarLink: () => later(links),
    removeCalendarLink: async id => (links = { sources: links.sources.filter(source => source.id !== id), error: '' }),
    setCalendarLinksRange: async () => links,
    // The browser's own file window: the second press does not close this one.
    chooseCalendarFile: open =>
      new Promise(done => {
        if (!open) return done(null)
        const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.ics,.ical,.pdf' })
        input.onchange = () => done(input.files?.[0] ?? null)
        input.oncancel = () => done(null)
        input.click()
      }),
    previewCalendarFile: async name => ({
      token: 'preview',
      name,
      eventCount: 6,
      taskCount: 2,
      events: school.events.slice(0, 6).map(({ title, start }) => ({ title, start, allDay: false })),
      tasks: ['打印准考证', '还图书馆的书'],
      warnings: [],
      error: ''
    }),
    commitCalendarFile: async () => ({ ...links, error: refused }),
    cancelCalendarFile: async () => {},
    onCalendarLinks: quiet
  }
}
