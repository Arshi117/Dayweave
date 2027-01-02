import type { Point, Rect } from '../shared/panel-place'
import { IpcInvoke } from '../shared/ipc'
import { ShellAsk, ShellEvent } from '../shared/shell-ipc'
import type { Language } from '../shared/language'
import type { ShortcutChange, Shortcuts } from '../shared/shortcut'
import type { Look as Drawn, Curve } from '../shared/stage'
import type { TaskbarPart } from '../shared/taskbar-text'
import type { Look, Press, Startup, UpdatePress, Updates, WindowsPage } from '../shared/view'

// The messages to and from Rust, with their types. Real pixels, except where it says otherwise.

export interface Screen extends Rect {
  /** Without the taskbar. */
  scale: number
  primary: boolean
}
export interface Around {
  screens: Screen[]
  systemDark: boolean
  taskbarDark: boolean
  glass: boolean
  /** Windows' own switch 透明效果. */
  transparency: boolean
  /** The middle of the tray icon. */
  icon: Point | null
}
/** Order of the pieces everywhere: the sheet, then the panel. */
export interface Piece extends Rect {
  radius: number
  /** Whether it takes the mouse. A piece on its way out does not. */
  hit: boolean
}
interface Asks {
  /** `kept`: what `keep` was last told, if anything. */
  start: { value: null; answer: Around & { kept?: unknown } }
  /** What the Electron app's page and window kept, if that app was here. */
  old: { value: null; answer: { values: Record<string, string>; panel: unknown; strip: unknown } | null }
  /** Where the window and its pieces are; `show` opens it. Pieces are placed in the window. */
  stand: { value: { window: Rect; show: boolean; pieces: (Piece | null)[] }; answer: null }
  /** Glass plays the same motion as the page, from `at` on the system's clock (ADR 0008 A-17). */
  play: {
    value: {
      at: number
      ms: number
      curve: Curve
      /** `middle`: what it grows out of, in the piece. */
      pieces: ({ from: Drawn; to: Drawn; middle: Point } | null)[]
    }
    answer: null
  }
  /** The closing motion is over. */
  rest: { value: null; answer: null }
  status: { value: { icon: number[]; size: number; tip: string; text: boolean }; answer: null }
  /** Where the text goes, for the list of parts with this number; `null` hides it. */
  text: { value: { list: number; place: Rect | null }; answer: null }
  look: { value: Look; answer: null }
  /** How strong the colours behind the glass are: `saturation` in src/shared/glass.ts. */
  glass: { value: number; answer: null }
  windowsPage: { value: WindowsPage; answer: null }
  /** `null` only asks. */
  startup: { value: boolean | null; answer: Startup }
  language: { value: Language; answer: null }
  /** `null` only asks. */
  shortcuts: { value: ShortcutChange | null; answer: Shortcuts }
  /** `null` only asks. Nothing comes back from a copy that cannot update itself. */
  updates: { value: UpdatePress | null; answer: Updates | null }
  /** `panel-window.v1.json`, as src/shared/panel-place.ts writes and reads it. */
  keep: { value: unknown; answer: null }
  /** The first start: the icon goes to the taskbar, out of ^. */
  showIcon: { value: null; answer: null }
  quitMenu: { value: null; answer: null }
}
interface Events {
  press: { press: Press; icon: Point | null }
  around: Around
  taskbar: { list: number; parts: TaskbarPart[]; screen: Rect; scale: number }
  updates: Updates
}
interface Tauri {
  core: { invoke: (command: string, args: object) => Promise<unknown> }
  event: { listen: (name: string, listener: (event: { payload: unknown }) => void) => Promise<unknown> }
}
const tauri = () => (window as unknown as { __TAURI__: Tauri }).__TAURI__

export const ask = <K extends keyof Asks>(what: K, value: Asks[K]['value']) =>
  tauri().core.invoke('page', { channel: ShellAsk[what], value }) as Promise<Asks[K]['answer']>
export const hear = <K extends keyof Events>(what: K, listener: (value: Events[K]) => void) =>
  void tauri().event.listen(ShellEvent[what], event => listener(event.payload as Events[K]))

/** What the page asks of the calendars and accounts; the names are those of src/shared/ipc.ts. */
export type SourceAsk = Exclude<keyof typeof IpcInvoke, 'surroundings'>
export const askSource = <T>(what: SourceAsk, value: unknown = null) =>
  tauri().core.invoke('sources', { channel: IpcInvoke[what], value }) as Promise<T>
/** Done when Rust knows of the listener: nothing it tells after that is missed. */
export const hearSource = <T>(channel: string, listener: (value: T) => void) =>
  tauri().event.listen(channel, event => listener(event.payload as T))
