import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarPlus, ChevronLeft, GripVertical, ListTodo } from 'lucide-react'
import type { ImportedTask } from '../../../shared/imports'
import { taskProviderName } from '../../../shared/imports'
import type { TaskCompletion } from '../task-completion'
import { startTaskDrag } from '../task-drag'
import { taskDeadline } from './FocusTasks'

// DW-007 (S4): imported tasks live in a slim tray beside the week. Drag a task
// onto a day and time to save a local block at once; the schedule button is the
// keyboard path and opens the editor. Source visibility is set in connections.
const categories = [
  { id: 'all', label: '全部', empty: '暂无待办事项。' },
  { id: 'today', label: '今天', empty: '今天没有待办事项。' },
  { id: 'upcoming', label: '接下来', empty: '接下来没有待办事项。' },
  { id: 'undated', label: '未设日期', empty: '没有未设日期的待办。' },
  { id: 'overdue', label: '已过期', empty: '没有已过期的待办。' },
  { id: 'completed', label: '已完成', empty: '暂无已完成的待办。' },
] as const
type Category = typeof categories[number]['id']
function matchesCategory(task: ImportedTask, category: Category, completed: TaskCompletion, today: string) {
  if (category === 'completed') return Boolean(completed[task.id])
  if (completed[task.id]) return false
  if (category === 'all') return true
  if (category === 'undated') return !task.dueDate
  if (category === 'today') return task.dueDate === today
  return Boolean(task.dueDate && (category === 'upcoming' ? task.dueDate > today : task.dueDate < today))
}
function dateOrder(task: ImportedTask, today: string) {
  return task.dueDate === today ? 0 : !task.dueDate ? 2 : task.dueDate > today ? 1 : 3
}
interface Props {
  tasks: ImportedTask[]; completed: TaskCompletion; today: string
  open: boolean; onOpenChange: (open: boolean) => void
  onCompletion: (id: string, done: boolean) => void; onSchedule: (task: ImportedTask) => void
}
export function TaskTray({ tasks, completed, today, open, onOpenChange, onCompletion, onSchedule }: Props) {
  const [category, setCategory] = useState<Category>('all')
  const list = useRef<HTMLDivElement>(null)
  const showCompleted = category === 'completed'
  const pendingCount = tasks.filter(task => !completed[task.id]).length
  const counts = useMemo(() => Object.fromEntries(categories.map(item => [item.id, tasks.filter(task => matchesCategory(task, item.id, completed, today)).length])), [tasks, completed, today])
  const visible = useMemo(() => tasks.filter(task => matchesCategory(task, category, completed, today))
    .sort((a, b) => showCompleted ? completed[b.id] - completed[a.id] : dateOrder(a, today) - dateOrder(b, today) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || (a.dueAt || 0) - (b.dueAt || 0) || a.title.localeCompare(b.title)), [tasks, category, completed, today, showCompleted])
  useEffect(() => { if (list.current) list.current.scrollTop = 0 }, [category])
  return <aside className={'calendar-tray' + (open ? ' is-open' : '')} aria-label="待办托盘">
    <button className="calendar-tray-toggle" aria-expanded={open} aria-controls="calendar-tray-body" title={open ? '收起待办' : '展开待办'} onClick={() => onOpenChange(!open)}>
      <ListTodo size={14} aria-hidden="true" />{open && <span>待办</span>}<b aria-label={pendingCount + ' 项待办'}>{pendingCount}</b>{open && <ChevronLeft size={13} className="calendar-tray-chevron" aria-hidden="true" />}
    </button>
    {open && <div id="calendar-tray-body" className="calendar-tray-body">
      <div className="task-filter-chips" role="group" aria-label="筛选待办状态">
        {categories.slice(0, 3).map(item => <button key={item.id} type="button" className="task-filter-chip" data-filter={item.id} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label}<small>{counts[item.id]}</small></button>)}
        <select className="task-more-filter" aria-label="更多待办筛选" value={categories.slice(3).some(item => item.id === category) ? category : ''} onChange={event => setCategory(event.target.value as Category)}>
          <option value="" disabled>更多</option>{categories.slice(3).map(item => <option key={item.id} value={item.id}>{item.label} {counts[item.id]}</option>)}
        </select>
      </div>
      <div ref={list} className="calendar-tray-list">
        {visible.map(task => {
          const deadline = taskDeadline(task, today)
          const detail = taskProviderName(task) + (task.provider !== 'ical' && task.listName ? ' · ' + task.listName : '') + (task.description ? '\n' + task.description : '')
          return <article key={task.id} className={'calendar-tray-task' + (showCompleted ? ' is-completed' : task.dueDate && task.dueDate < today ? ' is-overdue' : '')}
            draggable={!showCompleted} title={task.title + '\n' + deadline + '\n' + detail + (showCompleted ? '' : '\n拖到日历中的时段，松手即保存')}
            onDragStart={event => { if (!showCompleted) startTaskDrag(event.dataTransfer, task.id) }}>
            <input className="task-completion-checkbox" type="checkbox" checked={showCompleted} aria-label={(showCompleted ? '恢复待办：' : '完成待办：') + task.title}
              title={showCompleted ? '取消勾选，恢复到待办' : '仅在 Dayweave 标记完成，不会更改原应用'} onChange={event => onCompletion(task.id, event.target.checked)} />
            <span className="calendar-tray-copy"><strong>{task.title}</strong><small>{deadline}</small></span>
            {!showCompleted && <><GripVertical size={12} className="calendar-tray-grip" aria-hidden="true" />
              <button className="task-schedule-action" aria-label={'为“' + task.title + '”安排时间'} title="安排时间" onClick={() => onSchedule(task)}><CalendarPlus size={13} /></button></>}
          </article>
        })}
        {!visible.length && <p className="calendar-tray-empty">{categories.find(item => item.id === category)?.empty}</p>}
      </div>
      {!showCompleted && visible.length > 0 && <p className="calendar-tray-hint">拖到右侧任意时段，松手即保存</p>}
    </div>}
  </aside>
}
