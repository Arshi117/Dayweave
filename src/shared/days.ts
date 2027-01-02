import { language, say } from './language'

// Local calendar days as `YYYY-MM-DD` keys. Keys sort and compare as text.
export const DAY_NAMES = ['一', '二', '三', '四', '五', '六', '日'] as const
const ENGLISH_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
/** `周四` or `Thu`, for 0 (Monday) to 6. */
export const dayName = (day: number): string => (language() === 'en' ? ENGLISH_DAYS[day] : '周' + DAY_NAMES[day])
/** Over a narrow column: `四` or `Th`. */
export const narrowDay = (day: number): string => (language() === 'en' ? ENGLISH_DAYS[day].slice(0, 2) : DAY_NAMES[day])
const pad = (value: number) => String(value).padStart(2, '0')

export const dayKey = (date: Date | number): string => {
  const day = new Date(date)
  return [day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join('-')
}

/** Local midnight at the start of a day; `null` for text that is not a real day. */
export function dayStart(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

export function shiftDay(key: string, days: number): string {
  const date = dayStart(key)
  if (!date) return key
  date.setDate(date.getDate() + days)
  return dayKey(date)
}

/** Whole days from one key to another, whatever the clocks did in between. */
export function daysBetween(from: string, to: string): number {
  const utc = (key: string) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)))
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

/** 0 for Monday to 6 for Sunday. */
export const weekday = (key: string): number => ((dayStart(key)?.getDay() ?? 1) + 6) % 7
export const mondayOf = (key: string): string => shiftDay(key, -weekday(key))

export const clockOf = (minutes: number): string => pad(Math.floor(minutes / 60)) + ':' + pad(Math.floor(minutes % 60))
export const minuteOf = (time: number): number => new Date(time).getHours() * 60 + new Date(time).getMinutes()
export const clockAt = (time: number): string => clockOf(minuteOf(time))

/** What a person typed as a time, `9:05` or `14：00`, up to 24:00; else `null`. */
export function readClock(text: string): number | null {
  const match = /^(\d{1,2})[:：](\d{2})$/.exec(text.trim())
  if (!match) return null
  const value = Number(match[1]) * 60 + Number(match[2])
  return Number(match[2]) < 60 && value <= 1440 ? value : null
}

/** `12 月` or `Dec`, the word for the month set off: [`12`, `月`] or [`Dec`, ``]. */
export const monthName = (month: number): readonly [string, string] =>
  language() === 'en' ? [MONTHS[month - 1], ''] : [String(month), '月']
const dateOf = (key: string) => [Number(key.slice(5, 7)), Number(key.slice(8, 10))] as const
/** `12 月 24 日` or `Dec 24`. */
export function monthDay(key: string): string {
  const [month, day] = dateOf(key)
  return language() === 'en' ? `${MONTHS[month - 1]} ${day}` : `${month} 月 ${day} 日`
}
/** `12 月 24 日 周四` or `Thu, Dec 24`. */
export const fullDay = (key: string): string =>
  language() === 'en' ? `${dayName(weekday(key))}, ${monthDay(key)}` : `${monthDay(key)} ${dayName(weekday(key))}`
/** `2026 年 12 月` or `Dec 2026`. */
export const monthYear = (year: number, month: number): string =>
  language() === 'en' ? `${MONTHS[month - 1]} ${year}` : `${year} 年 ${month} 月`
/** `12 月 24 日 – 1 月 2 日`; inside one month its name is said once. */
export function stretch(first: string, last: string): string {
  const day = dateOf(last)[1],
    end = first.slice(0, 7) !== last.slice(0, 7) ? monthDay(last) : language() === 'en' ? String(day) : `${day} 日`
  return `${monthDay(first)} – ${end}`
}

/** The years a date can be picked from. */
export const YEARS = Array.from({ length: 101 }, (_, index) => 2000 + index)
const PASSED = 60
/** `Thu, Dec 24, 2027` and `24 December 2027` as `2027/12/24`; anything else as it is. */
function inNumbers(text: string): string {
  const word = `(${MONTHS.join('|')})[a-z]*\\.?`,
    year = '(?:,?\\s+(\\d{4}))?\\s*$',
    start = '^\\s*(?:[a-z]+,?\\s+)?'
  const [, name, day, its] =
    new RegExp(`${start}${word}\\s*(\\d{1,2})${year}`, 'i').exec(text) ??
    (([all, day, name, its]) => [all, name, day, its])(
      new RegExp(`${start}(\\d{1,2})\\s*${word}${year}`, 'i').exec(text) ?? []
    )
  if (!name) return text
  const month = MONTHS.findIndex(one => one.toLowerCase() === name.toLowerCase()) + 1
  return [...(its ? [its] : []), month, day].join('/')
}
/**
 * A date as a person types it: `1/15`, `1 月 15 日`, `2027-1-15`, `Jan 15` or `Fri, Jan 15, 2027`;
 * else `null`. Without a year it is the next such day, or one of the last sixty.
 */
export function readDay(text: string, today: string): string | null {
  const match = /^\s*(?:(\d{4})\D+)?(\d{1,2})\D+(\d{1,2})\D*$/.exec(inNumbers(text))
  if (!match) return null
  const [, year, month, day] = match,
    here = Number(today.slice(0, 4)),
    oldest = shiftDay(today, -PASSED)
  const real = (year: number) => {
    const key = [year, pad(Number(month)), pad(Number(day))].join('-')
    return YEARS.includes(year) && dayStart(key) ? key : null
  }
  if (year) return real(Number(year))
  return [here - 1, here, here + 1].map(real).find(key => key !== null && key >= oldest) ?? null
}
/** The line of a date: `12 月 24 日 周四`, or a stretch of days. The year only when it is another one. */
export function dateLabel(first: string, last: string, today: string): string {
  const year = Number(first.slice(0, 4)),
    line = first === last ? fullDay(first) : `${monthDay(first)} – ${monthDay(last)}`
  if (year === Number(today.slice(0, 4))) return line
  return language() === 'en' ? `${line}, ${year}` : `${year} 年 ${line}`
}
export interface Month {
  year: number
  /** 1 to 12. */
  month: number
}
export const monthOf = (key: string): Month => ({ year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) })
/** Not beyond the years a date can be picked from. */
export function shiftMonth({ year, month }: Month, by: number): Month {
  const all = year * 12 + month - 1 + by,
    [low, high] = [YEARS[0] * 12, YEARS.at(-1)! * 12 + 11],
    at = Math.min(high, Math.max(low, all))
  return { year: Math.floor(at / 12), month: (at % 12) + 1 }
}
/** Six weeks from Monday that hold the whole month. */
export function monthDays({ year, month }: Month): string[] {
  const first = mondayOf([year, pad(month), '01'].join('-'))
  return Array.from({ length: 42 }, (_, index) => shiftDay(first, index))
}

/** 昨天, 今天, 明天, 周五 within six days, else 1 月 4 日. */
export function nearDay(key: string, today: string): string {
  const away = daysBetween(today, key)
  if (away === 0) return say`今天`
  if (away === 1) return say`明天`
  if (away === -1) return say`昨天`
  return Math.abs(away) < 7 ? dayName(weekday(key)) : monthDay(key)
}
