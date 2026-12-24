import { useEffect, useRef, type FormEvent } from 'react'
import { DAY_NAMES, fullDay, readClock, shiftDay } from '../../../shared/days'
import type { EventDraft } from '../../../shared/screen'
import { Ctl, G } from './glyphs'

const Field = ({
  name,
  value,
  bad,
  onChange
}: {
  name: string
  value: string
  bad?: boolean
  onChange: (value: string) => void
}) => (
  <label className={'fld' + (bad ? ' bad' : '')}>
    <small>{name}</small>
    <input
      value={value}
      aria-label={name}
      aria-invalid={bad || undefined}
      maxLength={300}
      spellCheck={false}
      onChange={event => onChange(event.target.value)}
    />
  </label>
)

export function EventForm({
  draft,
  monday,
  onType,
  onTurn,
  onSave,
  onCancel,
  onDelete
}: {
  draft: EventDraft
  monday: string
  onType: (change: Partial<EventDraft>) => void
  onTurn: (weeks: number) => void
  onSave: () => void
  onCancel: () => void
  onDelete: () => void
}) {
  const form = useRef<HTMLFormElement>(null)
  const { allDay, first, last, title, error } = draft
  // The window has to be in front for the typing to arrive in it.
  useEffect(() => {
    form.current?.ownerDocument.defaultView?.focus()
    form.current?.querySelector('input')?.focus({ preventScroll: true })
  }, [])
  const type = (change: Partial<EventDraft>) => onType({ error: '', askedAt: 0, ...change })
  function pickDay(day: string) {
    // With 全天, a second day makes it a stretch of days; a third press starts again.
    if (allDay && first === last && day !== first)
      type({ first: day < first ? day : first, last: day < first ? first : day })
    else type({ first: day, last: day })
  }
  const wrongTime = error !== '' && title.trim() !== ''
  return (
    <form
      ref={form}
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        onSave()
      }}
    >
      <Field name="名称" value={title} bad={error !== '' && !title.trim()} onChange={value => type({ title: value })} />
      <button
        type="button"
        className="line sw allsw"
        role="switch"
        aria-checked={allDay}
        onClick={() => type({ allDay: !allDay, last: first })}
      >
        <span>全天</span>
        <i />
      </button>
      <div className="days" role="group" aria-label="日期">
        <Ctl name="前一周" onClick={() => onTurn(-1)}>
          {G.l}
        </Ctl>
        {DAY_NAMES.map((name, index) => {
          const day = shiftDay(monday, index),
            place =
              first === last
                ? ''
                : day === first
                  ? ' from'
                  : day === last
                    ? ' to'
                    : first < day && day < last
                      ? ' mid'
                      : ''
          return (
            <button
              type="button"
              key={day}
              className={'d7' + place}
              aria-pressed={first <= day && day <= last}
              aria-label={fullDay(day)}
              onClick={() => pickDay(day)}
            >
              <small>{name}</small>
              <b>{Number(day.slice(8))}</b>
            </button>
          )
        })}
        <Ctl name="后一周" onClick={() => onTurn(1)}>
          {G.r}
        </Ctl>
      </div>
      {allDay && first === last && <p className="more7">再点一天，连成几天</p>}
      {!allDay && (
        <div className="two">
          <Field
            name="开始"
            value={draft.start}
            bad={wrongTime && readClock(draft.start) === null}
            onChange={start => type({ start })}
          />
          <Field
            name="结束"
            value={draft.end}
            bad={wrongTime && readClock(draft.start) !== null}
            onChange={end => type({ end })}
          />
        </div>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div className="acts4">
        {draft.id !== null &&
          (draft.askedAt ? (
            <button type="button" className="main danger" onClick={onDelete}>
              删除
            </button>
          ) : (
            <Ctl name="删除" onClick={() => onType({ askedAt: performance.now() })}>
              {G.bin}
            </Ctl>
          ))}
        <span />
        <Ctl name="取消" onClick={onCancel}>
          {G.x}
        </Ctl>
        <Ctl name="保存" type="submit" data-save="">
          {G.check}
        </Ctl>
      </div>
    </form>
  )
}
