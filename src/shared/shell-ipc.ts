// Every message between the Tauri page's adapter (src/tauri/) and Rust, declared once:
// src-tauri/build.rs makes Rust's names from this file, so a name that is missing there does
// not compile. Rust checks the sender and every argument (src-tauri/src/ipc.rs).

/** Page → Rust. */
export const ShellAsk = {
  start: 'shell:start',
  old: 'shell:old',
  stand: 'shell:stand',
  play: 'shell:play',
  rest: 'shell:rest',
  status: 'shell:status',
  text: 'shell:text',
  look: 'shell:look',
  glass: 'shell:glass',
  windowsPage: 'shell:windows-page',
  startup: 'shell:startup',
  language: 'shell:language',
  shortcuts: 'shell:shortcuts',
  updates: 'shell:updates',
  keep: 'shell:keep',
  showIcon: 'shell:show-icon',
  quitMenu: 'shell:quit-menu'
} as const

/** Rust → page. */
export const ShellEvent = {
  press: 'shell:press',
  around: 'shell:around',
  taskbar: 'shell:taskbar',
  updates: 'shell:updates-now'
} as const
