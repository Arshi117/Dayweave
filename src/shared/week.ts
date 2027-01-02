import { say } from './language'
import type { FocusEvent } from './focus'
import type { EventDraft, HourPage } from './screen'
import { clockAt, clockOf, dayKey, daysBetween, dayStart, minuteOf, monthName, readClock, shiftDay } from './days'

// The week without a screen: which block is where, on which page, in which lane (P-13).

export const PAGE_MINUTES = 840
export const HOUR_PAGES: readonly HourPage[] = [0, 480, 600]
export const STEP = 15
/** A block is drawn 2 px shorter than its slot, so 19 leaves the promised 17. */
export const MIN_SLOT = 19

export interface WeekItem {
  /** Unique per day: an event over midnight has one per day. */
  key: string
  id: string
  day: number
  start: number
  end: number
  title: string
  own: boolean
  /** `22:10 – 次日 00:30`, the event's own times and not those of its part of a day. */
  times: string
  place: string
  /** The calendar it comes from; '' for an own event. */
  calendar: string
  notes: string
}
export interface AllDayItem {
  id: string
  title: string
  /** `YYYY-MM-DD`, both included. */
  first: string
  last: string
  own: boolean
  place: string
  /** The calendar it comes from; '' for an own event. */
  calendar: string
  notes: string
}

/** `next day` is said in words, because the block on the second day starts at 00:00. */
export function timesLabel(start: number, end: number): string {
  const days = daysBetween(dayKey(start), dayKey(end)),
    midnight = clockAt(end) === '00:00'
  if (days === 0) return `${clockAt(start)} – ${clockAt(end)}`
  if (days === 1) return `${clockAt(start)} – ${midnight ? '24:00' : say`次日 ${clockAt(end)}`}`
  return `${clockAt(start)} – ${say`${days} 天后 ${clockAt(end)}`}`
}

/** Events with a time, cut at local midnight, for the seven days from `monday`. */
export function weekItems(
  events: readonly FocusEvent[],
  monday: string,
  ownId: (event: FocusEvent) => string | null
): WeekItem[] {
  const items: WeekItem[] = []
  for (let day = 0; day < 7; day++) {
    const from = dayStart(shiftDay(monday, day))!.getTime(),
      to = dayStart(shiftDay(monday, day + 1))!.getTime()
    for (const event of events) {
      if (event.allDay || !(event.end > event.start) || event.start >= to || event.end <= from) continue
      const start = event.start <= from ? 0 : minuteOf(event.start),
        end = event.end >= to ? 1440 : minuteOf(event.end)
      if (end <= start) continue
      const own = ownId(event)
      items.push({
        key: (own ?? event.id) + '@' + day,
        id: own ?? event.id,
        day,
        start,
        end,
        title: event.title,
        own: own !== null,
        times: timesLabel(event.start, event.end),
        place: event.location || '',
        calendar: (own === null && event.calendarName) || '',
        notes: event.description || ''
      })
    }
  }
  return items.sort((a, b) => a.day - b.day || a.start - b.start || b.end - a.end || a.key.localeCompare(b.key))
}

/** All-day events from the sources: their end is the midnight after the last day. */
export const importedAllDay = (events: readonly FocusEvent[]): AllDayItem[] =>
  events
    .filter(event => event.allDay && Number.isFinite(event.start) && Number.isFinite(event.end))
    .map(event => ({
      id: event.id,
      title: event.title,
      first: dayKey(event.start),
      last: dayKey(Math.max(event.start, event.end - 1)),
      own: false,
      place: event.location || '',
      calendar: event.calendarName || '',
      notes: event.description || ''
    }))

