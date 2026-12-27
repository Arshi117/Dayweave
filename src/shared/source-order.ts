// The sources stand in the order they were added in. What the shell keeps says nothing about it,
// so the page remembers the ids in the order it first saw them.

export const SOURCE_ORDER_KEY = 'dayweave.sources.order.v1'

export const sourceOrderFromStorage = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : []

/** What is remembered after `ids` were seen: new ones at the end, without those that are gone. */
export const orderAfter = (order: readonly string[], ids: readonly string[]): string[] => [
  ...order.filter(id => ids.includes(id)),
  ...ids.filter(id => !order.includes(id))
]
/** `first` stands on top, whatever was remembered; one that was never seen stands at the end. */
export function inOrder<T extends { id: string }>(rows: readonly T[], order: readonly string[], first = ''): T[] {
  const place = ({ id }: T) => (id === first ? -1 : order.includes(id) ? order.indexOf(id) : order.length)
  return [...rows].sort((a, b) => place(a) - place(b))
}
