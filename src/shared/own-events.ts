import { clockOf, dayStart, monthOf, readClock, readDay } from './days'
import type { EventDraft } from './screen'
import type { AllDayItem } from './week'

/** Own all-day events. Stored apart from the timed ones, whose format cannot hold a stretch of days. */
export const ALL_DAY_KEY = 'dayweave.all-day.v1'
export interface AllDayEntry {
  id: string
  title: string
  first: string
  last: string
  /** The all-day event of a calendar that became this one, by id. It is not shown while this one is there. */
  from?: string
}
export interface TimedEntry {
  id: string
  title: string
  date: string
  kind: 'block'
  startTime: string
  endTime: string
  completed: boolean
  /** As in `AllDayEntry`. */
  from?: string
  [other: string]: unknown
}

export function allDayFromStorage(value: unknown): AllDayEntry[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => {
    const { id, title, first, last, from } = (item ?? {}) as Record<string, unknown>
    return typeof id === 'string' &&
      id &&
      typeof title === 'string' &&
      title.trim() &&
      typeof first === 'string' &&
      typeof last === 'string' &&
      dayStart(first) &&
      dayStart(last) &&
      first <= last
      ? [{ id, title, first, last, ...(typeof from === 'string' && from && { from }) }]
      : []
  })
}
/** The id a timed event has while it is held over the days: its own may stand there in the open form. */
export const CARRIED = 'carried'
/** The own all-day events while one is dragged over `days`. With a `title` it had a time before. */
export const carriedOver = (
  entries: readonly AllDayEntry[],
  days: { id: string; title?: string; first: string; last: string } | undefined
): readonly AllDayEntry[] => {
  if (!days) return entries
  const { id, title, first, last } = days
  return title === undefined
    ? entries.map(entry => (entry.id === id ? { ...entry, first, last } : entry))
    : [...entries, { id, title, first, last }]
}
export const ownAllDay = (entries: readonly AllDayEntry[]): AllDayItem[] =>
  entries.map(({ id, title, first, last }) => ({
    id,
    title,
    first,
    last,
    own: true,
    place: '',
    calendar: '',
    notes: ''
  }))

export const WRONG_DATE = '日期写成 1/15 这样'
/** One day, and the form beside it. A month that is open for 全天 stays, for the last day. */
export function onDay(draft: EventDraft, day: string): Partial<EventDraft> {
  return {
    first: day,
    last: day,
    placed: true,
    typed: null,
    month: draft.allDay ? { ...monthOf(day), view: 'days' } : null,
    at: { ...draft.at, day },
    error: '',
    askedAt: 0
  }
}
/** Where its item was dragged to, into the hours. A month that is open shows that day. */
export const atSlot = (draft: EventDraft, day: string, slot: { start: number; end: number }): Partial<EventDraft> => ({
  ...onDay(draft, day),
  allDay: false,
  month: draft.month && { ...monthOf(day), view: 'days' },
  start: clockOf(slot.start),
  end: clockOf(slot.end),
  at: { day, minute: slot.start }
})
/** Where its item was dragged to, over whole days, and the form beside `day`. A month that is open shows the first day. */
export const overDays = (
  draft: EventDraft,
  days: { first: string; last: string },
  day: string
): Partial<EventDraft> => ({
  ...onDay(draft, days.first),
  allDay: true,
  last: days.last,
  month: draft.month && { ...monthOf(days.first), view: 'days' },
  at: { ...draft.at, day }
})
/** A day pressed in the month. All day, a second one makes it a stretch, and a third starts again. */
export function pickedDay(draft: EventDraft, day: string): Partial<EventDraft> {
  const { allDay, first, last } = draft
  if (!allDay || first !== last || day === first) return onDay(draft, day)
  const [from, to] = day < first ? [day, first] : [first, day]
  return { ...onDay(draft, day), first: from, last: to, at: { ...draft.at, day: from } }
}
/** What was typed as the date is read, or stays as it is. */
export function readTyped(draft: EventDraft, today: string): Partial<EventDraft> | null {
  const day = draft.typed === null ? null : readDay(draft.typed, today)
  return day ? onDay(draft, day) : null
}

/** Why the form cannot be saved, in the words under the wrong field, or `''`. */
export function draftError(draft: EventDraft): string {
  if (draft.typed !== null) return WRONG_DATE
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
const fromOf = (own: OwnEvents, id: string): { from?: string } => {
  const entry = [...own.timed, ...own.allDay].find(entry => idOf(entry) === id) as { from?: unknown } | undefined
  return typeof entry?.from === 'string' ? { from: entry.from } : {}
}
/** The all-day events of the calendars without those that became an own event. Once that is deleted they are back. */
export function notMoved(items: readonly AllDayItem[], own: OwnEvents): AllDayItem[] {
  const moved = new Set([...own.timed, ...own.allDay].map(entry => (entry as { from?: unknown } | null)?.from))
  return items.filter(item => !moved.has(item.id))
}
/** The event of a calendar that the own one `id` was, if it goes back to a day of it under the same name. */
export const wasOnce = (
  own: OwnEvents,
  id: string,
  title: string,
  days: { first: string; last: string },
  imported: readonly AllDayItem[]
): AllDayItem | undefined => {
  const { from } = fromOf(own, id)
  return imported.find(
    item => item.id === from && item.title === title && item.first <= days.first && days.last <= item.last
  )
}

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
      ? { ...own, allDay: own.allDay.map(item => (item.id === id ? { ...item, ...entry } : item)) }
      : withAllDay(own, entry)
  }
  return withTimed(own, {
    id,
    title,
    date: draft.first,
    startTime: clockOf(readClock(draft.start) ?? 0),
    endTime: clockOf(readClock(draft.end) ?? 0)
  })
}
/** A timed event, or a new one, becomes an all-day one. */
export const withAllDay = (own: OwnEvents, entry: AllDayEntry): OwnEvents => {
  const others = withoutEvent(own, entry.id)
  return { ...others, allDay: [...others.allDay, { ...fromOf(own, entry.id), ...entry }] }
}
export const withDays = (own: OwnEvents, id: string, { first, last }: { first: string; last: string }): OwnEvents => ({
  ...own,
  allDay: own.allDay.map(entry => (entry.id === id ? { ...entry, first, last } : entry))
})
export function withTimed(
  own: OwnEvents,
  change: { id: string; title?: string; from?: string; date: string; startTime: string; endTime: string }
): OwnEvents {
  const old = own.timed.find(entry => idOf(entry) === change.id) as TimedEntry | undefined
  if (old) return { ...own, timed: own.timed.map(entry => (entry === old ? { ...old, ...change } : entry)) }
  const entry = { title: '', kind: 'block' as const, completed: false, ...fromOf(own, change.id), ...change }
  return { timed: [...own.timed, entry], allDay: own.allDay.filter(item => item.id !== change.id) }
}

/** The user's own id inside the id an own event has in the plan, or `null` for an event of a source. */
export const ownIdOf = (event: { id: string; source: string }): string | null =>
  event.source === 'local' ? (/^local:(.*):\d{4}-\d{2}-\d{2}:\d{2}:\d{2}$/.exec(event.id)?.[1] ?? null) : null
