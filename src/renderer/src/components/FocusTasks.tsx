import type { ImportedTask } from '../../../shared/imports'
import { taskProviderName } from '../../../shared/imports'
import { TaskGroups } from './TaskGroups'
import { startTaskDrag } from '../task-drag'

export function taskDeadline(task: ImportedTask, today: string) {
  if (!task.dueDate) return '无日期'
  const date = task.dueDate === today ? '今天' : task.dueDate
  const clock =
    task.dueAt && Number.isFinite(task.dueAt)
      ? ' ' + new Date(task.dueAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      : ''
  return date + clock + (task.dueDate < today ? ' · 已过期' : '')
}
export function FocusTasks({
  tasks,
  selectedId,
  today,
  onSelect,
  onComplete
}: {
  tasks: ImportedTask[]
  selectedId?: string
  today: string
  onSelect: (id: string) => void
  onComplete: (id: string) => void
}) {
  if (!tasks.length) return null
  return (
    <div className="focus-task-picker" aria-label="选择显示的待办">
      <div className="focus-task-picker-heading">
        <span>待办</span>
      </div>
      <div className="focus-task-list">
        <TaskGroups
          tasks={tasks}
          today={today}
          render={task => (
            <div className="focus-task-row" key={task.id}>
              <input
                className="task-completion-checkbox"
                type="checkbox"
                checked={false}
                aria-label={'完成待办：' + task.title}
                title="仅在 Dayweave 标记完成"
                onChange={() => onComplete(task.id)}
              />
              <button
                draggable
                onDragStart={event => startTaskDrag(event.dataTransfer, task.id)}
                aria-pressed={task.id === selectedId}
                title={
                  task.title +
                  '\n' +
                  taskProviderName(task) +
                  ' · ' +
                  taskDeadline(task, today) +
                  '\n点击切换，拖入日历安排时间'
                }
                onClick={() => onSelect(task.id)}
              >
                <span className="focus-task-item">
                  <strong>{task.title}</strong>
                  <small>{taskDeadline(task, today)}</small>
                </span>
              </button>
            </div>
          )}
        />
      </div>
    </div>
  )
}
