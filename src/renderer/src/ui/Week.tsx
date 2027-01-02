import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode
} from 'react'
import {
  clockOf,
  dayKey,
  DAY_NAMES,
  dayName,
  daysBetween,
  fullDay,
  minuteOf,
  shiftDay,
  stretch,
  weekday
} from '../../../shared/days'
import { say } from '../../../shared/language'
import type { EventDraft, HourPage, Popup, WeekSheet } from '../../../shared/screen'
import {
  allDayBars,
  besideList,
  blockBox,
  DRAFT,
  inLanes,
  MIN_SLOT,
  nextPage,
  pageToShow,
  PAGE_MINUTES,
  peeks,
  slotLabel,
  dayNumber,
  weekMonth,
  withDraftDays,
  withDraftItem,
  type AllDayItem,
  type Slot,
  type WeekItem
} from '../../../shared/week'
import { followPointer } from './drag'
import { EventForm } from './EventForm'
import { Ctl, G, Mark } from './glyphs'
import { calm, useSize } from './windows'

/** Lower than this, the form and an open month do not fit under one another. */
const LOW = 540
/** The room a form with an open month takes from the lower edge, about. */
const WITH_MONTH = 494
export interface Ghost {
  slot: Slot
  colour: 'own' | 'todo'
  /** Pulled at its lower edge: the ghost shows a grip there. */
  pulled?: boolean
}
export interface WeekProps {
  sheet: WeekSheet
  items: WeekItem[]
  allDay: AllDayItem[]
  now: number
  ghost: Ghost | null
  /** The block that is being moved, by key, or the all-day event, by id, and the one whose end is being pulled. */
  faint: string
  pulled: string
  /** The all-day event that is being moved, by id: the bar it would be in. */
  carried: string
  /** The form as it was before its item was dragged: the item stays there while the form goes along. */
  before: EventDraft | null
  /** Just saved: an id whose block or bar lights up. */
  lit: string
  /** A new block that could not be stored. */
  unsaved: { slot: Slot; monday: string; title: string } | null
  onRetry: () => void
  onTurnWeek: (weeks: number) => void
  onToday: () => void
  onPage: (page: HourPage) => void
  onPopup: (popup: Popup) => void
  onClosePopup: () => void
  onNew: (slot: Partial<Slot> & { day: number }, allDay?: boolean) => void
  onNewNow: () => void
  onEdit: (item: WeekItem | AllDayItem, at?: { day: string; minute: number }) => void
  onSchedule: (title: string, day: string) => void
  onType: (change: Partial<EventDraft>) => void
  onSave: () => void
  onDelete: () => void
  onDragItem: (event: PointerEvent<HTMLElement>, item: WeekItem, edge: boolean) => void
  /** `day`: where it is held. */
  onDragAllDay: (event: PointerEvent<HTMLElement>, item: AllDayItem, day: string) => void
  onDraw: (event: PointerEvent<HTMLElement>, day: number) => void
  /** The side of the panel the week stands on; its other edges change its size. */
  side: 'left' | 'right'
  onSize: (dx: number, dy: number) => void
}

const rangeLabel = (item: AllDayItem) =>
  item.first === item.last ? fullDay(item.first) : stretch(item.first, item.last)

/** Out of what was pressed, and back into it: `translate` and `clip-path` at that end, as in app.css. */
const HIDDEN = {
  right: ['-22px 0', 'inset(-40px 100% -40px -40px)'],
  left: ['22px 0', 'inset(-40px -40px -40px 100%)'],
  down: ['0 -14px', 'inset(-40px -40px 100% -40px)']
} as const
/** A picture of a popup that was just put away goes back to where it came from; the popup itself is gone. */
function slideBack(popup: HTMLElement, way: keyof typeof HIDDEN) {
  const sheet = popup.parentElement
  if (!sheet || calm()) return
  const copy = popup.cloneNode(true) as HTMLElement,
    typed = popup.querySelectorAll('input')
  copy.querySelectorAll('input').forEach((input, index) => (input.value = typed[index].value))
  copy.inert = true
  copy.style.animation = 'none'
  queueMicrotask(() => {
    // Another one took its place, or the week went away with it.
    // What stands beside a list goes back to it while the list stays, or together with it.
    const [others, kind] = popup.matches('.aside') ? [':not(.titles)', '.aside'] : ['', ':not(.aside)']
    if (!sheet.isConnected || sheet.querySelector('.pop:not([inert])' + others)) return
    sheet.querySelectorAll('.pop[inert]' + kind).forEach(older => older.remove())
    sheet.append(copy)
    const [translate, clipPath] = HIDDEN[way]
    const motion = copy.animate(
      [
        { opacity: 0, translate, clipPath },
        { opacity: 1, translate: '0 0', clipPath: 'inset(-40px)' }
      ],
      { duration: 170, easing: 'cubic-bezier(.2,.75,.25,1)', direction: 'reverse', fill: 'forwards' }
    )
    motion.onfinish = motion.oncancel = () => copy.remove()
  })
}

