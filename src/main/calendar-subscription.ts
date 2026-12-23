import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { calendarMetadata, parseSubscription, subscriptionURL } from './calendar-feed'
import { CalendarImportError, calendarErrorMessage } from './calendar-errors'
import {
  validCalendarRange,
  type CalendarRange,
  type CalendarSource,
  type FocusEvent,
  type SubscriptionSnapshot
} from '../shared/focus'
import type { ImportedTask } from '../shared/imports'
import { settleRefresh, type RefreshPart } from '../shared/refresh'
import { parseCalendarTasks } from './task-feed'
import { calendarSourceCounts } from './calendar-source'
import { downloadCalendarResource } from './calendar-download'
import { log } from './logger'
import { writeFileAtomic } from './atomic-file'
import { canEncrypt, decryptText, encryptText } from './secure-store'

const sameRange = (a: CalendarRange | undefined, b: CalendarRange | undefined) => a?.from === b?.from && a?.to === b?.to

async function downloadCalendar(initial: URL, signal: AbortSignal): Promise<string> {
  const resource = await downloadCalendarResource(initial, signal)
  if (resource.kind !== 'calendar') throw new CalendarImportError('format')
  return resource.text
}

export class CalendarSubscription {
  private url = ''
  private content = ''
  private viewedRange: CalendarRange | undefined
  private revision = 0
  private controller: AbortController | null = null
  private snapshot: SubscriptionSnapshot = {
    configured: false,
    sourceLabel: '',
    events: [],
    lastSynced: null,
    refreshing: false,
    error: ''
  }
  private timer: NodeJS.Timeout | null = null
  private writes: Promise<void> = Promise.resolve()
  private readonly file: string
  constructor(
    directory: string,
    private changed: (snapshot: SubscriptionSnapshot) => void,
    private provider: 'ical' | 'ticktick' = 'ical',
    storageId?: string
  ) {
    if (storageId && !/^link-[0-9a-f-]{36}$/i.test(storageId)) throw new Error('Invalid calendar storage identity.')
    this.file = join(
      directory,
      storageId
        ? storageId + '.json'
        : provider === 'ticktick'
          ? 'ticktick-subscription.json'
          : 'calendar-subscription.json'
    )
  }
  state() {
    return this.snapshot
  }
  matches(value: string) {
    try {
      return Boolean(this.url) && subscriptionURL(value).href === this.url
    } catch {
      return false
    }
  }
  start() {
    if (!this.timer)
      this.timer = setInterval(
        () => {
          if (this.url && !this.snapshot.refreshing) void this.refresh()
        },
        (this.provider === 'ticktick' ? 1 : 5) * 60_000
      )
  }
  private publish() {
    this.changed(this.snapshot)
  }
  async load() {
    try {
      const stored = JSON.parse(await readFile(this.file, 'utf8'))
      this.url = decryptText(stored.address)
      const url = subscriptionURL(this.url)
      const events = Array.isArray(stored.events)
        ? stored.events
            .filter(
              (e: FocusEvent) =>
                e &&
                typeof e.id === 'string' &&
                typeof e.title === 'string' &&
                Number.isFinite(e.start) &&
                Number.isFinite(e.end) &&
                e.end > e.start &&
                e.source === 'subscription'
            )
            .slice(0, 5000)
        : []
      const tasks = Array.isArray(stored.tasks)
        ? stored.tasks
            .filter(
              (task: ImportedTask) =>
                task && typeof task.id === 'string' && typeof task.title === 'string' && task.provider === this.provider
            )
            .slice(0, 5000)
        : []
      this.snapshot = {
        ...this.snapshot,
        configured: true,
        sourceLabel: url.hostname,
        events,
        tasks,
        lastSynced: Number.isFinite(stored.lastSynced) ? stored.lastSynced : null,
        calendarName: typeof stored.calendarName === 'string' ? stored.calendarName.slice(0, 200) : '',
        timeZone: typeof stored.timeZone === 'string' ? stored.timeZone.slice(0, 100) : '',
        addressKind: url.pathname.includes('/public/')
          ? 'public'
          : /\/private-[^/]+\//.test(url.pathname)
            ? 'private'
            : 'other',
        sourceEventCount: Number.isFinite(stored.sourceEventCount) ? stored.sourceEventCount : undefined,
        sourceBusyCount: Number.isFinite(stored.sourceBusyCount) ? stored.sourceBusyCount : undefined,
        sourceTaskCount: Number.isFinite(stored.sourceTaskCount) ? stored.sourceTaskCount : undefined,
        sourceOtherCount: Number.isFinite(stored.sourceOtherCount) ? stored.sourceOtherCount : undefined,
        importWarnings: Array.isArray(stored.importWarnings)
          ? stored.importWarnings.filter((value: unknown) => typeof value === 'string')
          : [],
        range: validCalendarRange(stored.range) ? stored.range : undefined,
        redactedCount: events.filter((event: FocusEvent) => /^(busy|忙碌)$/i.test(event.title.trim())).length
      }
    } catch {
      /* A missing or invalid subscription must not stop local schedules. */
    }
    this.publish()
    if (this.url) void this.refresh()
    this.start()
  }
  private enqueueWrite(action: () => Promise<void>) {
    const pending = this.writes.then(action)
    this.writes = pending.catch(() => {})
    return pending
  }
  private async persist(url: string, snapshot: SubscriptionSnapshot, revision: number) {
    if (!canEncrypt()) throw new Error('Secure local storage is unavailable.')
    const body = JSON.stringify({
      address: encryptText(url),
      events: snapshot.events,
      tasks: snapshot.tasks,
      lastSynced: snapshot.lastSynced,
      calendarName: snapshot.calendarName,
      timeZone: snapshot.timeZone,
      range: snapshot.range,
      sourceEventCount: snapshot.sourceEventCount,
      sourceBusyCount: snapshot.sourceBusyCount,
      sourceTaskCount: snapshot.sourceTaskCount,
      sourceOtherCount: snapshot.sourceOtherCount,
      importWarnings: snapshot.importWarnings,
      addressKind: snapshot.addressKind
    })
    await this.enqueueWrite(async () => {
      if (revision !== this.revision) return
      await writeFileAtomic(this.file, body)
    })
  }
  private async archiveSource(text: string, revision: number) {
    if (!canEncrypt()) throw new CalendarImportError('storage')
    const body = JSON.stringify({ encrypted: encryptText(text), downloadedAt: Date.now() })
    try {
      await this.enqueueWrite(async () => {
        if (revision !== this.revision) return
        await writeFileAtomic(this.file + '.source.json', body)
      })
    } catch {
      throw new CalendarImportError('storage')
    }
  }
  async readSource(): Promise<CalendarSource> {
    try {
      const stored = JSON.parse(await readFile(this.file + '.source.json', 'utf8'))
      const text = decryptText(stored.encrypted)
      if (!text.includes('BEGIN:VCALENDAR') || Buffer.byteLength(text) > 8 * 1024 * 1024)
        throw new Error('Invalid source')
      const redacted = Boolean(this.url && text.includes(this.url))
      return {
        text: redacted ? text.split(this.url).join('[订阅地址已隐藏]') : text,
        downloadedAt: Number.isFinite(stored.downloadedAt) ? stored.downloadedAt : 0,
        error: '',
        redacted
      }
    } catch {
      return { text: '', downloadedAt: 0, error: '暂无可查看的完整源文件，请先刷新此订阅。' }
    }
  }
  async setRange(range: CalendarRange) {
    if (!validCalendarRange(range)) return this.snapshot
    if (sameRange(this.viewedRange, range) && sameRange(this.snapshot.range, range)) return this.snapshot
    this.viewedRange = { ...range }
    // An in-flight download reads the latest viewed range before publishing.
    if (this.snapshot.refreshing || !this.url) return this.snapshot
    return this.refresh(this.url, true)
  }
  // A link is a single part: its whole snapshot is either replaced or kept.
  private settle(result: RefreshPart<SubscriptionSnapshot>, now: number | null): SubscriptionSnapshot {
    const { parts, lastSynced, errors } = settleRefresh(
      [result],
      { value: () => this.snapshot, lastSynced: this.snapshot.lastSynced },
      now
    )
    return { ...parts[0].value, lastSynced, refreshing: false, error: errors[0] ?? '' }
  }
  async refresh(address = this.url, reuseContent = false, downloadedText?: string) {
    if (!address) return this.snapshot
    if (this.snapshot.refreshing) return this.snapshot
    let url: URL
    try {
      url = subscriptionURL(address)
    } catch (error) {
      return { ...this.snapshot, error: calendarErrorMessage(error, false) }
    }
    const revision = ++this.revision
    this.controller = new AbortController()
    const controller = this.controller
    const timeout = setTimeout(() => controller.abort(), 20_000)
    this.snapshot = { ...this.snapshot, refreshing: true, error: '' }
    this.publish()
    let succeeded = false
    try {
      const cached = reuseContent && url.href === this.url && Boolean(this.content)
      const text = downloadedText ?? (cached ? this.content : await downloadCalendar(url, controller.signal))
      const report = calendarSourceCounts(text)
      let warnings: string[]
      let range: CalendarRange | undefined
      let events: FocusEvent[]
      let tasks: ImportedTask[] = []
      do {
        range = this.viewedRange && { ...this.viewedRange }
        warnings = [...report.importWarnings]
        events = await parseSubscription(text, Date.now(), range, this.provider === 'ticktick', warnings)
        tasks = await parseCalendarTasks(
          text,
          range,
          this.provider,
          this.provider === 'ticktick' ? 'TickTick' : calendarMetadata(text).calendarName || url.hostname,
          warnings
        )
        if (this.provider === 'ticktick') {
          events = events.map(event => ({
            ...event,
            id: 'ticktick:' + event.id,
            provider: 'ticktick',
            calendarName: 'TickTick'
          }))
        }
      } while (revision === this.revision && !sameRange(range, this.viewedRange))
      if (revision !== this.revision) return this.snapshot
      // Only a calendar that could be read replaces the saved copy of the last good one (Q-06).
      if (!cached) await this.archiveSource(text, revision)
      if (revision !== this.revision) return this.snapshot
      const value: SubscriptionSnapshot = {
        configured: true,
        sourceLabel: url.hostname,
        events,
        tasks,
        lastSynced: null,
        refreshing: false,
        error: '',
        range,
        ...calendarMetadata(text),
        ...report,
        importWarnings: [...new Set(warnings)],
        addressKind: url.pathname.includes('/public/')
          ? 'public'
          : /\/private-[^/]+\//.test(url.pathname)
            ? 'private'
            : 'other',
        redactedCount: events.filter(event => /^(busy|忙碌)$/i.test(event.title.trim())).length
      }
      const next = this.settle({ id: 'link', value }, cached ? this.snapshot.lastSynced : Date.now())
      try {
        await this.persist(url.href, next, revision)
      } catch {
        throw new CalendarImportError('storage')
      }
      if (revision !== this.revision) return this.snapshot
      this.url = url.href
      this.content = text
      this.snapshot = next
      succeeded = true
    } catch (error) {
      log.warn('subscription.refresh-failed', { provider: this.provider, timedOut: controller.signal.aborted, error })
      if (revision === this.revision) {
        let message = calendarErrorMessage(error, controller.signal.aborted)
        if (this.provider === 'ticktick') {
          message = message.replace('Google 日历', 'TickTick 订阅服务')
          if (error instanceof CalendarImportError && error.code === 'http')
            message =
              'TickTick 订阅读取失败（HTTP ' + error.detail + '），请在 TickTick 中重新复制“订阅到其他日历”的链接。'
          if (error instanceof CalendarImportError && error.code === 'recurrence')
            message = '此 TickTick 订阅包含当前无法展开的重复任务格式。'
        }
        this.snapshot = this.settle({ id: 'link', error: message + ' 已有日程仍会保留。' }, null)
      }
    } finally {
      clearTimeout(timeout)
      if (revision === this.revision) {
        this.controller = null
        this.publish()
        // A week may change while the previous expanded cache is being persisted.
        if (succeeded && !sameRange(this.snapshot.range, this.viewedRange))
          queueMicrotask(() => {
            if (revision === this.revision) void this.refresh(this.url, true)
          })
      }
    }
    return this.snapshot
  }
  async remove() {
    // Serialize removal after any pending write so an old request cannot restore the feed.
    ++this.revision
    this.controller?.abort()
    this.url = ''
    this.content = ''
    this.snapshot = { configured: false, sourceLabel: '', events: [], lastSynced: null, refreshing: false, error: '' }
    await this.enqueueWrite(async () => {
      await writeFileAtomic(this.file, '{}')
      await writeFileAtomic(this.file + '.source.json', '{}')
    })
    this.publish()
    return this.snapshot
  }
  stop() {
    if (this.timer) clearInterval(this.timer)
    ++this.revision
    this.controller?.abort()
  }
}
