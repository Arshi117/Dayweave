import { SOURCE_ID_PATTERN } from './source-names'

// DW-006 (S3, D3): the per-source "在日历中显示" switch. Hidden sources keep
// syncing; their events and tasks are left out of the schedule.
export const HIDDEN_SOURCES_KEY = 'dayweave.calendar.hidden-sources.v1'
export const HIDDEN_SOURCES_LIMIT = 100

export function hiddenSourcesFromStorage(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && SOURCE_ID_PATTERN.test(id)))].slice(
    0,
    HIDDEN_SOURCES_LIMIT
  )
}

export function setSourceVisible(hidden: readonly string[], id: string, visible: boolean): string[] {
  const rest = hidden.filter(item => item !== id)
  if (visible || !SOURCE_ID_PATTERN.test(id)) return rest
  return [...rest, id].slice(-HIDDEN_SOURCES_LIMIT)
}
