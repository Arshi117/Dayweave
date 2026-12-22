import { ArrowUpRight, CalendarDays, Check, ChevronDown, Plus } from 'lucide-react'
import type { FocusEvent } from '../../../shared/focus'
import type { ImportedTask } from '../../../shared/imports'
import { clockTime as time, nextArrangementLabel, nextDayPrefix, overlapNote } from '../../../shared/focus-labels'
import { FocusTasks, taskDeadline } from './FocusTasks'

export interface FocusSummaryView {
  current: FocusEvent | null
  next: FocusEvent | null
  concurrent: FocusEvent[]
  conflicts: FocusEvent[]
  end: number
}

export interface FocusSummaryProps {
  view: FocusSummaryView
  extended: boolean
  task: ImportedTask | null
  tasks: ImportedTask[]
  today: string
  now: number
  onCompleteEvent: () => void
  onExtend: () => void
  onSelectTask: (id: string) => void
  onTaskDone: (id: string, done: boolean) => void
}

/** The back face's arrangement view: the running event, featured task or next event, plus actions. */
export function FocusSummary({
  view,
  extended,
  task,
  tasks,
  today,
  now,
  onCompleteEvent,
  onExtend,
  onSelectTask,
  onTaskDone
}: FocusSummaryProps) {
  const nextLabel = nextArrangementLabel(view.next, now)
  const note = overlapNote(view.conflicts, now)
  return (
    <>
      <div className="focus-main">
        {view.current ? (
          <div className="focus-session is-current">
            <div className="focus-session-copy" title="点击空白处翻回卡片">
              <h2>{view.current.title}</h2>
              <div className="focus-session-meta">
                <span>
                  {time(view.current.start)} — {time(view.end)}
                  {extended ? ' · 已延长' : ''}
                </span>
              </div>
            </div>
          </div>
        ) : task ? (
          <div className="focus-session is-task">
            <div className="focus-session-copy">
              <span className="focus-eyebrow">
                <i />
                待办事项
              </span>
              <h2 title={task.title}>{task.title}</h2>
              <p>{taskDeadline(task, today)}</p>
            </div>
            <label className="focus-selected-task-complete" title="仅在 Dayweave 标记完成，不会更改原应用">
              <input
                className="task-completion-checkbox"
                type="checkbox"
                checked={false}
                aria-label={'完成待办：' + task.title}
                onChange={event => onTaskDone(task.id, event.target.checked)}
              />
              <span>完成</span>
            </label>
          </div>
        ) : view.next ? (
          <div className="focus-session is-upcoming">
            <div className="focus-session-copy">
              <span className="focus-eyebrow">
                <i />
                下一项安排
              </span>
              <h2 title={view.next.title}>{view.next.title}</h2>
              <p>
                {nextDayPrefix(view.next.start, now)}
                {time(view.next.start)} 开始
              </p>
            </div>
            <span className="focus-session-symbol">
              <ArrowUpRight size={20} strokeWidth={1.5} />
            </span>
          </div>
        ) : (
          <div className="focus-rest">
            <span className="focus-session-symbol">
              <CalendarDays size={20} strokeWidth={1.5} />
            </span>
            <div>
              <h2>当前没有安排</h2>
              <p>连接日历，或为今天添加一项安排。</p>
            </div>
          </div>
        )}
        {view.concurrent.length > 0 && (
          <details className="focus-concurrent" aria-label="其他正在进行的安排">
            <summary>
              同时进行 {view.concurrent.length} 项<ChevronDown size={13} />
            </summary>
            <div>
              {view.concurrent.map(event => (
                <div key={event.id} title={event.title + '\n' + time(event.start) + ' — ' + time(event.end)}>
                  <strong>{event.title}</strong>
                  <small>
                    {time(event.start)} — {time(event.end)}
                  </small>
                </div>
              ))}
            </div>
          </details>
        )}
        {view.current && view.next && (
          <div className="focus-next" title={nextLabel}>
            <span>
              <ArrowUpRight size={11} />
              下一项
            </span>
            <strong>{nextLabel}</strong>
          </div>
        )}
        {!view.current && (
          <FocusTasks
            tasks={tasks}
            selectedId={task?.id}
            today={today}
            onSelect={onSelectTask}
            onComplete={id => onTaskDone(id, true)}
          />
        )}
        {note && (
          <div className="focus-conflict" role="status" title={note}>
            {note}
          </div>
        )}
      </div>
      {view.current && (
        <footer className="focus-actions">
          <button onClick={onCompleteEvent} title="只在 Dayweave 标记完成">
            <Check size={13} />
            完成
          </button>
          <button title="延长 15 分钟" onClick={onExtend}>
            <Plus size={13} />
            15 分钟
          </button>
        </footer>
      )}
    </>
  )
}
