import { say } from './language'
import type { SubscriptionSnapshot } from './focus'
import type { GoogleCalendarState } from './google-calendar'
import type { MicrosoftTodoState } from './imports'
import type { CalendarLinkSource } from './import-links'
import { calendarLinkName, type SourceNames } from './source-names'

/** One source in the connections list (DW-006). */
export interface ConnectionRow {
  id: string
  name: string
  error: string
  lastSynced: number | null
  refreshing: boolean
  kind: 'google' | 'microsoft' | 'file' | 'feed'
  /** From Google, whether by signing in or by a link. */
  google?: boolean
  reconnect?: boolean
  warnings?: string[]
  /** Selected calendars or lists, for account sources. */
  count?: number
}

export interface ConnectionStates {
  google: GoogleCalendarState
  feed: SubscriptionSnapshot
  ticktick: SubscriptionSnapshot
  microsoft: MicrosoftTodoState
  links: readonly CalendarLinkSource[]
}

const GOOGLE_FEED = /(^|\.)google\.com$/i

/**
 * Connected sources in display order: Google, the legacy subscription, TickTick,
 * Microsoft To Do, then added links and files. Custom names win; a legacy feed
 * from the connected Google account is marked as the backup.
 */
export function connectionRows(states: ConnectionStates, names: SourceNames): ConnectionRow[] {
  const { google, feed, ticktick, microsoft, links } = states
  const rows: ConnectionRow[] = []
  if (google.connected)
    rows.push({
      id: 'google',
      kind: 'google',
      google: true,
      name: names.google || say`Google 日历`,
      error: google.error,
      lastSynced: google.lastSynced,
      refreshing: google.refreshing,
      reconnect: google.reconnectRequired,
      count: google.calendars.filter(calendar => calendar.selected).length
    })
  if (feed.configured) {
    const backup = google.connected && GOOGLE_FEED.test(feed.sourceLabel)
    const legacy = names.legacy || feed.calendarName || say`日历订阅`
    rows.push({
      id: 'legacy',
      kind: 'feed',
      name: backup ? say`${legacy}（备用）` : legacy,
      error: feed.error,
      lastSynced: feed.lastSynced,
      refreshing: feed.refreshing,
      warnings: feed.importWarnings
    })
  }
  if (ticktick.configured)
    rows.push({
      id: 'ticktick',
      kind: 'feed',
      name: names.ticktick || ticktick.calendarName || 'TickTick',
      error: ticktick.error,
      lastSynced: ticktick.lastSynced,
      refreshing: ticktick.refreshing,
      warnings: ticktick.importWarnings
    })
  if (microsoft.connected)
    rows.push({
      id: 'microsoft',
      kind: 'microsoft',
      name: names.microsoft || 'Microsoft To Do',
      error: microsoft.error,
      lastSynced: microsoft.lastSynced,
      refreshing: microsoft.refreshing,
      reconnect: microsoft.reconnectRequired,
      count: microsoft.lists.filter(list => list.selected).length
    })
  for (const source of links)
    rows.push({
      id: source.id,
      kind: source.kind === 'file' ? 'file' : 'feed',
      google: GOOGLE_FEED.test(source.snapshot.sourceLabel),
      name: names[source.id] || calendarLinkName(source),
      error: source.snapshot.error,
      lastSynced: source.snapshot.lastSynced,
      refreshing: source.snapshot.refreshing,
      warnings: source.snapshot.importWarnings
    })
  return rows
}

export interface Contents {
  events: number
  tasks: number
}
function counted({ events, tasks }: Contents): string {
  const [first, second] = [events ? say`${events} 项日程` : '', tasks ? say`${tasks} 条待办` : '']
  return first && second ? say`${first}和 ${second}` : first || second
}
/** What goes with a source that is removed. */
export const removalNote = (has: Contents): string =>
  !counted(has)
    ? say`里面的安排也会从周历上消失`
    : has.tasks
      ? say`里面的 ${counted(has)}也会消失`
      : say`里面的 ${counted(has)}也会从周历上消失`
/** The new file against what the source holds now. */
export function exchangeNote(next: Contents, now: Contents): string {
  // The noun is not said twice.
  const same = next.events && now.events && !next.tasks && !now.tasks
  return (
    (counted(next) ? say`新文件有 ${counted(next)}` : say`新文件是空的`) +
    say`，` +
    (!counted(now) ? say`原来是空的` : same ? say`原来有 ${now.events} 项` : say`原来有 ${counted(now)}`)
  )
}
