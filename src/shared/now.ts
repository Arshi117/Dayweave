import { say } from './language'
import type { FocusEvent } from './focus'
import type { ImportedTask } from './imports'
import { clockAt, dayKey, nearDay, shiftDay } from './days'

export const EXTRA_MS = 15 * 60_000

export interface Running {
  event: FocusEvent
  /** The end the user sees, with the extra time. */
  end: number
  extended: boolean
  /** 0 to 1. */
  progress: number
  /** With its extra time it runs into this one, which has not begun yet. */
  into: FocusEvent | null
}
export type Lead = { kind: 'event'; event: FocusEvent } | { kind: 'task'; task: ImportedTask; picked: boolean }
export interface Plan {
  /** Everything going on now, the one that started last first. */
  running: Running[]
  /** What stands on top when nothing runs, or the task the user picked. */
  lead: Lead | null
  /** The rest of today. */
  later: FocusEvent[]
  /** The other open tasks: overdue first, then by date, undated last (P-11). */
  tasks: ImportedTask[]
}
export interface PlanInput {
  events: readonly FocusEvent[]
  tasks: readonly ImportedTask[]
  completedEvents: Record<string, number>
  completedTasks: Record<string, number>
  extended: Record<string, number>
  picked: string | null
  now: number
}

/** What is done, without those that are still drawn as open while their ring closes. */
export const settled = (done: Record<string, number>, closing: readonly string[]): Record<string, number> =>
  closing.length ? Object.fromEntries(Object.entries(done).filter(([id]) => !closing.includes(id))) : done

/** The overdue ones begin with yesterday's. Tasks of one day without an hour stay in their list's order. */
export function openTasks(
  tasks: readonly ImportedTask[],
  completed: Record<string, number>,
  today: string
): ImportedTask[] {
  const kind = ({ dueDate }: ImportedTask) => (!dueDate ? 2 : dueDate < today ? 0 : 1),
    day = (task: ImportedTask) => task.dueDate ?? ''
  return tasks
    .filter(task => !completed[task.id])
    .sort(
      (a, b) =>
        kind(a) - kind(b) ||
        (kind(a) === 0 ? day(b).localeCompare(day(a)) : day(a).localeCompare(day(b))) ||
        (a.dueAt || 0) - (b.dueAt || 0)
    )
}

/**
 * What is going on, and what comes next. Events become current at their start and leave at
 * their end by themselves (P-04); an all-day event has no hours, so it is never "now". With
 * nothing running: the picked task, the next event today, a task due today, tomorrow's first
 * event, the first overdue task, the next dated one, an undated one, then a later event.
 */
export function planAt({ events, tasks, completedEvents, completedTasks, extended, picked, now }: PlanInput): Plan {
  const today = dayKey(now),
    tomorrow = shiftDay(today, 1)
  const timed = events
    .filter(
      event =>
        !event.allDay &&
        Number.isFinite(event.start) &&
        Number.isFinite(event.end) &&
        event.end > event.start &&
        !completedEvents[event.id]
    )
    .sort((a, b) => a.start - b.start || a.end - b.end || a.id.localeCompare(b.id))
  const endOf = (event: FocusEvent) => Math.max(event.end, extended[event.id] || 0)
  const coming = timed.filter(event => event.start > now),
    todays = coming.filter(event => dayKey(event.start) === today)
  const running = timed
    .filter(event => event.start <= now && endOf(event) > now)
    .sort((a, b) => b.start - a.start || endOf(a) - endOf(b) || a.id.localeCompare(b.id))
    .map(event => ({
      event,
      end: endOf(event),
      extended: endOf(event) > event.end,
      progress: Math.min(1, Math.max(0, (now - event.start) / (endOf(event) - event.start))),
      into: (endOf(event) > event.end && coming.find(next => next.start < endOf(event))) || null
    }))
  const open = openTasks(tasks, completedTasks, today),
    chosen = open.find(task => task.id === picked)
  let lead: Lead | null = chosen ? { kind: 'task', task: chosen, picked: true } : null
  if (!lead && !running.length) {
    const event = (value: FocusEvent | undefined): Lead | null => (value ? { kind: 'event', event: value } : null)
    const task = (value: ImportedTask | undefined): Lead | null =>
      value ? { kind: 'task', task: value, picked: false } : null
    lead =
      event(todays[0]) ??
      task(open.find(item => item.dueDate === today)) ??
      event(coming.find(item => dayKey(item.start) === tomorrow)) ??
      task(open[0]) ??
      event(coming[0])
  }
  return {
    running,
    lead,
    later: todays.filter(event => !(lead?.kind === 'event' && lead.event.id === event.id)),
    tasks: open.filter(task => !(lead?.kind === 'task' && lead.task.id === task.id))
  }
}

