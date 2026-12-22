import {
  completedFromStorage,
  FOCUS_STORAGE_KEYS,
  parseStored,
  selectedTaskFromStorage,
  sessionFromStorage
} from '../../shared/focus-storage'
import { SOURCE_NAMES_KEY, sourceNamesFromStorage } from '../../shared/source-names'
import { HIDDEN_SOURCES_KEY, hiddenSourcesFromStorage } from '../../shared/source-visibility'

export { FOCUS_STORAGE_KEYS }

/** Reads one JSON value from localStorage; unavailable storage gives the fallback. */
export function readStored<T>(key: string, fallback: T): T {
  try {
    return parseStored(localStorage.getItem(key), fallback)
  } catch {
    return fallback
  }
}

/** Returns false when the browser refuses the write (quota, disabled storage). */
export function writeStored(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const readEntries = () => readStored<unknown>(FOCUS_STORAGE_KEYS.entries, [])
export const readSession = () => sessionFromStorage(readStored<unknown>(FOCUS_STORAGE_KEYS.session, null))
export const readCompleted = () =>
  completedFromStorage(readStored<unknown>(FOCUS_STORAGE_KEYS.completed, {}), Date.now())
export const readSelectedTask = () =>
  selectedTaskFromStorage(readStored<unknown>(FOCUS_STORAGE_KEYS.selectedTask, null))
export const readSourceNames = () => sourceNamesFromStorage(readStored<unknown>(SOURCE_NAMES_KEY, {}))
export const readHiddenSources = () => hiddenSourcesFromStorage(readStored<unknown>(HIDDEN_SOURCES_KEY, []))
