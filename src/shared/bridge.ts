import type { CalendarFilePreview } from './calendar-files'
import type { CalendarRange, SubscriptionSnapshot } from './focus'
import type { GoogleCalendarState } from './google-calendar'
import type { CalendarLinkResult, CalendarLinksState } from './import-links'
import type { Language } from './language'
import type { ShortcutChange, Shortcuts } from './shortcut'
import type { MicrosoftTodoState } from './imports'
import type { Press, Status, Startup, Surroundings, UpdatePress, Updates, View, WindowsPage } from './view'

type Listen<T> = (listener: (value: T) => void) => () => void

/** `window.focusControls`: everything the page can ask of the app around it. */
export interface FocusControls {
  /** The browser preview: one window, made-up data. */
  preview?: boolean
  setView: (view: View) => void
  setStatus: (status: Status) => void
  /** How wide the text in the taskbar would like to be; its window is no wider. */
  sizeText?: (width: number) => void
  /** The bridge follows the pointer itself from `start` to `end`. */
  dragPanel: (phase: 'start' | 'move' | 'end') => void
  nudgePanel: (dx: number, dy: number) => void
  sizeWeek: (dx: number, dy: number) => void
  setLook: (dark: boolean) => void
  /** How strong the colours behind the glass are; 1 is as they are. */
  setGlass: (saturation: number) => void
  openWindowsPage: (page: WindowsPage) => void
  /** 开机时启动: how it stands, after switching it where `on` is given. */
  startup: (on?: boolean) => Promise<Startup>
  /** For the words that are not the page's: under the icon, in the file window. */
  setLanguage: (language: Language) => void
  /** The two shortcuts, after a change where one is given. */
  shortcuts: (change?: ShortcutChange) => Promise<Shortcuts>
  /** How it stands with new versions, after a press where one is given. `null`: this copy cannot update itself. */
  updates: (press?: UpdatePress) => Promise<Updates | null>
  onUpdates: Listen<Updates>
  /** At the first start: the icon goes to the taskbar, out of ^. */
  showIcon: () => void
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
  /** Opens the system's file window, or closes the one that is open; `false` only closes. `null`: nothing chosen. */
  chooseCalendarFile: (open: boolean) => Promise<File | null>
  previewCalendarFile: (name: string, text: string, replaceId?: string) => Promise<CalendarFilePreview | null>
  commitCalendarFile: (token: string) => Promise<CalendarLinkResult | null>
  cancelCalendarFile: () => Promise<void>
  onCalendarLinks: Listen<CalendarLinksState>
}
