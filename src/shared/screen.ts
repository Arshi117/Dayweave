import { mondayOf, shiftDay } from './days'

// The one value that says what is on screen (ADR 0007 A-11). A mix of two screens cannot
// be written down in these types, and nothing here waits for an animation.

export type Opener = 'icon' | 'text'
/** First minute of a page of 14 hours. */
export type HourPage = 0 | 480 | 600

/** The form for an own event, as typed so far. */
export interface EventDraft {
  /** `null` while the event is new. */
  id: string | null
  allDay: boolean
  /** First and last day; equal for an event with a time. */
  first: string
  last: string
  start: string
  end: string
  title: string
  place: string
  error: string
  /** When 删除 was pressed the first time; 0 before that. */
  askedAt: number
  /** Where the form stands: the day and minute it was opened at. */
  at: { day: string; minute: number }
}
export type Popup =
  | { kind: 'event'; id: string }
  | { kind: 'all-day'; day: string }
  | { kind: 'menu'; day: string; minute: number }
  | { kind: 'form'; draft: EventDraft }
export interface WeekSheet {
  kind: 'week'
  monday: string
  page: HourPage
  popup: Popup | null
}
export type Sheet = WeekSheet | { kind: 'sources' } | { kind: 'hint' }
export type Screen = { kind: 'closed' } | { kind: 'open'; opener: Opener; page: 'now' | 'done'; sheet: Sheet | null }

/** Where the week opens: the day it is, and the page of hours to show. */
export interface WeekStart {
  today: string
  page: HourPage
}
export type ScreenAction =
  | { type: 'press'; opener: Opener }
  | { type: 'open'; hint?: boolean }
  | { type: 'close' }
  | { type: 'escape' }
  | { type: 'show-week'; start: WeekStart }
  | { type: 'toggle-week'; start: WeekStart }
  | { type: 'show-sources' }
  | { type: 'toggle-sources' }
  | { type: 'close-sheet' }
  | { type: 'words-off' }
  | { type: 'page'; page: 'now' | 'done' }
  | { type: 'turn-week'; weeks: number }
  | { type: 'go-today'; start: WeekStart }
  | { type: 'turn-page'; page: HourPage }
  | { type: 'popup'; popup: Popup }
  | { type: 'close-popup' }
  | { type: 'form'; draft: EventDraft; page: HourPage | null; start: WeekStart }
  | { type: 'type'; change: Partial<EventDraft> }
  | { type: 'saved'; day: string; page: HourPage | null }

export const CLOSED: Screen = { kind: 'closed' }
export const DELETE_DELAY_MS = 350

const opened = (screen: Screen, opener: Opener = 'icon') =>
  screen.kind === 'open' ? screen : { kind: 'open' as const, opener, page: 'now' as const, sheet: null }
const newWeek = (start: WeekStart): WeekSheet => ({
  kind: 'week',
  monday: mondayOf(start.today),
  page: start.page,
  popup: null
})
/** The same popup pressed again closes it (P-16). */
const samePopup = (a: Popup | null, b: Popup) =>
  a !== null &&
  ((a.kind === 'event' && b.kind === 'event' && a.id === b.id) ||
    (a.kind === 'all-day' && b.kind === 'all-day' && a.day === b.day))

export function nextScreen(screen: Screen, action: ScreenAction): Screen {
  const week = screen.kind === 'open' && screen.sheet?.kind === 'week' ? screen.sheet : null
  const inWeek = (change: Partial<WeekSheet>): Screen =>
    screen.kind === 'open' && week ? { ...screen, sheet: { ...week, ...change } } : screen
  switch (action.type) {
    case 'press':
      return screen.kind === 'open' ? CLOSED : opened(screen, action.opener)
    case 'open': {
      const next = opened(screen)
      return action.hint && !next.sheet ? { ...next, sheet: { kind: 'hint' } } : next
    }
    case 'close':
      return CLOSED
    case 'escape':
      if (screen.kind === 'closed') return screen
      if (week?.popup) return inWeek({ popup: null })
      if (screen.page === 'done') return { ...screen, page: 'now' }
      return screen.sheet ? { ...screen, sheet: null } : CLOSED
    case 'show-week':
      return week ? screen : { ...opened(screen), sheet: newWeek(action.start) }
    case 'toggle-week':
      return week && screen.kind === 'open'
        ? { ...screen, sheet: null }
        : { ...opened(screen), sheet: newWeek(action.start) }
    case 'show-sources':
      return { ...opened(screen), sheet: { kind: 'sources' } }
    case 'toggle-sources':
      return screen.kind === 'open' && screen.sheet?.kind === 'sources'
        ? { ...screen, sheet: null }
        : { ...opened(screen), sheet: { kind: 'sources' } }
    case 'close-sheet':
      return screen.kind === 'open' ? { ...screen, sheet: null } : screen
    case 'words-off':
      // What was opened from the text goes with it; what was opened from the icon stays (P-05).
      return screen.kind === 'open' && screen.opener === 'text' ? CLOSED : screen
    case 'page':
      return screen.kind === 'open' ? { ...screen, page: action.page } : screen
    case 'turn-week':
      // The form stays while the week turns, for a day in another week or a stretch over two.
      return week
        ? inWeek({
            monday: shiftDay(week.monday, 7 * action.weeks),
            popup: week.popup?.kind === 'form' ? week.popup : null
          })
        : screen
    case 'go-today':
      return week ? inWeek(newWeek(action.start)) : screen
    case 'turn-page':
      return week && week.page !== action.page
        ? inWeek({ page: action.page, popup: week.popup?.kind === 'form' ? week.popup : null })
        : screen
    case 'popup':
      return week ? inWeek({ popup: samePopup(week.popup, action.popup) ? null : action.popup }) : screen
    case 'close-popup':
      return inWeek({ popup: null })
    case 'form': {
      const sheet = week ?? newWeek(action.start)
      return {
        ...opened(screen),
        sheet: {
          ...sheet,
          monday: mondayOf(action.draft.at.day),
          page: action.page ?? sheet.page,
          popup: { kind: 'form', draft: action.draft }
        }
      }
    }
    case 'type':
      return week?.popup?.kind === 'form'
        ? inWeek({ popup: { kind: 'form', draft: { ...week.popup.draft, ...action.change } } })
        : screen
    case 'saved':
      return week ? inWeek({ popup: null, monday: mondayOf(action.day), page: action.page ?? week.page }) : screen
  }
}

/** A second press on 删除 counts only after a moment, so a double click deletes nothing (P-12). */
export const mayDelete = (askedAt: number, now: number) => askedAt > 0 && now - askedAt >= DELETE_DELAY_MS
