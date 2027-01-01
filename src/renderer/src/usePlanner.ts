import { useCallback, useEffect, useState } from 'react'
import { localFocusEvents } from '../../shared/focus'
import { AS_MADE, GLASS_KEY, readGlass, type Glass } from '../../shared/glass'
import { FOCUS_STORAGE_KEYS } from '../../shared/focus-storage'
import { ALL_DAY_KEY, allDayFromStorage, type OwnEvents } from '../../shared/own-events'
import { LANGUAGE_KEY, readLanguage, type Language } from '../../shared/language'
import { EXTRA_KEY, extraFromStorage } from '../../shared/extra-time'
import { SOURCE_NAMES_KEY, sourceNameError } from '../../shared/source-names'
import { HIDDEN_SOURCES_KEY, setSourceVisible } from '../../shared/source-visibility'
import {
  readCompleted,
  readEntries,
  readHiddenSources,
  readSelectedTask,
  readSourceNames,
  readStored,
  writeStored
} from './storage'
import { readTaskCompletion, TASK_COMPLETION_KEY } from './task-completion'

export const WORDS_KEY = 'dayweave.words.v1'
export const HINTS_KEY = 'dayweave.hints.seen.v1'

const readOwn = (): OwnEvents => {
  const timed = readEntries()
  return { timed: Array.isArray(timed) ? timed : [], allDay: allDayFromStorage(readStored<unknown>(ALL_DAY_KEY, [])) }
}
const readExtended = () =>
  extraFromStorage(
    readStored<unknown>(EXTRA_KEY, null),
    readStored<unknown>(FOCUS_STORAGE_KEYS.session, null),
    Date.now()
  )
const readHints = () => {
  const value = readStored<unknown>(HINTS_KEY, {})
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}
const readAll = () => ({
  own: readOwn(),
  completedEvents: readCompleted(),
  completedTasks: readTaskCompletion(),
  extended: readExtended(),
  picked: readSelectedTask(),
  names: readSourceNames(),
  hidden: readHiddenSources(),
  words: readStored<unknown>(WORDS_KEY, false) === true,
  glass: readGlass(readStored<unknown>(GLASS_KEY, AS_MADE)),
  language: readLanguage(readStored<unknown>(LANGUAGE_KEY, null), navigator.language),
  hints: readHints()
})
type Data = ReturnType<typeof readAll>

/**
 * Everything the user made or chose, kept in the page's storage. Each change is written
 * first and shown only once it is written; a refused write returns `false` and changes nothing.
 */
export function usePlanner() {
  const [data, setData] = useState<Data>(readAll)
  useEffect(() => {
    const sync = () => setData(readAll())
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const save = useCallback(<K extends keyof Data>(key: string, field: K, value: Data[K]) => {
    if (!writeStored(key, value)) return false
    setData(current => ({ ...current, [field]: value }))
    return true
  }, [])
  function saveOwn(next: OwnEvents): boolean {
    const { own } = data
    const lists: [string, unknown, unknown, number][] = [
      [FOCUS_STORAGE_KEYS.entries, own.timed, next.timed, next.timed.length - own.timed.length],
      [ALL_DAY_KEY, own.allDay, next.allDay, next.allDay.length - own.allDay.length]
    ]
    // An event that changes lists is added to one before it leaves the other, so it is never in neither.
    const changed = lists.filter(([, old, value]) => old !== value).sort((a, b) => b[3] - a[3])
    for (const [index, [key, , value]] of changed.entries())
      if (!writeStored(key, value)) {
        for (const [done, old] of changed.slice(0, index)) writeStored(done, old)
        return false
      }
    setData(current => ({ ...current, own: next }))
    return true
  }
  const stamp = (record: Record<string, number>, id: string, done: boolean) => {
    const next = { ...record }
    if (done) next[id] = Date.now()
    else delete next[id]
    return next
  }
  return {
    ...data,
    events: localFocusEvents(data.own.timed),
    saveOwn,
    completeEvent: (id: string, done: boolean) =>
      save(FOCUS_STORAGE_KEYS.completed, 'completedEvents', stamp(readCompleted(), id, done)),
    completeTask: (id: string, done: boolean) =>
      save(TASK_COMPLETION_KEY, 'completedTasks', stamp(readTaskCompletion(), id, done)),
    extend: (id: string, end: number | null) => {
      const next = { ...data.extended }
      if (end === null) delete next[id]
      else next[id] = end
      return save(EXTRA_KEY, 'extended', next)
    },
    pick: (id: string | null) => save(FOCUS_STORAGE_KEYS.selectedTask, 'picked', id),
    rename: (id: string, name: string) =>
      !sourceNameError(name) && save(SOURCE_NAMES_KEY, 'names', { ...data.names, [id]: name.trim() }),
    show: (id: string, visible: boolean) =>
      save(HIDDEN_SOURCES_KEY, 'hidden', setSourceVisible(data.hidden, id, visible)),
    setWords: (on: boolean) => save(WORDS_KEY, 'words', on),
    setGlass: (glass: Glass) => save(GLASS_KEY, 'glass', glass),
    setLanguage: (language: Language) => save(LANGUAGE_KEY, 'language', language),
    sawHint: (hint: string) => save(HINTS_KEY, 'hints', { ...data.hints, [hint]: true })
  }
}
export type Planner = ReturnType<typeof usePlanner>
