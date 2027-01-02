import { say } from './language'
import { clockAt, dayKey, daysBetween, mondayOf, monthDay, monthYear } from './days'

export interface CalendarFilePreview {
  token: string
  name: string
  /** How many there are, also of what is not listed. */
  eventCount: number
  taskCount: number
  /** By time; one that repeats is here once, at its first time. */
  events: { title: string; start: number; allDay: boolean }[]
  tasks: string[]
  warnings: string[]
  error: string
  existingId?: string
}
/** The term a timetable was read for: how many weeks have a class, and the Monday of week 1. */
export interface Term {
  weeks: number
  firstMonday: string
}
export type FileRow =
  | { kind: 'heading'; title: string }
  | { kind: 'event'; title: string; when: string; start: number }
  | { kind: 'task'; title: string }
/** Up to so many are listed without headings between them. */
const PLAIN = 12
/** A file as Rust hands it over. */
export function fileOf({ name, base64 }: { name: string; base64: string }) {
  const text = atob(base64),
    bytes = new Uint8Array(text.length)
  for (let at = 0; at < text.length; at++) bytes[at] = text.charCodeAt(at)
  return new File([bytes], name, /\.pdf$/i.test(name) ? { type: 'application/pdf' } : {})
}

/** What a file holds: the first three, all of it by month or week, and the words for what the three leave out. */
export function fileRows(
  { events, tasks, eventCount, taskCount }: Pick<CalendarFilePreview, 'events' | 'tasks' | 'eventCount' | 'taskCount'>,
  term: Term | null
): { few: FileRow[]; all: FileRow[]; rest: string } {
  const all: FileRow[] = [],
    plain = !term && events.length + tasks.length <= PLAIN
  let group = ''
  const under = (title: string) => {
    if (!plain && title !== group) all.push({ kind: 'heading', title: (group = title) })
  }
  for (const { title, start, allDay } of events) {
    const day = dayKey(start)
    if (term) {
      const monday = mondayOf(day)
      under(say`第 ${daysBetween(term.firstMonday, monday) / 7 + 1} 周，${monthDay(monday)}起`)
    } else under(monthYear(Number(day.slice(0, 4)), Number(day.slice(5, 7))))
    all.push({ kind: 'event', title, start, when: `${monthDay(day)} ${allDay ? say`全天` : clockAt(start)}` })
  }
  for (const title of tasks) {
    under(say`待办`)
    all.push({ kind: 'task', title })
  }
  const unlisted = eventCount + taskCount - events.length - tasks.length
  if (unlisted > 0) all.push({ kind: 'heading', title: say`另外 ${unlisted} 项没有列出，也会导入` })
  const few = all.filter(row => row.kind !== 'heading').slice(0, 3),
    lessons = term ? eventCount - few.length : 0,
    more = eventCount + taskCount - few.length
  return { few, all, rest: more <= 0 ? '' : lessons > 0 ? say`还有 ${lessons} 节` : say`还有 ${more} 项` }
}
export interface TimetableCourse {
  id: string
  title: string
  weekday: number
  startTime: string
  endTime: string
  weeks: string
  location: string
  sourceText?: string
  periods?: string
  teacher?: string
}
export interface TimetableUnscheduledCourse {
  id: string
  title: string
  description: string
}

// Week numbers refer to the school's first teaching week, not ISO week numbers.
export function teachingWeeks(value: string): number[] {
  const weeks = new Set<number>()
  const normalized = value
    .trim()
    .replace(/[，、]/g, ',')
    .replace(/[—–~～至]/g, '-')
    .replace(/周/g, '')
    .replace(/\s*odd\b/gi, '单')
    .replace(/\s*even\b/gi, '双')
  if (!normalized) throw new Error('请填写上课周次，例如 1-16、1-16单 或 2,4,6。')
  for (const part of normalized.split(',')) {
    const match = /^(\d{1,2})(?:-(\d{1,2}))?\s*(单|双)?$/.exec(part.trim())
    if (!match) throw new Error('周次格式无法识别，请使用 1-16、1-16单 或 2,4,6。')
    const from = Number(match[1]),
      to = Number(match[2] || match[1])
    if (from < 1 || to > 30 || from > to) throw new Error('上课周次需要在第 1 至 30 周之间。')
    for (let week = from; week <= to; week++) if (!match[3] || week % 2 === (match[3] === '单' ? 1 : 0)) weeks.add(week)
  }
  if (!weeks.size) throw new Error('所填周次没有上课日期，请检查单双周。')
  return [...weeks].sort((a, b) => a - b)
}
const escapeICS = (text: string) =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')

