import type { FocusEvent } from './focus'

const CLOCK = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
const MONTH_DAY = new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' })

/** 24-hour clock time in Chinese locale, e.g. `09:05`. */
export function clockTime(value: number): string {
  return CLOCK.format(value)
}

/** `12月18日 ` when the next event is on another day than `now`, else empty. */
export function nextDayPrefix(start: number, now: number): string {
  return new Date(start).toDateString() !== new Date(now).toDateString() ? MONTH_DAY.format(start) + ' ' : ''
}

/** The one-line next-arrangement label shown under a running event. */
export function nextArrangementLabel(next: FocusEvent | null, now: number): string {
  return next ? nextDayPrefix(next.start, now) + clockTime(next.start) + ' ' + next.title : '暂无后续安排'
}

/** Warns about the first conflicting event that has not started yet. */
export function overlapNote(conflicts: readonly FocusEvent[], now: number): string {
  const upcoming = conflicts.find(event => event.start > now)
  return upcoming ? '将与“' + upcoming.title + '”时间重叠' : ''
}