/** A small window over the week, beside what was pressed, kept inside. */
function Pop({
  left,
  top,
  width,
  className = '',
  label,
  role = 'dialog',
  way = 'right',
  along = false,
  from = 8,
  most = Infinity,
  children
}: {
  left: number
  top: number
  width?: number
  className?: string
  label: string
  role?: string
  way?: 'left' | 'right' | 'down'
  /** It goes along with something that is dragged. */
  along?: boolean
  /** How high and, where there is room, how low its upper edge may be. */
  from?: number
  most?: number
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = ref.current!,
      sheet = element.parentElement!
    element.style.left = Math.max(8, Math.min(left, sheet.clientWidth - element.offsetWidth - 6)) + 'px'
    element.style.top = Math.max(from, Math.min(top, most, sheet.clientHeight - element.offsetHeight - 16)) + 'px'
  })
  // It comes in once; to another day it goes without that, and out it goes to where it is then.
  const [came] = useState(way),
    goes = useRef(way)
  useLayoutEffect(() => {
    goes.current = way
  }, [way])
  useLayoutEffect(() => {
    const element = ref.current!
    return () => slideBack(element, goes.current)
  }, [])
  return (
    <div
      ref={ref}
      className={`pop from-${came} ${className}${along ? ' along' : ''}`}
      role={role}
      aria-label={label}
      style={{ width }}
    >
      {children}
    </div>
  )
}

