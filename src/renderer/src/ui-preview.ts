import type { FocusControls } from '../../shared/bridge'
import { dayKey } from '../../shared/days'
import type { ShortcutPress, Shortcuts } from '../../shared/shortcut'
import type { Press, Updates } from '../../shared/view'
import { at, madeUpSources } from './made-up'

// Development-only preview in a browser: the real components, the browser's own storage and
// made-up data; no desktop profile and no account. `?preview` has data, `?preview=empty` has none.
// `&at=10:20` sets the clock. `presses` on the window stands in for the icon: presses('icon'), presses('toggle-week') …

/** The clock starts at this time of today and runs on. */
function startAt(clock: string) {
  const ahead = at(dayKey(Date.now()), clock) - Date.now(),
    Real = Date
  window.Date = class extends Real {
    constructor(...args: [] | [number]) {
      if (args.length) super(...args)
      else super(Real.now() + ahead)
    }
    static now() {
      return Real.now() + ahead
    }
  } as DateConstructor
}

export function initializeUiPreview() {
  const clock = new URLSearchParams(location.search).get('at')
  if (/^\d{1,2}:\d\d$/.test(clock ?? '')) startAt(clock!)
  const kind = new URLSearchParams(location.search).get('preview'),
    none = kind === 'empty'
  const quiet = () => () => {}
  let boot = false
  const news = new Set<(now: Updates) => void>()
  let updates: Updates = { auto: true, now: 'unasked' }
  const shortcuts: Shortcuts = {
    toggle: { keys: 'Ctrl+Alt+F', taken: false },
    'toggle-week': { keys: 'Ctrl+Alt+D', taken: false }
  }
  const pressed = new Set<(press: Press) => void>()
  Object.assign(window, { presses: (press: Press) => pressed.forEach(listener => listener(press)) })
  const controls: FocusControls = {
    preview: true,
    setView(view) {
      document.documentElement.dataset.view = JSON.stringify(view)
    },
    setStatus(status) {
      document.documentElement.dataset.status = JSON.stringify(status)
    },
    dragPanel() {},
    nudgePanel() {},
    sizeWeek() {},
    setLook() {},
    setGlass() {},
    openWindowsPage() {},
    startup: async (on = boot) => ({ on: (boot = on), blocked: false }),
    setLanguage() {},
    shortcuts: async change => {
      if (change && !('paused' in change))
        for (const [press, keys] of Object.entries(change)) shortcuts[press as ShortcutPress].keys = keys
      return { ...shortcuts }
    },
    updates: async press => {
      if (press === 'on' || press === 'off') updates = { ...updates, auto: press === 'on' }
      else if (press) updates = { ...updates, now: 'found', version: '0.4.0' }
      if (press) news.forEach(listener => listener(updates))
      return updates
    },
    onUpdates(listener) {
      news.add(listener)
      return () => news.delete(listener)
    },
    showIcon() {},
    quitMenu() {},
    getSurroundings: async () => ({
      panelMax: innerHeight - 28,
      sheetMax: { width: innerWidth - 338, height: innerHeight - 28 },
      sheetSide: 'left',
      glass: false,
      transparency: true,
      taskbarDark: false,
      platform: 'win32'
    }),
    onSurroundings: quiet,
    onPress(listener) {
      pressed.add(listener)
      return () => pressed.delete(listener)
    },
    ...madeUpSources(none)
  }
  window.focusControls = controls
  document.documentElement.classList.add('preview')
  document.title = 'Dayweave · 界面预览'
}
