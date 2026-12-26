// What the page kept in the Electron app, added to what this one has (ADR 0008, step 4). Both hold
// text under the same names; Rust only fetches the old texts (src-tauri/src/old/).

import { EXTRA_KEY } from './extra-time'
import { FOCUS_STORAGE_KEYS } from './focus-storage'
import { ALL_DAY_KEY } from './own-events'
import { SOURCE_NAMES_KEY } from './source-names'
import { SOURCE_ORDER_KEY } from './source-order'
import { HIDDEN_SOURCES_KEY } from './source-visibility'

/** Written together with what came, so it is there exactly when that is. */
export const CARRIED_KEY = 'dayweave.carried-over.v1'

/** Everything the page keeps. `join`: old and new together; `new`: only one can count. */
export const CARRIED: Readonly<Record<string, 'join' | 'new'>> = {
  [FOCUS_STORAGE_KEYS.entries]: 'join',
  [ALL_DAY_KEY]: 'join',
  [FOCUS_STORAGE_KEYS.completed]: 'join',
  'dayweave.tasks.completed.v1': 'join',
  [EXTRA_KEY]: 'join',
  [SOURCE_NAMES_KEY]: 'join',
  [HIDDEN_SOURCES_KEY]: 'join',
  'dayweave.hints.seen.v1': 'join',
  [FOCUS_STORAGE_KEYS.session]: 'new',
  [FOCUS_STORAGE_KEYS.selectedTask]: 'new',
  [SOURCE_ORDER_KEY]: 'new',
  'dayweave.words.v1': 'new'
}

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const same = (item: unknown) => (record(item) && 'id' in item ? item.id : JSON.stringify(item))

/** What to write. A text nobody has here yet comes over letter by letter, whatever is in it. */
export function carryOver(old: Record<string, string>, now: (key: string) => string | null): [string, string][] {
  const all: [string, string][] = []
  for (const [key, how] of Object.entries(CARRIED)) {
    const text = old[key],
      own = now(key)
    if (typeof text !== 'string') continue
    if (own === null) {
      all.push([key, text])
      continue
    }
    if (how === 'new') continue
    const before = parse(text),
      mine = parse(own)
    if (Array.isArray(before) && Array.isArray(mine)) {
      const known = new Set(mine.map(same))
      all.push([key, JSON.stringify([...before.filter(item => !known.has(same(item))), ...mine])])
    } else if (record(before) && record(mine)) all.push([key, JSON.stringify({ ...before, ...mine })])
  }
  return all
}
