import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { SOURCE_NAME_LIMIT, sourceNameError } from '../../../shared/source-names'

interface Props { name: string; disabled?: boolean; onSave: (name: string) => boolean }

export function SourceNameEditor({ name, disabled, onSave }: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [error, setError] = useState('')
  function cancel() { setEditing(false); setError('') }
  if (!editing) return <button className="source-name-edit" disabled={disabled} aria-label="修改来源名称" title="修改来源名称"
    onClick={() => { setDraft(name); setError(''); setEditing(true) }}><Pencil size={12} /></button>
  return <form className="source-name-editor" aria-label="修改来源名称" onSubmit={event => {
    event.preventDefault()
    const issue = sourceNameError(draft)
    if (issue) { setError(issue); return }
    if (onSave(draft.trim())) cancel()
    else setError('名称未保存，请重试。')
  }} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); cancel() } }}>
    <label className="visually-hidden" htmlFor="source-name-edit">来源名称</label>
    <div><input id="source-name-edit" autoFocus maxLength={SOURCE_NAME_LIMIT} value={draft} disabled={disabled}
      aria-invalid={Boolean(error) || undefined} aria-describedby={error ? 'source-name-error' : undefined}
      onChange={event => { setDraft(event.target.value); setError('') }} />
      <button type="submit" disabled={disabled || !draft.trim()}>保存</button><button type="button" disabled={disabled} onClick={cancel}>取消</button></div>
    {error && <p id="source-name-error" className="google-connection-error" role="alert">{error}</p>}
  </form>
}
