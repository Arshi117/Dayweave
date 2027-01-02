import { useEffect, useReducer, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { connectionRows } from '../../shared/connection-rows'
import { clockOf, dayKey, daysBetween, dayStart, minuteOf, shiftDay } from '../../shared/days'
import type { ImportedTask } from '../../shared/imports'
import { isTuned, saturation } from '../../shared/glass'
import { say, setLanguage } from '../../shared/language'
import { iconState, iconTip, moreTime, nowText, planAt, settled, type NowText } from '../../shared/now'
import {
  atSlot,
  CARRIED,
  carriedOver,
  draftError,
  ownAllDay,
  ownIdOf,
  notMoved,
  overDays,
  readTyped,
  wasOnce,
  withAllDay,
  withDays,
  withDraft,
  withoutEvent,
  withTimed
} from '../../shared/own-events'
import { CLOSED, mayDelete, nextScreen, type EventDraft, type HourPage } from '../../shared/screen'
import { viewOf, type Surroundings, type UpdatePress, type Updates } from '../../shared/view'
import {
  daysMoved,
  DRAFT,
  drawnFrom,
  importedAllDay,
  movedTo,
  nextHour,
  openingPage,
  PAGE_MINUTES,
  pageToShow,
  resizedTo,
  taskSlot,
  weekItems,
  type AllDayItem,
  type Slot,
  type WeekItem
} from '../../shared/week'
import { usePlanner } from './usePlanner'
import { useSources } from './useSources'
import { followPointer, inside, type DragPoint } from './ui/drag'
import { Drop, MAX_SOURCES, type Dropped } from './ui/Drop'
import { G, Mark } from './ui/glyphs'
import { Panel, type Finished } from './ui/Panel'
import { GeneralPage, LookPage, Settings } from './ui/Settings'
import { SourcesSheet } from './ui/Sources'
import { TaskbarText } from './ui/TaskbarText'
import { Week, type Ghost } from './ui/Week'
import { calm, useLeaving, useNow, useSize, useTextWindow, useTips } from './ui/windows'

/** Stored since the first start; the name is from when that start showed a hint. */
const STARTED = 'icon'
const LIT_MS = 1600
/** As long as `.closing` in app.css: the ring closes, then the item goes to 已完成. */
const CLOSE_MS = 240
const NOWHERE: Surroundings = {
  panelMax: 700,
  sheetMax: { width: 1010, height: 700 },
  sheetSide: 'left',
  glass: false,
  transparency: true,
  taskbarDark: false,
  platform: 'other'
}
const today = () => dayKey(Date.now())
const weekStart = () => ({ today: today(), page: openingPage(minuteOf(Date.now())) })

/** `(prefers-color-scheme: dark)`: Rust sets it for the whole app. */
function useDark() {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)'),
      look = () => setDark(query.matches)
    query.addEventListener('change', look)
    return () => query.removeEventListener('change', look)
  }, [])
  return dark
}
function useSurroundings() {
  const [around, setAround] = useState<Surroundings | null>(null)
  useEffect(() => {
    const api = window.focusControls!
    const off = api.onSurroundings(setAround)
    void api.getSurroundings().then(value => setAround(old => old ?? value))
    return off
  }, [])
  return around
}

