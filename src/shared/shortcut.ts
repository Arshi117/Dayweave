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

/** Windows' number of a key → its name, besides letters, digits and F1 to F24. */
const NAMED: Record<number, string> = {
  8: 'Backspace',
  9: 'Tab',
  12: 'Clear',
  13: 'Enter',
  19: 'Pause',
  20: 'CapsLock',
  27: 'Esc',
  32: 'Space',
  33: 'PageUp',
  34: 'PageDown',
  35: 'End',
  36: 'Home',
  37: 'Left',
  38: 'Up',
  39: 'Right',
  40: 'Down',
  44: 'PrintScreen',
  45: 'Insert',
  46: 'Delete',
  93: 'Menu',
  96: 'Num0',
  97: 'Num1',
  98: 'Num2',
  99: 'Num3',
  100: 'Num4',
  101: 'Num5',
  102: 'Num6',
  103: 'Num7',
  104: 'Num8',
  105: 'Num9',
  106: 'Num*',
  107: 'NumPlus',
  109: 'Num-',
  110: 'Num.',
  111: 'Num/',
  144: 'NumLock',
  145: 'ScrollLock',
  173: 'Mute',
  174: 'VolumeDown',
  175: 'VolumeUp',
  176: 'NextTrack',
  177: 'PreviousTrack',
  178: 'StopMedia',
  179: 'PlayPause',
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
/** Every key has a name, if only its number. 0, 229 and 255 are what an input method or a driver sends, not a key. */
function nameOf(key: number): string | undefined {
  if ((key >= 48 && key <= 57) || (key >= 65 && key <= 90)) return String.fromCharCode(key)
  if (key >= 112 && key <= 135) return 'F' + (key - 111)
  return NAMED[key] ?? (key >= 8 && key < 255 && key !== 229 ? 'Key' + key : undefined)
}

export interface Pressed {
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
  /** Windows' own number, the one it is asked with. */
  keyCode: number
}
const HELD = [16, 17, 18, 91, 92, 160, 161, 162, 163, 164, 165]
/** What is held so far, for the eyes: `Ctrl+Alt`. */
export const heldKeys = ({ ctrlKey, altKey, shiftKey, metaKey }: Pressed): string[] => [
  ...(ctrlKey ? ['Ctrl'] : []),
  ...(altKey ? ['Alt'] : []),
  ...(shiftKey ? ['Shift'] : []),
  ...(metaKey ? ['Win'] : [])
]
/**
 * A key that went down while one is recorded: any key, alone or with others, as the owner wants it.
 * `wait`: only Ctrl and its like so far. Whether it can be had is for Windows to say.
 */
export function recorded(event: Pressed): { keys: string } | { wait: true } {
  const name = HELD.includes(event.keyCode) ? undefined : nameOf(event.keyCode)
  return name ? { keys: [...heldKeys(event), name].join('+') } : { wait: true }
}