/** The key and, for a new one, the id of the item the form is about, where it would be saved. */
export const DRAFT = 'draft'
/** One that is saved stands where it is until the form has another day. */
const goesAlong = ({ was, first, last }: EventDraft) => !was || was.first !== first || was.last !== last
export function withDraftItem(items: readonly WeekItem[], draft: EventDraft | null, monday: string): WeekItem[] {
  if (!draft || !goesAlong(draft)) return [...items]
  const others = items.filter(item => !item.own || item.id !== draft.id)
  if (draft.allDay) return others
  const day = daysBetween(monday, draft.first),
    start = readClock(draft.start)
  if (day < 0 || day > 6 || start === null || start >= 1440) return others
  // While its end is not after its start, an hour from there.
  const typed = readClock(draft.end),
    end = typed !== null && typed > start ? typed : Math.min(1440, start + 60)
  const item: WeekItem = {
    key: DRAFT,
    id: draft.id ?? DRAFT,
    day,
    start,
    end,
    title: draft.title,
    own: true,
    times: `${clockOf(start)} – ${clockOf(end)}`,
    place: '',
    calendar: '',
    notes: ''
  }
  return [...others, item].sort((a, b) => a.day - b.day || a.start - b.start || b.end - a.end)
}
export function withDraftDays(items: readonly AllDayItem[], draft: EventDraft | null): AllDayItem[] {
  if (!draft || !goesAlong(draft)) return [...items]
  const { title, first, last } = draft,
    others = items.filter(item => !item.own || item.id !== draft.id)
  return draft.allDay
    ? [...others, { id: DRAFT, title, first, last, own: true, place: '', calendar: '', notes: '' }]
    : others
}

/** Between the list of several all-day events and the details beside it. */
const LIST_GAP = 6
/**
 * Where that list and the details of one of them stand: the details on the right while the list still
 * covers its bar, else on the left. The list makes room from the start, so a press on a title moves nothing.
 */
export function besideList(
  week: number,
  bar: { left: number; width: number },
  list: number,
  details: number
): { list: number; details: number; way: 'left' | 'right' } {
  const right = Math.min(bar.left, week - 14 - details - LIST_GAP - list)
  if (right >= 8 && right + list >= bar.left + bar.width)
    return { list: right, details: right + list + LIST_GAP, way: 'right' }
  const left = Math.max(Math.min(bar.left, week - list - LIST_GAP), 8 + details + LIST_GAP)
  return { list: left, details: left - LIST_GAP - details, way: 'left' }
}

/** As many days later, or earlier. However long it is, it stays that long. */
export const daysMoved = (item: { first: string; last: string }, by: number): { first: string; last: string } => ({
  first: shiftDay(item.first, by),
  last: shiftDay(item.last, by)
})

export interface AllDayBar {
  /** First and last column. */
  from: number
  to: number
  items: AllDayItem[]
}
/** Days next to each other with the same all-day events are one bar; an empty day is a bar without items. */
export function allDayBars(items: readonly AllDayItem[], monday: string): AllDayBar[] {
  const bars: AllDayBar[] = []
  for (let day = 0; day < 7; day++) {
    const key = shiftDay(monday, day),
      here = items.filter(item => item.first <= key && key <= item.last),
      previous = bars.at(-1)
    if (
      previous &&
      here.length &&
      previous.items.length === here.length &&
      previous.items.every((item, index) => item === here[index])
    )
      previous.to = day
    else bars.push({ from: day, to: day, items: here })
  }
  return bars
}

export type Laned<T> = T & { lane: number; lanes: number }
/**
 * Overlapping blocks stand side by side, and so do short ones that would be drawn over
 * each other: `minimum` is how many minutes the lowest block takes up on screen.
 */
export function inLanes<T extends { start: number; end: number }>(items: readonly T[], minimum = 0): Laned<T>[] {
  const out: Laned<T>[] = []
  let group: Laned<T>[] = [],
    ends: number[] = [],
    groupEnd = -1
  const close = () => {
    for (const item of group) item.lanes = ends.length
    out.push(...group)
    group = []
    ends = []
    groupEnd = -1
  }
  for (const item of [...items].sort((a, b) => a.start - b.start || b.end - a.end)) {
    const start = Math.min(item.start, 1440 - minimum),
      end = Math.max(item.end, start + minimum)
    if (group.length && start >= groupEnd) close()
    let lane = ends.findIndex(last => last <= start)
    if (lane < 0) lane = ends.length
    ends[lane] = end
    group.push({ ...item, lane, lanes: 1 })
    groupEnd = Math.max(groupEnd, end)
  }
  close()
  return out
}

