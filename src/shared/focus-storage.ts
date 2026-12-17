import type { FocusSession } from './focus'

/** Renderer localStorage keys owned by the focus strip. Keep them stable (AGENTS.md). */
export const FOCUS_STORAGE_KEYS = {
  entries: 'dayweave.entries.v1',
  session: 'dayweave.focus.session.v1',
  completed: 'dayweave.focus.completed.v1',
  selectedTask: 'dayweave.focus.task.v1'
} as const

/** Completed calendar events are remembered for three days. */
export const COMPLETED_RETENTION_MS = 3 * 86_400_000

/** Parses one stored JSON value; missing, `null` or damaged text gives the fallback. */
export function parseStored<T>(text: string | null, fallback: T): T {
  try {
    return JSON.parse(text ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}

/** Keeps the current selection and an explicit extension, ignoring retired session fields. */
export function sessionFromStorage(value: unknown): FocusSession | null {
  const session = value as FocusSession | null
  if (
    !session ||
    typeof session.eventId !== 'string' ||
    (session.extendedUntil !== undefined &&
      (typeof session.extendedUntil !== 'number' || !Number.isFinite(session.extendedUntil)))
  )
    return null
  return session.extendedUntil === undefined
    ? { eventId: session.eventId }
    : { eventId: session.eventId, extendedUntil: session.extendedUntil }
}

export function completedFromStorage(value: unknown, now: number): Record<string, number> {
  const saved = value && typeof value === 'object' ? value : {}
  return Object.fromEntries(
    Object.entries(saved).filter(([, time]) => typeof time === 'number' && time > now - COMPLETED_RETENTION_MS)
  )
}

export const selectedTaskFromStorage = (value: unknown): string | null => (typeof value === 'string' ? value : null)