/** Measures what is inside, for a window that is as large as its content. */
function Sized({ onSize, children }: { onSize: (width: number, height: number) => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useSize(ref, onSize)
  return (
    <div className="sized" ref={ref}>
      {children}
    </div>
  )
}

/** How it stands with new versions; Rust keeps it, also while 设置 is closed. */
function useUpdates() {
  const api = window.focusControls!
  const [updates, setUpdates] = useState<Updates | null>(null)
  useEffect(() => {
    const off = api.onUpdates(setUpdates)
    void api.updates().then(
      value => setUpdates(old => old ?? value),
      () => {}
    )
    return off
  }, [api])
  // What comes of it is told: the answer to a press can be older than that.
  const press = (what: UpdatePress) => void api.updates(what).catch(() => {})
  return [updates, press] as const
}

export function App() {
  const api = window.focusControls!
  const planner = usePlanner()
  const { language } = planner
  // Everything below is drawn in it.
  setLanguage(language)
  const [trouble, setTrouble] = useState('')
  const sources = useSources(planner.names, planner.hidden, language, setTrouble)
  const around = useSurroundings(),
    { glass, transparency, platform, taskbarDark, sheetSide, ...most } = around ?? NOWHERE
  const [updates, pressUpdate] = useUpdates()
  const now = useNow(),
    dark = useDark()
  const [screen, act] = useReducer(nextScreen, CLOSED)
  const [panelHeight, setPanelHeight] = useState(0)
  const [sheetSize, setSheetSize] = useState({ kind: '', width: 0, height: 0 })
  const [failed, setFailed] = useState('')
  /** Stored as done already; only the drawing waits until the ring is closed. */
  const [closing, setClosing] = useState<readonly string[]>([])
  const [lit, setLit] = useState('')
  const [drag, setDrag] = useState<{
    ghost: Ghost | null
    faint: string
    pulled: string
    held?: { title: string; at: DragPoint; colour?: 'own' | 'school' }
    /** The days an own event would take. `title`: it had a time before. */
    days?: { id: string; title?: string; first: string; last: string }
    /** The form that goes along, as it was. */
    before?: EventDraft
  }>()
  const [unsaved, setUnsaved] = useState<{ slot: Slot; monday: string; title: string; from?: string } | null>(null)
  const [dropped, setDropped] = useState<Dropped | null>(null)
  /** A timetable is being filled in. */
  const [filling, setFilling] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const [panelRoot, setPanelRoot] = useState<HTMLElement | null>(null)
  const textWindow = useTextWindow()
  useEffect(() => setPanelRoot(root.current), [])
  useTips(panelRoot)

  const { active } = sources
  const events = [...planner.events, ...active.events],
    tasks = active.tasks ?? []
  const imported = importedAllDay(active.events)
  const completedEvents = settled(planner.completedEvents, closing),
    completedTasks = settled(planner.completedTasks, closing)
  const plan = planAt({ ...planner, completedEvents, completedTasks, events, tasks, now })
  const rows = connectionRows({ ...sources, links: sources.links.sources }, planner.names)
  const problem = rows.some(row => row.error || row.reconnect),
    busy = !sources.loaded || rows.some(row => row.refreshing && !row.lastSynced)
  const nothingMade = !planner.events.length && !planner.own.allDay.length
  const empty = busy ? 'reading' : !rows.length && nothingMade ? 'first' : 'nothing'
  const sheet = screen.kind === 'open' ? screen.sheet : null,
    week = sheet?.kind === 'week' ? sheet : null,
    popup = week?.popup ?? null
  const live = useRef({ week, popup, drag, screen, planner })
  live.current = { week, popup, drag, screen, planner }

  const finished: Finished[] = [
    ...events
      .filter(event => completedEvents[event.id])
      .map(event => ({
        kind: 'event' as const,
        id: event.id,
        title: event.title,
        colour: event.source === 'local' ? ('own' as const) : ('school' as const),
        at: completedEvents[event.id]
      })),
    ...tasks
      .filter(task => completedTasks[task.id])
      .map(task => ({
        kind: 'task' as const,
        id: task.id,
        title: task.title,
        colour: 'todo' as const,
        at: completedTasks[task.id]
      }))
  ].sort((a, b) => b.at - a.at)
  const unfolded = screen.kind === 'open' && screen.finished
  useEffect(() => {
    if (unfolded && !finished.length) act({ type: 'finished', open: false })
  }, [unfolded, finished.length])

  // ---- the windows ----
  // A sheet that was not measured yet is 0 by 0; src/tauri/shell.ts waits for its size.
  const measured = sheetSize.kind === sheet?.kind ? sheetSize : { width: 0, height: 0 }
  const view = JSON.stringify(viewOf(screen, panelHeight, { width: measured.width, height: measured.height }))
  useEffect(() => {
    if (panelHeight) api.setView(JSON.parse(view))
  }, [api, view, panelHeight])
  const said: NowText | null =
    nowText(plan, now) ?? (empty === 'first' ? { lines: [{ title: say`连接日历`, time: '' }], more: 0 } : null)
  const line = said && [said.lines[0].title, said.lines[0].time].filter(Boolean).join('  '),
    others = said ? said.lines.length - 1 + said.more : 0
  const status = JSON.stringify({
    ...iconState(plan, problem),
    tip: iconTip(plan, problem),
    line: planner.words && line ? line + (others ? say`，还有 ${others} 项` : '') : '',
    text: planner.words && said !== null
  })
  useEffect(() => {
    api.setStatus(JSON.parse(status))
  }, [api, status])
  useEffect(() => {
    for (const element of [panelRoot, textWindow]) {
      const page = element?.ownerDocument.documentElement
      page?.classList.toggle('solid', !glass)
      page?.classList.toggle('clear', !api.preview)
    }
  }, [api, glass, panelRoot, textWindow])

  useEffect(() => {
    for (const element of [panelRoot, textWindow])
      element?.ownerDocument.documentElement.setAttribute('lang', language === 'en' ? 'en' : 'zh-CN')
    api.setLanguage(language)
  }, [api, language, panelRoot, textWindow])

  const { clear, tone } = planner.glass,
    tuned = isTuned(planner.glass)
  useEffect(() => {
    const page = panelRoot?.ownerDocument.documentElement
    page?.classList.toggle('tuned', tuned)
    page?.style.setProperty('--clear', String(clear / 100))
    page?.style.setProperty('--tone', String(tone / 100))
  }, [panelRoot, clear, tone, tuned])
  useEffect(() => api.setGlass(saturation(tone)), [api, tone])

  /** Whether the last way in was a key: then the focus shows where Tab goes on from. */
  const byKey = useRef(false)
  useEffect(
    () =>
      api.onPress(press => {
        byKey.current = press === 'toggle' || press === 'toggle-week'
        if (press === 'icon' || press === 'toggle') act({ type: 'press', opener: 'icon' })
        else if (press === 'toggle-week') act({ type: 'toggle-week', start: weekStart() })
        else act({ type: press })
      }),
    [api]
  )
  // The first start: the panel comes by itself, and the icon goes to the taskbar.
  const { sawHint } = planner,
    known = Boolean(planner.hints[STARTED]),
    first = useRef(true)
  useEffect(() => {
    if (!around || !first.current) return
    first.current = false
    if (known) return
    act({ type: 'open' })
    api.showIcon()
    sawHint(STARTED)
  }, [api, around, known, sawHint])

  const { requestRange } = sources,
    monday = week?.monday
  useEffect(() => {
    if (monday) requestRange({ from: dayStart(monday)!.getTime(), to: dayStart(shiftDay(monday, 7))!.getTime() })
  }, [monday, requestRange])
  useEffect(() => {
    if (!lit) return
    const timer = setTimeout(() => setLit(''), LIT_MS)
    return () => clearTimeout(timer)
  }, [lit])

  // ---- focus and keys ----
  const back = useRef<HTMLElement | null>(null)
  const popupKey =
    popup &&
    (popup.kind === 'form'
      ? 'form' + popup.draft.id
      : popup.kind === 'all-day'
        ? 'all-day' + popup.day
        : JSON.stringify(popup))
  const sheetKind = sheet?.kind,
    open = screen.kind === 'open'
  useEffect(() => {
    if (!popupKey) return
    const before = document.activeElement
    back.current = before instanceof HTMLElement ? before : null
    return () => {
      // The popup had the focus: it goes back to what opened it, or to the week.
      queueMicrotask(() => {
        if (document.activeElement && document.activeElement !== document.body) return
        const target = back.current?.isConnected && back.current !== document.body ? back.current : null
        ;(target ?? document.querySelector<HTMLElement>('.week'))?.focus({ preventScroll: true })
      })
    }
  }, [popupKey])
  // Opened: the first button by key, the panel itself by mouse. What was beside it closed: the button it came from.
  const stood = useRef({ open: false, sheetKind })
  useEffect(() => {
    const before = stood.current
    stood.current = { open, sheetKind }
    const panel = panelRoot?.querySelector<HTMLElement>('.panel')
    if (!panel || !open) return
    const opener = before.sheetKind && { week: 1, settings: 2 }[before.sheetKind]
    const target = !before.open
      ? byKey.current
        ? panel.querySelector('button')
        : panel
      : sheetKind || (panel !== document.activeElement && panel.contains(document.activeElement))
        ? null
        : opener
          ? panel.querySelector<HTMLElement>(`.foot .ctl:nth-child(${opener})`)
          : panel
    target?.focus({ preventScroll: true })
  }, [open, sheetKind, panelRoot])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { week, popup, screen } = live.current,
        typing = (event.target as Element).matches?.('input')
      if (event.isComposing || screen.kind === 'closed') return
      if (event.key === 'Escape') act({ type: 'escape' })
      else if ((event.key === 'PageUp' || event.key === 'PageDown') && week && popup?.kind !== 'form') {
        const pages: HourPage[] = [0, 480, 600],
          page = pages[pages.indexOf(week.page) + (event.key === 'PageUp' ? -1 : 1)]
        if (page !== undefined) act({ type: 'turn-page', page })
      } else if ((platform === 'darwin' ? event.metaKey : event.ctrlKey) && !typing && /^Arrow/.test(event.key)) {
        const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key]
        if (step) api.nudgePanel(step[0], step[1])
      } else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [api, platform])
  // A press on another program or the desktop closes what is open over the week.
  useEffect(() => {
    const left = () =>
      setTimeout(() => {
        if (!document.hasFocus() && !live.current.drag) act({ type: 'close-popup' })
      }, 60)
    window.addEventListener('blur', left)
    return () => window.removeEventListener('blur', left)
  }, [])

  // ---- own events ----
  const { own, saveOwn } = planner
  const forms = useRef(0)
  const form = (draft: Partial<EventDraft> & Pick<EventDraft, 'at' | 'first'>) => {
    const whole: EventDraft = {
      id: null,
      allDay: false,
      last: draft.first,
      start: '09:00',
      end: '10:00',
      title: '',
      place: '',
      error: '',
      askedAt: 0,
      typed: null,
      month: null,
      placed: false,
      was: null,
      opened: ++forms.current,
      ...draft
    }
    const [start, end] = [whole.start, whole.end].map(text => Number(text.slice(0, 2)) * 60 + Number(text.slice(3)))
    const page = live.current.week?.page ?? weekStart().page
    act({ type: 'form', draft: whole, page: whole.allDay ? null : pageToShow(page, start, end), start: weekStart() })
  }
  const newAt = (day: string, slot: { start: number; end: number }, title = '') =>
    form({
      first: day,
      start: clockOf(slot.start),
      end: clockOf(slot.end),
      title,
      at: { day, minute: slot.start }
    })
  /** In the week on show: today when it is there, else its Monday. */
  const dayShown = () => {
    const shown = live.current.week?.monday
    return !shown || (shown <= today() && today() <= shiftDay(shown, 6)) ? today() : shown
  }
  const newNow = (title = '') => newAt(dayShown(), nextHour(minuteOf(Date.now())), title)
  function edit(item: WeekItem | AllDayItem, at?: { day: string; minute: number }) {
    if ('first' in item)
      form({
        id: item.id,
        allDay: true,
        title: item.title,
        first: item.first,
        last: item.last,
        was: { first: item.first, last: item.last },
        at: at ?? { day: item.first, minute: 480 }
      })
    else {
      const day = shiftDay(week!.monday, item.day)
      form({
        id: item.id,
        title: item.title,
        first: day,
        start: clockOf(item.start),
        end: clockOf(item.end),
        was: { first: day, last: day },
        at: { day, minute: item.start }
      })
    }
  }
  function save() {
    if (popup?.kind !== 'form' || !week) return
    const draft = { ...popup.draft, ...readTyped(popup.draft, today()) },
      error = draftError(draft)
    if (error) return act({ type: 'type', change: { ...draft, error, askedAt: 0 } })
    const id = draft.id ?? crypto.randomUUID()
    const next = withDraft(own, draft, id)
    if (!saveOwn(next)) return act({ type: 'type', change: { error: '没存上，请再试一次' } })
    const made = next.timed.find(entry => (entry as { id?: string }).id === id) as { startTime: string } | undefined
    const start = made ? Number(made.startTime.slice(0, 2)) * 60 + Number(made.startTime.slice(3)) : 0
    act({ type: 'saved', day: draft.first, page: made ? pageToShow(week.page, start, start + 60) : null })
    setLit(id)
  }
  function remove() {
    if (popup?.kind !== 'form' || popup.draft.id === null) return
    if (!mayDelete(popup.draft.askedAt, performance.now())) return
    if (saveOwn(withoutEvent(own, popup.draft.id))) act({ type: 'close-popup' })
    else act({ type: 'type', change: { error: '没存上，请再试一次', askedAt: 0 } })
  }
  function put(slot: Slot, monday: string, change: { id: string; title?: string; from?: string }) {
    const saved = saveOwn(
      withTimed(own, {
        ...change,
        date: shiftDay(monday, slot.day),
        startTime: clockOf(slot.start),
        endTime: clockOf(slot.end)
      })
    )
    if (saved) setLit(change.id)
    return saved
  }
  /** An own event out of a to-do, or out of the all-day event `from` of a calendar. */
  function putNew(slot: Slot, monday: string, made: { title: string; from?: string }) {
    setUnsaved(put(slot, monday, { id: crypto.randomUUID(), ...made }) ? null : { slot, monday, ...made })
  }
  /** Own events that go back to the days they came from are again those of their calendar. */
  function backTo(id: string, title: string, days: { first: string; last: string }): boolean | undefined {
    const original = wasOnce(own, id, title, days, imported)
    if (!original) return undefined
    const saved = saveOwn(withoutEvent(own, id))
    if (saved) setLit(original.id)
    return saved
  }

  // ---- dragging ----
  /** The day column under the pointer and the minute at that height. */
  function under(at: DragPoint): { day: number; minute: number } | null {
    const shown = live.current.week
    if (!panelRoot || !shown) return null
    const { x, y } = inside(at, panelRoot.ownerDocument.defaultView!)
    for (const column of panelRoot.querySelectorAll<HTMLElement>('.day')) {
      const box = column.getBoundingClientRect()
      if (x >= box.left - 3 && x < box.right + 3 && y > box.top - 10 && y < box.bottom + 10)
        return { day: Number(column.dataset.day), minute: shown.page + ((y - box.top) / box.height) * PAGE_MINUTES }
    }
    return null
  }
  function dragTo(
    event: PointerEvent<HTMLElement>,
    colour: Ghost['colour'],
    slotAt: (at: { day: number; minute: number }) => Slot,
    drop: (slot: Slot, monday: string) => void,
    /** `pulls`: whether this place only changes the end of `item`, or moves it. */
    more: {
      title?: string
      held?: 'own' | 'school'
      item?: string
      pulls?: (slot: Slot) => boolean
      tap?: () => void
      form?: EventDraft
      /** It may become an all-day event, of this name. */
      whole?: { title: string; drop: (day: string) => void }
    } = {}
  ) {
    let slot: Slot | null = null,
      above: string | null = null
    const { title, held, item = '', pulls, tap, form: before, whole } = more
    /** The form as it was, unless something closed it meanwhile. */
    const undo = () => {
      if (before && live.current.popup?.kind === 'form') act({ type: 'type', change: before })
    }
    followPointer(event, {
      start: () => {
        if (!before) act({ type: 'close-popup' })
      },
      move: at => {
        const shown = live.current.week,
          day = whole ? dayAbove(at) : null,
          place = day === null ? under(at) : null
        above = day === null || !shown ? null : shiftDay(shown.monday, day)
        slot = place && slotAt(place)
        const pulled = slot !== null && Boolean(pulls?.(slot)),
          days = above === null ? undefined : { first: above, last: above }
        // What was typed as the name stays.
        if (before && days) act({ type: 'type', change: overDays(before, days, days.first) })
        else if (before && slot && shown)
          act({ type: 'type', change: atSlot(before, shiftDay(shown.monday, slot.day), slot) })
        setDrag({
          ghost: slot && { slot, colour, pulled },
          faint: pulled ? '' : item,
          pulled: pulled ? item : '',
          held: title === undefined ? undefined : { title, at, colour: held },
          before,
          days: days && whole && { id: CARRIED, title: whole.title, ...days }
        })
      },
      end: () => {
        const shown = live.current.week
        setDrag(undefined)
        if (above !== null) whole?.drop(above)
        else if (slot && shown) drop(slot, shown.monday)
        else undo()
      },
      cancel: () => {
        setDrag(undefined)
        undo()
      },
      tap
    })
  }
  const dragTask = (event: PointerEvent<HTMLElement>, task: ImportedTask) => {
    // Without the week there is nowhere to drop it.
    if (week)
      dragTo(
        event,
        'todo',
        ({ day, minute }) => taskSlot(day, minute),
        (slot, monday) => putNew(slot, monday, { title: task.title }),
        { title: task.title }
      )
  }
  /** Back to typing, at the end of the name. */
  const toName = () => {
    const name = panelRoot?.querySelector<HTMLInputElement>('.pop input')
    name?.focus({ preventScroll: true })
    name?.setSelectionRange(name.value.length, name.value.length)
  }
  function dragItem(event: PointerEvent<HTMLElement>, item: WeekItem, edge: boolean) {
    const column = event.currentTarget.closest('.day')!.getBoundingClientRect(),
      at = week!.page + ((event.clientY - column.top) / column.height) * PAGE_MINUTES,
      short = Boolean(event.currentTarget.closest('.ev.short'))
    // The item of the open form takes the form along.
    const open = popup?.kind === 'form' && (item.key === DRAFT || item.id === popup.draft.id) ? popup.draft : undefined
    const drop = (slot: Slot, monday: string) => {
      const day = shiftDay(monday, slot.day)
      if (slot.day === item.day && slot.start === item.start && slot.end === item.end && item.key !== DRAFT) return
      // A new one is saved with the tick.
      if (open && !stored) return
      if (put(slot, monday, { id: open?.id ?? item.id })) {
        if (open) act({ type: 'type', change: { was: { first: day, last: day } } })
      } else if (open) act({ type: 'type', change: { ...open, error: '没存上，请再试一次' } })
      else setTrouble('没存上，请再试一次')
    }
    const stored = own.timed.find(entry => (entry as { id?: string }).id === (open?.id ?? item.id))
    const toWhole = (day: string) => {
      const id = open?.id ?? item.id,
        days = { first: day, last: day }
      // A new one is saved with the tick.
      if (stored) {
        const { title = '' } = stored as { title?: string },
          back = open ? undefined : backTo(id, title, days)
        if (back) return
        const saved = back ?? saveOwn(withAllDay(own, { id, title: title.trim() || say`新日程`, ...days }))
        if (open) act({ type: 'type', change: saved ? { was: days } : { ...open, error: '没存上，请再试一次' } })
        else if (saved) setLit(id)
        else setTrouble('没存上，请再试一次')
      }
      if (open) toName()
    }
    dragTo(
      event,
      'own',
      // Held at the lower edge: within its day the end changes, over another day all of it moves.
      ({ day, minute }) =>
        edge && day === item.day
          ? resizedTo(item, minute)
          : movedTo(item.end - item.start, day, minute - (at - item.start)),
      (slot, monday) => {
        drop(slot, monday)
        if (open) toName()
      },
      // A very short one shows no edge to pull: S-03.36.
      {
        item: item.key,
        pulls: slot => edge && slot.day === item.day && !short,
        form: open,
        whole: edge ? undefined : { title: open?.title || item.title, drop: toWhole }
      }
    )
  }
  /** The day whose head or all-day row is under the pointer. */
  function dayAbove(at: DragPoint): number | null {
    if (!panelRoot) return null
    const { x, y } = inside(at, panelRoot.ownerDocument.defaultView!)
    for (const column of panelRoot.querySelectorAll<HTMLElement>('.day')) {
      const box = column.getBoundingClientRect(),
        top = column.parentElement!.getBoundingClientRect().top
      if (x >= box.left - 3 && x < box.right + 3 && y >= top && y <= box.top - 10) return Number(column.dataset.day)
    }
    return null
  }
  /**
   * An all-day event, held at `from`. Over the hours it gets a time; one of a calendar becomes an own one there.
   * Over the days an own one goes to another day.
   */
  function dragAllDay(event: PointerEvent<HTMLElement>, item: AllDayItem, from: string) {
    if (!item.own)
      return dragTo(
        event,
        'own',
        ({ day, minute }) => taskSlot(day, minute),
        (slot, monday) => putNew(slot, monday, { title: item.title, from: item.id }),
        { title: item.title, held: 'school', item: item.id }
      )
    const { monday } = week!,
      // The item of the open form takes the form along.
      form = popup?.kind === 'form' && (item.id === DRAFT || item.id === popup.draft.id) ? popup.draft : undefined,
      id = form?.id ?? item.id,
      stored = own.allDay.find(entry => entry.id === id),
      title = form?.title || item.title || say`新日程`
    let days: { first: string; last: string } | null = null,
      slot: Slot | null = null
    const undo = () => {
      if (form && live.current.popup?.kind === 'form') act({ type: 'type', change: form })
    }
    followPointer(event, {
      start: () => {
        if (!form) act({ type: 'close-popup' })
      },
      move: at => {
        const day = dayAbove(at),
          place = day === null ? under(at) : null
        days = day === null ? null : daysMoved(item, daysBetween(from, shiftDay(monday, day)))
        slot = place && taskSlot(place.day, place.minute)
        if (form && day !== null && days) act({ type: 'type', change: overDays(form, days, shiftDay(monday, day)) })
        else if (form && slot) act({ type: 'type', change: atSlot(form, shiftDay(monday, slot.day), slot) })
        else undo()
        setDrag({
          ghost: slot && { slot, colour: 'own' },
          faint: days ? '' : item.id,
          pulled: '',
          held: { title, at, colour: 'own' },
          days: days && !form ? { id, ...days } : undefined
        })
      },
      end: () => {
        setDrag(undefined)
        if (form) {
          // A new one is saved with the tick.
          const day = slot && shiftDay(monday, slot.day),
            was = days ?? (day === null ? null : { first: day, last: day })
          if (!was) undo()
          else if (stored) {
            const saved = days ? saveOwn(withDays(own, id, days)) : put(slot!, monday, { id, title: stored.title })
            act({ type: 'type', change: saved ? { was } : { ...form, error: '没存上，请再试一次' } })
          }
          return toName()
        }
        if (days && days.first === item.first) return
        const back = days ? backTo(id, title, days) : undefined
        if (back) return
        const saved = back ?? (days ? saveOwn(withDays(own, id, days)) : !slot || put(slot, monday, { id, title }))
        if (!saved) setTrouble('没存上，请再试一次')
        else if (days) setLit(id)
      },
      cancel: () => {
        setDrag(undefined)
        undo()
      }
    })
  }
  function draw(event: PointerEvent<HTMLElement>, day: number) {
    const column = event.currentTarget.getBoundingClientRect(),
      from = week!.page + ((event.clientY - column.top) / column.height) * PAGE_MINUTES
    dragTo(
      event,
      'own',
      ({ minute }) => drawnFrom(day, from, minute),
      (slot, monday) => newAt(shiftDay(monday, slot.day), slot),
      {
        tap: () => {
          if (live.current.popup) return act({ type: 'close-popup' })
          const start = Math.max(0, Math.min(1380, Math.floor(from / 60) * 60))
          newAt(shiftDay(week!.monday, day), { start, end: start + 60 })
        }
      }
    )
  }
  const movePanel = (event: PointerEvent<HTMLElement>) => {
    let moving = false
    followPointer(event, {
      move: () => {
        api.dragPanel(moving ? 'move' : 'start')
        moving = true
      },
      end: () => api.dragPanel('end'),
      cancel: () => api.dragPanel('end')
    })
  }

  const done = (item: Pick<Finished, 'kind' | 'id'>, on: boolean) => {
    if (closing.includes(item.id)) return
    const saved = item.kind === 'task' ? planner.completeTask(item.id, on) : planner.completeEvent(item.id, on)
    setFailed(saved ? '' : item.id)
    if (!saved) return
    const moved = () => {
      setClosing(ids => ids.filter(id => id !== item.id))
      if (item.id === live.current.planner.picked) live.current.planner.pick(null)
    }
    if (!on || calm()) return moved()
    setClosing(ids => [...ids, item.id])
    setTimeout(moved, CLOSE_MS)
  }
  const sized = (width: number, height: number) => setSheetSize({ kind: sheet?.kind ?? '', width, height })
  const chip = (view: Window) => {
    if (!drag?.held) return null
    const { x, y } = inside(drag.held.at, view)
    return (
      // Left of the pointer where the window ends on its right.
      <div
        className="held"
        style={{ top: y + 10, ...(x > view.innerWidth - 170 ? { right: view.innerWidth - x + 4 } : { left: x + 12 }) }}
      >
        <Mark colour={drag.held.colour ?? 'todo'}>{drag.held.colour ? G.cal : G.todo}</Mark>
        <b>{drag.held.title}</b>
      </div>
    )
  }

  function setWords(on: boolean) {
    const saved = planner.setWords(on)
    if (saved && !on) act({ type: 'words-off' })
    return saved
  }

  const sheetContent = week ? (
    <Week
      sheet={week}
      items={weekItems(events, week.monday, ownIdOf)}
      allDay={[...ownAllDay(carriedOver(own.allDay, drag?.days)), ...notMoved(imported, own)]}
      now={now}
      ghost={drag?.ghost ?? null}
      faint={drag?.faint ?? ''}
      pulled={drag?.pulled ?? ''}
      carried={drag?.days?.id ?? ''}
      before={drag?.before ?? null}
      lit={lit}
      unsaved={unsaved}
      side={sheetSide}
      onRetry={() => unsaved && putNew(unsaved.slot, unsaved.monday, { title: unsaved.title, from: unsaved.from })}
      onTurnWeek={weeks => act({ type: 'turn-week', weeks })}
      onToday={() => act({ type: 'go-today', start: weekStart() })}
      onPage={page => act({ type: 'turn-page', page })}
      onPopup={next => act({ type: 'popup', popup: next })}
      onClosePopup={() => act({ type: 'close-popup' })}
      onNew={({ day, start = 540, end = Math.min(1440, start + 60) }, allDay) => {
        const date = shiftDay(week.monday, day)
        if (allDay) form({ allDay, first: date, at: { day: date, minute: week.page } })
        else newAt(date, { start, end })
      }}
      onNewNow={() => newNow()}
      onEdit={edit}
      onSchedule={(title, day) =>
        newAt(day, day === today() ? nextHour(minuteOf(Date.now())) : { start: 540, end: 600 }, title)
      }
      onType={change => act({ type: 'type', change })}
      onSave={save}
      onDelete={remove}
      onDragItem={dragItem}
      onDragAllDay={dragAllDay}
      onDraw={draw}
      onSize={api.sizeWeek}
    />
  ) : sheet?.kind === 'settings' ? (
    <Sized onSize={sized}>
      <SourcesSheet
        sources={sources}
        planner={planner}
        now={now}
        trouble={trouble}
        most={most.sheetMax}
        dropped={dropped}
        onRead={() => setDropped(null)}
        onBusy={setFilling}
        frame={(calendars, sync) => (
          <Settings
            sync={sync}
            page={sheet.page}
            problem={problem || trouble !== ''}
            most={most.sheetMax}
            onPage={page => act({ type: 'settings-page', page })}
            pages={{
              calendars,
              look: (
                <LookPage
                  words={planner.words}
                  dark={dark}
                  onWords={setWords}
                  onDark={api.setLook}
                  glass={planner.glass}
                  onGlass={planner.setGlass}
                  off={!glass}
                  transparency={transparency}
                  onWindows={api.openWindowsPage}
                />
              ),
              general: (
                <GeneralPage
                  shown={sheet.page === 'general'}
                  updates={updates}
                  onUpdate={pressUpdate}
                  startup={api.startup}
                  language={language}
                  onLanguage={planner.setLanguage}
                  shortcuts={api.shortcuts}
                  onWindows={api.openWindowsPage}
                />
              )
            }}
          />
        )}
      />
    </Sized>
  ) : null

  const leaving = useLeaving(sheetContent && { kind: sheetKind, content: sheetContent })
  const beside = sheetContent ? { kind: sheetKind, content: sheetContent } : leaving

  return (
    <div
      ref={root}
      className="stand"
      onPointerDownCapture={event => {
        // A press on the panel closes the form and does what it is on, unless it helps to fill it in.
        const target = event.target as Element
        if (popup && target.closest('.panel') && !target.closest('[data-keep], .job')) act({ type: 'close-popup' })
      }}
    >
      <Panel
        open={open}
        plan={plan}
        now={now}
        finished={finished}
        unfolded={unfolded}
        empty={empty}
        sheet={sheet?.kind ?? null}
        problem={problem || trouble !== ''}
        busy={busy}
        failed={failed}
        closing={closing}
        maxHeight={most.panelMax}
        onSize={setPanelHeight}
        onWeek={() => act({ type: 'toggle-week', start: weekStart() })}
        onSettings={() => {
          if (sheetKind === 'settings') setTrouble('')
          act({ type: 'toggle-settings' })
        }}
        onTuck={() => act({ type: 'close' })}
        onUnfold={open => act({ type: 'finished', open })}
        onNew={() => newNow()}
        onPick={id => {
          if (popup) act({ type: 'close-popup' })
          planner.pick(id)
        }}
        onSchedule={task => newNow(task.title)}
        onDone={done}
        onExtend={(item, id) => setFailed(planner.extend(id, item && moreTime(item, Date.now())) ? '' : id)}
        onDragTask={dragTask}
        onMove={movePanel}
      />
      {panelRoot && (
        <Drop
          takes={filling ? 'no' : rows.length >= MAX_SOURCES ? 'full' : 'yes'}
          onDrop={files => {
            // 设置 opens at 日历, or goes back there, and looks at it first.
            if (sheetKind !== 'settings') act({ type: 'show-settings' })
            act({ type: 'settings-page', page: 'calendars' })
            setDropped(files)
          }}
        />
      )}
      {/* Not inside the sheet where that is drawn by motion: its place would count from the sheet's corner. */}
      {panelRoot && chip(window)}
      {panelRoot &&
        beside &&
        createPortal(
          <div className={'beside' + (calm() ? '' : ' slides')} key={beside.kind} inert={!sheetContent}>
            {beside.content}
          </div>,
          panelRoot
        )}
      {textWindow &&
        said &&
        createPortal(
          <TaskbarText
            text={said}
            dark={taskbarDark}
            open={open}
            onPress={() => {
              act({ type: 'press', opener: 'text' })
              if (empty === 'first' && !open) act({ type: 'show-settings' })
            }}
            onMenu={api.quitMenu}
            onSize={api.sizeText}
          />,
          textWindow
        )}
    </div>
  )
}