// Use an explicit school timezone. Moving the computer must not move Chinese classes.
export function timetableCalendar(
  name: string,
  firstMonday: string,
  courses: TimetableCourse[],
  unscheduled: TimetableUnscheduledCourse[] = []
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstMonday)) throw new Error('请填写教学第 1 周的周一日期。')
  const base = new Date(firstMonday + 'T00:00:00Z')
  if (!Number.isFinite(base.getTime()) || base.toISOString().slice(0, 10) !== firstMonday || base.getUTCDay() !== 1)
    throw new Error('教学第 1 周的起始日期必须是周一。')
  if (!courses.length || courses.length > 100) throw new Error('请填写 1 至 100 条课程。')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dayweave//Timetable//ZH',
    'X-WR-CALNAME:' + escapeICS(name.slice(0, 200)),
    'X-WR-TIMEZONE:Asia/Shanghai'
  ]
  const ids = new Set<string>()
  for (const course of courses) {
    if (
      !course ||
      typeof course.title !== 'string' ||
      !course.title.trim() ||
      course.title.length > 300 ||
      typeof course.id !== 'string' ||
      !/^[a-zA-Z0-9-]{1,80}$/.test(course.id) ||
      ids.has(course.id)
    )
      throw new Error('请填写课程名称，每条课程需有独立标识。')
    ids.add(course.id)
    if (!Number.isInteger(course.weekday) || course.weekday < 1 || course.weekday > 7)
      throw new Error('请选择上课的星期。')
    const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/
    if (!time.test(course.startTime) || !time.test(course.endTime) || course.endTime <= course.startTime)
      throw new Error('请填写有效的开始和结束时间，结束需晚于开始。')
    for (const week of teachingWeeks(course.weeks)) {
      const day = new Date(base)
      day.setUTCDate(day.getUTCDate() + (week - 1) * 7 + course.weekday - 1)
      const date = day.toISOString().slice(0, 10).replace(/-/g, '')
      lines.push(
        'BEGIN:VEVENT',
        'UID:dayweave-' + course.id + '-w' + week,
        'DTSTAMP:20260101T000000Z',
        'DTSTART;TZID=Asia/Shanghai:' + date + 'T' + course.startTime.replace(':', '') + '00',
        'DTEND;TZID=Asia/Shanghai:' + date + 'T' + course.endTime.replace(':', '') + '00',
        'SUMMARY:' + escapeICS(course.title.trim()),
        'LOCATION:' + escapeICS(course.location.slice(0, 500)),
        'DESCRIPTION:' +
          escapeICS(say`教学第 ${week} 周` + (course.sourceText ? '\n' + course.sourceText.slice(0, 12000) : '')),
        'END:VEVENT'
      )
    }
  }
  if (unscheduled.length > 100) throw new Error('无固定时段课程最多支持 100 条。')
  for (const item of unscheduled) {
    if (!/^[a-zA-Z0-9-]{1,80}$/.test(item.id) || ids.has(item.id) || !item.title.trim() || item.title.length > 300)
      throw new Error('请核对无固定时段课程的名称和标识。')
    ids.add(item.id)
    lines.push(
      'BEGIN:VTODO',
      'UID:dayweave-' + item.id,
      'DTSTAMP:20260101T000000Z',
      'SUMMARY:' + escapeICS(item.title.trim()),
      'DESCRIPTION:' + escapeICS(item.description.slice(0, 12000)),
      'END:VTODO'
    )
  }
  return lines.concat('END:VCALENDAR', '').join('\r\n')
}
