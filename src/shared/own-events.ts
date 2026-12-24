import { clockOf, dayStart, readClock } from './days'
import type { EventDraft } from './screen'
import type { AllDayItem } from './week'

/** Own all-day events. Stored apart from the timed ones, whose format cannot hold a stretch of days. */
export const ALL_DAY_KEY = 'dayweave.all-day.v1'
export interface AllDayEntry {
  id: string
  title: string
  first: string
  last: string
}
export interface TimedEntry {
  id: string
  title: string
  date: string
  kind: 'block'
  startTime: string
  endTime: string
  completed: boolean
  [other: string]: unknown
}

export function allDayFromStorage(value: unknown): AllDayEntry[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => {
    const { id, title, first, last } = (item ?? {}) as Record<string, unknown>
    return typeof id === 'string' &&
      id &&
      typeof title === 'string' &&
      title.trim() &&
      typeof first === 'string' &&
      typeof last === 'string' &&
      dayStart(first) &&
      dayStart(last) &&
      first <= last
      ? [{ id, title, first, last }]
      : []
  })
}
export const ownAllDay = (entries: readonly AllDayEntry[]): AllDayItem[] =>
  entries.map(entry => ({ ...entry, own: true, place: '', notes: '' }))

/** Why the form cannot be saved, in the words under the wrong field, or `''`. */
export function draftError(draft: EventDraft): string {
  if (!draft.title.trim()) return '写个名称'
  if (draft.allDay) return ''
  const start = readClock(draft.start),
    end = readClock(draft.end)
  if (start === null || end === null) return '时间写成 14:00 这样'
  return end <= start ? '结束要晚于开始' : ''
}

/** Both lists, exactly as stored; entries this version does not understand stay in `timed`. */
export interface OwnEvents {
  timed: unknown[]
  allDay: AllDayEntry[]
}
const idOf = (entry: unknown) => (entry as { id?: unknown } | null)?.id

export const withoutEvent = (own: OwnEvents, id: string): OwnEvents => ({
  timed: own.timed.filter(entry => idOf(entry) !== id),
  allDay: own.allDay.filter(entry => entry.id !== id)
})
/** Saves the form. An event keeps its id and what the form does not show, also between the two lists. */
export function withDraft(own: OwnEvents, draft: EventDraft, newId: string): OwnEvents {
  const id = draft.id ?? newId,
    title = draft.title.trim()
  if (draft.allDay) {
    const entry = { id, title, first: draft.first, last: draft.last }
    return own.allDay.some(item => item.id === id)
      ? { ...own, allDay: own.allDay.map(item => (item.id === id ? entry : item)) }
      : { timed: withoutEvent(own, id).timed, allDay: [...own.allDay, entry] }
  }
  return withTimed(own, {
    id,
    title,
    date: draft.first,
    startTime: clockOf(readClock(draft.start) ?? 0),
    endTime: clockOf(readClock(draft.end) ?? 0)
  })
}
export function withTimed(
  own: OwnEvents,
  change: { id: string; title?: string; date: string; startTime: string; endTime: string }
): OwnEvents {
  const old = own.timed.find(entry => idOf(entry) === change.id) as TimedEntry | undefined
  if (old) return { ...own, timed: own.timed.map(entry => (entry === old ? { ...old, ...change } : entry)) }
  const entry = { title: '', kind: 'block' as const, completed: false, ...change }
  return { timed: [...own.timed, entry], allDay: own.allDay.filter(item => item.id !== change.id) }
}

/** The user's own id inside the id an own event has in the plan, or `null` for an event of a source. */
export const ownIdOf = (event: { id: string; source: string }): string | null =>
  event.source === 'local' ? (/^local:(.*):\d{4}-\d{2}-\d{2}:\d{2}:\d{2}$/.exec(event.id)?.[1] ?? null) : null
