import { contextBridge, ipcRenderer } from 'electron'
import type { FocusControls } from '../shared/bridge'
import { IpcEvent, IpcInvoke, IpcSend, type IpcEventChannel } from '../shared/ipc'

// Subscribe to a main-process push event and return the matching unsubscribe.
function subscribe<T>(channel: IpcEventChannel, listener: (value: T) => void) {
  const handler = (_event: Electron.IpcRendererEvent, value: T) => listener(value)
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const controls: FocusControls = {
  setView: view => ipcRenderer.send(IpcSend.view, view),
  setStatus: status => ipcRenderer.send(IpcSend.status, status),
  dragPanel: phase => ipcRenderer.send(IpcSend.dragPanel, phase),
  nudgePanel: (dx, dy) => ipcRenderer.send(IpcSend.nudgePanel, dx, dy),
  sizeWeek: (dx, dy) => ipcRenderer.send(IpcSend.sizeWeek, dx, dy),
  flipLook: () => ipcRenderer.send(IpcSend.flipLook),
  quitMenu: () => ipcRenderer.send(IpcSend.quitMenu),
  getSurroundings: () => ipcRenderer.invoke(IpcInvoke.surroundings),
  onSurroundings: listener => subscribe(IpcEvent.surroundings, listener),
  onPress: listener => subscribe(IpcEvent.press, listener),

  getSubscription: () => ipcRenderer.invoke(IpcInvoke.subscriptionState),
  refreshSubscription: () => ipcRenderer.invoke(IpcInvoke.subscriptionRefresh),
  removeSubscription: () => ipcRenderer.invoke(IpcInvoke.subscriptionRemove),
  setCalendarRange: range => ipcRenderer.invoke(IpcInvoke.subscriptionRange, range),
  onSubscription: listener => subscribe(IpcEvent.subscription, listener),
  getGoogle: () => ipcRenderer.invoke(IpcInvoke.googleState),
  connectGoogle: () => ipcRenderer.invoke(IpcInvoke.googleConnect),
  cancelGoogle: () => ipcRenderer.invoke(IpcInvoke.googleCancel),
  refreshGoogle: () => ipcRenderer.invoke(IpcInvoke.googleRefresh),
  disconnectGoogle: () => ipcRenderer.invoke(IpcInvoke.googleDisconnect),
  selectGoogleCalendars: ids => ipcRenderer.invoke(IpcInvoke.googleSelect, ids),
  setGoogleRange: range => ipcRenderer.invoke(IpcInvoke.googleRange, range),
  onGoogle: listener => subscribe(IpcEvent.google, listener),
  getTickTick: () => ipcRenderer.invoke(IpcInvoke.tickTickState),
  refreshTickTick: () => ipcRenderer.invoke(IpcInvoke.tickTickRefresh),
  removeTickTick: () => ipcRenderer.invoke(IpcInvoke.tickTickRemove),
  setTickTickRange: range => ipcRenderer.invoke(IpcInvoke.tickTickRange, range),
  onTickTick: listener => subscribe(IpcEvent.tickTick, listener),
  getMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftState),
  connectMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftConnect),
  cancelMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftCancel),
  refreshMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftRefresh),
  disconnectMicrosoft: () => ipcRenderer.invoke(IpcInvoke.microsoftDisconnect),
  selectMicrosoftLists: ids => ipcRenderer.invoke(IpcInvoke.microsoftSelect, ids),
  onMicrosoft: listener => subscribe(IpcEvent.microsoft, listener),
  getCalendarLinks: () => ipcRenderer.invoke(IpcInvoke.linksState),
  addCalendarLink: url => ipcRenderer.invoke(IpcInvoke.linksAdd, url),
  refreshCalendarLink: id => ipcRenderer.invoke(IpcInvoke.linksRefresh, id),
  removeCalendarLink: id => ipcRenderer.invoke(IpcInvoke.linksRemove, id),
  setCalendarLinksRange: range => ipcRenderer.invoke(IpcInvoke.linksRange, range),
  previewCalendarFile: (name, text, replaceId) => ipcRenderer.invoke(IpcInvoke.filePreview, name, text, replaceId),
  commitCalendarFile: token => ipcRenderer.invoke(IpcInvoke.fileCommit, token),
  cancelCalendarFile: () => ipcRenderer.invoke(IpcInvoke.fileCancel),
  onCalendarLinks: listener => subscribe(IpcEvent.links, listener)
}
contextBridge.exposeInMainWorld('focusControls', controls)
