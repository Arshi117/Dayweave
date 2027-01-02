// The two shortcuts that work in every program (P-20), as the page records and writes them:
// `Ctrl+Alt+F`. Rust keeps them, has the same rules (src-tauri/src/shell/shortcut.rs) and asks
// Windows for them.

export type ShortcutPress = 'toggle' | 'toggle-week'
export interface Shortcuts extends Record<ShortcutPress, { keys: string; taken: boolean }> {
  /** Why a change was not made: another program has it, our other one has it, or it could not be kept. */
  refused?: 'taken' | 'same' | 'unsaved'
}
/** `paused`: ours do nothing while one is recorded, so that they can be pressed too. */
export type ShortcutChange = { paused: boolean } | { toggle: string } | { 'toggle-week': string }

/** Windows' number of a key → its name, besides letters, digits and F1 to F11. */
const NAMED: Record<number, string> = {
  32: 'Space',
  33: 'PageUp',
  34: 'PageDown',
  35: 'End',
  36: 'Home',
  37: 'Left',
  38: 'Up',
  39: 'Right',
  40: 'Down',
  186: ';',
  187: '=',
  188: ',',
  189: '-',
  190: '.',
  191: '/',
  192: '`',
  219: '[',
  220: '\\',
  221: ']',
  222: "'"
}
function nameOf(key: number): string | undefined {
  if ((key >= 48 && key <= 57) || (key >= 65 && key <= 90)) return String.fromCharCode(key)
  return key >= 112 && key <= 122 ? 'F' + (key - 111) : NAMED[key]
}

export interface Pressed {
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
  /** Windows' own number, the one it is asked with. */
  keyCode: number
}
const HELD = [16, 17, 18, 91, 92]
/** Taken in every program, by all of its users: copy, paste, undo, close. A slip would take them away everywhere. */
const EVERYDAY = ['Ctrl+A', 'Ctrl+C', 'Ctrl+S', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Y', 'Ctrl+Z', 'Alt+F4']
/** What is held so far, for the eyes: `Ctrl+Alt`. */
export const heldKeys = ({ ctrlKey, altKey, shiftKey }: Pressed): string[] => [
  ...(ctrlKey ? ['Ctrl'] : []),
  ...(altKey ? ['Alt'] : []),
  ...(shiftKey ? ['Shift'] : [])
]
/**
 * A key that went down while one is recorded. `wait`: only Ctrl and its like so far. `bare`: it would go off
 * in the middle of typing; F1 to F11 type nothing and can stand alone. `key`: not one that can be taken.
 */
export function recorded(event: Pressed): { keys: string } | { wait: true } | { wrong: 'bare' | 'everyday' | 'key' } {
  if (HELD.includes(event.keyCode)) return { wait: true }
  const held = heldKeys(event),
    name = nameOf(event.keyCode)
  if (!name || event.metaKey) return { wrong: 'key' }
  if (!event.ctrlKey && !event.altKey && !/^F\d/.test(name)) return { wrong: 'bare' }
  const keys = [...held, name].join('+')
  return EVERYDAY.includes(keys) ? { wrong: 'everyday' } : { keys }
}
