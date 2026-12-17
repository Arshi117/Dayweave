import type { ImportedTask } from './imports'

/**
 * Unfinished imported tasks for the card and its back face: dated tasks first
 * by date and time, undated last, then by title.
 */
export function pendingTasks(tasks: readonly ImportedTask[], completion: Record<string, number>): ImportedTask[] {
  return tasks
    .filter(task => !completion[task.id])
    .sort(
      (a, b) =>
        String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')) ||
        (a.dueAt || 0) - (b.dueAt || 0) ||
        a.title.localeCompare(b.title)
    )
}

export interface TaskChoice {
  /** The user's saved pick (`dayweave.focus.task.v1`). */
  selectedId: string | null
  /** `YYYY-MM-DD` in local time. */
  today: string
  /** An event is running now: the card shows it, never a task. */
  hasCurrent: boolean
  /** A later event exists: without a pick or a task due today, the card shows that event. */
  hasNext: boolean
}

/**
 * The task the card features when no event is running: the saved pick, else a
 * task due today; only when no event is coming, an undated task, then the
 * nearest upcoming one, then the first pending task.
 */
export function featuredTask(tasks: readonly ImportedTask[], choice: TaskChoice): ImportedTask | null {
  if (choice.hasCurrent) return null
  const picked = tasks.find(task => task.id === choice.selectedId) || tasks.find(task => task.dueDate === choice.today)
  if (picked) return picked
  if (choice.hasNext) return null
  return (
    tasks.find(task => !task.dueDate) ||
    tasks.find(task => task.dueDate && task.dueDate > choice.today) ||
    tasks[0] ||
    null
  )
}
