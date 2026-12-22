import { createHash } from 'node:crypto'
import type { CalendarRange, FocusEvent } from '../shared/focus'
import type { GoogleCalendarItem } from '../shared/google-calendar'

/** Fields read from a Google Calendar API event; everything else is ignored. */
export interface GoogleEventItem {
  id?: unknown
  status?: unknown
  iCalUID?: unknown
  summary?: unknown
  description?: unknown
  location?: unknown
  htmlLink?: unknown
  start?: { dateTime?: unknown }
  end?: { dateTime?: unknown }
}

export const equalRange = (a?: CalendarRange, b?: CalendarRange) => a?.from === b?.from && a?.to === b?.to
export const text = (value: unknown, maximum: number) => (typeof value === 'string' ? value.slice(0, maximum) : '')
export const canRead = (role: string) => ['reader', 'writer', 'writerWithoutPrivateAccess', 'owner'].includes(role)

const BUSY = /^(busy|忙碌|忙碌（名称未提供）)$/i
/**
 * Adds an event seen in more than one calendar once. A named copy replaces a
 * busy-only copy; otherwise the newer copy keeps details the older one had.
 */
export function mergeEvent(events: Map<string, FocusEvent>, event: FocusEvent) {
  const previous = events.get(event.id)
  const busy = (title: string) => BUSY.test(title.trim())
  if (!previous || (busy(previous.title) && !busy(event.title))) events.set(event.id, event)
  else if (!busy(previous.title) && busy(event.title)) return
  else
    events.set(event.id, {
      ...event,
      description: event.description || previous.description,
      location: event.location || previous.location,
      webUrl: event.webUrl || previous.webUrl
    })
}

/** Event descriptions arrive as light HTML; keep readable text only. */
export function plainText(value: unknown) {
  return text(value, 20_000)
    .replace(/<br\s*\/?\s*>|<\/p\s*>|<\/div\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .slice(0, 12_000)
}

/** Three weeks from this Sunday, plus the viewed week when it falls outside them. */
export function fetchWindows(viewed?: CalendarRange, now = new Date()): CalendarRange[] {
  const from = new Date(now)
  from.setHours(0, 0, 0, 0)
  from.setDate(from.getDate() - from.getDay())
  const to = new Date(from)
  to.setDate(to.getDate() + 21)
  const ranges = [{ from: from.getTime(), to: to.getTime() }]
  if (viewed && (viewed.from < from.getTime() || viewed.to > to.getTime())) ranges.push(viewed)
  return ranges
}

/** A timed, confirmed Google event as a focus event; all-day, cancelled or malformed items give null. */
export function mapGoogleEvent(item: GoogleEventItem, calendar: GoogleCalendarItem): FocusEvent | null {
  const startText = item?.start?.dateTime
  const endText = item?.end?.dateTime
  if (!item || item.status === 'cancelled' || typeof startText !== 'string' || typeof endText !== 'string') return null
  const start = Date.parse(startText),
    end = Date.parse(endText)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || typeof item.id !== 'string') return null
  // Use the iCalendar identity when available so an existing focus session can survive a connection upgrade.
  const identity = text(item.iCalUID, 1000) || calendar.id + ':' + item.id
  const id =
    'subscription:' +
    createHash('sha256')
      .update(identity + ':' + start)
      .digest('hex')
      .slice(0, 32)
  return {
    id,
    start,
    end,
    title: text(item.summary, 300) || '忙碌（名称未提供）',
    source: 'subscription',
    calendarId: calendar.id,
    calendarName: calendar.name,
    description: plainText(item.description),
    location: text(item.location, 2000),
    webUrl: text(item.htmlLink, 4096)
  }
}
