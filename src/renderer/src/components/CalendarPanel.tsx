import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import type { CalendarRange, SubscriptionSnapshot } from '../../../shared/focus'
import { localFocusEvents } from '../../../shared/focus'
import { addDays, dateKey, HOUR_HEIGHT, isTimedEntry, startOfWeek } from '../calendar'
import { importedCalendarEntries } from '../calendar-imports'
import { WeekCalendar } from './WeekCalendar'
import { EventDialog } from './EventDialog'
import { TaskTray } from './TaskTray'
import { isoWeek, popoverPosition, taskBlock } from '../../../shared/calendar-drop'
import { ResizeGrip } from './ResizeGrip'
import { FirstUseHint } from './FirstUseHint'
import type { TaskCompletion } from '../task-completion'
import type { ImportedTask } from '../../../shared/imports'
import type { PlannerEntry, TimedEntry } from '../types'
import '../calendar-panel.css'

interface Props {
  entries: unknown
  subscription: SubscriptionSnapshot
  taskCompletion: TaskCompletion
  onTaskCompletion: (id: string, done: boolean) => void
  now: number
  height: number
  left?: boolean
  above?: boolean
  onSave: (entries: PlannerEntry[]) => boolean
  onRangeChange: (range: CalendarRange) => void
  onClose: () => void
  showSplitHint?: boolean
  onDismissSplitHint?: () => void
}
export function CalendarPanel({
  entries,
  subscription,
  taskCompletion,
  onTaskCompletion,
  now,
  height,
  left = false,
  above = false,
  onSave,
  onRangeChange,
  onClose,
  showSplitHint,
  onDismissSplitHint
}: Props) {
  const imported = subscription.events
  const panel = useRef<HTMLElement>(null)
  const local = useMemo<PlannerEntry[]>(
    () => (Array.isArray(entries) ? entries.filter(entry => entry && typeof entry.id === 'string') : []),
    [entries]
  )
  const all = useMemo(() => [...localFocusEvents(entries), ...imported], [entries, imported])
  const [anchor, setAnchor] = useState(() => new Date(now))
  // DW-007 (S4): no source filter here; per-source visibility lives in connections (D3).
  const [editing, setEditing] = useState<TimedEntry | null>(null)
  const [schedulingTask, setSchedulingTask] = useState(false)
  const [inspecting, setInspecting] = useState<TimedEntry | null>(null)
  const [eventBox, setEventBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const [popover, setPopover] = useState<{ left: number; top: number } | null>(null)
  const popoverRef = useRef<HTMLElement>(null)
  const [trayOpen, setTrayOpen] = useState(true)
  const [dropped, setDropped] = useState<string | null>(null)
  const week = startOfWeek(anchor)
  const weekKey = dateKey(week)
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(week, index)), [weekKey])
  const timed = useMemo(() => local.filter(isTimedEntry).filter(entry => !entry.readOnly), [local])
  const subscribed = useMemo(() => importedCalendarEntries(imported, days), [imported, days])
  const from = days[0].getTime(),
    until = addDays(days[6], 1).getTime()
  const visible = useMemo(() => all.filter(event => event.start < until && event.end > from), [all, from, until])
  const covered =
    subscription.hasTimedSource === false || (subscription.range?.from === from && subscription.range?.to === until)
  const loading = subscription.configured && !covered && subscription.refreshing
  const hiddenTitles = imported.length > 0 && subscription.redactedCount === imported.length
  const hasEvents = visible.length > 0
  const month = new Intl.DateTimeFormat('zh-CN', { month: 'long' }).format(days[3])
  const weekNumber = isoWeek(days[1])
  const tasks = subscription.tasks || []
  useEffect(() => {
    onRangeChange({ from, to: until })
  }, [from, until, onRangeChange])
  useEffect(() => {
    // Open at a relevant time instead of restoring the former wallpaper's scroll and week.
    const target = [...visible].sort((a, b) => a.start - b.start).find(event => event.end > now) ?? visible[0]
    const hour = target ? new Date(Math.max(from, target.start)).getHours() : new Date(now).getHours()
    const frame = requestAnimationFrame(() => {
      const scroll = panel.current?.querySelector('.calendar-scroll')
      if (scroll) scroll.scrollTop = Math.max(0, hour - 1) * HOUR_HEIGHT
    })
    closeInspection()
    return () => cancelAnimationFrame(frame)
  }, [weekKey, hasEvents])
  useLayoutEffect(() => {
    // Place the details beside the clicked event, inside the panel (DW-007).
    if (!inspecting || !eventBox || !panel.current || !popoverRef.current) {
      setPopover(null)
      return
    }
    const size = popoverRef.current.getBoundingClientRect()
    setPopover(
      popoverPosition(
        eventBox,
        { width: size.width, height: size.height },
        { width: panel.current.clientWidth, height: panel.current.clientHeight }
      )
    )
  }, [inspecting, eventBox])
  useEffect(() => {
    if (!inspecting) return
    const outside = (event: PointerEvent) => {
      if (
        !popoverRef.current?.contains(event.target as Node) &&
        !(event.target as Element | null)?.closest?.('.calendar-event, .all-day-calendar-row button')
      )
        closeInspection()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeInspection()
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    popoverRef.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [inspecting])
  useEffect(() => {
    if (!dropped) return
    const timer = setTimeout(() => setDropped(null), 1600)
    return () => clearTimeout(timer)
  }, [dropped])
  function closeInspection() {
    setInspecting(null)
    setEventBox(null)
    setPopover(null)
  }
  function inspect(entry: TimedEntry, element?: HTMLElement) {
    const box = element?.getBoundingClientRect(),
      frame = panel.current?.getBoundingClientRect()
    setEventBox(
      box && frame
        ? { left: box.left - frame.left, top: box.top - frame.top, width: box.width, height: box.height }
        : { left: 16, top: 60, width: 0, height: 0 }
    )
    setInspecting(entry)
  }
  function create(date: string, startTime: string, endTime: string) {
    setSchedulingTask(false)
    closeInspection()
    setEditing({
      id: crypto.randomUUID(),
      title: '',
      date,
      startTime,
      endTime,
      kind: 'block',
      completed: false,
      color: 'violet'
    })
  }
  function save(entry: TimedEntry) {
    if (entry.readOnly) return
    if (
      onSave(
        local.some(item => item.id === entry.id)
          ? local.map(item => (item.id === entry.id ? entry : item))
          : [...local, entry]
      )
    )
      setEditing(null)
  }
  function scheduleTask(task: ImportedTask) {
    const today = dateKey(new Date(now))
    const date = task.dueDate && task.dueDate > today ? task.dueDate : today
    const hour = new Date(now).getHours()
    closeInspection()
    setSchedulingTask(true)
    setEditing({
      id: crypto.randomUUID(),
      title: task.title,
      date,
      startTime: String(hour).padStart(2, '0') + ':00',
      endTime: hour === 23 ? '24:00' : String(hour + 1).padStart(2, '0') + ':00',
      kind: 'block',
      completed: false,
      color: 'amber'
    })
  }
  // Dropping saves at once, with no prompt (owner decision); edit or delete the
  // block to undo. The source task stays pending and unchanged.
  function dropTask(id: string, date: string, startTime: string) {
    const task = tasks.find(item => item.id === id && !taskCompletion[item.id])
    const [hour, minute] = startTime.split(':').map(Number)
    const block = task && taskBlock(task, date, hour * 60 + minute, crypto.randomUUID())
    if (!block) return
    closeInspection()
    if (onSave([...local, block])) {
      setDropped(block.id)
      onDismissSplitHint?.()
    }
  }
  return (
    <section
      ref={panel}
      className={'focus-calendar-panel' + (height < 520 ? ' is-short' : '')}
      style={{ height, '--calendar-panel-height': height + 'px' } as CSSProperties}
      aria-label="日历时间表"
    >
      <header className="drawer-calendar-header">
        <h2>
          {month}
          <span>第 {weekNumber} 周</span>
        </h2>
        <nav aria-label="切换查看周次">
          <button
            className="drawer-icon"
            aria-label="上一周"
            title="上一周"
            onClick={() => setAnchor(addDays(anchor, -7))}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="drawer-icon"
            aria-label="下一周"
            title="下一周"
            onClick={() => setAnchor(addDays(anchor, 7))}
          >
            <ChevronRight size={16} />
          </button>
          <button
            className="drawer-today"
            aria-pressed={days.some(day => dateKey(day) === dateKey(new Date(now)))}
            onClick={() => setAnchor(new Date())}
          >
            今天
          </button>
        </nav>
        <div className="drawer-header-end">
          <button
            className="drawer-icon"
            aria-label="新建日程"
            title="新建日程"
            onClick={() => {
              const hour = new Date().getHours()
              create(
                dateKey(anchor),
                String(hour).padStart(2, '0') + ':00',
                hour === 23 ? '24:00' : String(hour + 1).padStart(2, '0') + ':00'
              )
            }}
          >
            <Plus size={16} />
          </button>
          <button className="drawer-icon" aria-label="收起日历" title="收起日历" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </header>
      {loading && (
        <div className="drawer-loading" role="status">
          正在读取本周安排…
        </div>
      )}
      {subscription.configured && hiddenTitles && (
        <div className="drawer-source-notice" role="status">
          {subscription.connectionType === 'google'
            ? '这些安排的名称未向当前账号开放，请检查该日历的访问权限。'
            : subscription.sourceEventCount && subscription.sourceBusyCount === subscription.sourceEventCount
              ? '来源文件仅提供忙闲信息，未提供课程名称。'
              : '此订阅中的安排名称为“Busy”（忙碌），未提供课程名称。'}
          {subscription.addressKind === 'public' ? ' 当前连接的是公开 iCal 订阅。' : ''}
        </div>
      )}
      {subscription.configured && subscription.error && (
        <div className="drawer-source-notice" role="alert">
          {subscription.error}
        </div>
      )}
      {subscription.importWarnings?.map(warning => (
        <div key={warning} className="drawer-source-notice" role="status">
          {warning}
        </div>
      ))}
      {showSplitHint && tasks.length > 0 && <FirstUseHint kind="split" onDismiss={() => onDismissSplitHint?.()} />}
      <div className={'drawer-calendar-body' + (tasks.length ? ' has-tray' : '') + (trayOpen ? ' tray-open' : '')}>
        {tasks.length > 0 && (
          <TaskTray
            tasks={tasks}
            completed={taskCompletion}
            today={dateKey(new Date(now))}
            open={trayOpen}
            onOpenChange={setTrayOpen}
            onCompletion={onTaskCompletion}
            onSchedule={scheduleTask}
          />
        )}
        <div className="calendar-schedule-pane">
          <WeekCalendar
            days={days}
            entries={[...timed, ...subscribed.filter(entry => !entry.allDay)]}
            allDayEntries={subscribed.filter(entry => entry.allDay)}
            now={new Date(now)}
            highlightId={dropped}
            onCreate={create}
            onEdit={(entry, element) => {
              setSchedulingTask(false)
              if (entry.readOnly) inspect(entry, element)
              else {
                closeInspection()
                setEditing(entry)
              }
            }}
            onChange={save}
            onTaskDrop={dropTask}
          />
        </div>
      </div>
      {dropped && (
        <p className="visually-hidden" role="status">
          已保存为本机日程
        </p>
      )}
      <ResizeGrip target="calendar" edge={left ? 'left' : 'right'} />
      <ResizeGrip target="calendar" edge={above ? 'top' : 'bottom'} />
      <ResizeGrip
        target="calendar"
        edge={above ? (left ? 'top-left' : 'top-right') : left ? 'bottom-left' : 'bottom-right'}
      />
      {inspecting && (
        <section
          ref={popoverRef}
          className={'calendar-inspection' + (popover ? ' is-placed' : '')}
          role="dialog"
          aria-label="日程详情"
          style={popover ? { left: popover.left, top: popover.top } : { visibility: 'hidden' }}
        >
          <button aria-label="关闭日程详情" onClick={closeInspection}>
            <X size={14} />
          </button>
          <span>{inspecting.calendarName || '订阅日程'}</span>
          <h3>{inspecting.title}</h3>
          <p>
            {inspecting.date} · {inspecting.allDay ? '全天' : inspecting.startTime + ' — ' + inspecting.endTime}
          </p>
          {inspecting.sourceTitle && <p>原名称：{inspecting.sourceTitle}</p>}
          {inspecting.location && <p className="calendar-event-location">{inspecting.location}</p>}
          {inspecting.description && <div className="calendar-event-description">{inspecting.description}</div>}
          {Boolean(inspecting.sourceDetails?.length) && (
            <details className="calendar-source-fields">
              <summary>更多来源信息</summary>
              <dl>
                {inspecting.sourceDetails?.map((field, index) => (
                  <div key={index}>
                    <dt>{field.label}</dt>
                    <dd>{field.value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {inspecting.provider === 'google' && inspecting.sourceEventId && inspecting.webUrl && (
            <button
              className="calendar-original-link"
              onClick={() => {
                void window.focusControls?.openGoogleEvent(inspecting.sourceEventId!)
              }}
            >
              在 Google 日历中查看
            </button>
          )}
          <button
            className="calendar-create-parallel"
            onClick={() => {
              const hour = new Date(now).getHours()
              create(
                inspecting.date,
                inspecting.allDay ? String(hour).padStart(2, '0') + ':00' : inspecting.startTime,
                inspecting.allDay
                  ? hour === 23
                    ? '24:00'
                    : String(hour + 1).padStart(2, '0') + ':00'
                  : inspecting.endTime
              )
            }}
          >
            <Plus size={13} />
            {inspecting.allDay ? '为此事项安排时间' : '同一时段新建日程'}
          </button>
          <small>请在原日历中修改此安排。</small>
        </section>
      )}
      {editing && (
        <EventDialog
          key={editing.id}
          entry={editing}
          notice={schedulingTask ? '确认时间后保存为本机日程。原应用的待办不会被修改或标记完成。' : undefined}
          existing={local.some(item => item.id === editing.id)}
          onSave={save}
          onClose={() => setEditing(null)}
          onCreateParallel={() => create(editing.date, editing.startTime, editing.endTime)}
          onDelete={() => {
            if (onSave(local.filter(item => item.id !== editing.id))) setEditing(null)
          }}
        />
      )}
    </section>
  )
}
