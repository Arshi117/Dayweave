// The one rule for what a refresh keeps (P-06, ADR 0006 A-08): a part that
// failed keeps its old value, and only a part that loaded may replace it, even
// with nothing. A part is a Google calendar, a Microsoft list or a calendar link.
//
// The caller passes only the parts that are turned on, and drops the result
// when a newer refresh or a disconnect came in between.

export type RefreshPart<Value> = { id: string; value: Value } | { id: string; error: string }

export interface SettledRefresh<Value> {
  /** One entry per part, in the given order; `kept` marks an old value. */
  parts: { id: string; value: Value; kept: boolean }[]
  /** Moves on when anything loaded, or when no part is turned on. */
  lastSynced: number | null
  errors: string[]
}

export function settleRefresh<Value>(
  parts: RefreshPart<Value>[],
  before: { value: (id: string) => Value; lastSynced: number | null },
  now: number | null
): SettledRefresh<Value> {
  const errors = parts.flatMap(part => ('error' in part ? [part.error] : []))
  return {
    parts: parts.map(part =>
      'error' in part
        ? { id: part.id, value: before.value(part.id), kept: true }
        : { id: part.id, value: part.value, kept: false }
    ),
    lastSynced: parts.length > 0 && errors.length === parts.length ? before.lastSynced : now,
    errors
  }
}
