import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent
} from 'react'
import { ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, ListTodo, Plus, X } from 'lucide-react'
import { edgeLightLength, extendFocus, focusView, localFocusEvents, type FocusSession } from '../../shared/focus'
import {
  DEFAULT_FOCUS_DIMENSIONS,
  FOCUS_WIDTH,
  isStripClick,
  type FocusPlacement
} from '../../shared/focus-window-layout'
import type { PlannerEntry } from './types'
import { CalendarPanel } from './components/CalendarPanel'
import { ImportConnections } from './components/ImportConnections'
import { SOURCE_NAMES_KEY, sourceNameError } from '../../shared/source-names'
import { HIDDEN_SOURCES_KEY, setSourceVisible } from '../../shared/source-visibility'
import { FocusTasks, taskDeadline } from './components/FocusTasks'
import { dateKey } from './calendar'
import { MoreMenu } from './components/MoreMenu'
import { ResizeGrip } from './components/ResizeGrip'
import { isBlankPress, type PressNode } from '../../shared/card-flip'
import { APPEARANCE_KEY, readAppearance, type Appearance } from './appearance'
import { TASK_COMPLETION_KEY, readTaskCompletion } from './task-completion'
import { FirstUseHint, useFirstUseHints } from './components/FirstUseHint'
import {
  FOCUS_STORAGE_KEYS,
  readCompleted,
  readEntries,
  readHiddenSources,
  readSelectedTask,
  readSession,
  readSourceNames,
  writeStored
} from './storage'
import { useSources } from './useSources'
import './focus.css'
import './focus-theme.css'
import './focus-resize.css'
import './task-completion.css'
import './calendar-source.css'
import './calendar-file.css'
import './usability.css'
import './connections.css'
import './calendar-week.css'

const { entries: ENTRY_KEY, session: SESSION_KEY, completed: DONE_KEY, selectedTask: TASK_KEY } = FOCUS_STORAGE_KEYS
function time(value: number) {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(value)
}

