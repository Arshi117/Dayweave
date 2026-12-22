import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { IpcInvoke, IpcSend, type IpcInvokeChannel, type IpcSendChannel } from '../shared/ipc'
import { validCalendarRange, type CalendarRange } from '../shared/focus'
import { readFocusMenuStatus, type FocusMenuStatus } from '../shared/focus-menu'
import { RESIZE_EDGES, type ResizeEdge, type ResizeTarget } from '../shared/focus-window-layout'
import type { Sources } from './sources'
import { log } from './logger'

/** What the routes need from the focus window. State-dependent checks stay in the window. */
export interface FocusWindowControls {
  browserWindow(): BrowserWindow | null
  hide(): void
  openCalendar(): void
  beginStripDrag(source: 'strip'): void
  setMenuStatus(status: FocusMenuStatus): void
  contentResized(height: number, calendar: boolean, expanded: boolean): void
  startResize(target: ResizeTarget, edge: ResizeEdge): void
  moveResize(): void
  endResize(): void
  stepResize(target: ResizeTarget, edge: ResizeEdge, dx: number, dy: number): void
}

const isRange = (range: unknown): range is CalendarRange => validCalendarRange(range)
const isId = (value: unknown, limit = 100): value is string => typeof value === 'string' && value.length <= limit
const isIdList = (ids: unknown): ids is string[] =>
  Array.isArray(ids) && ids.length <= 20 && ids.every(id => isId(id, 2000))
const isTarget = (value: unknown): value is ResizeTarget => value === 'strip' || value === 'calendar'
const isEdge = (value: unknown): value is ResizeEdge =>
  typeof value === 'string' && (RESIZE_EDGES as readonly string[]).includes(value)
const isStep = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 100

/**
 * The whole renderer-facing surface (ADR 0001, ADR 0004 A-01). Every channel
 * accepts only the focus window's renderer, validates its arguments here and
 * logs failures with the channel name.
 */
export function registerIpcRoutes(focus: FocusWindowControls, sources: Sources) {
  const allowed = (id: number) => focus.browserWindow()?.webContents.id === id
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

  listen(IpcSend.stripDrag, () => focus.beginStripDrag('strip'))
  listen(IpcSend.menuStatus, value => {
    const status = readFocusMenuStatus(value)
    if (status) focus.setMenuStatus(status)
  })
  listen(IpcSend.hide, () => focus.hide())
  listen(IpcSend.resize, (height, calendar, expanded) => {
    if (typeof height === 'number' && Number.isFinite(height))
      focus.contentResized(height, calendar === true, expanded === true)
  })
  listen(IpcSend.dimensionStart, (target, edge) => {
    if (isTarget(target) && isEdge(edge)) focus.startResize(target, edge)
  })
  listen(IpcSend.dimensionMove, () => focus.moveResize())
  listen(IpcSend.dimensionEnd, () => focus.endResize())
  listen(IpcSend.dimensionStep, (target, edge, dx, dy) => {
    if (isTarget(target) && isEdge(edge) && isStep(dx) && isStep(dy)) focus.stepResize(target, edge, dx, dy)
  })
  handle(IpcInvoke.openCalendar, () => {
    focus.openCalendar()
  })

  handle(IpcInvoke.subscriptionState, () => feed.state())
  handle(IpcInvoke.subscriptionSave, value => (typeof value === 'string' ? feed.refresh(value) : null))
  handle(IpcInvoke.subscriptionRefresh, () => feed.refresh())
  handle(IpcInvoke.subscriptionRemove, () => feed.remove())
  handle(IpcInvoke.subscriptionRange, range => (isRange(range) ? feed.setRange(range) : null))

  handle(IpcInvoke.googleState, () => google.state())
  handle(IpcInvoke.googleConfigure, async () => {
    const window = focus.browserWindow()
    if (!window) return null
    if (google.state().connected || google.state().authorizing) return google.state()
    const result = await dialog.showOpenDialog(window, {
      title: '选择 Google 桌面应用配置',
      properties: ['openFile'],
      filters: [{ name: 'Google OAuth JSON', extensions: ['json'] }]
    })
    return result.canceled || !result.filePaths[0] ? google.state() : google.configure(result.filePaths[0])
  })
  handle(IpcInvoke.googleConnect, () => google.connect())
  handle(IpcInvoke.googleCancel, () => google.cancel())
  handle(IpcInvoke.googleRefresh, () => google.refresh())
  handle(IpcInvoke.googleDisconnect, () => google.disconnect())
  handle(IpcInvoke.googleSelect, ids => (isIdList(ids) ? google.select(ids) : null))
  handle(IpcInvoke.googleRange, range => (isRange(range) ? google.setRange(range) : null))
  handle(IpcInvoke.googleOpenEvent, id => (isId(id, 200) ? google.openEvent(id) : undefined))

  handle(IpcInvoke.tickTickState, () => ticktick.state())
  handle(IpcInvoke.tickTickSave, value => (isId(value, 8192) ? ticktick.refresh(value) : null))
  handle(IpcInvoke.tickTickRefresh, () => ticktick.refresh())
  handle(IpcInvoke.tickTickRemove, () => ticktick.remove())
  handle(IpcInvoke.tickTickRange, range => (isRange(range) ? ticktick.setRange(range) : null))

  handle(IpcInvoke.microsoftState, () => microsoft.state())
  handle(IpcInvoke.microsoftConfigure, id => (isId(id) ? microsoft.configure(id.trim()) : null))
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
  handle(IpcInvoke.calendarSource, id => (isId(id) ? sources.readSource(id) : null))
  handle(IpcInvoke.filePreview, (name, text, replaceId) => links.previewFile(name, text, replaceId))
  handle(IpcInvoke.fileCommit, token => (isId(token) ? links.commitFile(token) : null))
  handle(IpcInvoke.fileCancel, () => {
    links.cancelFile()
  })
}
