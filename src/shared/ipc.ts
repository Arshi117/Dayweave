// The messages between the page and the sources in Rust, declared once: src-tauri/build.rs makes
// Rust's names from this file, and tests/shell-ipc.test.mjs keeps both sides in step. The app's
// own ones, for window, icon and taskbar, are in shell-ipc.ts.

/** Page → Rust, each with an answer. */
export const IpcInvoke = {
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
  fileChoose: 'focus:file-choose',
  filePreview: 'focus:file-preview',
  fileCommit: 'focus:file-commit',
  fileCancel: 'focus:file-cancel'
} as const

/** Rust → page. */
export const IpcEvent = {
  subscription: 'focus:subscription',
  google: 'focus:google-state',
  tickTick: 'focus:ticktick-state',
  microsoft: 'focus:microsoft-state',
  links: 'focus:links-state'
} as const