export function FocusBar() {
  const [now, setNow] = useState(Date.now())
  const [entries, setEntries] = useState(readEntries)
  const [session, setSession] = useState(readSession)
  const [completed, setCompleted] = useState(readCompleted)
  const [taskCompletion, setTaskCompletion] = useState(readTaskCompletion)
  const [sourceNames, setSourceNames] = useState(readSourceNames)
  const [hiddenSources, setHiddenSources] = useState(readHiddenSources)
  const [selectedTaskId, setSelectedTaskId] = useState(readSelectedTask)
  const [error, setError] = useState('')
  const {
    feed,
    google,
    ticktick,
    microsoft,
    links,
    setFeed,
    setGoogle,
    setTickTick,
    setMicrosoft,
    setLinks,
    loaded: feedLoaded,
    active: activeFeed,
    requestRange: requestCalendarRange,
    syncSources
  } = useSources(sourceNames, hiddenSources, setError)
  const [syncOpen, setSyncOpen] = useState(false)
  const [connectionTarget, setConnectionTarget] = useState('home')
  const hints = useFirstUseHints()
  const [completionHint, setCompletionHint] = useState(false)
  const [settings, setSettings] = useState(false)
  const [appearance, setAppearance] = useState(readAppearance)
  const [moreOpen, setMoreOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [calendar, setCalendar] = useState(false)
  const [placement, setPlacement] = useState<FocusPlacement>({ above: false, left: false, availableHeight: 800 })
  const dimensions = placement.dimensions ?? DEFAULT_FOCUS_DIMENSIONS
  const shell = useRef<HTMLElement>(null)
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const suppressClick = useRef(false)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)
  const [doneFlash, setDoneFlash] = useState(false)
  const doneTimer = useRef<number | undefined>(undefined)
  const showDetails = expanded
  function resetDetails() {
    window.clearTimeout(closeTimer.current)
    setClosing(false)
    setExpanded(false)
    setSettings(false)
    setMoreOpen(false)
    setCalendar(false)
    setSyncOpen(false)
  }
  function collapse() {
    resetDetails()
    if (placement.menuBar) window.focusControls?.hide()
  }
  // The back face turns away before the card face returns (D1 flip); instant with reduced motion.
  function flipClose() {
    if (placement.menuBar || !expanded || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      collapse()
      return
    }
    setClosing(true)
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(collapse, 170)
  }
  function toggleCard() {
    if (expanded) flipClose()
    else setExpanded(true)
  }
  // DW-010: a click on blank space of the back face flips the card back. Not in
  // connections (a form) or the menu-bar popup, not right after closing the
  // 更多 popover with the same press, and not after a drag or text selection.
  const backPress = useRef<{ x: number; y: number; moreOpen: boolean } | null>(null)
  function backClick(event: ReactMouseEvent<HTMLElement>) {
    const press = backPress.current
    backPress.current = null
    if (settings || placement.menuBar || !press || press.moreOpen || event.button !== 0) return
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return
    const chain: PressNode[] = []
    for (let node = event.target as Element | null; node && node !== event.currentTarget; node = node.parentElement)
      chain.push({
        tagName: node.tagName,
        role: node.getAttribute('role'),
        className: typeof node.className === 'string' ? node.className : node.getAttribute('class') || '',
        editable: (node as HTMLElement).isContentEditable
      })
    if (isBlankPress(chain, !window.getSelection()?.toString())) flipClose()
  }
  function flashDone() {
    setDoneFlash(true)
    window.clearTimeout(doneTimer.current)
    doneTimer.current = window.setTimeout(() => setDoneFlash(false), 1600)
  }
  useEffect(
    () => () => {
      window.clearTimeout(closeTimer.current)
      window.clearTimeout(doneTimer.current)
    },
    []
  )
  function openCalendar() {
    setExpanded(true)
    setCalendar(true)
    setSettings(false)
    setMoreOpen(false)
    setSyncOpen(false)
  }
  function openConnections(id = 'home') {
    setConnectionTarget(id)
    setExpanded(true)
    setSettings(true)
    setCalendar(false)
    setMoreOpen(false)
    setSyncOpen(false)
  }
  useEffect(() => {
    if (expanded) hints.dismiss('pull')
  }, [expanded])
  useEffect(() => {
    if (expanded || hints.seen.move) return
    let x = window.screenX,
      y = window.screenY
    const settledAfter = Date.now() + 750
    const timer = window.setInterval(() => {
      if (Date.now() < settledAfter) {
        x = window.screenX
        y = window.screenY
        return
      }
      if (Math.hypot(window.screenX - x, window.screenY - y) > 8) hints.dismiss('move')
    }, 250)
    return () => window.clearInterval(timer)
  }, [expanded, hints.seen.move])
  const manualDrag = placement.manualDrag ?? Boolean(window.focusControls?.manualStripDrag)
  // A press that stays within 4 px flips the card; a longer one is a window drag run by main.
  function cardDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || (event.target as Element).closest('button,input,select,a')) return
    press.current = { id: event.pointerId, x: event.screenX, y: event.screenY }
    suppressClick.current = false
    if (manualDrag) {
      event.preventDefault()
      window.focusControls?.beginStripDrag?.()
    }
  }
  function cardUp(event: PointerEvent<HTMLElement>) {
    const current = press.current
    if (!current || current.id !== event.pointerId) return
    press.current = null
    suppressClick.current = !isStripClick(event.screenX - current.x, event.screenY - current.y)
  }
  useEffect(() => {
    const offDetails = window.focusControls?.onOpenDetails?.(() => {
      setExpanded(true)
      setSettings(false)
      setMoreOpen(false)
      setCalendar(false)
      setSyncOpen(false)
    })
    const offCollapse = window.focusControls?.onCollapse?.(resetDetails)
    const offPlacement = window.focusControls?.onPlacement(setPlacement)
    const offCalendar = window.focusControls?.onOpenCalendar(openCalendar)
    const offSettings = window.focusControls?.onOpenSettings(() => openConnections())
    return () => {
      offDetails?.()
      offCollapse?.()
      offPlacement?.()
      offCalendar?.()
      offSettings?.()
    }
  }, [])
  useLayoutEffect(() => {
    if (!shell.current) return
    let last = 0
    const resize = () => {
      const height = Math.ceil(shell.current?.getBoundingClientRect().height ?? 44)
      if (height !== last) {
        last = height
        window.focusControls?.resize(height, calendar, expanded)
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(shell.current)
    resize()
    return () => observer.disconnect()
  }, [calendar, expanded])
  const events = useMemo(() => [...localFocusEvents(entries), ...activeFeed.events], [entries, activeFeed.events])
  const view = focusView(events, session, completed, now)
  const lastCurrent = useRef<{ id: string; end: number } | null>(null)
  useEffect(() => {
    const previous = lastCurrent.current
    if (previous && previous.id !== view.current?.id && now >= previous.end - 1000) flashDone()
    lastCurrent.current = view.current ? { id: view.current.id, end: view.end } : null
  }, [view.current?.id, view.end])

  function persist(key: string, value: unknown) {
    if (writeStored(key, value)) {
      setError('')
      return true
    }
    setError('本次操作未保存，请重试。')
    return false
  }
  function changeSession(next: FocusSession | null) {
    if (persist(SESSION_KEY, next)) setSession(next)
  }
  function renameSource(id: string, name: string) {
    if (sourceNameError(name)) return false
    const next = { ...sourceNames, [id]: name.trim() }
    if (!persist(SOURCE_NAMES_KEY, next)) return false
    setSourceNames(next)
    return true
  }
  function changeVisibility(id: string, visible: boolean) {
    const next = setSourceVisible(hiddenSources, id, visible)
    if (next.length === hiddenSources.length && next.every((item, index) => item === hiddenSources[index])) return true
    if (!persist(HIDDEN_SOURCES_KEY, next)) return false
    setHiddenSources(next)
    return true
  }
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    const refreshClock = () => setNow(Date.now())
    const sync = (event: StorageEvent) => {
      if (event.key === ENTRY_KEY || event.key === null) setEntries(readEntries())
      if (event.key === SESSION_KEY || event.key === null) setSession(readSession())
      if (event.key === DONE_KEY || event.key === null) setCompleted(readCompleted())
      if (event.key === TASK_COMPLETION_KEY || event.key === null) setTaskCompletion(readTaskCompletion())
      if (event.key === TASK_KEY || event.key === null) setSelectedTaskId(readSelectedTask())
      if (event.key === APPEARANCE_KEY || event.key === null) setAppearance(readAppearance())
      if (event.key === SOURCE_NAMES_KEY || event.key === null) setSourceNames(readSourceNames())
      if (event.key === HIDDEN_SOURCES_KEY || event.key === null) setHiddenSources(readHiddenSources())
    }
    window.addEventListener('storage', sync)
    window.addEventListener('focus', refreshClock)
    document.addEventListener('visibilitychange', refreshClock)
    return () => {
      clearInterval(timer)
      window.removeEventListener('storage', sync)
      window.removeEventListener('focus', refreshClock)
      document.removeEventListener('visibilitychange', refreshClock)
    }
  }, [])
  useEffect(() => {
    if (!feedLoaded && session && !session.eventId.startsWith('local:')) return
    if (view.current && session?.eventId !== view.current.id) changeSession({ eventId: view.current.id })
    // A subscription can arrive after the renderer loads. Do not discard its saved session before that first response.
    else if (!view.current && session && feedLoaded) changeSession(null)
  }, [view.current?.id, session?.eventId, feedLoaded])

  function complete() {
    if (!view.current) return
    const next = { ...readCompleted(), [view.current.id]: Date.now() }
    if (persist(DONE_KEY, next)) {
      lastCurrent.current = null
      setCompleted(next)
      changeSession(null)
      flashDone()
      flipClose()
    }
  }
  function toggleTaskCompletion(id: string, done: boolean) {
    const next = { ...readTaskCompletion() }
    if (done) next[id] = Date.now()
    else delete next[id]
    if (persist(TASK_COMPLETION_KEY, next)) {
      setTaskCompletion(next)
      if (done && !hints.seen.completion) setCompletionHint(true)
    }
  }
  function toggleSettings() {
    setExpanded(true)
    setCalendar(false)
    setMoreOpen(false)
    setSyncOpen(false)
    setConnectionTarget('home')
    setSettings(current => !current)
  }
  function changeAppearance(next: Appearance) {
    if (persist(APPEARANCE_KEY, next)) setAppearance(next)
  }
  function saveEntries(next: PlannerEntry[]) {
    if (!persist(ENTRY_KEY, next)) return false
    setEntries(next)
    return true
  }
  const today = dateKey(new Date(now))
  const tasks = useMemo(
    () =>
      (activeFeed.tasks || [])
        .filter(task => !taskCompletion[task.id])
        .sort(
          (a, b) =>
            String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')) ||
            (a.dueAt || 0) - (b.dueAt || 0) ||
            a.title.localeCompare(b.title)
        ),
    [activeFeed.tasks, taskCompletion]
  )
  const selectedTask = view.current
    ? null
    : tasks.find(task => task.id === selectedTaskId) ||
      tasks.find(task => task.dueDate === today) ||
      (!view.next
        ? tasks.find(task => !task.dueDate) || tasks.find(task => task.dueDate && task.dueDate > today) || tasks[0]
        : null)
  function selectTask(id: string) {
    if (persist(TASK_KEY, id)) setSelectedTaskId(id)
  }
  const nextDate =
    view.next && new Date(view.next.start).toDateString() !== new Date(now).toDateString()
      ? new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(view.next.start) + ' '
      : ''
  const nextLabel = view.next ? nextDate + time(view.next.start) + ' ' + view.next.title : '暂无后续安排'
  const upcomingConflicts = view.conflicts.filter(event => event.start > now)
  const focusNote = upcomingConflicts.length ? '将与“' + upcomingConflicts[0].title + '”时间重叠' : ''
  const stripTitle = view.current?.title ?? selectedTask?.title ?? view.next?.title ?? '暂时空闲'
  // D1 (owner, 2026-12-06): no countdown anywhere, the Mac menu-bar item included; it shows the title only.
  useEffect(() => {
    window.focusControls?.setMenuBarStatus?.({ title: stripTitle.slice(0, 500), timer: '' })
  }, [stripTitle])
  const problem = error || activeFeed.error
  return (
    <main
      ref={shell}
      data-appearance={appearance}
      style={
        {
          '--focus-details-max': Math.max(120, placement.availableHeight - 64) + 'px',
          '--focus-sidebar-width': Math.max(FOCUS_WIDTH, dimensions.stripWidth) - 12 + 'px'
        } as CSSProperties
      }
      className={
        'focus-shell' +
        (expanded ? ' is-expanded' : '') +
        (closing ? ' is-flipping-back' : '') +
        (settings ? ' is-settings' : '') +
        (calendar ? ' has-calendar' : '') +
        (placement.left ? ' calendar-left' : '') +
        (placement.above ? ' opens-above' : '') +
        (placement.docked ? ' is-docked' : '') +
        (placement.menuBar ? ' is-menu-bar' : '')
      }
      onKeyDown={event => {
        if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
        if (calendar) setCalendar(false)
        else flipClose()
      }}
    >
      <div className="focus-sidebar">
        {!placement.menuBar && !expanded && (
          <div className="focus-strip">
            <section
              className={
                'focus-pill' +
                (problem ? ' has-problem' : '') +
                (manualDrag ? ' manual-drag' : '') +
                (doneFlash ? ' is-done' : '')
              }
              role="button"
              tabIndex={0}
              aria-label="拉开当前安排"
              aria-expanded={false}
              aria-controls="focus-details"
              title="点按翻到背面看详情；按住拖动"
              onPointerDown={cardDown}
              onPointerUp={cardUp}
              onPointerCancel={() => {
                press.current = null
              }}
              onClick={() => {
                if (suppressClick.current) {
                  suppressClick.current = false
                  return
                }
                toggleCard()
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  toggleCard()
                }
              }}
            >
              <span className={'focus-pill-marker' + (view.current ? ' is-active' : '')}>
                <span className="focus-status-badge">
                  {doneFlash ? (
                    <Check size={13} strokeWidth={2.2} />
                  ) : view.current ? (
                    <Clock3 size={12} strokeWidth={1.7} />
                  ) : selectedTask ? (
                    <ListTodo size={12} strokeWidth={1.7} />
                  ) : (
                    <CalendarDays size={12} strokeWidth={1.7} />
                  )}
                </span>
              </span>
              <div className="focus-pill-summary">
                <span className="focus-pill-title" title={stripTitle}>
                  {doneFlash ? '已完成' : stripTitle}
                </span>
              </div>
              {(view.current || doneFlash) && (
                <svg
                  className="focus-edge"
                  role="progressbar"
                  aria-label="时间段已过去的比例"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={doneFlash ? 100 : Math.round(view.progress * 100)}
                >
                  <rect className="focus-edge-track" pathLength={100} />
                  <rect
                    className="focus-edge-light"
                    pathLength={100}
                    strokeDasharray={edgeLightLength(doneFlash ? 1 : view.progress) + ' 100'}
                  />
                </svg>
              )}
            </section>
            <ResizeGrip target="strip" edge="left" />
            <ResizeGrip target="strip" edge="right" />
          </div>
        )}
        {!placement.menuBar &&
          (!hints.seen.move ? (
            <FirstUseHint kind="move" onDismiss={() => hints.dismiss('move')} />
          ) : !expanded && !hints.seen.pull ? (
            <FirstUseHint kind="pull" onDismiss={() => hints.dismiss('pull')} />
          ) : null)}
        {showDetails && (
          <section
            id="focus-details"
            className={
              'focus-details' +
              (settings ? ' is-connections' : '') +
              (moreOpen ? ' has-more-menu' + (syncOpen ? ' has-more-sync' : '') : '')
            }
            aria-label={settings ? '连接与导入' : '当前安排详情'}
            onPointerDown={event => {
              backPress.current = { x: event.clientX, y: event.clientY, moreOpen }
            }}
            onClick={backClick}
          >
            <header className="focus-details-header">
              <span className="focus-panel-label">{settings ? '连接与导入' : view.current ? '现在' : 'Dayweave'}</span>
              {settings && (
                <button className="focus-settings-done" onClick={() => setSettings(false)}>
                  完成
                </button>
              )}
              <div className="focus-header-actions">
                <button
                  title={calendar ? '收起日历' : '展开日历'}
                  aria-label="展开日历"
                  aria-pressed={calendar}
                  onClick={() => {
                    if (calendar) setCalendar(false)
                    else openCalendar()
                  }}
                >
                  <CalendarDays size={14} />
                </button>
                <MoreMenu
                  open={moreOpen}
                  onOpenChange={setMoreOpen}
                  sources={syncSources}
                  now={now}
                  syncOpen={syncOpen}
                  onSyncOpenChange={setSyncOpen}
                  settings={settings}
                  onConnections={toggleSettings}
                  onManage={openConnections}
                  appearance={appearance}
                  onAppearance={changeAppearance}
                />
                <button title="收起面板" aria-label="收起面板" onClick={flipClose}>
                  <X size={14} />
                </button>
              </div>
            </header>
            {completionHint && !hints.seen.completion && (
              <FirstUseHint
                kind="completion"
                onDismiss={() => {
                  hints.dismiss('completion')
                  setCompletionHint(false)
                }}
              />
            )}
            {settings ? (
              <div className="focus-settings">
                <ImportConnections
                  key={connectionTarget}
                  initialView={connectionTarget}
                  google={google}
                  feed={feed}
                  ticktick={ticktick}
                  microsoft={microsoft}
                  links={links}
                  onGoogle={setGoogle}
                  onFeed={setFeed}
                  onTickTick={setTickTick}
                  onMicrosoft={setMicrosoft}
                  onLinks={setLinks}
                  sourceNames={sourceNames}
                  onRename={renameSource}
                  hiddenSources={hiddenSources}
                  onVisibility={changeVisibility}
                  now={now}
                />
              </div>
            ) : (
              <>
                <div className="focus-main">
                  {view.current ? (
                    <div className="focus-session is-current">
                      <div className="focus-session-copy" title="点击空白处翻回卡片">
                        <h2>{view.current.title}</h2>
                        <div className="focus-session-meta">
                          <span>
                            {time(view.current.start)} — {time(view.end)}
                            {session?.extendedUntil ? ' · 已延长' : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : selectedTask ? (
                    <div className="focus-session is-task">
                      <div className="focus-session-copy">
                        <span className="focus-eyebrow">
                          <i />
                          待办事项
                        </span>
                        <h2 title={selectedTask.title}>{selectedTask.title}</h2>
                        <p>{taskDeadline(selectedTask, today)}</p>
                      </div>
                      <label className="focus-selected-task-complete" title="仅在 Dayweave 标记完成，不会更改原应用">
                        <input
                          className="task-completion-checkbox"
                          type="checkbox"
                          checked={false}
                          aria-label={'完成待办：' + selectedTask.title}
                          onChange={event => toggleTaskCompletion(selectedTask.id, event.target.checked)}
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
                          {nextDate}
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
                      selectedId={selectedTask?.id}
                      today={today}
                      onSelect={selectTask}
                      onComplete={id => toggleTaskCompletion(id, true)}
                    />
                  )}
                  {upcomingConflicts.length > 0 && (
                    <div className="focus-conflict" role="status" title={focusNote}>
                      {focusNote}
                    </div>
                  )}
                </div>
                {view.current && (
                  <footer className="focus-actions">
                    <button onClick={complete} title="只在 Dayweave 标记完成">
                      <Check size={13} />
                      完成
                    </button>
                    <button
                      title="延长 15 分钟"
                      onClick={() => view.current && changeSession(extendFocus(view.current, view.end, Date.now()))}
                    >
                      <Plus size={13} />
                      15 分钟
                    </button>
                  </footer>
                )}
              </>
            )}
            {error && (
              <div className="focus-error" role="alert">
                {error}
              </div>
            )}
          </section>
        )}
      </div>
      {calendar && (
        <CalendarPanel
          entries={entries}
          subscription={activeFeed}
          taskCompletion={taskCompletion}
          onTaskCompletion={toggleTaskCompletion}
          now={now}
          height={Math.max(240, Math.min(dimensions.calendarHeight, placement.availableHeight - 12))}
          left={placement.left}
          above={placement.above}
          onSave={saveEntries}
          onRangeChange={requestCalendarRange}
          onClose={() => setCalendar(false)}
          showSplitHint={!hints.seen.split}
          onDismissSplitHint={() => hints.dismiss('split')}
        />
      )}
    </main>
  )
}
