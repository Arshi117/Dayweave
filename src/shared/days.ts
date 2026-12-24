// Local calendar days as `YYYY-MM-DD` keys. Keys sort and compare as text.
export const DAY_NAMES = ['一', '二', '三', '四', '五', '六', '日'] as const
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

export const monthDay = (key: string): string => `${Number(key.slice(5, 7))} 月 ${Number(key.slice(8, 10))} 日`
export const fullDay = (key: string): string => `${monthDay(key)} 周${DAY_NAMES[weekday(key)]}`

/** 昨天, 今天, 明天, 周五 within six days, else 1 月 4 日. */
export function nearDay(key: string, today: string): string {
  const away = daysBetween(today, key)
  if (away === 0) return '今天'
  if (away === 1) return '明天'
  if (away === -1) return '昨天'
  return Math.abs(away) < 7 ? '周' + DAY_NAMES[weekday(key)] : monthDay(key)
}
