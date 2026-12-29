import { useEffect, useRef, type FormEvent } from 'react'
import { dateLabel, monthOf, readClock } from '../../../shared/days'
import { pickedDay, readTyped, WRONG_DATE } from '../../../shared/own-events'
import type { EventDraft } from '../../../shared/screen'
import { Ctl, G } from './glyphs'
import { Month } from './Month'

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
  today,
  onType,
  onSave,
  onCancel,
  onDelete
}: {
  draft: EventDraft
  today: string
  onType: (change: Partial<EventDraft>) => void
  onSave: () => void
  onCancel: () => void
  onDelete: () => void
}) {
  const form = useRef<HTMLFormElement>(null),
    date = useRef<HTMLInputElement>(null)
  const { allDay, first, last, title, error, typed, month } = draft
  // The window has to be in front for the typing to arrive in it.
  useEffect(() => {
    form.current?.ownerDocument.defaultView?.focus()
    form.current?.querySelector('input')?.focus({ preventScroll: true })
  }, [])
  const type = (change: Partial<EventDraft>) => onType({ error: '', askedAt: 0, ...change })
  /** The month goes away under the focus, which then belongs in its line. */
  const toLine = () => date.current?.focus({ preventScroll: true })
  const wrongDate = error === WRONG_DATE,
    wrongTime = error !== '' && !wrongDate && title.trim() !== ''
  return (
    <form
      ref={form}
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        onSave()
      }}
      onKeyDown={event => {
        if (event.key !== 'Escape' || !month) return
        // Esc closes one thing at a time: first the month.
        event.stopPropagation()
        event.preventDefault()
        onType({ month: null })
        toLine()
      }}
    >
      <Field
        name="名称"
        value={title}
        bad={error !== '' && !wrongDate && !title.trim()}
        onChange={value => type({ title: value })}
      />
      <button
        type="button"
        className="line sw allsw"
        role="switch"
        aria-checked={allDay}
        onClick={() =>
          type({ allDay: !allDay, last: first, month: allDay ? null : { ...monthOf(first), view: 'days' } })
        }
      >
        <span>全天</span>
        <i />
      </button>
      <div className={'date' + (wrongDate ? ' bad' : '')}>
        <label className="fld">
          <small>日期</small>
          <input
            ref={date}
            value={typed ?? dateLabel(first, last, today)}
            aria-label="日期"
            aria-invalid={wrongDate || undefined}
            maxLength={40}
            spellCheck={false}
            onChange={({ target }) =>
              type({ typed: target.value === dateLabel(first, last, today) ? null : target.value })
            }
            onKeyDown={event => {
              if (event.key !== 'Enter' || typed === null || event.nativeEvent.isComposing) return
              // Read first; the next press on Enter saves.
              event.preventDefault()
              onType(readTyped(draft, today) ?? { error: WRONG_DATE })
            }}
          />
        </label>
        <Ctl
          name={month ? '收起月历' : '打开月历'}
          aria-expanded={month !== null}
          onClick={() => onType({ month: month ? null : { ...monthOf(first), view: 'days' } })}
        >
          {G.cal}
        </Ctl>
      </div>
      {month && (
        <Month
          draft={draft}
          open={month}
          today={today}
          onOpen={month => onType({ month })}
          onPick={day => {
            onType(pickedDay(draft, day))
            if (!allDay) toLine()
          }}
        />
      )}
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
