// Single source of truth for every IPC channel between the renderer (through the
// preload bridge) and the main process. Channel strings are part of the
// persisted contract between separately rebuilt bundles: rename only together
// with both sides. tests/ipc-contract.test.mjs keeps main and preload in step.

/** Renderer → main, fire-and-forget (`ipcRenderer.send` / `ipcMain.on`). */
export const IpcSend = {
  view: 'focus:view',
  status: 'focus:status',
  dragPanel: 'focus:drag-panel',
  nudgePanel: 'focus:nudge-panel',
  sizeWeek: 'focus:size-week',
  flipLook: 'focus:flip-look',
  quitMenu: 'focus:quit-menu'
} as const

/** Renderer → main, request/response (`ipcRenderer.invoke` / `ipcMain.handle`). */
export const IpcInvoke = {
  surroundings: 'focus:surroundings',
  subscriptionState: 'focus:subscription-state',
  subscriptionRefresh: 'focus:subscription-refresh',
  subscriptionRemove: 'focus:subscription-remove',
  subscriptionRange: 'focus:subscription-range',
  googleState: 'focus:google-state',
  googleConnect: 'focus:google-connect',
  googleCancel: 'focus:google-cancel',
  googleRefresh: 'focus:google-refresh',
  googleDisconnect: 'focus:google-disconnect',
  googleSelect: 'focus:google-select',
  googleRange: 'focus:google-range',
  tickTickState: 'focus:ticktick-state',
  tickTickRefresh: 'focus:ticktick-refresh',
  tickTickRemove: 'focus:ticktick-remove',
  tickTickRange: 'focus:ticktick-range',
  microsoftState: 'focus:microsoft-state',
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
  press: 'focus:press',
  surroundings: 'focus:surroundings',
  subscription: 'focus:subscription',
  google: 'focus:google-state',
  tickTick: 'focus:ticktick-state',
  microsoft: 'focus:microsoft-state',
  links: 'focus:links-state'
} as const

export type IpcSendChannel = (typeof IpcSend)[keyof typeof IpcSend]
export type IpcInvokeChannel = (typeof IpcInvoke)[keyof typeof IpcInvoke]
export type IpcEventChannel = (typeof IpcEvent)[keyof typeof IpcEvent]
