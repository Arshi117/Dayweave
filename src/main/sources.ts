import { CalendarSubscription } from './calendar-subscription'
import { GoogleCalendarConnection } from './google-calendar'
import { MicrosoftTodoConnection } from './microsoft-todo'
import { CalendarLinks } from './calendar-links'
import { IpcEvent, type IpcEventChannel } from '../shared/ipc'
import type { CalendarLinkResult } from '../shared/import-links'
import type { CalendarSource } from '../shared/focus'

/** Sends a provider's new state to the renderer. */
export type PublishState = (channel: IpcEventChannel, state: unknown) => void

/**
 * Owns the five calendar and task providers: construction, load, stop and the
 * two rules that span providers (ADR 0004 A-02). Knows nothing about windows.
 */
export class Sources {
  /** The original single subscription, kept under its legacy file name. */
  readonly feed: CalendarSubscription
  readonly google: GoogleCalendarConnection
  readonly ticktick: CalendarSubscription
  readonly microsoft: MicrosoftTodoConnection
  /** Additional subscriptions and imported files. */
  readonly links: CalendarLinks
  constructor(directory: string, publish: PublishState) {
    this.feed = new CalendarSubscription(directory, state => publish(IpcEvent.subscription, state))
    this.google = new GoogleCalendarConnection(directory, state => publish(IpcEvent.google, state))
    this.ticktick = new CalendarSubscription(directory, state => publish(IpcEvent.tickTick, state), 'ticktick')
    this.microsoft = new MicrosoftTodoConnection(directory, state => publish(IpcEvent.microsoft, state))
    this.links = new CalendarLinks(directory, state => publish(IpcEvent.links, state))
  }
  async load() {
    await Promise.all([
      this.feed.load(),
      this.google.load(),
      this.ticktick.load(),
      this.microsoft.load(),
      this.links.load()
    ])
  }
  stop() {
    this.feed.stop()
    this.google.stop()
    this.ticktick.stop()
    this.microsoft.stop()
    this.links.stop()
  }
  /** `legacy` and `ticktick` name the two original subscriptions; any other id is a link. */
  readSource(id: string): Promise<CalendarSource> {
    return id === 'legacy'
      ? this.feed.readSource()
      : id === 'ticktick'
        ? this.ticktick.readSource()
        : this.links.readSource(id)
  }
  async addLink(value: string): Promise<CalendarLinkResult> {
    // Existing addresses stay in their old encrypted files and are refreshed in place.
    const old = this.feed.matches(value) ? this.feed : this.ticktick.matches(value) ? this.ticktick : null
    if (!old) return this.links.add(value)
    const state = await old.refresh()
    return { ...this.links.state(), addedId: old === this.feed ? 'legacy' : 'ticktick', error: state.error }
  }
}
