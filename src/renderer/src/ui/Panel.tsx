import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode
} from 'react'
import type { FocusEvent } from '../../../shared/focus'
import type { ImportedTask } from '../../../shared/imports'
import { clockAt, minuteOf } from '../../../shared/days'
import { say } from '../../../shared/language'
import { dueLabel, lanes, startDay, startWords, type Plan, type Running } from '../../../shared/now'
import { listsThatScroll } from '../../../shared/panel-place'
import { timesLabel } from '../../../shared/week'
import { bold, Ctl, G, Go, Hands, Mark, Title, Words, type Colour } from './glyphs'
import { useGlide, useSize } from './windows'

export interface Finished {
  kind: 'event' | 'task'
  id: string
  title: string
  colour: Colour
}
export interface PanelProps {
  open: boolean
  plan: Plan
  now: number
  finished: Finished[]
  /** The finished items show below 已完成. */
  unfolded: boolean
  /** `first`: nothing connected and nothing made; `reading`: the first answer is not there yet. */
  empty: 'no' | 'first' | 'reading' | 'nothing'
  sheet: 'week' | 'settings' | null
  problem: boolean
  busy: boolean
  /** The task whose completion could not be stored. */
  failed: string
  /** Just completed: the ring closes around a check. */
  closing: readonly string[]
  maxHeight: number
  onSize: (height: number) => void
  onWeek: () => void
  onSettings: () => void
  onTuck: () => void
  onUnfold: (open: boolean) => void
  onNew: () => void
  onPick: (id: string | null) => void
  onSchedule: (task: ImportedTask) => void
  onDone: (item: Pick<Finished, 'kind' | 'id'>, done: boolean) => void
  onExtend: (item: Running | null, id: string) => void
  onDragTask: (event: PointerEvent<HTMLElement>, task: ImportedTask) => void
  onMove: (event: PointerEvent<HTMLElement>) => void
}

const colourOf = (event: FocusEvent): Colour => (event.source === 'local' ? 'own' : 'school')
const Lead = ({
  colour,
  glyph,
  ring,
  children,
  ...rest
}: {
  colour: Colour
  glyph: ReactNode
  ring?: number
  children: string
} & Record<string, unknown>) => (
  <div className="lead" {...rest}>
    <Mark colour={colour} ring={ring}>
      {glyph}
    </Mark>
    <h4>
      <Title>{children}</Title>
    </h4>
  </div>
)
const Where = ({ text, children }: { text: ReactNode; children?: ReactNode }) => (
  <div className="where">
    <span>{text}</span>
    {children}
  </div>
)

/** Longer than planned, and into the next one: both on one scale of time. The band is what they share. */
function Lanes({ item, into }: { item: Running; into: FocusEvent }) {
  const { event, end, progress } = item,
    { own, into: next, shared, minutes } = lanes(item, into)
  const span = ([from, to]: readonly [number, number]) => ({ left: from, width: to - from })
  return (
    <div
      className="lanes"
      role="img"
      aria-label={say`${clockAt(event.start)} 到 ${clockAt(end)}，已经过去 ${Math.round(progress * 100)}%。${into.title} ${clockAt(into.start)} 开始，重叠 ${minutes} 分钟`}
    >
      <s style={span(shared)} />
      <b style={{ left: 0, top: 1 }}>{clockAt(event.start)}</b>
      <i className={colourOf(event)} style={{ ...span(own), top: 6, '--p': progress * 100 + '%' } as CSSProperties} />
      <b style={{ left: own[1] + 7, top: 1 }}>{clockAt(end)}</b>
      <b style={{ right: 268 - next[0] + 7, top: 25 }}>{clockAt(into.start)}</b>
      <i className={colourOf(into)} style={{ ...span(next), top: 30 }} />
    </div>
  )
}

