import type { CalendarRange, FocusEvent } from './focus'

export interface GoogleCalendarItem {
  id: string
  name: string
  selected: boolean
  primary: boolean
  accessRole: string
}
export interface GoogleCalendarState {
  configured: boolean
  connected: boolean
  authorizing: boolean
  refreshing: boolean
  reconnectRequired: boolean
  calendars: GoogleCalendarItem[]
  events: FocusEvent[]
  lastSynced: number | null
  range?: CalendarRange
  error: string
}
export const EMPTY_GOOGLE: GoogleCalendarState = {
  configured: false,
  connected: false,
  authorizing: false,
  refreshing: false,
  reconnectRequired: false,
  calendars: [],
  events: [],
  lastSynced: null,
  error: ''
}
