import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AlertCircle, Check, ChevronDown, ChevronRight, Plus, RefreshCw } from 'lucide-react'
import type { SubscriptionSnapshot } from '../../../shared/focus'
import type { GoogleCalendarState } from '../../../shared/google-calendar'
import type { MicrosoftTodoState } from '../../../shared/imports'
import { identifyImportLink, importLinkInputError, type CalendarLinksState } from '../../../shared/import-links'
import { GoogleConnection } from './GoogleConnection'
import { MicrosoftTodoConnection } from './TaskConnections'
import { CalendarFileImport } from './CalendarFileImport'
import { calendarLinkName, SOURCE_NAME_LIMIT, sourceNameError, type SourceNames } from '../../../shared/source-names'
import { SourceNameEditor } from './SourceNameEditor'
import { syncedAgo } from './SyncStatus'

// DW-006 (S3): one list instead of nested pages. The link field and a "+" menu
// sit on top, sources expand in place, and provider setup or file preview opens
// one sheet whose "完成" is the only way back (the panel's own hides meanwhile).
interface Props {
  initialView?: string
  google: GoogleCalendarState
  feed: SubscriptionSnapshot
  ticktick: SubscriptionSnapshot
  microsoft: MicrosoftTodoState
  links: CalendarLinksState
  onGoogle: (value: GoogleCalendarState) => void
  onFeed: (value: SubscriptionSnapshot) => void
  onTickTick: (value: SubscriptionSnapshot) => void
  onMicrosoft: (value: MicrosoftTodoState) => void
  onLinks: (value: CalendarLinksState) => void
  sourceNames: SourceNames
  onRename: (id: string, name: string) => boolean
  hiddenSources: readonly string[]
  onVisibility: (id: string, visible: boolean) => boolean
  now: number
}
type Sheet = 'file' | `file:${string}` | 'google' | 'microsoft'
interface Row {
  id: string
  name: string
  error: string
  lastSynced: number | null
  refreshing: boolean
  kind: 'google' | 'microsoft' | 'file' | 'feed'
  reconnect?: boolean
  warnings?: string[]
  count?: number
}

