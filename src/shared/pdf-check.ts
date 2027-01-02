import { teachingWeeks, type TimetableCourse } from './calendar-files'
import { clockOf, DAY_NAMES, dayKey, dayName, readClock, weekday } from './days'
import { language } from './language'

// The table beside a PDF timetable: what is typed in it, what is still missing, and why
// 看学期安排 cannot be pressed yet.

export const CHECK_FIELDS = ['title', 'day', 'weeks', 'start', 'end', 'place'] as const
export type CheckField = (typeof CHECK_FIELDS)[number]
export type CheckRow = { id: string } & Record<CheckField, string>
export const MAX_ROWS = 100

export const emptyRow = (id: string): CheckRow => ({
  id,
  title: '',
  day: '',
  weeks: '',
  start: '',
  end: '',
  place: ''
})
export const rowOf = (course: TimetableCourse): CheckRow => ({
  id: course.id,
  title: course.title,
  day: course.weekday >= 1 && course.weekday <= 7 ? dayName(course.weekday - 1) : '',
  weeks: language() === 'en' ? course.weeks.replace(/单/g, ' odd').replace(/双/g, ' even') : course.weeks,
  start: course.startTime,
  end: course.endTime,
  place: course.location
})

/** 1 to 7 for 周一, 星期三, 日, 天, Mon or Thursday; else 0. */
export function readWeekday(text: string): number {
  const name = /^(?:周|星期)?([一二三四五六日天])$/.exec(text.trim())?.[1]
  if (name) return name === '天' ? 7 : DAY_NAMES.findIndex(day => day === name) + 1
  const english = text.trim().toLowerCase(),
    whole = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  return english.length < 3 ? 0 : whole.findIndex(day => day.startsWith(english)) + 1
}
const weeksAreRight = (text: string) => {
  try {
    return teachingWeeks(text).length > 0
  } catch {
    return false
  }
}
export const isBlank = (row: CheckRow) => CHECK_FIELDS.every(field => !row[field].trim())

/** Fields that are empty or cannot be read. The room may stay empty; a row with nothing in it does not count. */
export function wrongFields(row: CheckRow): CheckField[] {
  if (isBlank(row)) return []
  const start = readClock(row.start),
    end = readClock(row.end),
    wrong: CheckField[] = []
  if (!row.title.trim()) wrong.push('title')
  if (!readWeekday(row.day)) wrong.push('day')
  if (!weeksAreRight(row.weeks)) wrong.push('weeks')
  if (start === null || start >= 1440) wrong.push('start')
  if (end === null || end >= 1440 || (start !== null && end <= start)) wrong.push('end')
  return wrong
}

/** `2026-09-07`, also typed as 2026/9/7 or 2026年9月7日; `null` when it is not a real day. */
export function readDay(text: string): string | null {
  const match = /^(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(text.trim())
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number),
    date = new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day ? dayKey(date) : null
}
export const firstMondayIsWrong = (text: string): boolean => {
  const day = readDay(text)
  return day === null || weekday(day) !== 0
}

/** Why the plan of the term cannot be shown yet, or `''`. */
export function whyNot(rows: readonly CheckRow[], first: string, untimed: number): string {
  const filled = rows.filter(row => !isBlank(row))
  if (!filled.length && !untimed) return '先填一节课'
  const wrong = filled.flatMap(row => wrongFields(row).map(field => row[field].trim()))
  if (wrong.length) return wrong.some(Boolean) ? `还有 ${wrong.length} 处要改` : `还有 ${wrong.length} 处没填`
  if (!first.trim()) return '先填第 1 周的周一'
  return firstMondayIsWrong(first) ? '第 1 周的周一，写成 2026-09-07 这样' : ''
}

/** In how many weeks of the term there is a class. */
export const weeksWithClasses = (rows: readonly CheckRow[]): number =>
  new Set(rows.filter(row => !isBlank(row)).flatMap(row => teachingWeeks(row.weeks))).size

/** For `timetableCalendar`, once `whyNot` has nothing to say. */
export const coursesOf = (rows: readonly CheckRow[]): TimetableCourse[] =>
  rows
    .filter(row => !isBlank(row))
    .map(row => ({
      id: row.id,
      title: row.title.trim(),
      weekday: readWeekday(row.day),
      weeks: row.weeks.trim(),
      startTime: clockOf(readClock(row.start) ?? 0),
      endTime: clockOf(readClock(row.end) ?? 0),
      location: row.place.trim()
    }))
