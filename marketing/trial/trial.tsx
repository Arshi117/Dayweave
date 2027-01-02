import './clock'
import ReactDOM from 'react-dom/client'
import type { FocusControls } from '../../src/shared/bridge'
import type { Shortcuts, ShortcutPress } from '../../src/shared/shortcut'
import type { Press, Status, Surroundings, Updates, View } from '../../src/shared/view'
import { App } from '../../src/renderer/src/App'
import { madeUpSources } from '../../src/renderer/src/made-up'
import '../../src/renderer/src/app.css'
import { inEnglish } from './names'
import './trial.css'

// The app's own page on the website, with made-up data. The website's desk (site/desk.js) stands where Rust is.

/** What the desk does for the trial; set on its window before this page loads. */
interface Desk {
  room: () => { width: number; height: number }
  view: (view: View) => void
  status: (status: Status) => void
  look: (dark: boolean) => void
  glass: (saturation: number) => void
  move: (phase: 'start' | 'move' | 'end', at: { x: number; y: number }) => void
}
const desk = (window.parent as unknown as { desk: Desk }).desk
const pressed = new Set<(press: Press) => void>(),
  around = new Set<(surroundings: Surroundings) => void>(),
  news = new Set<(updates: Updates) => void>()
const heard =
  <T,>(listeners: Set<(value: T) => void>) =>
  (listener: (value: T) => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
const surroundings = (): Surroundings => {
  const { width, height } = desk.room(),
    week = { width: Math.min(770, width - 338), height: Math.min(614, height - 28) }
  document.documentElement.style.setProperty('--week-width', week.width + 'px')
  document.documentElement.style.setProperty('--week-height', week.height + 'px')
  return {
    panelMax: height - 28,
    sheetMax: { width: width - 338, height: height - 28 },
    sheetSide: 'left',
    glass: true,
    transparency: true,
    taskbarDark: false,
    platform: 'win32'
  }
}
const pointer = { x: 0, y: 0 }
addEventListener('pointermove', event => Object.assign(pointer, { x: event.screenX, y: event.screenY }), true)
// A visitor's own files stay out of a page that only shows.
for (const kind of ['dragenter', 'dragover', 'drop'])
  addEventListener(kind, event => (event.preventDefault(), event.stopImmediatePropagation()), true)

// 主题 inside the trial: a browser keeps the system's look for every page, so the trial changes its own rules.
const system = matchMedia('(prefers-color-scheme: dark)'),
  looks = new Set<() => void>()
let dark = system.matches
const media = window.matchMedia.bind(window)
window.matchMedia = query =>
  query === '(prefers-color-scheme: dark)'
    ? ({
        get matches() {
          return dark
        },
        addEventListener: (_: string, listener: () => void) => looks.add(listener),
        removeEventListener: (_: string, listener: () => void) => looks.delete(listener)
      } as unknown as MediaQueryList)
    : media(query)
const darkRules = [...document.styleSheets]
  .flatMap(sheet => [...sheet.cssRules])
  .filter(rule => rule instanceof CSSMediaRule && rule.media.mediaText.includes('prefers-color-scheme: dark'))
function look(on: boolean) {
  dark = on
  for (const rule of darkRules as CSSMediaRule[]) rule.media.mediaText = on ? 'all' : 'not all'
  looks.forEach(listener => listener())
  desk.look(on)
}
system.addEventListener('change', () => look(system.matches))

const shortcuts: Shortcuts = {
  toggle: { keys: 'Ctrl+Alt+F', taken: false },
  'toggle-week': { keys: 'Ctrl+Alt+D', taken: false }
}
let boot = false,
  updates: Updates = { auto: true, now: 'unasked' }
const english = location.search === '?en',
  sources = english ? inEnglish(madeUpSources()) : madeUpSources(),
  only = english ? 'This is only a trial. Connect once Dayweave is installed.' : '这里只是试用，装好以后再连接'
const controls: FocusControls = {
  preview: true,
  setView: view => desk.view(view),
  setStatus: status => desk.status(status),
  dragPanel: phase => desk.move(phase, { ...pointer }),
  nudgePanel(x, y) {
    desk.move('start', { x: 0, y: 0 })
    desk.move('move', { x, y })
    desk.move('end', { x, y })
  },
  sizeWeek() {},
  setLook: look,
  setGlass: saturation => desk.glass(saturation),
  setLanguage() {},
  // Shown as recorded; a page cannot have keys for all of Windows.
  shortcuts: async change => {
    if (change && !('paused' in change))
      for (const [press, keys] of Object.entries(change)) shortcuts[press as ShortcutPress].keys = keys
    return { ...shortcuts }
  },
  openWindowsPage() {},
  startup: async (on = boot) => ({ on: (boot = on), blocked: false }),
  updates: async press => {
    if (press === 'on' || press === 'off') updates = { ...updates, auto: press === 'on' }
    else if (press) updates = { ...updates, now: 'newest' }
    if (press) news.forEach(listener => listener(updates))
    return updates
  },
  onUpdates: heard(news),
  showIcon() {},
  quitMenu() {},
  getSurroundings: async () => surroundings(),
  onSurroundings: heard(around),
  onPress: heard(pressed),
  ...sources,
  connectGoogle: async () => ({ ...(await sources.getGoogle()), error: only }),
  connectMicrosoft: async () => ({ ...(await sources.getMicrosoft()), error: only }),
  addCalendarLink: async () => ({ ...(await sources.getCalendarLinks()), error: only }) as never,
  commitCalendarFile: async () => ({ ...(await sources.getCalendarLinks()), error: only }) as never,
  chooseCalendarFile: async open =>
    open ? new File(['BEGIN:VCALENDAR'], english ? 'Exams.ics' : '考试安排.ics') : null
}
window.focusControls = controls
Object.assign(window, {
  /** The desk presses for the visitor. */
  press: (press: Press) => pressed.forEach(listener => listener(press)),
  room: () => around.forEach(listener => listener(surroundings()))
})
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
