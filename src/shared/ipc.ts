// Single source of truth for every IPC channel between the renderer (through the
// preload bridge) and the main process. Channel strings are part of the
// persisted contract between separately rebuilt bundles: rename only together
// with both sides. tests/ipc-contract.test.mjs keeps main and preload in step.

/** Renderer → main, fire-and-forget (`ipcRenderer.send` / `ipcMain.on`). */
export const IpcSend = {
  hide: 'focus:hide',
  stripDrag: 'focus:strip-drag',
  menuStatus: 'focus:menu-status',
  resize: 'focus:resize',
  dimensionStart: 'focus:dimension-start',
  dimensionMove: 'focus:dimension-move',
  dimensionEnd: 'focus:dimension-end',
  dimensionStep: 'focus:dimension-step'
} as const

/** Renderer → main, request/response (`ipcRenderer.invoke` / `ipcMain.handle`). */
export const IpcInvoke = {
  openCalendar: 'focus:calendar',
  calendarSource: 'focus:calendar-source',
  subscriptionState: 'focus:subscription-state',
  subscriptionSave: 'focus:subscription-save',
  subscriptionRefresh: 'focus:subscription-refresh',
  subscriptionRemove: 'focus:subscription-remove',
  subscriptionRange: 'focus:subscription-range',
  googleState: 'focus:google-state',
  googleConfigure: 'focus:google-configure',
  googleConnect: 'focus:google-connect',
  googleCancel: 'focus:google-cancel',
  googleRefresh: 'focus:google-refresh',
  googleDisconnect: 'focus:google-disconnect',
  googleSelect: 'focus:google-select',
  googleRange: 'focus:google-range',
  googleOpenEvent: 'focus:google-open-event',
  tickTickState: 'focus:ticktick-state',
  tickTickSave: 'focus:ticktick-save',
  tickTickRefresh: 'focus:ticktick-refresh',
  tickTickRemove: 'focus:ticktick-remove',
  tickTickRange: 'focus:ticktick-range',
  microsoftState: 'focus:microsoft-state',
  microsoftConfigure: 'focus:microsoft-configure',
  microsoftConnect: 'focus:microsoft-connect',
  microsoftCancel: 'focus:microsoft-cancel',
  microsoftRefresh: 'focus:microsoft-refresh',
  microsoftDisconnect: 'focus:microsoft-disconnect',
  microsoftSelect: 'focus:microsoft-select',
  linksState: 'focus:links-state',
  linksAdd: 'focus:links-add',
  linksRefresh: 'focus:links-refresh',
  linksRemove: 'focus:links-remove',
  linksRange: 'focus:links-range',
  filePreview: 'focus:file-preview',
  fileCommit: 'focus:file-commit',
  fileCancel: 'focus:file-cancel'
} as const

/** Main → renderer push events (`webContents.send` / `ipcRenderer.on`). */
export const IpcEvent = {
  placement: 'focus:placement',
  collapse: 'focus:collapse',
  openDetails: 'focus:open-details',
  openCalendar: 'focus:open-calendar',
  openSettings: 'focus:open-settings',
  subscription: 'focus:subscription',
  google: 'focus:google-state',
  tickTick: 'focus:ticktick-state',
  microsoft: 'focus:microsoft-state',
  links: 'focus:links-state'
} as const

export type IpcSendChannel = (typeof IpcSend)[keyof typeof IpcSend]
export type IpcInvokeChannel = (typeof IpcInvoke)[keyof typeof IpcInvoke]
export type IpcEventChannel = (typeof IpcEvent)[keyof typeof IpcEvent]
