import { mondayOf, shiftDay, type Month } from './days'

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
  /** What is typed as the date and not read yet. */
  typed: string | null
  /** The month that is open to pick a day from, or its years and months. */
  month: (Month & { view: 'days' | 'months' }) | null
  /** The day and minute the form stands beside. */
  at: { day: string; minute: number }
  /** It has a day of its own choosing, so its item stands among the others; before that it is only a mark. */
  placed: boolean
  /** The days it is saved with; `null` while it is new. */
  was: { first: string; last: string } | null
  /** Another form is another number. */
  opened: number
}
export type Popup =
  | { kind: 'event'; id: string }
  /** `item`: of several, the one whose details stand beside the list. */
  | { kind: 'all-day'; day: string; item?: string }
  | { kind: 'menu'; day: string; minute: number }
  | { kind: 'form'; draft: EventDraft }
export interface WeekSheet {
  kind: 'week'
  monday: string
  page: HourPage
  popup: Popup | null
}
/** The pages of 设置, in their order: 日历, 外观, 通用. */
export const SETTINGS_PAGES = ['calendars', 'look', 'general'] as const
export type SettingsPage = (typeof SETTINGS_PAGES)[number]
export type Sheet = WeekSheet | { kind: 'settings'; page: SettingsPage }
/** `finished`: what is done stands unfolded below 已完成. It is folded whenever the panel opens (P-11). */
export type Screen = { kind: 'closed' } | { kind: 'open'; opener: Opener; finished: boolean; sheet: Sheet | null }

/** Where the week opens: the day it is, and the page of hours to show. */
export interface WeekStart {
  today: string
  page: HourPage
}
export type ScreenAction =
  | { type: 'press'; opener: Opener }
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'escape' }
  | { type: 'toggle-week'; start: WeekStart }
  /** 设置 opens at 日历, however it was left. */
  | { type: 'show-settings' }
  | { type: 'toggle-settings' }
  | { type: 'settings-page'; page: SettingsPage }
  | { type: 'close-sheet' }
  | { type: 'words-off' }
  | { type: 'finished'; open: boolean }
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
  screen.kind === 'open' ? screen : { kind: 'open' as const, opener, finished: false, sheet: null }
const SETTINGS: Sheet = { kind: 'settings', page: 'calendars' }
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

const listOf = ({ kind, day }: Popup & { kind: 'all-day' }): Popup => ({ kind, day })

export function nextScreen(screen: Screen, action: ScreenAction): Screen {
  const week = screen.kind === 'open' && screen.sheet?.kind === 'week' ? screen.sheet : null
  const inWeek = (change: Partial<WeekSheet>): Screen =>
    screen.kind === 'open' && week ? { ...screen, sheet: { ...week, ...change } } : screen
  switch (action.type) {
    case 'press':
      return screen.kind === 'open' ? CLOSED : opened(screen, action.opener)
    case 'open':
      return opened(screen)
    case 'close':
      return CLOSED
    case 'escape':
      if (screen.kind === 'closed') return screen
      if (week?.popup?.kind === 'all-day' && week.popup.item) return inWeek({ popup: listOf(week.popup) })
      if (week?.popup) return inWeek({ popup: null })
      return screen.sheet ? { ...screen, sheet: null } : CLOSED
    case 'toggle-week':
      return week && screen.kind === 'open'
        ? { ...screen, sheet: null }
        : { ...opened(screen), sheet: newWeek(action.start) }
    case 'show-settings':
      return { ...opened(screen), sheet: SETTINGS }
    case 'toggle-settings':
      return screen.kind === 'open' && screen.sheet?.kind === 'settings'
        ? { ...screen, sheet: null }
        : { ...opened(screen), sheet: SETTINGS }
    case 'settings-page':
      return screen.kind === 'open' && screen.sheet?.kind === 'settings'
        ? { ...screen, sheet: { ...screen.sheet, page: action.page } }
        : screen
    case 'close-sheet':
      return screen.kind === 'open' ? { ...screen, sheet: null } : screen
    case 'words-off':
      // What was opened from the text goes with it; what was opened from the icon stays (P-05).
      return screen.kind === 'open' && screen.opener === 'text' ? CLOSED : screen
    case 'finished':
      return screen.kind === 'open' ? { ...screen, finished: action.open } : screen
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
      // In a list of all-day events: a title pressed again puts its details away, and the list stays.
      if (week && action.popup.kind === 'all-day' && action.popup.item && samePopup(week.popup, action.popup))
        return inWeek({
          popup:
            week.popup?.kind === 'all-day' && week.popup.item === action.popup.item
              ? listOf(action.popup)
              : action.popup
        })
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
        ? inWeek({
            popup: { kind: 'form', draft: { ...week.popup.draft, ...action.change } },
            // The form goes to another day, and the week with it.
            monday: action.change.at ? mondayOf(action.change.at.day) : week.monday
          })
        : screen
    case 'saved':
      return week ? inWeek({ popup: null, monday: mondayOf(action.day), page: action.page ?? week.page }) : screen
  }
}

/** A second press on 删除 counts only after a moment, so a double click deletes nothing (P-12). */
export const mayDelete = (askedAt: number, now: number) => askedAt > 0 && now - askedAt >= DELETE_DELAY_MS
