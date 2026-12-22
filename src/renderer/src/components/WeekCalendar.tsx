import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type PointerEvent
} from 'react'
import { Plus } from 'lucide-react'
import {
  calendarEventLayout,
  colorRgb,
  dateKey,
  DAY_MINUTES,
  EVENT_LABEL_HEIGHT,
  HOUR_HEIGHT,
  layoutDay,
  snapMinutes,
  timeLabel,
  toMinutes
} from '../calendar'
import type { TimedEntry } from '../types'
import { TASK_DRAG_TYPE } from '../task-drag'
import { dropSlot } from '../../../shared/calendar-drop'
import '../calendar-event.css'
interface Props {
  days: Date[]
  entries: TimedEntry[]
  now: Date
  allDayEntries?: TimedEntry[]
  readOnly?: boolean
  onCreate: (date: string, start: string, end: string) => void
  // anchor: the clicked event, so read-only details open beside it (DW-007).
  onEdit: (entry: TimedEntry, anchor?: HTMLElement) => void
  onChange: (entry: TimedEntry) => void
  onTaskDrop?: (id: string, date: string, start: string, end: string) => void
  highlightId?: string | null
}
interface Gesture {
  type: 'create' | 'move' | 'resize'
  pointerId: number
  originX: number
  originY: number
  originMinute: number
  day: number
  start: number
  end: number
  moved: boolean
  entry?: TimedEntry
}
interface CreateMenu {
  x: number
  y: number
  date: string
  start: string
  end: string
  parallel: boolean
}
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const SCROLL_KEY = 'dayweave.view-scroll'
export function WeekCalendar({
  days,
  entries,
  allDayEntries = [],
  now,
  readOnly = false,
  onCreate,
  onEdit,
  onChange,
  onTaskDrop,
  highlightId
}: Props) {
  const scroll = useRef<HTMLDivElement>(null)
  const calendar = useRef<HTMLElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const [gesture, setGesture] = useState<Gesture | null>(null)
  const [createMenu, setCreateMenu] = useState<CreateMenu | null>(null)
  const [taskDrop, setTaskDrop] = useState<{ day: number; start: number; end: number } | null>(null)
  const today = dateKey(now)
  const weekKey = days.map(dateKey).join(',')
  useEffect(() => {
    setCreateMenu(null)
  }, [weekKey, readOnly])
  useEffect(() => {
    const clear = () => setTaskDrop(null)
    clear()
    window.addEventListener('dragend', clear)
    window.addEventListener('drop', clear)
    return () => {
      window.removeEventListener('dragend', clear)
      window.removeEventListener('drop', clear)
    }
  }, [weekKey])
  useEffect(() => {
    if (!createMenu) return
    menu.current?.querySelector('button')?.focus()
    function outside(event: globalThis.PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setCreateMenu(null)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setCreateMenu(null)
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape, true)
    }
  }, [createMenu])
  useEffect(() => {
    function restore() {
      let top = HOUR_HEIGHT * 7
      try {
        const saved = localStorage.getItem(SCROLL_KEY)
        if (saved !== null && Number.isFinite(Number(saved))) top = Math.max(0, Number(saved))
      } catch {
        /* Start at 07:00 if storage is unavailable. */
      }
      if (scroll.current) scroll.current.scrollTop = top
    }
    restore()
    function sync(event: StorageEvent) {
      if (event.key === SCROLL_KEY || event.key === null) restore()
    }
    window.addEventListener('storage', sync)
    window.addEventListener('dayweave:prepare-view', restore)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('dayweave:prepare-view', restore)
    }
  }, [])
  function saveScroll() {
    setCreateMenu(null)
    if (readOnly || !scroll.current) return
    try {
      localStorage.setItem(SCROLL_KEY, String(scroll.current.scrollTop))
    } catch {
      /* Scrolling remains usable. */
    }
  }
  function begin(event: PointerEvent, day: number, type: Gesture['type'], entry?: TimedEntry) {
    if (entry?.readOnly) {
      event.stopPropagation()
      return
    }
    if (readOnly || event.button !== 0 || gestureRef.current || !content.current) return
    setCreateMenu(null)
    event.preventDefault()
    event.stopPropagation()
    const rect = content.current.getBoundingClientRect()
    const minute = clamp(Math.floor((((event.clientY - rect.top) / HOUR_HEIGHT) * 60) / 15) * 15, 0, DAY_MINUTES - 15)
    const start = entry ? toMinutes(entry.startTime) : minute
    const end = entry ? toMinutes(entry.endTime) : Math.min(start + 60, DAY_MINUTES)
    const next: Gesture = {
      type,
      pointerId: event.pointerId,
      originX: event.clientX,
      originY: event.clientY,
      originMinute: minute,
      day,
      start,
      end,
      entry,
      moved: false
    }
    gestureRef.current = next
    setGesture(next)
    content.current.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent) {
    const current = gestureRef.current
    if (!current || current.pointerId !== event.pointerId || !content.current) return
    const rect = content.current.getBoundingClientRect()
    const moved = current.moved || Math.hypot(event.clientX - current.originX, event.clientY - current.originY) > 5
    if (!moved) return
    let { start, end, day } = current
    if (current.type === 'create') {
      const minute = clamp(snapMinutes(((event.clientY - rect.top) / HOUR_HEIGHT) * 60), 0, DAY_MINUTES)
      start = Math.min(current.originMinute, minute)
      end = Math.max(start + 15, current.originMinute, minute)
    } else if (current.entry) {
      const delta = snapMinutes(((event.clientY - current.originY) / HOUR_HEIGHT) * 60)
      const originalStart = toMinutes(current.entry.startTime),
        originalEnd = toMinutes(current.entry.endTime)
      if (current.type === 'move') {
        const duration = originalEnd - originalStart
        start = clamp(originalStart + delta, 0, DAY_MINUTES - duration)
        end = start + duration
        const axis = content.current.querySelector('.time-axis')?.getBoundingClientRect().width ?? 64
        day = clamp(
          Math.floor((event.clientX - rect.left - axis) / ((rect.width - axis) / days.length)),
          0,
          days.length - 1
        )
      } else end = clamp(originalEnd + delta, originalStart + 15, DAY_MINUTES)
    }
    const next = { ...current, start, end, day, moved }
    gestureRef.current = next
    setGesture(next)
  }
  function finish(event: PointerEvent) {
    const current = gestureRef.current
    if (!current || current.pointerId !== event.pointerId) return
    gestureRef.current = null
    setGesture(null)
    if (content.current?.hasPointerCapture(event.pointerId)) content.current.releasePointerCapture(event.pointerId)
    if (current.type === 'create')
      onCreate(dateKey(days[current.day]), timeLabel(current.start), timeLabel(current.end))
    else if (current.entry && current.moved)
      onChange({
        ...current.entry,
        date: dateKey(days[current.day]),
        startTime: timeLabel(current.start),
        endTime: timeLabel(current.end)
      })
    else if (current.entry) onEdit(current.entry)
  }
  function cancel() {
    gestureRef.current = null
    setGesture(null)
  }
  function openCreateMenu(event: MouseEvent, day: number, entry?: TimedEntry) {
    if (readOnly || gestureRef.current || !content.current || !calendar.current) return
    event.preventDefault()
    event.stopPropagation()
    const rect = calendar.current.getBoundingClientRect()
    const minute = clamp(
      Math.floor(((event.clientY - content.current.getBoundingClientRect().top) / HOUR_HEIGHT) * 4) * 15,
      0,
      DAY_MINUTES - 15
    )
    setCreateMenu({
      x: clamp(event.clientX - rect.left, 4, Math.max(4, rect.width - 224)),
      y: clamp(event.clientY - rect.top, 4, Math.max(4, rect.height - 54)),
      date: dateKey(days[day]),
      start: entry?.startTime ?? timeLabel(minute),
      end: entry?.endTime ?? timeLabel(Math.min(minute + 60, DAY_MINUTES)),
      parallel: Boolean(entry)
    })
  }
  function taskTarget(event: DragEvent, day: number) {
    if (readOnly || !onTaskDrop || !content.current || !event.dataTransfer.types.includes(TASK_DRAG_TYPE)) return null
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'copy'
    return { day, ...dropSlot(((event.clientY - content.current.getBoundingClientRect().top) / HOUR_HEIGHT) * 60) }
  }
  function dragTask(event: DragEvent, day: number) {
    if (readOnly || !onTaskDrop || !event.dataTransfer.types.includes(TASK_DRAG_TYPE)) return
    const viewport = scroll.current?.getBoundingClientRect()
    if (viewport && scroll.current) {
      if (event.clientY < viewport.top + 30) scroll.current.scrollTop -= 18
      else if (event.clientY > viewport.bottom - 30) scroll.current.scrollTop += 18
    }
    const target = taskTarget(event, day)
    if (target) {
      setCreateMenu(null)
      setTaskDrop(target)
    }
  }
  function dropTask(event: DragEvent, day: number) {
    const target = taskTarget(event, day)
    if (!target) return
    setTaskDrop(null)
    const id = event.dataTransfer.getData(TASK_DRAG_TYPE)
    if (id) onTaskDrop?.(id, dateKey(days[day]), timeLabel(target.start), timeLabel(target.end))
  }
  return (
    <section
      ref={calendar}
      className="week-calendar"
      aria-label="每周时间安排"
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setTaskDrop(null)
      }}
    >
      <div className="week-headings">
        <div className="time-zone">本地时间</div>
        {days.map(day => (
          <div className={'day-heading' + (dateKey(day) === today ? ' today' : '')} key={dateKey(day)}>
            <span>{new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(day)}</span>
            <strong>{day.getDate()}</strong>
          </div>
        ))}
      </div>
      {allDayEntries.length > 0 && (
        <div className="all-day-calendar-row" aria-label="全天安排">
          <span>全天</span>
          {days.map(day => (
            <div key={dateKey(day)} aria-label={dateKey(day) + '的全天安排'}>
              {allDayEntries
                .filter(entry => entry.date === dateKey(day))
                .map(entry => (
                  <button
                    key={entry.id}
                    title={entry.title + (entry.location ? '\n' + entry.location : '')}
                    onClick={event => {
                      if (!readOnly) onEdit(entry, event.currentTarget)
                    }}
                  >
                    {entry.title}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
      <div className="calendar-scroll" ref={scroll} onScroll={saveScroll}>
        <div
          ref={content}
          className="week-content"
          style={{ height: HOUR_HEIGHT * 24, '--hour-height': HOUR_HEIGHT + 'px' } as CSSProperties}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
        >
          <div className="time-axis">
            {Array.from({ length: 24 }, (_, hour) => (
              <div className="hour-label" key={hour} style={{ top: hour * HOUR_HEIGHT }}>
                {String(hour).padStart(2, '0')}:00
              </div>
            ))}
          </div>
          {days.map((day, index) => {
            const key = dateKey(day)
            const events = layoutDay(
              entries.filter(entry => entry.date === key),
              EVENT_LABEL_HEIGHT
            )
            const currentMinute = now.getHours() * 60 + now.getMinutes()
            return (
              <div
                key={key}
                className={'day-column' + (key === today ? ' today' : '')}
                aria-label={key + '的时间安排'}
                onPointerDown={event => begin(event, index, 'create')}
                onContextMenu={event => openCreateMenu(event, index)}
                onDragOver={event => dragTask(event, index)}
                onDrop={event => dropTask(event, index)}
              >
                {events.map(({ entry, lane, laneCount, laneSpan }) => {
                  const presentation = calendarEventLayout(toMinutes(entry.startTime), toMinutes(entry.endTime))
                  return (
                    <button
                      key={entry.id}
                      data-density={presentation.density}
                      aria-label={entry.title + ' ' + entry.startTime + ' – ' + entry.endTime}
                      className={
                        'calendar-event' +
                        (entry.readOnly ? ' is-subscribed' : '') +
                        (entry.id === highlightId ? ' is-new' : '') +
                        (gesture?.entry?.id === entry.id && gesture.moved ? ' being-dragged' : '')
                      }
                      style={
                        {
                          top: presentation.top,
                          height: presentation.height,
                          left: 'calc(' + (lane / laneCount) * 100 + '% + 3px)',
                          width: 'calc(' + (100 * laneSpan) / laneCount + '% - 6px)',
                          '--event-rgb': colorRgb(entry.color),
                          '--duration-height': Math.max(1, presentation.durationHeight) + 'px',
                          '--duration-offset': presentation.durationOffset + 'px'
                        } as CSSProperties
                      }
                      tabIndex={readOnly ? -1 : 0}
                      title={
                        entry.title +
                        (entry.sourceTitle ? '\n原名称：' + entry.sourceTitle : '') +
                        '\n' +
                        entry.startTime +
                        ' – ' +
                        entry.endTime +
                        (entry.location ? '\n' + entry.location : '') +
                        (entry.readOnly ? '\n来自订阅日历 · 只读' : '') +
                        (readOnly ? '' : '\n右键可在同一时段新建日程')
                      }
                      onContextMenu={event => openCreateMenu(event, index, entry)}
                      onPointerDown={event => begin(event, index, 'move', entry)}
                      onClick={event => {
                        if (!readOnly && (entry.readOnly || event.detail === 0)) onEdit(entry, event.currentTarget)
                      }}
                    >
                      <strong>{entry.title}</strong>
                      {presentation.showTime && (
                        <span>
                          {entry.startTime} – {entry.endTime}
                        </span>
                      )}
                      {presentation.showLocation && entry.location && (
                        <span title={entry.location}>{entry.location}</span>
                      )}
                      {!readOnly && !entry.readOnly && (
                        <span
                          className="event-resize"
                          title="拖动调整结束时间"
                          onPointerDown={event => begin(event, index, 'resize', entry)}
                        />
                      )}
                    </button>
                  )
                })}
                {key === today && (
                  <div className="now-line" style={{ top: (currentMinute / 60) * HOUR_HEIGHT }}>
                    <span />
                  </div>
                )}
                {gesture?.day === index && (
                  <div
                    className="selection-block"
                    data-density={calendarEventLayout(gesture.start, gesture.end).density}
                    style={{
                      top: calendarEventLayout(gesture.start, gesture.end).top,
                      height: calendarEventLayout(gesture.start, gesture.end).height
                    }}
                  >
                    <strong>{gesture.entry?.title ?? '新日程'}</strong>
                    {calendarEventLayout(gesture.start, gesture.end).showTime && (
                      <span>
                        {timeLabel(gesture.start)} – {timeLabel(gesture.end)}
                      </span>
                    )}
                  </div>
                )}
                {taskDrop?.day === index && (
                  <div
                    className="selection-block task-drop-preview"
                    style={{
                      top: (taskDrop.start / 60) * HOUR_HEIGHT,
                      height: ((taskDrop.end - taskDrop.start) / 60) * HOUR_HEIGHT
                    }}
                  >
                    <strong>松开即保存</strong>
                    <span>
                      {timeLabel(taskDrop.start)} — {timeLabel(taskDrop.end)}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      {createMenu && (
        <div
          ref={menu}
          className="calendar-create-menu"
          role="menu"
          aria-label="添加日程"
          style={{ left: createMenu.x, top: createMenu.y }}
        >
          <button
            role="menuitem"
            onClick={() => {
              setCreateMenu(null)
              onCreate(createMenu.date, createMenu.start, createMenu.end)
            }}
          >
            <Plus size={14} />
            <span>
              {createMenu.parallel ? '同一时段新建日程' : '在此时间新建日程'}
              <small>
                {createMenu.start} — {createMenu.end}
              </small>
            </span>
          </button>
        </div>
      )}
    </section>
  )
}
