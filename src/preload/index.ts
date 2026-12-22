import { contextBridge, ipcRenderer } from 'electron'
import type { CalendarRange, SubscriptionSnapshot } from '../shared/focus'
import type { FocusMenuStatus } from '../shared/focus-menu'
import type { FocusPlacement, ResizeTarget, ResizeEdge } from '../shared/focus-window-layout'
import type { GoogleCalendarState } from '../shared/google-calendar'
import type { MicrosoftTodoState } from '../shared/imports'
import type { CalendarLinksState } from '../shared/import-links'
import { IpcEvent, IpcInvoke, IpcSend, type IpcEventChannel } from '../shared/ipc'

// Subscribe to a main-process push event and return the matching unsubscribe.
function subscribe<T = void>(channel: IpcEventChannel, listener: (value: T) => void) {
  const handler = (_event: Electron.IpcRendererEvent, value: T) => listener(value)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

contextBridge.exposeInMainWorld('focusControls', {
  hide: () => ipcRenderer.send(IpcSend.hide),
  manualStripDrag: process.platform === 'darwin',
  beginStripDrag: () => ipcRenderer.send(IpcSend.stripDrag),
  setMenuBarStatus: (status: FocusMenuStatus) => ipcRenderer.send(IpcSend.menuStatus, status),
  onOpenDetails: (listener: () => void) => subscribe(IpcEvent.openDetails, () => listener()),
  onCollapse: (listener: () => void) => subscribe(IpcEvent.collapse, () => listener()),
  resize: (height: number, calendar = false, expanded = false) =>
    ipcRenderer.send(IpcSend.resize, height, calendar, expanded),
  beginDimensionResize: (target: ResizeTarget, edge: ResizeEdge) =>
    ipcRenderer.send(IpcSend.dimensionStart, target, edge),
  moveDimensionResize: () => ipcRenderer.send(IpcSend.dimensionMove),
  endDimensionResize: () => ipcRenderer.send(IpcSend.dimensionEnd),
  stepDimensionResize: (target: ResizeTarget, edge: ResizeEdge, dx: number, dy: number) =>
    ipcRenderer.send(IpcSend.dimensionStep, target, edge, dx, dy),
  onPlacement: (listener: (placement: FocusPlacement) => void) => subscribe(IpcEvent.placement, listener),
  onOpenCalendar: (listener: () => void) => subscribe(IpcEvent.openCalendar, () => listener()),
  onOpenSettings: (listener: () => void) => subscribe(IpcEvent.openSettings, () => listener()),
  openCalendar: () => ipcRenderer.invoke(IpcInvoke.openCalendar),
  getSubscription: () => ipcRenderer.invoke(IpcInvoke.subscriptionState),
  getCalendarSource: (id: string) => ipcRenderer.invoke(IpcInvoke.calendarSource, id),
  saveSubscription: (url: string) => ipcRenderer.invoke(IpcInvoke.subscriptionSave, url),
  refreshSubscription: () => ipcRenderer.invoke(IpcInvoke.subscriptionRefresh),
  removeSubscription: () => ipcRenderer.invoke(IpcInvoke.subscriptionRemove),
  setCalendarRange: (range: CalendarRange) => ipcRenderer.invoke(IpcInvoke.subscriptionRange, range),
  getGoogle: () => ipcRenderer.invoke(IpcInvoke.googleState),
  configureGoogle: () => ipcRenderer.invoke(IpcInvoke.googleConfigure),
  connectGoogle: () => ipcRenderer.invoke(IpcInvoke.googleConnect),
  cancelGoogle: () => ipcRenderer.invoke(IpcInvoke.googleCancel),
  refreshGoogle: () => ipcRenderer.invoke(IpcInvoke.googleRefresh),
  disconnectGoogle: () => ipcRenderer.invoke(IpcInvoke.googleDisconnect),
  selectGoogleCalendars: (ids: string[]) => ipcRenderer.invoke(IpcInvoke.googleSelect, ids),
  setGoogleRange: (range: CalendarRange) => ipcRenderer.invoke(IpcInvoke.googleRange, range),
  openGoogleEvent: (id: string) => ipcRenderer.invoke(IpcInvoke.googleOpenEvent, id),
  onGoogle: (listener: (snapshot: GoogleCalendarState) => void) => subscribe(IpcEvent.google, listener),
  getTickTick: () => ipcRenderer.invoke(IpcInvoke.tickTickState),
  getCalendarLinks: () => ipcRenderer.invoke(IpcInvoke.linksState),
  previewCalendarFile: (name: string, text: string, replaceId?: string) =>
    ipcRenderer.invoke(IpcInvoke.filePreview, name, text, replaceId),
  commitCalendarFile: (token: string) => ipcRenderer.invoke(IpcInvoke.fileCommit, token),
  cancelCalendarFile: () => ipcRenderer.invoke(IpcInvoke.fileCancel),
  addCalendarLink: (url: string) => ipcRenderer.invoke(IpcInvoke.linksAdd, url),
  refreshCalendarLink: (id: string) => ipcRenderer.invoke(IpcInvoke.linksRefresh, id),
  removeCalendarLink: (id: string) => ipcRenderer.invoke(IpcInvoke.linksRemove, id),
  setCalendarLinksRange: (range: CalendarRange) => ipcRenderer.invoke(IpcInvoke.linksRange, range),
  onCalendarLinks: (listener: (state: CalendarLinksState) => void) => subscribe(IpcEvent.links, listener),
  saveTickTick: (url: string) => ipcRenderer.invoke(IpcInvoke.tickTickSave, url),
  refreshTickTick: () => ipcRenderer.invoke(IpcInvoke.tickTickRefresh),
  removeTickTick: () => ipcRenderer.invoke(IpcInvoke.tickTickRemove),
  setTickTickRange: (range: CalendarRange) => ipcRenderer.invoke(IpcInvoke.tickTickRange, range),
  onTickTick: (listener: (snapshot: SubscriptionSnapshot) => void) => subscribe(IpcEvent.tickTick, listener),
  getMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftState),
  configureMicrosoft: (id: string) => ipcRenderer.invoke(IpcInvoke.microsoftConfigure, id),
  connectMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftConnect),
  cancelMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftCancel),
  refreshMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftRefresh),
  disconnectMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftDisconnect),
  selectMicrosoftLists: (ids: string[]) => ipcRenderer.invoke(IpcInvoke.microsoftSelect, ids),
  onMicrosoft: (listener: (snapshot: MicrosoftTodoState) => void) => subscribe(IpcEvent.microsoft, listener),
  onSubscription: (listener: (snapshot: SubscriptionSnapshot) => void) => subscribe(IpcEvent.subscription, listener)
})