/** The page an event is read on: the middle one unless it starts earlier or ends later. */
export const pageOf = (start: number, end: number): HourPage => (start < 480 ? 0 : end > 1320 ? 600 : 480)
export const openingPage = (minute: number): HourPage => pageOf(minute, minute)
/** An event is in view when its start and its first hour are. */
export const inPage = (page: HourPage, start: number, end: number) =>
  start >= page && Math.min(end, start + 60) <= page + PAGE_MINUTES
/** The page to turn to for an event, or `null` when it is in view already. */
export const pageToShow = (page: HourPage, start: number, end: number): HourPage | null =>
  inPage(page, start, end) ? null : pageOf(start, end)
export const nextPage = (page: HourPage, way: -1 | 1): HourPage | null =>
  HOUR_PAGES[HOUR_PAGES.indexOf(page) + way] ?? null

export interface Peek {
  day: number
  way: 'up' | 'down'
  item: WeekItem
}
/** The first thing of a day that lies wholly above or below the page. */
export function peeks(items: readonly WeekItem[], page: HourPage): Peek[] {
  const found: Peek[] = []
  for (let day = 0; day < 7; day++) {
    const here = items.filter(item => item.day === day),
      up = here.find(item => item.end <= page),
      down = here.find(item => item.start >= page + PAGE_MINUTES)
    if (up) found.push({ day, way: 'up', item: up })
    if (down) found.push({ day, way: 'down', item: down })
  }
  return found
}

/** Top and height of a block in a column `height` px high, never under 17 px and never past its foot. */
export function blockBox(item: { start: number; end: number }, page: HourPage, height: number) {
  const scale = height / PAGE_MINUTES,
    first = Math.max(page, item.start),
    slot = Math.max(MIN_SLOT, (Math.min(page + PAGE_MINUTES, item.end) - first) * scale)
  return { top: Math.max(0, Math.min((first - page) * scale, height - slot)), height: slot - 2 }
}

const snap = (minute: number) => Math.round(minute / STEP) * STEP
const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
export interface Slot {
  day: number
  start: number
  end: number
}
/** Where a dragged block goes: its length stays, and it never crosses midnight. */
export function movedTo(length: number, day: number, minute: number): Slot {
  const start = within(snap(minute), 0, 1440 - length)
  return { day, start, end: start + length }
}
/** The lower edge pulled up or down: only the end changes, by at least a quarter of an hour. */
export const resizedTo = (item: Slot, minute: number): Slot => ({
  ...item,
  end: within(snap(minute), Math.min(1440, item.start + STEP), 1440)
})
/** A stretch of empty time dragged out, upwards or downwards. */
export function drawnFrom(day: number, from: number, to: number): Slot {
  const start = within(Math.floor(from / STEP) * STEP, 0, 1440 - STEP),
    other = within(snap(to), 0, 1440)
  return { day, start: Math.min(start, other), end: Math.max(start + STEP, other) }
}
/** A task dropped on the week gets an hour, shorter only at midnight. */
export function taskSlot(day: number, minute: number): Slot {
  const start = within(snap(minute), 0, 1440 - STEP)
  return { day, start, end: Math.min(1440, start + 60) }
}
/** The next full hour, for a new event that was not drawn anywhere. */
export const nextHour = (minute: number): { start: number; end: number } => {
  const start = Math.min(1380, Math.ceil(minute / 60) * 60)
  return { start, end: start + 60 }
}
export const slotLabel = (slot: Slot) => `${clockOf(slot.start)} – ${clockOf(slot.end)}`

/** The month over the week, that of its Monday. One month only: its place never changes its width. */
export const weekMonth = (monday: string) => monthName(Number(monday.slice(5, 7)))
/** The number over a day of the week; where a new month begins inside the week, `1/1`. */
export function dayNumber(monday: string, day: number): string {
  const [, month, date] = shiftDay(monday, day).split('-').map(Number)
  return day && date === 1 ? `${month}/1` : String(date)
}
