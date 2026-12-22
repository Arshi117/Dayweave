// DW-007 (S4): dropping an imported task on the week grid saves a local block
// at once, with no confirmation (owner decision). Pure so it runs under node --test.
export const DAY_MINUTES = 1440
export const DROP_STEP = 15
export const TASK_BLOCK_MINUTES = 60

const pad = (value: number) => String(value).padStart(2, '0')
export function minuteLabel(minutes: number): string {
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
}

// The slot under the pointer: floor to 15 minutes, keep at least one step
// before midnight, and shorten the hour at midnight instead of crossing it.
export function dropSlot(minute: number): { start: number; end: number } {
  const value = Number.isFinite(minute) ? minute : 0
  const start = Math.min(DAY_MINUTES - DROP_STEP, Math.max(0, Math.floor(value / DROP_STEP) * DROP_STEP))
  return { start, end: Math.min(start + TASK_BLOCK_MINUTES, DAY_MINUTES) }
}

export interface TaskBlock {
  id: string
  title: string
  date: string
  kind: 'block'
  startTime: string
  endTime: string
  completed: false
  color: 'amber'
}
// A local block made from a task, in the existing dayweave.entries.v1 shape.
// The source task is not changed or completed.
export function taskBlock(task: { title: string }, date: string, minute: number, id: string): TaskBlock | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !task.title.trim() || !id) return null
  const { start, end } = dropSlot(minute)
  return {
    id,
    title: task.title.trim().slice(0, 200),
    date,
    kind: 'block',
    startTime: minuteLabel(start),
    endTime: minuteLabel(end),
    completed: false,
    color: 'amber'
  }
}

// ISO-8601 week number, shown beside the month in the calendar header.
export function isoWeek(date: Date): number {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const weekday = day.getUTCDay() || 7
  day.setUTCDate(day.getUTCDate() + 4 - weekday)
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1))
  return Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

// Place a popover beside an anchor inside a container: right of it when it
// fits, otherwise left, otherwise over it; always kept inside with a margin.
export interface Box {
  left: number
  top: number
  width: number
  height: number
}
export function popoverPosition(
  anchor: Box,
  size: { width: number; height: number },
  container: { width: number; height: number },
  gap = 8,
  margin = 8
) {
  const fitsRight = anchor.left + anchor.width + gap + size.width <= container.width - margin
  const fitsLeft = anchor.left - gap - size.width >= margin
  const left = fitsRight
    ? anchor.left + anchor.width + gap
    : fitsLeft
      ? anchor.left - gap - size.width
      : Math.max(margin, Math.min(container.width - margin - size.width, anchor.left))
  const top = Math.max(margin, Math.min(container.height - margin - size.height, anchor.top))
  return {
    left: Math.round(left),
    top: Math.round(top),
    side: fitsRight ? ('right' as const) : fitsLeft ? ('left' as const) : ('over' as const)
  }
}
