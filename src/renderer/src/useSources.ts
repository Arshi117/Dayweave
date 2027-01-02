import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CalendarRange, SubscriptionSnapshot } from '../../shared/focus'
import { EMPTY_GOOGLE, type GoogleCalendarState } from '../../shared/google-calendar'
import { combinedImports, EMPTY_MICROSOFT, EMPTY_SUBSCRIPTION, type MicrosoftTodoState } from '../../shared/imports'
import { named, type Language } from '../../shared/language'
import type { CalendarLinksState } from '../../shared/import-links'
import type { SourceNames } from '../../shared/source-names'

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
 * Provider states mirrored from main, their live updates and the requests for the week on
 * show (ADR 0004 A-05). Hidden sources leave the combined events, nothing else. `onError`
 * receives messages for `heard`. Names of our own are in `language`.
 */
export function useSources(
  sourceNames: SourceNames,
  hiddenSources: readonly string[],
  language: Language,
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
          report.current('没读到日历设置，请重新打开 Dayweave')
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
      void Promise.all(requests).catch(() => report.current('有日历没读到这一周'))
    },
    [google.connected, legacyIsGoogle]
  )
  const active = useMemo(() => {
    const all = combinedImports(google, feed, ticktick, microsoft, links.sources, sourceNames, hiddenSources)
    const ours = <T extends { title: string }>(item: T) => ({ ...item, title: named(item.title) })
    return { ...all, events: all.events.map(ours), tasks: all.tasks?.map(ours) }
  }, [google, feed, ticktick, microsoft, links.sources, sourceNames, hiddenSources, language])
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
    requestRange
  }
}