function Now({
  item,
  failed,
  closing,
  onDone,
  onExtend
}: { item: Running; failed: boolean; closing: boolean } & Pick<PanelProps, 'onDone' | 'onExtend'>) {
  const { event, end, extended, progress, into } = item,
    colour = colourOf(event),
    percent = Math.round(progress * 100)
  return (
    <div className={'nowb' + (closing ? ' closing' : '')} data-glide={'now:' + event.id}>
      <Lead colour={colour} glyph={closing ? G.check : <Hands minute={minuteOf(event.start)} />} ring={progress}>
        {event.title}
      </Lead>
      {into ? (
        <Lanes item={item} into={into} />
      ) : (
        <div className={'run ' + colour}>
          <b>{clockAt(event.start)}</b>
          <i className="prog" role="img" aria-label={say`已经过去 ${percent}%`}>
            <i style={{ width: progress * 100 + '%' }} />
            {extended && <u style={{ left: ((event.end - event.start) / (end - event.start)) * 100 + '%' }} />}
          </i>
          <b>{clockAt(end)}</b>
        </div>
      )}
      <Where text={failed ? <span className="late">{say`没存上，请再试一次`}</span> : event.location || ''}>
        {extended && (
          <Ctl name={say`改回原来的时间`} onClick={() => onExtend(null, event.id)}>
            {G.back}
          </Ctl>
        )}
        <Ctl name={say`完成`} onClick={() => onDone({ kind: 'event', id: event.id }, true)}>
          {G.check}
        </Ctl>
        <Ctl name={say`延长 15 分钟`} text onClick={() => onExtend(item, event.id)}>
          +15
        </Ctl>
      </Where>
    </div>
  )
}

function Row({ event, open, onOpen }: { event: FocusEvent; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      className={'row' + (open ? ' openr' : '')}
      data-glide={'later:' + event.id}
      aria-expanded={open}
      onClick={onOpen}
    >
      <Mark colour={colourOf(event)}>
        <Hands minute={minuteOf(event.start)} />
      </Mark>
      <b>
        {event.title}
        {open && (
          <small className="under">
            {timesLabel(event.start, event.end)}
            {event.location && (
              <>
                <br />
                {event.location}
              </>
            )}
          </small>
        )}
      </b>
      <span className="t">{clockAt(event.start)}</span>
    </button>
  )
}

function Job({
  task,
  now,
  failed,
  closing,
  onDone,
  onPick,
  onSchedule,
  onDrag
}: {
  task: ImportedTask
  now: number
  failed: boolean
  closing: boolean
  onDone: () => void
  onPick: () => void
  onSchedule: () => void
  onDrag: (event: PointerEvent<HTMLElement>) => void
}) {
  const { text, clock, late } = dueLabel(task, now),
    due = [text, clock].filter(Boolean).join(' ')
  const key = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
    event.preventDefault()
    if (event.key === ' ') onDone()
    else onPick()
  }
  return (
    <div
      className={'row job' + (closing ? ' closing' : '')}
      data-glide={'task:' + task.id}
      tabIndex={0}
      role="group"
      aria-label={[task.title, due].filter(Boolean).join(say`，`)}
      onKeyDown={key}
      onClick={event => !(event.target as Element).closest('button') && onPick()}
      onPointerDown={event => !event.button && !(event.target as Element).closest('button') && onDrag(event)}
    >
      <Ctl
        className={'mk todo' + (failed ? ' failed' : '')}
        name={failed ? say`没存上，再试一次 ${task.title}` : say`完成 ${task.title}`}
        tip={failed ? say`没存上，再试一次` : say`完成`}
        ring={closing ? 0 : undefined}
        onClick={onDone}
      >
        {failed ? G.again : closing ? G.check : G.todo}
      </Ctl>
      <b className="ell">{task.title}</b>
      <span className={'t due' + (late ? ' late' : '')}>{due}</span>
      <Ctl className="sched" name={say`给 ${task.title} 排时间`} tip={say`排时间`} data-keep="" onClick={onSchedule}>
        {G.sched}
      </Ctl>
    </div>
  )
}