export function Week(props: WeekProps) {
  const { sheet, now, ghost, before } = props
  const { monday, page, popup } = sheet
  const editing = popup?.kind === 'form' ? popup.draft : null,
    stands = before ?? editing
  const items = useMemo(() => withDraftItem(props.items, stands, monday), [props.items, stands, monday])
  const mark = stands && !stands.placed ? items.find(item => item.key === DRAFT) : undefined
  const onPage = (item: WeekItem, day: number) =>
    item.day === day && item.end > page && item.start < page + PAGE_MINUTES
  const ref = useRef<HTMLElement>(null)
  const [size, setSize] = useState({ width: 770, height: 614 })
  useSize(ref, (width, height) =>
    setSize(old => (old.width === width && old.height === height ? old : { width, height }))
  )
  const today = daysBetween(monday, dayKey(now)),
    minute = minuteOf(now)
  const bars = useMemo(() => allDayBars(withDraftDays(props.allDay, stands), monday), [props.allDay, stands, monday])
  const hasAllDay = bars.some(bar => bar.items.length)
  const hints = useMemo(() => peeks(items, page), [items, page])
  const ups = hints.some(hint => hint.way === 'up') ? 26 : 0,
    downs = hints.some(hint => hint.way === 'down') ? 26 : 0,
    low = size.height < LOW
  const small = size.width < 640,
    head = small ? 52 : 60
  const height = Math.max(120, size.height - head - 34 - 16 - (hasAllDay ? 34 : 0) - ups - downs)
  const column = (size.width - 52) / 7
  const y = (at: number) => ((at - page) / PAGE_MINUTES) * height
  const place = (day: number, at: number) => ({
    x: 38 + column * day,
    y: head + 34 + (hasAllDay ? 34 : 0) + ups + y(Math.max(page, Math.min(page + PAGE_MINUTES, at)))
  })
  const beside = (day: number, width: number) => {
    const { x } = place(day, page),
      right = x + column + 8 + width < size.width - 14
    return { left: right ? x + column + 6 : x - width - 4, way: right ? ('right' as const) : ('left' as const) }
  }
  // The new page comes in from the side its arrow is on.
  const body = useRef<HTMLDivElement>(null),
    shown = useRef(page)
  useLayoutEffect(() => {
    const way = page - shown.current
    shown.current = page
    if (!way || calm()) return
    for (const element of body.current?.querySelectorAll('.day > *, .hours > span') ?? [])
      element.animate(
        [
          { opacity: 0, translate: `0 ${70 * Math.sign(way)}px` },
          { opacity: 1, translate: '0 0' }
        ],
        {
          duration: 220,
          easing: 'cubic-bezier(.2,.75,.25,1)'
        }
      )
  }, [page])

  const selected = popup?.kind === 'event' ? items.find(item => item.key === popup.id) : undefined
  const Peeks = ({ way }: { way: 'up' | 'down' }) => (
    <>
      <i />
      {DAY_NAMES.map((_, day) => {
        const hint = hints.find(item => item.day === day && item.way === way)
        return (
          <div className={'pk ' + way} key={day}>
            {hint && (
              <button
                type="button"
                className="peek"
                aria-label={hint.item.title + say`，` + hint.item.times}
                onClick={() => props.onPage(pageToShow(page, hint.item.start, hint.item.end) ?? page)}
              >
                {way === 'up' ? '↑' : '↓'} {clockOf(hint.item.start)}
              </button>
            )}
          </div>
        )
      })}
    </>
  )
  const later = nextPage(page, 1),
    earlier = nextPage(page, -1),
    [monthWord, monthUnit] = weekMonth(monday)

  return (
    <section
      ref={ref}
      className={'week' + (small ? ' small' : '')}
      aria-label={say`周历`}
      onClick={event => {
        // A press on nothing closes what is open over the week. Empty hours do it themselves.
        if (popup && !(event.target as Element).closest('.pop, button, .day')) props.onClosePopup()
      }}
    >
      <div className="whead">
        <h4>
          {monthWord} {monthUnit && <small>{monthUnit}</small>}
        </h4>
        <Ctl name={say`上一周`} onClick={() => props.onTurnWeek(-1)}>
          {G.l}
        </Ctl>
        <Ctl name={say`下一周`} onClick={() => props.onTurnWeek(1)}>
          {G.r}
        </Ctl>
        {(today < 0 || today > 6) && (
          <button type="button" className="pill" onClick={props.onToday}>
            {say`今天`}
          </button>
        )}
        <span className="end">
          <Ctl
            name={say`新建日程`}
            onClick={() => (editing && editing.id === null ? props.onClosePopup() : props.onNewNow())}
          >
            {G.plus}
          </Ctl>
        </span>
      </div>
      <div className="cols" ref={body}>
        <i />
        {DAY_NAMES.map((name, day) => (
          <div className={'dh' + (day === today ? ' now' : '')} key={name}>
            <small>{dayName(day)}</small>
            <b>{dayNumber(monday, day)}</b>
          </div>
        ))}
        {hasAllDay && <i />}
        {hasAllDay &&
          bars.map(({ from, to, items: here }) => {
            const own = here.filter(item => item.own).length,
              name = here.length > 1 ? say`${here.length} 项全天` : here[0]?.title
            const marked =
                (popup?.kind === 'all-day' && popup.day === shiftDay(monday, from)) ||
                here.some(item => item.id === editing?.id),
              drafted = here.some(item => item.id === DRAFT),
              alone = here.length === 1 ? here[0] : undefined
            return (
              <div className="ad" key={from} style={{ gridColumn: 'span ' + (to - from + 1) }}>
                {here.length ? (
                  <button
                    type="button"
                    className={[
                      'ev',
                      own === here.length ? 'own' : own ? 'mix' : 'school',
                      to < today ? 'past' : '',
                      marked ? 'sel' : '',
                      alone?.own ? 'moves' : '',
                      alone && (drafted || alone.id === props.faint) ? 'faint' : '',
                      here.some(item => item.id === props.carried)
                        ? 'drop'
                        : here.some(item => item.id === props.lit)
                          ? 'drop fresh'
                          : ''
                    ].join(' ')}
                    aria-label={here.length > 1 ? name : say`${name}，全天`}
                    onPointerDown={event => {
                      if (!alone?.own || event.button) return
                      const { left, width } = event.currentTarget.getBoundingClientRect(),
                        held = from + Math.floor(((event.clientX - left) / width) * (to - from + 1))
                      props.onDragAllDay(event, alone, shiftDay(monday, Math.min(to, held)))
                    }}
                    onClick={() => {
                      if (drafted || marked) props.onClosePopup()
                      else if (alone?.own) props.onEdit(alone, { day: shiftDay(monday, from), minute: page })
                      else props.onPopup({ kind: 'all-day', day: shiftDay(monday, from) })
                    }}
                  >
                    <b className="ell">{name}</b>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="adnew"
                    tabIndex={-1}
                    aria-label={say`新建全天日程`}
                    data-tip={say`新建全天日程`}
                    onClick={() => props.onNew({ day: from }, true)}
                  />
                )}
              </div>
            )
          })}
        {ups > 0 && <Peeks way="up" />}
        <div className="hours" style={{ height }}>
          {[2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]
            .filter(hour => hour * 60 >= page + 60 && hour * 60 <= page + 780)
            .map(hour => (
              <span key={hour} style={{ top: y(hour * 60) }}>
                {hour}
              </span>
            ))}
          {earlier !== null && (
            <Ctl name={say`更早`} className="earlier" onClick={() => props.onPage(earlier)}>
              {G.up}
            </Ctl>
          )}
          {later !== null && (
            <Ctl name={say`更晚`} className="later" onClick={() => props.onPage(later)}>
              {G.down}
            </Ctl>
          )}
        </div>
        {DAY_NAMES.map((name, day) => (
          <div
            className="day"
            data-day={day}
            key={name}
            style={{ height }}
            onPointerDown={event => {
              if (!event.button && event.target === event.currentTarget) props.onDraw(event, day)
            }}
            onContextMenu={event => {
              event.preventDefault()
              if (event.target !== event.currentTarget) return
              const top = event.currentTarget.getBoundingClientRect().top
              const at = page + ((event.clientY - top) / height) * PAGE_MINUTES
              props.onPopup({
                kind: 'menu',
                day: shiftDay(monday, day),
                minute: Math.max(0, Math.min(1380, Math.floor(at / 15) * 15))
              })
            }}
          >
            {[
              ...inLanes(
                items.filter(item => onPage(item, day) && item !== mark),
                (MIN_SLOT / height) * PAGE_MINUTES
              ),
              // Over the others, which keep their width while its times are typed.
              ...(mark && onPage(mark, day) ? [{ ...mark, title: '', lane: 0, lanes: 1 }] : [])
            ].map(item => {
              const box = blockBox(item, page, height),
                running = day === today && item.start <= minute && minute < item.end,
                past = day < today || (day === today && item.end <= minute),
                tight = small || item.lanes > 1 || box.height < 28,
                line = item.lanes > 2 ? 14 : tight ? 16 : 17
              const marked =
                item.key === selected?.key ||
                item.key === props.pulled ||
                (item.own && item.id === editing?.id && item.key !== DRAFT)
              const style: CSSProperties & Record<'--p', string> = {
                ...box,
                left: (100 * item.lane) / item.lanes + '%',
                width: `calc(${100 / item.lanes}% - ${item.lanes > 1 ? 1 : 0}px)`,
                '--p': running ? (100 * (minute - item.start)) / (item.end - item.start) + '%' : '0%'
              }
              return (
                <button
                  type="button"
                  key={item.key}
                  className={[
                    'ev',
                    item.own ? 'own' : 'school',
                    past ? 'past' : '',
                    box.height < 22 ? 'short' : tight ? 'half' : '',
                    item.lanes > 2 ? 'third' : '',
                    props.faint === item.key || item.key === DRAFT ? 'faint' : '',
                    item.key === DRAFT && mark ? 'new' : '',
                    marked ? 'sel' : '',
                    item.id === props.lit ? 'drop fresh' : ''
                  ].join(' ')}
                  aria-label={[item.title || say`新日程`, item.times, item.place, item.own ? say`自己加的` : '']
                    .filter(Boolean)
                    .join(say`，`)}
                  style={style}
                  onPointerDown={event =>
                    item.own &&
                    !event.button &&
                    props.onDragItem(event, item, Boolean((event.target as Element).closest('.grip')))
                  }
                  onClick={() => {
                    if (item.key === DRAFT || (item.own && item.id === editing?.id)) props.onClosePopup()
                    else if (item.own) props.onEdit(item)
                    else props.onPopup({ kind: 'event', id: item.key })
                  }}
                >
                  <b
                    className="cl"
                    style={{ WebkitLineClamp: Math.max(1, Math.floor((box.height - (tight ? 2 : 10)) / line)) }}
                  >
                    {item.title}
                  </b>
                  {item.own && <u className="grip" />}
                </button>
              )
            })}
            {day === today && minute > page && minute < page + PAGE_MINUTES && (
              <i className="tick" style={{ top: y(minute) }} />
            )}
            {ghost?.slot.day === day && (
              <div className={`ev new drop ${ghost.colour}`} style={blockBox(ghost.slot, page, height)}>
                <b>{slotLabel(ghost.slot)}</b>
                {ghost.pulled && <u className="grab" />}
              </div>
            )}
            {props.unsaved?.monday === monday && props.unsaved.slot.day === day && (
              <Unsaved
                title={props.unsaved.title}
                box={blockBox(props.unsaved.slot, page, height)}
                small={small}
                onRetry={props.onRetry}
              />
            )}
          </div>
        ))}
        {downs > 0 && <Peeks way="down" />}
      </div>

      {(['x', 'y'] as const).map(axis => (
        <span
          key={axis}
          className={'edge ' + axis + ' ' + props.side}
          role="separator"
          tabIndex={0}
          aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
          aria-label={axis === 'x' ? say`周历的宽度，方向键改` : say`周历的高度，方向键改`}
          onKeyDown={event => {
            const way = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[event.key]
            if (!way || event.ctrlKey || event.metaKey) return
            event.preventDefault()
            if (axis === 'y' && /Up|Down/.test(event.key)) props.onSize(0, 20 * way)
            if (axis === 'x' && /Left|Right/.test(event.key))
              props.onSize(20 * way * (props.side === 'left' ? -1 : 1), 0)
          }}
        />
      ))}
      {/* The sheet has no window of its own, so the page does the pulling at its edges. */}
      {(['x', 'y', 'xy'] as const).map(axis => (
        <span
          key={axis}
          className={`pull ${axis} ${props.side}`}
          onPointerDown={event => {
            if (event.button) return
            let from = { x: event.screenX, y: event.screenY }
            followPointer(event, {
              move: at => {
                const wider = (at.x - from.x) * (props.side === 'left' ? -1 : 1)
                props.onSize(axis === 'y' ? 0 : wider, axis === 'x' ? 0 : from.y - at.y)
                from = { x: at.x, y: at.y }
              },
              end: () => {},
              cancel: () => {}
            })
          }}
        />
      ))}

      {selected && (
        <Pop
          key={selected.key}
          {...beside(selected.day, 250)}
          top={place(selected.day, selected.start).y}
          width={250}
          className="brief"
          label={selected.title}
        >
          <p>
            <b>{selected.title}</b>
          </p>
          <Details when={selected.times} item={selected} />
        </Pop>
      )}
      {popup?.kind === 'all-day' && (
        <AllDayPop
          key={popup.day}
          {...props}
          bars={bars}
          day={popup.day}
          item={popup.item}
          bar={{ left: place(weekday(popup.day), page).x + 3, width: column - 6 }}
          width={size.width}
        />
      )}
      {popup?.kind === 'menu' && (
        <Pop
          key={popup.day + popup.minute}
          left={place(weekday(popup.day), popup.minute).x + 40}
          top={place(weekday(popup.day), popup.minute).y + 20}
          className="menu"
          role="menu"
          label={say`新建`}
        >
          <button
            type="button"
            className="row"
            role="menuitem"
            autoFocus
            onClick={() => props.onNew({ day: weekday(popup.day), start: popup.minute })}
          >
            <Mark colour="">{G.plus}</Mark>
            <b>{say`在 ${clockOf(popup.minute)} 新建`}</b>
          </button>
        </Pop>
      )}
      {editing && (
        <Pop
          key={editing.opened}
          {...beside(weekday(editing.at.day), 244)}
          top={place(weekday(editing.at.day), editing.at.minute).y}
          width={244}
          className={low ? 'low' : ''}
          from={low ? 62 : 66}
          // Days and years are not equally high. High up, the form hardly moves from one to the other.
          most={editing.month ? size.height - WITH_MONTH : undefined}
          along={before !== null}
          label={editing.id === null ? say`新建日程` : say`改日程`}
        >
          <EventForm
            draft={editing}
            today={dayKey(now)}
            onType={props.onType}
            onSave={props.onSave}
            onCancel={props.onClosePopup}
            onDelete={props.onDelete}
          />
        </Pop>
      )}
    </section>
  )
}

