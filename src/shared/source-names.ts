import { say } from './language'
import type { CalendarLinkSource } from './import-links'

export const SOURCE_NAMES_KEY = 'dayweave.source-names.v1'
export const SOURCE_NAME_LIMIT = 80
export type SourceNames = Record<string, string>
export const SOURCE_ID_PATTERN = /^(google|microsoft|legacy|ticktick|link-[0-9a-f-]{36})$/i

export function sourceNameError(value: string): string {
  if (!value.trim()) return '写个名称'
  if (value.trim().length > SOURCE_NAME_LIMIT) return `名称最多 ${SOURCE_NAME_LIMIT} 个字`
  return ''
}

export function sourceNamesFromStorage(value: unknown): SourceNames {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value)
      .filter(([id, name]) => SOURCE_ID_PATTERN.test(id) && typeof name === 'string' && !sourceNameError(name))
      .map(([id, name]) => [id, (name as string).trim()])
  )
}

export function calendarLinkName(source: CalendarLinkSource): string {
  return source.provider === 'ticktick'
    ? 'TickTick'
    : source.snapshot.calendarName || source.snapshot.sourceLabel || say`日历订阅`
}