/** How high the rows of a list are together, whether it scrolls or not. */
function rowsHeight(list: Element | null | undefined) {
  const first = list?.firstElementChild as HTMLElement | null | undefined,
    last = list?.lastElementChild as HTMLElement | null | undefined
  return first && last ? last.offsetTop + last.offsetHeight - first.offsetTop : 0
}
/** The lists under what goes on now. The to-dos scroll when there are many, all of them on a low screen. */
function Lists({
  maxHeight,
  unfolded,
  events,
  tasks
}: {
  maxHeight: number
  unfolded: boolean
  events?: ReactNode
  tasks: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState<ReturnType<typeof listsThatScroll>>('none')
  useLayoutEffect(() => {
    const lists = ref.current!,
      before = lists.previousElementSibling as HTMLElement | null,
      foot = lists.parentElement!.querySelector<HTMLElement>('.foot')
    setScrolls(
      listsThatScroll({
        above: before ? before.offsetTop + before.offsetHeight : 16,
        events: rowsHeight(lists.querySelector('.events')),
        tasks: rowsHeight(lists.querySelector('.tasks')),
        below: 12 + (foot ? foot.offsetHeight + 18 : 0),
        most: maxHeight,
        unfolded
      })
    )
  })
  // Just unfolded: as much of it as fits, and always the row that folds it again.
  useLayoutEffect(() => {
    if (!unfolded) return
    const rows = ref.current!.querySelectorAll('.find')
    rows[rows.length - 1]?.scrollIntoView({ block: 'nearest' })
    ref.current!.querySelector('.fin')?.scrollIntoView({ block: 'nearest' })
  }, [unfolded, scrolls])
  return (
    <div ref={ref} className={'lists' + (scrolls === 'all' ? ' scroll low' : '')}>
      {events && <div className="list events">{events}</div>}
      {tasks && <div className={'list tasks' + (scrolls === 'tasks' ? ' scroll' : '')}>{tasks}</div>}
    </div>
  )
}

export function Panel(props: PanelProps) {
  const { plan, now, onDone, onPick, onExtend } = props
  const ref = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)
  const [openRow, setOpenRow] = useState('')
  useSize(ref, (_, height) => props.onSize(height))
  useGlide(ref, props.open)

  const top: ReactNode[] = plan.running.map(item => (
    <Now
      key={item.event.id}
      item={item}
      failed={props.failed === item.event.id}
      closing={props.closing.includes(item.event.id)}
      onDone={onDone}
      onExtend={onExtend}
    />
  ))
  const block = plan.running.length ? 'nowb' : 'lone'
  if (plan.lead?.kind === 'task') {
    const { task, picked } = plan.lead,
      { text, clock } = dueLabel(task, now),
      closing = props.closing.includes(task.id)
    const unpick = picked
      ? {
          role: 'button',
          tabIndex: 0,
          'aria-label': say`收回 ${task.title}`,
          onClick: () => onPick(null),
          onKeyDown: (event: KeyboardEvent) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            onPick(null)
          }
        }
      : {}
    top.push(
      <div
        className={block + (picked ? ' picked' : '') + (closing ? ' closing' : '')}
        key={task.id}
        data-glide={'task:' + task.id}
      >
        <Lead colour="todo" glyph={closing ? G.check : G.todo} ring={closing ? 0 : undefined} {...unpick}>
          {task.title}
        </Lead>
        <Where
          text={
            <>
              {text} {clock && <b>{clock}</b>}
            </>
          }
        >
          <Ctl
            name={props.failed === task.id ? say`没存上，再试一次` : say`完成`}
            className={props.failed === task.id ? 'failed' : ''}
            onClick={() => onDone({ kind: 'task', id: task.id }, true)}
          >
            {props.failed === task.id ? G.again : G.check}
          </Ctl>
        </Where>
      </div>
    )
  } else if (plan.lead) {
    const { event } = plan.lead
    top.push(
      <div className={block} key={event.id} data-glide={'later:' + event.id}>
        <Lead colour={colourOf(event)} glyph={<Hands minute={minuteOf(event.start)} />}>
          {event.title}
        </Lead>
        <Where
          text={
            <>
              <Words>{startWords(startDay(event.start, now), bold(clockAt(event.start)))}</Words>
              {event.location && (
                <>
                  <br />
                  {event.location}
                </>
              )}
            </>
          }
        />
      </div>
    )
  }

  const lists = (
    <Lists
      maxHeight={props.maxHeight}
      unfolded={props.unfolded}
      events={
        plan.later.length > 0 &&
        plan.later.map(event => (
          <Row
            key={event.id}
            event={event}
            open={openRow === event.id}
            onOpen={() => setOpenRow(openRow === event.id ? '' : event.id)}
          />
        ))
      }
      tasks={
        (plan.tasks.length > 0 || props.finished.length > 0) && (
          <>
            {plan.tasks.map(task => (
              <Job
                key={task.id}
                task={task}
                now={now}
                failed={props.failed === task.id}
                closing={props.closing.includes(task.id)}
                onDone={() => onDone({ kind: 'task', id: task.id }, true)}
                onPick={() => onPick(task.id)}
                onSchedule={() => props.onSchedule(task)}
                onDrag={event => props.onDragTask(event, task)}
              />
            ))}
            {props.finished.length > 0 && (
              <button
                type="button"
                className="row fin"
                data-glide="fin"
                aria-expanded={props.unfolded}
                onClick={() => props.onUnfold(!props.unfolded)}
              >
                <Mark colour="">{G.check}</Mark>
                <b>{say`已完成`}</b>
                <span className="t due">{props.finished.length}</span>
              </button>
            )}
            {props.unfolded &&
              props.finished.map(item => (
                <div className="row find" key={item.kind + item.id} data-glide={'fin:' + item.id}>
                  <Mark colour={item.colour}>{G.check}</Mark>
                  <b className="ell">{item.title}</b>
                  <Ctl name={say`放回去 ${item.title}`} tip={say`放回去`} onClick={() => onDone(item, false)}>
                    {G.back}
                  </Ctl>
                </div>
              ))}
          </>
        )
      }
    />
  )
  // The words 正在读取 say it already.
  const turning = props.busy && !props.problem && (top.length > 0 || props.empty !== 'reading')
  const hasLists = plan.later.length + plan.tasks.length + props.finished.length > 0

  const content = (
    <>
      {top}
      {!top.length && props.empty === 'first' && (
        <div className="list first">
          <button type="button" className="row" onClick={props.onSettings}>
            <Mark colour="school">{G.link}</Mark>
            <b>{say`连接日历`}</b>
            <Go />
          </button>
          <button type="button" className="row" data-keep="" onClick={props.onNew}>
            <Mark colour="own">{G.pen}</Mark>
            <b>{say`新建日程`}</b>
            <Go />
          </button>
        </div>
      )}
      {!top.length && props.empty === 'reading' && (
        <Lead colour="" glyph={G.cal}>
          {say`正在读取`}
        </Lead>
      )}
      {!top.length && props.empty === 'nothing' && (
        <div className="none" role="img" aria-label={say`没有安排`} data-tip={say`没有安排`}>
          <Mark colour="">{G.free}</Mark>
        </div>
      )}
      {hasLists && lists}
      <div className="foot" data-glide="foot">
        <Ctl name={say`周历`} aria-pressed={props.sheet === 'week'} onClick={props.onWeek}>
          {G.cal}
        </Ctl>
        <Ctl
          name={props.problem ? say`设置，有日历没更新` : props.busy ? say`设置，正在读取` : say`设置`}
          aria-pressed={props.sheet === 'settings'}
          data-dot={props.problem ? '' : undefined}
          data-busy={turning ? '' : undefined}
          onClick={props.onSettings}
        >
          {G.set}
        </Ctl>
      </div>
    </>
  )

  return (
    <section
      ref={ref}
      className={'panel' + (near ? ' near' : '')}
      aria-label={say`现在的安排`}
      tabIndex={-1}
      style={{ maxHeight: props.maxHeight }}
      onPointerMove={event => {
        const at = !event.buttons && event.clientY - event.currentTarget.getBoundingClientRect().top < 40
        if (at !== near) setNear(at)
      }}
      onPointerLeave={() => setNear(false)}
      onPointerDown={event => {
        if (!event.button && !(event.target as Element).closest('button, input, .job, .lists, [role=button]'))
          props.onMove(event)
      }}
    >
      {content}
      <Ctl className="tuck" name={say`收起`} onClick={props.onTuck}>
        {G.tuck}
      </Ctl>
    </section>
  )
}
