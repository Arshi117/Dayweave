import { ipcMain, type WebContents } from 'electron'
import { IpcInvoke, IpcSend, type IpcInvokeChannel, type IpcSendChannel } from '../shared/ipc'
import { validCalendarRange, type CalendarRange } from '../shared/focus'
import { readStatus, readView, type Status, type Surroundings, type View } from '../shared/view'
import type { Sources } from './sources'
import { log } from './logger'

/** What the routes need from the windows. */
export interface PanelControls {
  /** The panel's page, the only one that is answered. */
  page(): WebContents | null
  setView(view: View): void
  setStatus(status: Status): void
  dragPanel(phase: 'start' | 'move' | 'end'): void
  nudgePanel(dx: number, dy: number): void
  sizeWeek(dx: number, dy: number): void
  flipLook(): void
  quitMenu(): void
  /** The page has started and listens. */
  pageReady(): Surroundings
}

const isRange = (range: unknown): range is CalendarRange => validCalendarRange(range)
const isId = (value: unknown, limit = 100): value is string => typeof value === 'string' && value.length <= limit
const isIdList = (ids: unknown): ids is string[] =>
  Array.isArray(ids) && ids.length <= 20 && ids.every(id => isId(id, 2000))
const isStep = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 100

/**
 * The whole renderer-facing surface (ADR 0001, ADR 0004 A-01). Every channel
 * accepts only the panel's page, validates its arguments here and
 * logs failures with the channel name.
 */
export function registerIpcRoutes(panel: PanelControls, sources: Sources) {
  const allowed = (id: number) => panel.page()?.id === id
  // Requests from any other sender resolve to null without running the handler.
  const handle = (channel: IpcInvokeChannel, listener: (...args: unknown[]) => unknown) =>
    ipcMain.handle(channel, async (event, ...args: unknown[]) => {
      if (!allowed(event.sender.id)) return null
      try {
        return await listener(...args)
      } catch (error) {
        log.error('ipc.handler-failed', { channel, error })
        throw error
      }
    })
  const listen = (channel: IpcSendChannel, listener: (...args: unknown[]) => void) =>
    ipcMain.on(channel, (event, ...args: unknown[]) => {
      if (!allowed(event.sender.id)) return
      try {
        listener(...args)
      } catch (error) {
        log.error('ipc.listener-failed', { channel, error })
      }
    })
  const { feed, google, ticktick, microsoft, links } = sources

  listen(IpcSend.view, value => {
    const view = readView(value)
    if (view) panel.setView(view)
  })
  listen(IpcSend.status, value => {
    const status = readStatus(value)
    if (status) panel.setStatus(status)
  })
  listen(IpcSend.dragPanel, phase => {
    if (phase === 'start' || phase === 'move' || phase === 'end') panel.dragPanel(phase)
  })
  listen(IpcSend.nudgePanel, (dx, dy) => {
    if (isStep(dx) && isStep(dy)) panel.nudgePanel(dx, dy)
  })
  listen(IpcSend.sizeWeek, (dx, dy) => {
    if (isStep(dx) && isStep(dy)) panel.sizeWeek(dx, dy)
  })
  listen(IpcSend.flipLook, () => panel.flipLook())
  listen(IpcSend.quitMenu, () => panel.quitMenu())
  handle(IpcInvoke.surroundings, () => panel.pageReady())

  handle(IpcInvoke.subscriptionState, () => feed.state())
  handle(IpcInvoke.subscriptionRefresh, () => feed.refresh())
  handle(IpcInvoke.subscriptionRemove, () => feed.remove())
  handle(IpcInvoke.subscriptionRange, range => (isRange(range) ? feed.setRange(range) : null))

  handle(IpcInvoke.googleState, () => google.state())
  handle(IpcInvoke.googleConnect, () => google.connect())
  handle(IpcInvoke.googleCancel, () => google.cancel())
  handle(IpcInvoke.googleRefresh, () => google.refresh())
  handle(IpcInvoke.googleDisconnect, () => google.disconnect())
  handle(IpcInvoke.googleSelect, ids => (isIdList(ids) ? google.select(ids) : null))
  handle(IpcInvoke.googleRange, range => (isRange(range) ? google.setRange(range) : null))

  handle(IpcInvoke.tickTickState, () => ticktick.state())
  handle(IpcInvoke.tickTickRefresh, () => ticktick.refresh())
  handle(IpcInvoke.tickTickRemove, () => ticktick.remove())
  handle(IpcInvoke.tickTickRange, range => (isRange(range) ? ticktick.setRange(range) : null))

  handle(IpcInvoke.microsoftState, () => microsoft.state())
  handle(IpcInvoke.microsoftConnect, () => microsoft.connect())
  handle(IpcInvoke.microsoftCancel, () => microsoft.cancel())
  handle(IpcInvoke.microsoftRefresh, () => microsoft.refresh())
  handle(IpcInvoke.microsoftDisconnect, () => microsoft.disconnect())
  handle(IpcInvoke.microsoftSelect, ids => (isIdList(ids) ? microsoft.select(ids) : null))

  handle(IpcInvoke.linksState, () => links.state())
  handle(IpcInvoke.linksAdd, value => (isId(value, 8192) ? sources.addLink(value) : null))
  handle(IpcInvoke.linksRefresh, id => (isId(id) ? links.refresh(id) : null))
  handle(IpcInvoke.linksRemove, id => (isId(id) ? links.remove(id) : null))
  handle(IpcInvoke.linksRange, range => (isRange(range) ? links.setRange(range) : null))
  handle(IpcInvoke.filePreview, (name, text, replaceId) => links.previewFile(name, text, replaceId))
  handle(IpcInvoke.fileCommit, token => (isId(token) ? links.commitFile(token) : null))
  handle(IpcInvoke.fileCancel, () => {
    links.cancelFile()
  })
}
