import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import {
  dateLabel,
  DAY_NAMES,
  narrowDay,
  monthName,
  monthYear,
  daysBetween,
  monthDays,
  monthOf,
  shiftDay,
  shiftMonth,
  YEARS
} from '../../../shared/days'
import { language, say } from '../../../shared/language'
import type { EventDraft } from '../../../shared/screen'
import { Ctl, Fold, G } from './glyphs'
import { calm } from './windows'

type Open = NonNullable<EventDraft['month']>
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)
const yearWords = (year: number) => (language() === 'en' ? String(year) : `${year} 年`),
  monthWords = (month: number) => monthName(month).filter(Boolean).join(' ')
/** One row of the columns for year and month. */
const ROW = 30
/** So much turning of the wheel is one step, and a pause of this length begins a new one. */
const NOTCH = 60,
  PAUSE_MS = 250

/** The mouse wheel, step by step. React listens in a way that cannot keep the page from scrolling. */
function useNotches(ref: RefObject<HTMLElement | null>, onStep: (way: number) => void) {
  const step = useRef(onStep)
  useLayoutEffect(() => {
    step.current = onStep
  })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    let turned = 0,
      last = 0
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      if (event.timeStamp - last > PAUSE_MS) turned = 0
      last = event.timeStamp
      turned += event.deltaMode ? event.deltaY * 40 : event.deltaY
      if (Math.abs(turned) < NOTCH) return
      step.current(Math.sign(turned))
      turned = 0
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [ref])
}

/** A column that slides: with the pointer, the wheel, or up and down on the keyboard. */
function Wheel({
  name,
  all,
  value,
  words,
  onTurn
}: {
  name: string
  all: readonly number[]
  value: number
  /** One of them as it is written. */
  words: (value: number) => string
  onTurn: (value: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null),
    held = useRef<{ y: number; from: number; far: number } | null>(null),
    stood = useRef(false)
  const at = all.indexOf(value)
  const go = (index: number) => {
    const next = all[Math.min(all.length - 1, Math.max(0, index))]
    if (next !== value) onTurn(next)
  }
  useLayoutEffect(() => {
    ref.current!.scrollTo({ top: at * ROW, behavior: stood.current && !calm() ? 'smooth' : 'instant' })
    stood.current = true
  }, [at])
  useNotches(ref, way => go(at + way))
  return (
    <div
      ref={ref}
      className="wheel"
      role="spinbutton"
      tabIndex={0}
      aria-label={name}
      aria-valuenow={value}
      aria-valuemin={all[0]}
      aria-valuemax={all.at(-1)}
      aria-valuetext={words(value)}
      onKeyDown={event => {
        const way = { ArrowUp: -1, ArrowDown: 1 }[event.key]
        if (!way) return
        event.preventDefault()
        go(at + way)
      }}
      onPointerDown={event => {
        if (event.button) return
        event.preventDefault()
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        held.current = { y: event.clientY, from: at, far: 0 }
      }}
      onPointerMove={({ clientY }) => {
        const hold = held.current
        if (!hold) return
        hold.far = Math.max(hold.far, Math.abs(hold.y - clientY))
        go(hold.from + Math.round((hold.y - clientY) / ROW))
      }}
      onPointerUp={(event: PointerEvent<HTMLDivElement>) => {
        // Not moved: the row that was pressed.
        const { top } = event.currentTarget.getBoundingClientRect(),
          pressed = held.current && held.current.far < 5
        held.current = null
        if (pressed) go(at + Math.floor((event.clientY - top) / ROW) - 1)
      }}
      onPointerCancel={() => (held.current = null)}
    >
      {all.map(one => (
        <span key={one} className={one === value ? 'on' : undefined}>
          {words(one)}
        </span>
      ))}
    </div>
  )
}

function Days({ draft, open, today, onOpen, onPick }: MonthProps) {
  const ref = useRef<HTMLDivElement>(null),
    /** The day that gets the focus once it is there. */
    aim = useRef('')
  const { first, last, allDay } = draft,
    days = monthDays(open)
  useNotches(ref, way => onOpen({ ...open, ...shiftMonth(open, way) }))
  useLayoutEffect(() => {
    if (!aim.current) return
    ref.current?.querySelector<HTMLElement>(`[data-date="${aim.current}"]`)?.focus({ preventScroll: true })
    aim.current = ''
  })
  // Tab goes to one day; the arrows go on from there.
  const stop = [first, today].find(day => days.includes(day)) ?? days.find(day => day.endsWith('-01'))
  const keys = (event: KeyboardEvent<HTMLElement>, day: string) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
    if (!by || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const next = shiftDay(day, by)
    if (!YEARS.includes(monthOf(next).year)) return
    aim.current = next
    onOpen(days.includes(next) ? { ...open } : { ...open, ...monthOf(next) })
  }
  return (
    <>
      <div className="mdays" ref={ref}>
        {DAY_NAMES.map((name, day) => (
          <small key={name}>{narrowDay(day)}</small>
        ))}
        {days.map(day => (
          <button
            type="button"
            key={day}
            data-date={day}
            className={[
              monthOf(day).month === open.month ? '' : 'far',
              day === today ? 'today' : '',
              first < day && day < last ? 'mid' : ''
            ]
              .filter(Boolean)
              .join(' ')}
            tabIndex={day === stop ? 0 : -1}
            aria-pressed={day === first || day === last}
            aria-label={dateLabel(day, day, today)}
            onKeyDown={event => keys(event, day)}
            onClick={() => {
              aim.current = day
              onPick(day)
            }}
          >
            {Number(day.slice(8))}
          </button>
        ))}
      </div>
      {allDay && (
        <p className="more7">
          {first === last ? say`再点一天，就连成几天` : say`共 ${daysBetween(first, last) + 1} 天。再点一次，重新选`}
        </p>
      )}
    </>
  )
}

interface MonthProps {
  draft: EventDraft
  open: Open
  today: string
  onOpen: (month: Open) => void
  onPick: (day: string) => void
}
/** A month to pick a day from. It is a part of the form, so the tick is never covered. */
export function Month(props: MonthProps) {
  const { open, onOpen } = props,
    title = monthYear(open.year, open.month),
    wheels = open.view === 'months'
  return (
    <div className="month" role="group" aria-label={title}>
      <div className="mhead">
        {wheels ? (
          <i />
        ) : (
          <Ctl name={say`上个月`} onClick={() => onOpen({ ...open, ...shiftMonth(open, -1) })}>
            {G.l}
          </Ctl>
        )}
        <button
          type="button"
          className="mname"
          aria-expanded={wheels}
          aria-label={wheels ? say`${title}，回到日期` : say`${title}，换年月`}
          onClick={() => onOpen({ ...open, view: wheels ? 'days' : 'months' })}
        >
          <span>{title}</span>
          <Fold />
        </button>
        {wheels ? (
          <i />
        ) : (
          <Ctl name={say`下个月`} onClick={() => onOpen({ ...open, ...shiftMonth(open, 1) })}>
            {G.r}
          </Ctl>
        )}
      </div>
      {wheels ? (
        <div className="wheels">
          <Wheel
            name={say`年`}
            all={YEARS}
            value={open.year}
            words={yearWords}
            onTurn={year => onOpen({ ...open, year })}
          />
          <Wheel
            name={say`月`}
            all={MONTHS}
            value={open.month}
            words={monthWords}
            onTurn={month => onOpen({ ...open, month })}
          />
        </div>
      ) : (
        <Days {...props} />
      )}
    </div>
  )
}
