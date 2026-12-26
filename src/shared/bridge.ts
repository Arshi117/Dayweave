import type { CalendarFilePreview } from './calendar-files'
import type { CalendarRange, SubscriptionSnapshot } from './focus'
import type { GoogleCalendarState } from './google-calendar'
import type { CalendarLinkResult, CalendarLinksState } from './import-links'
import type { MicrosoftTodoState } from './imports'
import type { Press, Status, Surroundings, View } from './view'

type Listen<T> = (listener: (value: T) => void) => () => void

/** `window.focusControls`: everything the page can ask of the app around it, Electron or Tauri. */
export interface FocusControls {
  /** The browser preview: one window, made-up data. */
  preview?: boolean
  /** The sheet stands beside the panel in the same window (ADR 0008 A-16), not in one of its own. */
  oneWindow?: boolean
  setView: (view: View) => void
  setStatus: (status: Status) => void
  /** How wide the text in the taskbar would like to be; its window is no wider. */
  sizeText?: (width: number) => void
  /** The main process follows the pointer itself from `start` to `end`. */
  dragPanel: (phase: 'start' | 'move' | 'end') => void
  nudgePanel: (dx: number, dy: number) => void
  sizeWeek: (dx: number, dy: number) => void
  flipLook: () => void
  quitMenu: () => void
  getSurroundings: () => Promise<Surroundings>
  onSurroundings: Listen<Surroundings>
  onPress: Listen<Press>

  getSubscription: () => Promise<SubscriptionSnapshot>
  refreshSubscription: () => Promise<SubscriptionSnapshot>
  removeSubscription: () => Promise<SubscriptionSnapshot>
  setCalendarRange: (range: CalendarRange) => Promise<SubscriptionSnapshot>
  onSubscription: Listen<SubscriptionSnapshot>
  getGoogle: () => Promise<GoogleCalendarState>
  connectGoogle: () => Promise<GoogleCalendarState>
  cancelGoogle: () => Promise<GoogleCalendarState>
  refreshGoogle: () => Promise<GoogleCalendarState>
  disconnectGoogle: () => Promise<GoogleCalendarState>
  selectGoogleCalendars: (ids: string[]) => Promise<GoogleCalendarState>
  setGoogleRange: (range: CalendarRange) => Promise<GoogleCalendarState>
  onGoogle: Listen<GoogleCalendarState>
  getTickTick: () => Promise<SubscriptionSnapshot>
  refreshTickTick: () => Promise<SubscriptionSnapshot>
  removeTickTick: () => Promise<SubscriptionSnapshot>
  setTickTickRange: (range: CalendarRange) => Promise<SubscriptionSnapshot>
  onTickTick: Listen<SubscriptionSnapshot>
  getMicrosoft: () => Promise<MicrosoftTodoState>
  connectMicrosoft: () => Promise<MicrosoftTodoState>
  cancelMicrosoft: () => Promise<MicrosoftTodoState>
  refreshMicrosoft: () => Promise<MicrosoftTodoState>
  disconnectMicrosoft: () => Promise<MicrosoftTodoState>
  selectMicrosoftLists: (ids: string[]) => Promise<MicrosoftTodoState>
  onMicrosoft: Listen<MicrosoftTodoState>
  getCalendarLinks: () => Promise<CalendarLinksState>
  addCalendarLink: (url: string) => Promise<CalendarLinkResult>
  refreshCalendarLink: (id: string) => Promise<CalendarLinksState>
  removeCalendarLink: (id: string) => Promise<CalendarLinksState>
  setCalendarLinksRange: (range: CalendarRange) => Promise<CalendarLinksState>
  previewCalendarFile: (name: string, text: string, replaceId?: string) => Promise<CalendarFilePreview | null>
  commitCalendarFile: (token: string) => Promise<CalendarLinkResult | null>
  cancelCalendarFile: () => Promise<void>
  onCalendarLinks: Listen<CalendarLinksState>
}
