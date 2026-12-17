import { useMemo, useState } from 'react'
import { CalendarPlus, ChevronDown, ChevronLeft, GripVertical, ListTodo } from 'lucide-react'
import type { ImportedTask } from '../../../shared/imports'
import { taskProviderName } from '../../../shared/imports'
import type { TaskCompletion } from '../task-completion'
import { startTaskDrag } from '../task-drag'
import { taskDeadline } from './FocusTasks'

// DW-007 (S4): imported tasks live in a slim tray beside the week. Drag a task
// onto a day and time to save a local block at once; the schedule button is the
// keyboard path and opens the editor. Source visibility is set in connections.
// DW-011: no filters. One list of pending tasks (today, upcoming, undated, then
// overdue; each row shows its deadline) and a fold for completed ones.
function dateOrder(task: ImportedTask, today: string) {
  return task.dueDate === today ? 0 : !task.dueDate ? 2 : task.dueDate > today ? 1 : 3
}
interface Props {
  tasks: ImportedTask[]
  completed: TaskCompletion
  today: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompletion: (id: string, done: boolean) => void
  onSchedule: (task: ImportedTask) => void
}
export function TaskTray({ tasks, completed, today, open, onOpenChange, onCompletion, onSchedule }: Props) {
  const [showDone, setShowDone] = useState(false)
  const pending = useMemo(
    () =>
      tasks
        .filter(task => !completed[task.id])
        .sort(
          (a, b) =>
            dateOrder(a, today) - dateOrder(b, today) ||
            (a.dueDate || '9999').localeCompare(b.dueDate || '9999') ||
            (a.dueAt || 0) - (b.dueAt || 0) ||
            a.title.localeCompare(b.title)
        ),
    [tasks, completed, today]
  )
  const done = useMemo(
    () => tasks.filter(task => completed[task.id]).sort((a, b) => completed[b.id] - completed[a.id]),
    [tasks, completed]
  )
  const pendingCount = pending.length
  const row = (task: ImportedTask, isDone: boolean) => {
    const deadline = taskDeadline(task, today)
    const detail =
      taskProviderName(task) +
      (task.provider !== 'ical' && task.listName ? ' · ' + task.listName : '') +
      (task.description ? '\n' + task.description : '')
    return (
      <article
        key={task.id}
        className={
          'calendar-tray-task' + (isDone ? ' is-completed' : task.dueDate && task.dueDate < today ? ' is-overdue' : '')
        }
        draggable={!isDone}
        title={task.title + '\n' + deadline + '\n' + detail + (isDone ? '' : '\n拖到日历中的时段，松手即保存')}
        onDragStart={event => {
          if (!isDone) startTaskDrag(event.dataTransfer, task.id)
        }}
      >
        <input
          className="task-completion-checkbox"
          type="checkbox"
          checked={isDone}
          aria-label={(isDone ? '恢复待办：' : '完成待办：') + task.title}
          title={isDone ? '取消勾选，恢复到待办' : '仅在 Dayweave 标记完成，不会更改原应用'}
          onChange={event => onCompletion(task.id, event.target.checked)}
        />
        <span className="calendar-tray-copy">
          <strong>{task.title}</strong>
          <small>{deadline}</small>
        </span>
        {!isDone && (
          <>
            <GripVertical size={12} className="calendar-tray-grip" aria-hidden="true" />
            <button
              className="task-schedule-action"
              aria-label={'为“' + task.title + '”安排时间'}
              title="安排时间"
              onClick={() => onSchedule(task)}
            >
              <CalendarPlus size={13} />
            </button>
          </>
        )}
      </article>
    )
  }
  return (
    <aside className={'calendar-tray' + (open ? ' is-open' : '')} aria-label="待办托盘">
      <button
        className="calendar-tray-toggle"
        aria-expanded={open}
        aria-controls="calendar-tray-body"
        title={open ? '收起待办' : '展开待办'}
        onClick={() => onOpenChange(!open)}
      >
        <ListTodo size={14} aria-hidden="true" />
        {open && <span>待办</span>}
        <b aria-label={pendingCount + ' 项待办'}>{pendingCount}</b>
        {open && <ChevronLeft size={13} className="calendar-tray-chevron" aria-hidden="true" />}
      </button>
      {open && (
        <div id="calendar-tray-body" className="calendar-tray-body">
          <div className="calendar-tray-list">
            {pending.map(task => row(task, false))}
            {!pending.length && (
              <p className="calendar-tray-empty">{tasks.length ? '待办都完成了。' : '暂无待办事项。'}</p>
            )}
            {done.length > 0 && (
              <button
                type="button"
                className="calendar-tray-done-toggle"
                aria-expanded={showDone}
                onClick={() => setShowDone(!showDone)}
              >
                <ChevronDown size={12} className={showDone ? 'is-open' : undefined} aria-hidden="true" />
                已完成 {done.length}
              </button>
            )}
            {showDone && done.map(task => row(task, true))}
          </div>
          {pending.length > 0 && <p className="calendar-tray-hint">拖到右侧任意时段，松手即保存</p>}
        </div>
      )}
    </aside>
  )
}
