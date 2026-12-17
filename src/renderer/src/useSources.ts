import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CalendarRange, SubscriptionSnapshot } from '../../shared/focus'
import { EMPTY_GOOGLE, type GoogleCalendarState } from '../../shared/google-calendar'
import { combinedImports, EMPTY_MICROSOFT, EMPTY_SUBSCRIPTION, type MicrosoftTodoState } from '../../shared/imports'
import type { CalendarLinksState } from '../../shared/import-links'
import { calendarLinkName, type SourceNames } from '../../shared/source-names'
import type { SyncSource } from './components/SyncStatus'

const EMPTY_FEED: SubscriptionSnapshot = {
  configured: false,
  sourceLabel: '',
  events: [],
  lastSynced: null,
  refreshing: false,
  error: ''
}
const GOOGLE_FEED = /(^|\.)google\.com$/i

/**
 * Provider states mirrored from main, their live updates, viewed-range requests,
 * retries and the sync-status list (ADR 0004 A-05). Hidden sources stay in the
 * sync list but leave the combined events. `onError` receives
 * user-facing Chinese messages.
 */
export function useSources(
  sourceNames: SourceNames,
  hiddenSources: readonly string[],
  onError: (message: string) => void
) {
  const [feed, setFeed] = useState<SubscriptionSnapshot>(EMPTY_FEED)
  const [google, setGoogle] = useState<GoogleCalendarState>(EMPTY_GOOGLE)
  const [ticktick, setTickTick] = useState<SubscriptionSnapshot>(EMPTY_SUBSCRIPTION)
  const [microsoft, setMicrosoft] = useState<MicrosoftTodoState>(EMPTY_MICROSOFT)
  const [links, setLinks] = useState<CalendarLinksState>({ sources: [], error: '' })
  const [loaded, setLoaded] = useState(false)
  const report = useRef(onError)
  report.current = onError
  useEffect(() => {
    const api = window.focusControls
    if (!api) return
    let disposed = false
    void Promise.all([
      api.getSubscription(),
      api.getGoogle(),
      api.getTickTick(),
      api.getMicrosoft(),
      api.getCalendarLinks()
    ])
      .then(([snapshot, account, ticks, todo, extra]) => {
        if (disposed) return
        if (snapshot) setFeed(snapshot)
        if (account) setGoogle(account)
        if (ticks) setTickTick(ticks)
        if (todo) setMicrosoft(todo)
        if (extra) setLinks(extra)
        setLoaded(true)
      })
      .catch(() => {
        if (!disposed) {
          report.current('无法读取日历连接设置，请重新打开应用。')
          setLoaded(true)
        }
      })
    const offFeed = api.onSubscription(setFeed)
    const offGoogle = api.onGoogle(setGoogle)
    const offTickTick = api.onTickTick(setTickTick)
    const offMicrosoft = api.onMicrosoft(setMicrosoft)
    const offLinks = api.onCalendarLinks(setLinks)
    return () => {
      disposed = true
      offFeed()
      offGoogle()
      offTickTick()
      offMicrosoft()
      offLinks()
    }
  }, [])
  // A legacy subscription to the same Google account duplicates the connected account.
  const legacyIsGoogle = google.connected && GOOGLE_FEED.test(feed.sourceLabel)
  const requestRange = useCallback(
    (range: CalendarRange) => {
      const api = window.focusControls
      if (!api) return
      const requests: Promise<unknown>[] = [api.setTickTickRange(range), api.setCalendarLinksRange(range)]
      if (google.connected) requests.push(api.setGoogleRange(range))
      if (!legacyIsGoogle) requests.push(api.setCalendarRange(range))
      void Promise.all(requests).catch(() => report.current('部分来源的本周安排未读取，请检查连接设置。'))
    },
    [google.connected, legacyIsGoogle]
  )
  async function retry(id: string) {
    const api = window.focusControls
    if (!api) throw new Error('Unavailable app connection')
    if (id === 'google') setGoogle(await api.refreshGoogle())
    else if (id === 'microsoft') setMicrosoft(await api.refreshMicrosoft())
    else if (id === 'legacy') setFeed(await api.refreshSubscription())
    else if (id === 'ticktick') setTickTick(await api.refreshTickTick())
    else setLinks(await api.refreshCalendarLink(id))
  }
  const syncSources: SyncSource[] = []
  const addSyncSource = (
    id: string,
    name: string,
    state: Pick<SyncSource, 'lastSynced' | 'refreshing' | 'error' | 'reconnectRequired' | 'file'>
  ) => syncSources.push({ id, name: sourceNames[id] || name, ...state, retry: () => retry(id) })
  if (google.connected || google.reconnectRequired || google.error) addSyncSource('google', 'Google 日历', google)
  if (feed.configured && !legacyIsGoogle) addSyncSource('legacy', feed.calendarName || '日历订阅', feed)
  if (ticktick.configured) addSyncSource('ticktick', ticktick.calendarName || 'TickTick', ticktick)
  if (microsoft.connected || microsoft.reconnectRequired || microsoft.error)
    addSyncSource('microsoft', 'Microsoft To Do', microsoft)
  for (const source of links.sources)
    addSyncSource(source.id, calendarLinkName(source), { ...source.snapshot, file: source.kind === 'file' })
  const active = useMemo(
    () => combinedImports(google, feed, ticktick, microsoft, links.sources, sourceNames, hiddenSources),
    [google, feed, ticktick, microsoft, links.sources, sourceNames, hiddenSources]
  )
  return {
    feed,
    google,
    ticktick,
    microsoft,
    links,
    setFeed,
    setGoogle,
    setTickTick,
    setMicrosoft,
    setLinks,
    loaded,
    active,
    requestRange,
    syncSources
  }
}
