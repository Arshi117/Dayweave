import { useRef, type PointerEvent } from 'react'
import { CalendarDays, Check, Clock3, ListTodo } from 'lucide-react'
import { edgeLightLength } from '../../../shared/focus'
import { isStripClick } from '../../../shared/focus-window-layout'
import { ResizeGrip } from './ResizeGrip'

export interface FocusCardProps {
  title: string
  /** What the card shows: a running event, a featured task, or neither. */
  kind: 'event' | 'task' | 'idle'
  /** Elapsed share of the running event, 0–1. */
  progress: number
  doneFlash: boolean
  problem: boolean
  /** Main runs the window drag from the pointer, so a short press can flip the card. */
  manualDrag: boolean
  onToggle: () => void
}

/** The card's front face: title, status badge and edge-light progress (DW-004). */
export function FocusCard({ title, kind, progress, doneFlash, problem, manualDrag, onToggle }: FocusCardProps) {
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const suppressClick = useRef(false)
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
  const running = kind === 'event'
  return (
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
          onToggle()
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onToggle()
          }
        }}
      >
        <span className={'focus-pill-marker' + (running ? ' is-active' : '')}>
          <span className="focus-status-badge">
            {doneFlash ? (
              <Check size={13} strokeWidth={2.2} />
            ) : running ? (
              <Clock3 size={12} strokeWidth={1.7} />
            ) : kind === 'task' ? (
              <ListTodo size={12} strokeWidth={1.7} />
            ) : (
              <CalendarDays size={12} strokeWidth={1.7} />
            )}
          </span>
        </span>
        <div className="focus-pill-summary">
          <span className="focus-pill-title" title={title}>
            {doneFlash ? '已完成' : title}
          </span>
        </div>
        {(running || doneFlash) && (
          <svg
            className="focus-edge"
            role="progressbar"
            aria-label="时间段已过去的比例"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={doneFlash ? 100 : Math.round(progress * 100)}
          >
            <rect className="focus-edge-track" pathLength={100} />
            <rect
              className="focus-edge-light"
              pathLength={100}
              strokeDasharray={edgeLightLength(doneFlash ? 1 : progress) + ' 100'}
            />
          </svg>
        )}
      </section>
      <ResizeGrip target="strip" edge="left" />
      <ResizeGrip target="strip" edge="right" />
    </div>
  )
}