function Unsaved(props: { title: string; box: ReturnType<typeof blockBox>; small: boolean; onRetry: () => void }) {
  const { title, box } = props,
    tight = props.small || box.height < 28
  return (
    <button
      type="button"
      className={'ev own unsaved' + (box.height < 22 ? ' short' : tight ? ' half' : '')}
      style={{ ...box, left: 0, width: '100%' }}
      aria-label={say`${title}，没存上，点一下再试`}
      data-tip={say`没存上，点一下再试`}
      onClick={props.onRetry}
    >
      <b
        className="cl"
        style={{ WebkitLineClamp: Math.max(1, Math.floor((box.height - (tight ? 2 : 10)) / (tight ? 16 : 17))) }}
      >
        {title}
      </b>
    </button>
  )
}

/** Everything the app knows of an event, below its title. */
function Details({ when, item }: { when: string; item: WeekItem | AllDayItem }) {
  return (
    <>
      <p>{when}</p>
      {item.place && <p>{item.place}</p>}
      {item.calendar && <p>{item.calendar}</p>}
      {item.notes && (
        <div className="desc" tabIndex={0}>
          {item.notes}
        </div>
      )}
    </>
  )
}

/** One event shows its details; several are a list, and the details of one stand beside it. */
function AllDayPop({
  bars,
  day,
  item: shown,
  bar,
  width,
  sheet,
  onPopup,
  onEdit,
  onSchedule,
  onDragAllDay
}: {
  bars: ReturnType<typeof allDayBars>
  day: string
  item?: string
  /** The first day of the bar that was pressed. */
  bar: { left: number; width: number }
  /** Of the week. */
  width: number
} & Pick<WeekProps, 'sheet' | 'onPopup' | 'onEdit' | 'onSchedule' | 'onDragAllDay'>) {
  const column = daysBetween(sheet.monday, day),
    items = bars.find(bar => bar.from <= column && column <= bar.to)?.items ?? [],
    picked = items.find(item => item.id === shown)
  // The details stand as high as the title that was pressed; put away with the focus in them, it goes back there.
  const pressed = useRef<HTMLButtonElement>(null)
  const [down, setDown] = useState(0)
  useLayoutEffect(
    () => () => {
      if (document.activeElement === document.body) pressed.current?.focus({ preventScroll: true })
    },
    [shown]
  )
  if (!items.length) return null
  const details = (item: AllDayItem) => (
    <>
      <div className="onel">
        <p>
          <b>{item.title}</b>
        </p>
        {item.own && (
          <Ctl name={say`改 ${item.title}`} tip={say`改`} onClick={() => onEdit(item, { day, minute: sheet.page })}>
            {G.pen}
          </Ctl>
        )}
        <Ctl name={say`给 ${item.title} 排时间`} tip={say`排时间`} onClick={() => onSchedule(item.title, day)}>
          {G.sched}
        </Ctl>
      </div>
      <Details when={rangeLabel(item)} item={item} />
    </>
  )
  if (items.length === 1)
    return (
      <Pop left={bar.left} top={126} width={250} className="brief allp" way="down" label={items[0].title}>
        {details(items[0])}
      </Pop>
    )
  const at = besideList(width, bar, 220, 250)
  return (
    <>
      <Pop left={at.list} top={126} width={220} className="titles" way="down" label={say`${items.length} 项全天`}>
        {items.map(item => (
          <button
            key={item.id}
            type="button"
            className={item.own ? 'moves' : undefined}
            aria-expanded={item === picked}
            onPointerDown={event => item.own && !event.button && onDragAllDay(event, item, day)}
            onClick={event => {
              const button = event.currentTarget
              pressed.current = button
              setDown(button.offsetTop - button.parentElement!.scrollTop)
              onPopup({ kind: 'all-day', day, item: item.id })
            }}
          >
            <b>{item.title}</b>
          </button>
        ))}
      </Pop>
      {picked && (
        <Pop
          key={picked.id}
          left={at.details}
          top={126 + down - 6}
          width={250}
          className="brief allp aside"
          way={at.way}
          label={picked.title}
        >
          {details(picked)}
        </Pop>
      )}
    </>
  )
}
