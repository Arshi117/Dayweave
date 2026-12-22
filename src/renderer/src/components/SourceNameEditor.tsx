import { useState } from 'react'
import { SOURCE_NAME_LIMIT, sourceNameError } from '../../../shared/source-names'

// DW-006: rename starts by double-clicking (or F2 on) a source row, so the
// editor is always open while mounted and closes through onClose.
interface Props {
  name: string
  disabled?: boolean
  onSave: (name: string) => boolean
  onClose: () => void
}

export function SourceNameEditor({ name, disabled, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(name)
  const [error, setError] = useState('')
  return (
    <form
      className="source-name-editor"
      aria-label="修改来源名称"
      onSubmit={event => {
        event.preventDefault()
        const issue = sourceNameError(draft)
        if (issue) {
          setError(issue)
          return
        }
        if (onSave(draft.trim())) onClose()
        else setError('名称未保存，请重试。')
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <label className="visually-hidden" htmlFor="source-name-edit">
        来源名称
      </label>
      <div>
        <input
          id="source-name-edit"
          autoFocus
          maxLength={SOURCE_NAME_LIMIT}
          value={draft}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? 'source-name-error' : undefined}
          onFocus={event => event.target.select()}
          onChange={event => {
            setDraft(event.target.value)
            setError('')
          }}
        />
        <button type="submit" disabled={disabled || !draft.trim()}>
          保存
        </button>
        <button type="button" disabled={disabled} onClick={onClose}>
          取消
        </button>
      </div>
      {error && (
        <p id="source-name-error" className="google-connection-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