export function ImportConnections({
  initialView = 'home',
  google,
  feed,
  ticktick,
  microsoft,
  links,
  onGoogle,
  onFeed,
  onTickTick,
  onMicrosoft,
  onLinks,
  sourceNames,
  onRename,
  hiddenSources,
  onVisibility,
  now
}: Props) {
  const [address, setAddress] = useState(''),
    [pending, setPending] = useState(false)
  const [importName, setImportName] = useState<string | null>(null)
  const [error, setError] = useState(''),
    [message, setMessage] = useState('')
  const [invalidAddress, setInvalidAddress] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [open, setOpen] = useState<string | null>(initialView === 'home' ? null : initialView)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [linkedPdf, setLinkedPdf] = useState<File | null>(null)
  const [linkedName, setLinkedName] = useState<string | null>(null)
  const addMenu = useRef<HTMLSpanElement>(null)
  const addTrigger = useRef<HTMLButtonElement>(null)
  const detected = useMemo(() => identifyImportLink(address), [address])
  const fallback = google.connected && /(^|\.)google\.com$/i.test(feed.sourceLabel)
  const rows: Row[] = [
    ...(google.connected
      ? [
          {
            id: 'google',
            kind: 'google' as const,
            name: sourceNames.google || 'Google 日历',
            error: google.error,
            lastSynced: google.lastSynced,
            refreshing: google.refreshing,
            reconnect: google.reconnectRequired,
            count: google.calendars.filter(calendar => calendar.selected).length
          }
        ]
      : []),
    ...(feed.configured
      ? [
          {
            id: 'legacy',
            kind: 'feed' as const,
            name: (sourceNames.legacy || feed.calendarName || '日历订阅') + (fallback ? '（备用）' : ''),
            error: feed.error,
            lastSynced: feed.lastSynced,
            refreshing: feed.refreshing,
            warnings: feed.importWarnings
          }
        ]
      : []),
    ...(ticktick.configured
      ? [
          {
            id: 'ticktick',
            kind: 'feed' as const,
            name: sourceNames.ticktick || ticktick.calendarName || 'TickTick',
            error: ticktick.error,
            lastSynced: ticktick.lastSynced,
            refreshing: ticktick.refreshing,
            warnings: ticktick.importWarnings
          }
        ]
      : []),
    ...(microsoft.connected
      ? [
          {
            id: 'microsoft',
            kind: 'microsoft' as const,
            name: sourceNames.microsoft || 'Microsoft To Do',
            error: microsoft.error,
            lastSynced: microsoft.lastSynced,
            refreshing: microsoft.refreshing,
            reconnect: microsoft.reconnectRequired,
            count: microsoft.lists.filter(list => list.selected).length
          }
        ]
      : []),
    ...links.sources.map(source => ({
      id: source.id,
      kind: source.kind === 'file' ? ('file' as const) : ('feed' as const),
      name: sourceNames[source.id] || calendarLinkName(source),
      error: source.snapshot.error,
      lastSynced: source.snapshot.lastSynced,
      refreshing: source.snapshot.refreshing,
      warnings: source.snapshot.importWarnings
    }))
  ]
  const busy = pending || google.authorizing || microsoft.authorizing
  const authorizing = google.authorizing || microsoft.authorizing
  const visibleError = error || links.error
  useEffect(() => {
    if (!addOpen) return
    const outside = (event: PointerEvent) => {
      if (!addMenu.current?.contains(event.target as Node)) setAddOpen(false)
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [addOpen])
  function clearFeedback() {
    setError('')
    setInvalidAddress(false)
    setMessage('')
    if (links.error) onLinks({ ...links, error: '' })
  }
  function openSheet(next: Sheet) {
    setAddOpen(false)
    setRenaming(null)
    if (next !== 'file') {
      setLinkedPdf(null)
      setLinkedName(null)
    }
    setSheet(next)
    clearFeedback()
  }
  function closeSheet(reveal?: string) {
    setSheet(null)
    setLinkedPdf(null)
    setLinkedName(null)
    clearFeedback()
    if (reveal) setOpen(reveal)
  }
  function addKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !addOpen) return
    event.stopPropagation() // Escape closes this menu first, not the panel.
    setAddOpen(false)
    addTrigger.current?.focus()
  }
  function validateAddress() {
    const issue = importLinkInputError(address)
    setInvalidAddress(Boolean(issue))
    if (issue) {
      setError(issue)
      setMessage('')
    }
    return !issue
  }
  async function connect() {
    const api = window.focusControls
    if (busy) return
    if (!validateAddress() || !detected) return
    if (importName !== null && sourceNameError(importName)) {
      setError(sourceNameError(importName))
      return
    }
    if (!api) {
      setError('暂时无法连接，请重启 Dayweave 后重试。')
      return
    }
    setError('')
    setMessage('')
    if (detected.provider === 'ticktick' && detected.mode === 'account') {
      setError('这是 TickTick 网页或分享链接。请在 TickTick 中复制“订阅到其他日历”的链接。')
      return
    }
    if (
      detected.mode === 'account' &&
      ((detected.provider === 'google' && !google.configured) ||
        (detected.provider === 'microsoft' && !microsoft.configured))
    ) {
      setError('此版本暂时无法连接该账号，请更新应用。')
      return
    }
    setPending(true)
    try {
      if (detected.mode === 'feed') {
        const result = await api.addCalendarLink(address)
        if (!result) throw new Error('Unavailable bridge')
        onLinks({ sources: result.sources, error: result.error })
        if (result.error) setError(result.error)
        else if (result.pdf) {
          const bytes = Uint8Array.from(atob(result.pdf.base64), character => character.charCodeAt(0))
          const name = importName?.trim() || null
          setImportName(null)
          setAddress('')
          openSheet('file')
          setLinkedPdf(new File([bytes], result.pdf.name, { type: 'application/pdf' }))
          setLinkedName(name)
        } else {
          setAddress('')
          setImportName(null)
          if (result.addedId) setOpen(result.addedId)
          if (importName !== null && result.addedId && !onRename(result.addedId, importName))
            setError('来源已添加，但名称未保存。双击名称可重试。')
          else setMessage('来源已添加，安排会自动更新。')
        }
      } else if (detected.provider === 'google') {
        const result = await (google.connected && !google.reconnectRequired ? api.refreshGoogle() : api.connectGoogle())
        if (!result) throw new Error('Unavailable bridge')
        onGoogle(result)
        if (result.error) setError(result.error)
        else if (result.connected) {
          setAddress('')
          setImportName(null)
          setOpen('google')
          if (importName !== null && !onRename('google', importName))
            setError('Google 日历已连接，但名称未保存。双击名称可重试。')
          else setMessage('Google 日历已连接。')
        }
      } else if (detected.provider === 'microsoft') {
        const result = await (microsoft.connected && !microsoft.reconnectRequired
          ? api.refreshMicrosoft()
          : api.connectMicrosoft())
        if (!result) throw new Error('Unavailable bridge')
        onMicrosoft(result)
        if (result.error) setError(result.error)
        else if (result.connected) {
          setAddress('')
          setImportName(null)
          setOpen('microsoft')
          if (importName !== null && !onRename('microsoft', importName))
            setError('微软待办已连接，但名称未保存。双击名称可重试。')
          else setMessage('微软待办已连接。')
        }
      }
    } catch {
      setError('连接未完成，请重试。')
    } finally {
      setPending(false)
    }
  }
  // Retry after a failure, sign in again, or remove/disconnect one source.
  async function sourceAction(row: Row, kind: 'retry' | 'reconnect' | 'remove') {
    const api = window.focusControls
    if (!api || busy) return
    setPending(true)
    clearFeedback()
    try {
      if (row.id === 'google') {
        const result = await (kind === 'retry'
          ? api.refreshGoogle()
          : kind === 'reconnect'
            ? api.connectGoogle()
            : api.disconnectGoogle())
        if (!result) throw new Error('Unavailable bridge')
        onGoogle(result)
        if (result.error) {
          setError(result.error)
          return
        }
      } else if (row.id === 'microsoft') {
        const result = await (kind === 'retry'
          ? api.refreshMicrosoft()
          : kind === 'reconnect'
            ? api.connectMicrosoft()
            : api.disconnectMicrosoft())
        if (!result) throw new Error('Unavailable bridge')
        onMicrosoft(result)
        if (result.error) {
          setError(result.error)
          return
        }
      } else if (row.id === 'legacy') {
        const result = await (kind === 'remove' ? api.removeSubscription() : api.refreshSubscription())
        if (!result) throw new Error('Unavailable bridge')
        onFeed(result)
        if (result.error) {
          setError(result.error)
          return
        }
      } else if (row.id === 'ticktick') {
        const result = await (kind === 'remove' ? api.removeTickTick() : api.refreshTickTick())
        if (!result) throw new Error('Unavailable bridge')
        onTickTick(result)
        if (result.error) {
          setError(result.error)
          return
        }
      } else {
        const result = await (kind === 'remove' ? api.removeCalendarLink(row.id) : api.refreshCalendarLink(row.id))
        if (!result) throw new Error('Unavailable bridge')
        onLinks(result)
        if (result.error) {
          setError(result.error)
          return
        }
      }
      if (kind === 'remove') {
        setOpen(null)
        onVisibility(row.id, true)
      }
    } catch {
      setError('操作未完成，请重试。')
    } finally {
      setPending(false)
    }
  }
  function startRename(id: string) {
    if (!busy) {
      setOpen(id)
      setRenaming(id)
    }
  }
  function endRename(id: string) {
    setRenaming(null)
    requestAnimationFrame(() => document.getElementById('source-toggle-' + id)?.focus())
  }
  function status(row: Row) {
    if (row.reconnect) return '需重新登录'
    if (row.error) return '需要检查'
    if (row.refreshing) return '正在更新'
    if (row.kind === 'file') return '本地文件'
    return syncedAgo(row.lastSynced, now)
  }
  const sheetTitle =
    sheet === 'file'
      ? '导入文件'
      : sheet?.startsWith('file:')
        ? '替换文件'
        : sheet === 'google'
          ? sourceNames.google || 'Google 日历'
          : sheet === 'microsoft'
            ? sourceNames.microsoft || 'Microsoft To Do'
            : ''
  if (sheet)
    return (
      <section className="import-connections is-sheet" aria-label="统一导入">
        <div className="connection-sheet" role="group" aria-labelledby="connection-sheet-title">
          <header className="connection-sheet-header">
            <strong id="connection-sheet-title" title={sheetTitle}>
              {sheetTitle}
            </strong>
            <button
              className="connection-sheet-close"
              title="回到来源列表"
              disabled={pending}
              onClick={() => closeSheet()}
            >
              完成
            </button>
          </header>
          {sheet === 'file' || sheet.startsWith('file:') ? (
            <CalendarFileImport
              key={sheet}
              initialPdf={linkedPdf}
              replaceId={sheet.startsWith('file:') ? sheet.slice(5) : undefined}
              onState={onLinks}
              onDone={id => {
                const name = linkedName
                closeSheet(id)
                if (name && !onRename(id, name)) setError('来源已添加，但名称未保存。双击名称可重试。')
              }}
            />
          ) : sheet === 'google' ? (
            <GoogleConnection state={google} onState={onGoogle} />
          ) : (
            <MicrosoftTodoConnection state={microsoft} onState={onMicrosoft} />
          )}
          {visibleError && (
            <p className="google-connection-error" role="alert">
              {visibleError}
            </p>
          )}
        </div>
      </section>
    )
  return (
    <section className="import-connections" aria-label="统一导入">
      <form
        onSubmit={event => {
          event.preventDefault()
          void connect()
        }}
      >
        <label className="visually-hidden" htmlFor="import-address">
          日历、课表 PDF 或待办链接
        </label>
        <div className="unified-import-input">
          <input
            id="import-address"
            type="password"
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            value={address}
            placeholder="粘贴日程链接（https://…）"
            aria-invalid={invalidAddress || undefined}
            aria-describedby={visibleError ? 'import-link-feedback' : undefined}
            onBlur={() => {
              if (address.trim() && !busy) validateAddress()
            }}
            onChange={event => {
              const value = event.target.value
              if (!value.trim() || identifyImportLink(value)?.label !== detected?.label) setImportName(null)
              setAddress(value)
              clearFeedback()
            }}
          />
          <button type="submit" disabled={!address.trim() || busy}>
            {pending ? '读取中' : '添加'}
          </button>
          <span className="connection-add" ref={addMenu} onKeyDown={addKeyDown}>
            <button
              type="button"
              ref={addTrigger}
              className="connection-add-trigger"
              aria-label="更多添加方式"
              title="更多添加方式"
              disabled={busy}
              aria-haspopup="true"
              aria-expanded={addOpen}
              aria-controls="connection-add-menu"
              onClick={() => setAddOpen(!addOpen)}
            >
              <Plus size={14} />
            </button>
            {addOpen && (
              <span id="connection-add-menu" className="connection-add-menu" role="group" aria-label="添加方式">
                <button type="button" onClick={() => openSheet('file')}>
                  导入文件（.ics / PDF）
                </button>
                <button type="button" onClick={() => openSheet('google')}>
                  连接 Google 日历
                </button>
                <button type="button" onClick={() => openSheet('microsoft')}>
                  连接 Microsoft To Do
                </button>
              </span>
            )}
          </span>
        </div>
        {detected && !(detected.provider === 'ticktick' && detected.mode === 'account') && (
          <div className="import-source-name">
            <label htmlFor="import-source-name">来源名称</label>
            <input
              id="import-source-name"
              value={importName ?? detected.label}
              maxLength={SOURCE_NAME_LIMIT}
              disabled={busy}
              onChange={event => {
                setImportName(event.target.value)
                setError('')
              }}
            />
          </div>
        )}
      </form>
      {visibleError && (
        <p id="import-link-feedback" className="unified-import-error google-connection-error" role="alert">
          <AlertCircle size={12} aria-hidden="true" />
          <span>{visibleError}</span>
        </p>
      )}
      {authorizing && (
        <div className="google-auth-wait">
          <span>请在浏览器中完成账号授权…</span>
          <button
            onClick={() => {
              void (google.authorizing ? window.focusControls?.cancelGoogle() : window.focusControls?.cancelMicrosoft())
            }}
          >
            取消
          </button>
        </div>
      )}
      {message && (
        <p className="unified-import-success" role="status">
          <Check size={12} />
          {message}
        </p>
      )}
      <p className="unified-import-summary">
        <i className={rows.length ? 'is-connected' : ''} />
        {rows.length ? '已连接 ' + rows.length + ' 个来源' : '尚未连接来源'}
      </p>
      <div className="unified-source-list">
        {rows.length ? (
          rows.map(row => {
            const expanded = open === row.id,
              visible = !hiddenSources.includes(row.id)
            return (
              <div
                key={row.id}
                className={
                  'unified-source-row' + (expanded ? ' is-open' : '') + (row.error || row.reconnect ? ' has-error' : '')
                }
              >
                {renaming === row.id ? (
                  <SourceNameEditor
                    name={sourceNames[row.id] || row.name.replace(/（备用）$/, '')}
                    disabled={busy}
                    onSave={name => onRename(row.id, name)}
                    onClose={() => endRename(row.id)}
                  />
                ) : (
                  <button
                    id={'source-toggle-' + row.id}
                    className="unified-source-toggle"
                    aria-expanded={expanded}
                    aria-controls={'source-detail-' + row.id}
                    aria-keyshortcuts="F2"
                    title="双击名称可改名"
                    onClick={event => {
                      if (event.detail < 2) setOpen(expanded ? null : row.id)
                    }}
                    onDoubleClick={() => startRename(row.id)}
                    onKeyDown={event => {
                      if (event.key === 'F2') {
                        event.preventDefault()
                        startRename(row.id)
                      }
                    }}
                  >
                    <i className="source-chip" data-kind={row.kind} aria-hidden="true" />
                    <strong>{row.name}</strong>
                    <small>
                      {(row.error || row.reconnect) && <AlertCircle size={11} aria-hidden="true" />}
                      {status(row)}
                    </small>
                    <ChevronDown size={13} className="source-chevron" aria-hidden="true" />
                  </button>
                )}
                {expanded && (
                  <div id={'source-detail-' + row.id} className="unified-source-detail">
                    <div className="source-setting">
                      <span id={'source-visible-' + row.id}>在日历中显示</span>
                      <button
                        className="source-switch"
                        role="switch"
                        aria-checked={visible}
                        aria-labelledby={'source-visible-' + row.id}
                        disabled={busy}
                        onClick={() => {
                          onVisibility(row.id, !visible)
                        }}
                      />
                    </div>
                    {row.kind === 'google' && (
                      <div className="source-setting">
                        <span>包含的日历</span>
                        <button className="source-link" disabled={busy} onClick={() => openSheet('google')}>
                          {row.count} 个<ChevronRight size={12} />
                        </button>
                      </div>
                    )}
                    {row.kind === 'microsoft' && (
                      <div className="source-setting">
                        <span>包含的清单</span>
                        <button className="source-link" disabled={busy} onClick={() => openSheet('microsoft')}>
                          {row.count} 个<ChevronRight size={12} />
                        </button>
                      </div>
                    )}
                    {row.kind === 'file' && (
                      <div className="source-setting">
                        <span>本地文件，不会自动同步</span>
                        <button className="source-link" disabled={busy} onClick={() => openSheet(`file:${row.id}`)}>
                          替换文件
                          <ChevronRight size={12} />
                        </button>
                      </div>
                    )}
                    {row.reconnect ? (
                      <div className="source-setting has-error">
                        <span>登录已过期</span>
                        <button
                          className="source-link"
                          disabled={busy}
                          onClick={() => {
                            void sourceAction(row, 'reconnect')
                          }}
                        >
                          重新登录
                        </button>
                      </div>
                    ) : row.error ? (
                      <div className="source-setting has-error">
                        <span role="alert">{row.error}</span>
                        <button
                          className="source-link"
                          disabled={busy || row.refreshing}
                          onClick={() => {
                            void sourceAction(row, 'retry')
                          }}
                        >
                          <RefreshCw size={11} />
                          重试
                        </button>
                      </div>
                    ) : null}
                    {row.warnings?.map(warning => (
                      <p key={warning} className="source-warning" role="status">
                        {warning}
                      </p>
                    ))}
                    <div className="source-setting">
                      <span className="source-hint">双击名称可改名</span>
                      <button
                        className="source-link is-danger"
                        disabled={busy || row.refreshing}
                        onClick={() => {
                          void sourceAction(row, 'remove')
                        }}
                      >
                        {row.kind === 'google' || row.kind === 'microsoft' ? '断开' : '移除'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        ) : (
          <p className="unified-source-empty">粘贴链接，或点“+”导入文件、连接账号后，来源会出现在这里。</p>
        )}
      </div>
    </section>
  )
}