/**
 * An event with extra time and the one it runs into, on one scale of time: where each begins and
 * ends, in pixels of a line of 268, and the stretch they share. The times stand beside the bars.
 */
export function lanes({ event, end }: Running, into: FocusEvent) {
  const TIME = 42,
    WIDTH = 268,
    scale = Math.min(
      (WIDTH - TIME) / (Math.max(end, into.end) - event.start),
      // Its end is written after it.
      (WIDTH - 2 * TIME) / (end - event.start)
    ),
    at = (time: number) => TIME + (time - event.start) * scale,
    both = Math.min(end, into.end)
  return {
    own: [at(event.start), at(end)] as const,
    into: [at(into.start), at(into.end)] as const,
    shared: [at(into.start), at(both)] as const,
    minutes: Math.ceil((both - into.start) / 60_000)
  }
}

/** Fifteen more minutes from the end the user sees, or from now if that has passed. */
export const moreTime = (item: Running, now: number): number => Math.max(item.end, now) + EXTRA_MS

/** The due day beside a task, and whether it has passed. The hour only when the source gave one. */
export function dueLabel(task: ImportedTask, now: number): { text: string; clock: string; late: boolean } {
  if (!task.dueDate) return { text: '', clock: '', late: false }
  const today = dayKey(now),
    clock = task.dueAt ? clockAt(task.dueAt) : ''
  return {
    text: nearDay(task.dueDate, today),
    clock: clock === '00:00' ? '' : clock,
    late: task.dueDate < today || Boolean(clock && clock !== '00:00' && task.dueAt! < now)
  }
}
/** `''` today, `明天`, `周五` or `1 月 4 日` before the start time of an event on another day. */
export const startDay = (start: number, now: number): string =>
  dayKey(start) === dayKey(now) ? '' : nearDay(dayKey(start), dayKey(now))

/** `14:00 起`, `明天 08:00 起`; `from 14:00`, `Tomorrow from 08:00`. */
export const startWords = (day: string, clock: string): string => [day, say`${clock} 起`].filter(Boolean).join(' ')

export interface NowText {
  lines: { title: string; time: string }[]
  /** Running events that have no line of their own. */
  more: number
}
/** The taskbar text (P-08): two events get a line each; nothing planned gives no text. */
export function nowText(plan: Plan, now: number): NowText | null {
  if (plan.running.length)
    return {
      lines: plan.running.slice(0, 2).map(item => ({ title: item.event.title, time: say`到 ${clockAt(item.end)}` })),
      more: Math.max(0, plan.running.length - 2)
    }
  if (!plan.lead) return null
  if (plan.lead.kind === 'task') {
    const { text, clock } = dueLabel(plan.lead.task, now)
    return { lines: [{ title: plan.lead.task.title, time: [text, clock].filter(Boolean).join(' ') }], more: 0 }
  }
  const { event } = plan.lead,
    day = startDay(event.start, now)
  return { lines: [{ title: event.title, time: startWords(day, clockAt(event.start)) }], more: 0 }
}

export interface IconState {
  /** Percent of the ring, or `null` with nothing running. */
  progress: number | null
  /** Something is planned for today: the clock has hands. */
  planned: boolean
  /** A source is out of date: the red dot. */
  problem: boolean
}
export function iconState(plan: Plan, problem: boolean): IconState {
  const first = plan.running[0]
  return {
    progress: first ? Math.round(first.progress * 100) : null,
    planned: plan.running.length > 0 || plan.later.length > 0 || plan.lead?.kind === 'event',
    problem
  }
}
/** The system's own tip on the icon: every running event with its end, then the problem. */
export const iconTip = (plan: Plan, problem: boolean): string =>
  [
    ...plan.running.map(item => item.event.title + say`，` + say`到 ${clockAt(item.end)}`),
    ...(plan.running.length ? [] : ['Dayweave']),
    ...(problem ? [say`有日历没更新`] : [])
  ].join('\n')
