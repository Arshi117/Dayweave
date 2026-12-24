import { sessionFromStorage } from './focus-storage'

/** Extra time per event: event id → the end the user sees. */
export const EXTRA_KEY = 'dayweave.focus.extended.v1'
const KEPT_MS = 86_400_000

/** Until the new key is first written, an extension in the old single session still counts. */
export function extraFromStorage(value: unknown, oldSession: unknown, now: number): Record<string, number> {
  if (value === null || value === undefined) {
    const old = sessionFromStorage(oldSession)
    return old?.extendedUntil && old.extendedUntil > now ? { [old.eventId]: old.extendedUntil } : {}
  }
  if (typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([, end]) => typeof end === 'number' && Number.isFinite(end) && end > now - KEPT_MS)
  )
}
