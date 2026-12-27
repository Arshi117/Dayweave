export interface FocusEvent {
  id: string
  title: string
  sourceTitle?: string
  allDay?: boolean
  sourceDetails?: { label: string; value: string }[]
  start: number
  end: number
  source: 'local' | 'subscription'
  calendarId?: string
  calendarName?: string
  description?: string
  location?: string
  provider?: 'google' | 'ical' | 'ticktick' | 'microsoft-todo'
}
export interface FocusSession {
  eventId: string
  extendedUntil?: number
}
export interface SubscriptionSnapshot {
  configured: boolean
  sourceLabel: string
  events: FocusEvent[]
  lastSynced: number | null
  refreshing: boolean
  error: string
  calendarName?: string
  timeZone?: string
  range?: CalendarRange
  redactedCount?: number
  addressKind?: 'public' | 'private' | 'other'
  sourceEventCount?: number
  sourceBusyCount?: number
  sourceTaskCount?: number
  sourceOtherCount?: number
  importWarnings?: string[]
  connectionType?: 'ical' | 'google' | 'file'
  tasks?: import('./imports').ImportedTask[]
  hasTimedSource?: boolean
}
export interface CalendarRange {
  from: number
  to: number
}
/** A viewed range from the renderer or a cache: finite, ordered, at most eight days. */
export function validCalendarRange(value: unknown): value is CalendarRange {
  if (!value || typeof value !== 'object') return false
  const range = value as CalendarRange
  return (
    Number.isFinite(range.from) &&
    Number.isFinite(range.to) &&
    !Number.isNaN(new Date(range.from).getTime()) &&
    !Number.isNaN(new Date(range.to).getTime()) &&
    range.to > range.from &&
    range.to - range.from <= 8 * 86_400_000
  )
}
interface LocalEntry {
  id: string
  title: string
  date: string
  kind: string
  completed?: boolean
  startTime?: string
  endTime?: string
  location?: unknown
}

export function localFocusEvents(entries: unknown): FocusEvent[] {
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry: LocalEntry) => {
    if (
      !entry ||
      entry.kind !== 'block' ||
      entry.completed ||
      typeof entry.id !== 'string' ||
      typeof entry.title !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
      !entry.startTime ||
      !entry.endTime
    )
      return []
    const minutes = (time: string) => {
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) && time !== '24:00') return NaN
      const [hour, minute] = time.split(':').map(Number)
      return hour * 60 + minute
    }
    const startMinute = minutes(entry.startTime),
      endMinute = minutes(entry.endTime)
    if (!(startMinute < endMinute && startMinute < 1440)) return []
    const [year, month, day] = entry.date.split('-').map(Number)
    const base = new Date(year, month - 1, day)
    if (base.getFullYear() !== year || base.getMonth() !== month - 1 || base.getDate() !== day) return []
    const at = (minute: number) => new Date(year, month - 1, day, Math.floor(minute / 60), minute % 60).getTime()
    return [
      {
        id: 'local:' + entry.id + ':' + entry.date + ':' + entry.startTime,
        title: entry.title,
        start: at(startMinute),
        end: at(endMinute),
        source: 'local' as const,
        ...(typeof entry.location === 'string' && entry.location && { location: entry.location })
      }
    ]
  })
}
