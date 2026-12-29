import type { FocusControls } from '../shared/bridge'
import { fileOf } from '../shared/calendar-files'
import { identifyImportLink, type CalendarLinkResult } from '../shared/import-links'
import { IpcEvent } from '../shared/ipc'
import { askSource, hearSource, type SourceAsk } from './rust'

/** What Rust says of the file window; `null`: nothing was chosen. */
type Chosen = { name: string; base64: string } | null

// The calendars' and accounts' side of the bridge for the Tauri app. Rust reads, keeps and
// refreshes them (src-tauri/src/sources/); this only passes on.

type Sources = Pick<
  FocusControls,
  Extract<
    keyof FocusControls,
    | `${string}Subscription`
    | `${string}Google${string}`
    | `${string}TickTick${string}`
    | `${string}Microsoft${string}`
    | `${string}Calendar${string}`
  >
>

export function sourceControls(): Sources {
  const ready: Promise<unknown>[] = []
  /** Heard from the start, so that nothing falls between the first answer and what follows it. */
  function heard<T>(channel: string) {
    const listeners = new Set<(value: T) => void>()
    ready.push(hearSource<T>(channel, value => listeners.forEach(listener => listener(value))))
    return (listener: (value: T) => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    }
  }
  async function ask<T>(what: SourceAsk, value?: unknown): Promise<T> {
    await Promise.all(ready)
    return askSource<T>(what, value)
  }
  return {
    getSubscription: () => ask('subscriptionState'),
    refreshSubscription: () => ask('subscriptionRefresh'),
    removeSubscription: () => ask('subscriptionRemove'),
    setCalendarRange: range => ask('subscriptionRange', range),
    onSubscription: heard(IpcEvent.subscription),
    getGoogle: () => ask('googleState'),
    connectGoogle: () => ask('googleConnect'),
    cancelGoogle: () => ask('googleCancel'),
    refreshGoogle: () => ask('googleRefresh'),
    disconnectGoogle: () => ask('googleDisconnect'),
    selectGoogleCalendars: ids => ask('googleSelect', ids),
    setGoogleRange: range => ask('googleRange', range),
    onGoogle: heard(IpcEvent.google),
    getTickTick: () => ask('tickTickState'),
    refreshTickTick: () => ask('tickTickRefresh'),
    removeTickTick: () => ask('tickTickRemove'),
    setTickTickRange: range => ask('tickTickRange', range),
    onTickTick: heard(IpcEvent.tickTick),
    getMicrosoft: () => ask('microsoftState'),
    connectMicrosoft: () => ask('microsoftConnect'),
    cancelMicrosoft: () => ask('microsoftCancel'),
    refreshMicrosoft: () => ask('microsoftRefresh'),
    disconnectMicrosoft: () => ask('microsoftDisconnect'),
    selectMicrosoftLists: ids => ask('microsoftSelect', ids),
    onMicrosoft: heard(IpcEvent.microsoft),
    getCalendarLinks: () => ask('linksState'),
    // The page knows whose link it is, by the rule it also shows it by; Rust checks the address.
    async addCalendarLink(url) {
      const link = identifyImportLink(url)
      if (link?.mode !== 'feed')
        return { ...(await ask<CalendarLinkResult>('linksState')), error: '这是网页，不是日历链接' }
      return ask('linksAdd', { url, provider: link.provider === 'ticktick' ? 'ticktick' : 'ical' })
    },
    refreshCalendarLink: id => ask('linksRefresh', id),
    removeCalendarLink: id => ask('linksRemove', id),
    setCalendarLinksRange: range => ask('linksRange', range),
    async chooseCalendarFile(open) {
      const chosen = await ask<Chosen>('fileChoose', open)
      return chosen && fileOf(chosen)
    },
    previewCalendarFile: (name, text, replaceId) => ask('filePreview', { name, text, replaceId }),
    commitCalendarFile: token => ask('fileCommit', token),
    cancelCalendarFile: () => ask('fileCancel'),
    onCalendarLinks: heard(IpcEvent.links)
  }
}
