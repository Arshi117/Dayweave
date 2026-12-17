import { useEffect, useRef, type KeyboardEvent } from 'react'
import { AlertCircle, ChevronDown, Link2, MoreHorizontal, RefreshCw } from 'lucide-react'
import { APPEARANCES, type Appearance } from '../appearance'
import { SyncStatus, syncSummary, type SyncSource } from './SyncStatus'

// DW-005 (S2): one "more" popover holds sync status, connections and appearance,
// so the panel header keeps only calendar, more and close (F5, F9).
// Appearance applies on click inside the popover: no page, no back button.
export interface MoreMenuProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sources: SyncSource[]
  now: number
  syncOpen: boolean
  onSyncOpenChange: (open: boolean) => void
  settings: boolean
  onConnections: () => void
  onManage: (id: string) => void
  appearance: Appearance
  onAppearance: (next: Appearance) => void
}

export function MoreMenu({
  open,
  onOpenChange,
  sources,
  now,
  syncOpen,
  onSyncOpenChange,
  settings,
  onConnections,
  onManage,
  appearance,
  onAppearance
}: MoreMenuProps) {
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const problem = sources.some(source => source.error || source.reconnectRequired)
  const busy = sources.some(source => source.refreshing)
  const summary = syncSummary(sources, now)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpenChange(false)
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [open])
  function keyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.stopPropagation() // Escape closes this popover first, not the whole panel.
    onOpenChange(false)
    trigger.current?.focus()
  }
  return (
    <div className="focus-more" ref={root} onKeyDown={keyDown}>
      <button
        ref={trigger}
        className={'focus-more-trigger' + (problem ? ' has-error' : '')}
        aria-label="更多"
        title={problem ? '更多 · ' + summary : '更多'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="focus-more-menu"
        onClick={() => onOpenChange(!open)}
      >
        <MoreHorizontal size={15} />
        {problem && <i className="focus-more-badge" aria-hidden="true" />}
      </button>
      {open && (
        <div id="focus-more-menu" className="focus-more-menu" role="dialog" aria-label="更多">
          <button
            className={'focus-more-item' + (problem ? ' has-error' : '')}
            aria-label="同步状态"
            aria-describedby="focus-more-sync-summary"
            aria-expanded={syncOpen}
            onClick={() => onSyncOpenChange(!syncOpen)}
          >
            {problem ? <AlertCircle size={14} /> : <RefreshCw size={14} className={busy ? 'is-spinning' : undefined} />}
            <span className="focus-more-copy">
              <span>同步状态</span>
              <small id="focus-more-sync-summary">{summary}</small>
            </span>
            <ChevronDown size={13} className={'focus-more-chevron' + (syncOpen ? ' is-open' : '')} />
          </button>
          {syncOpen && <SyncStatus sources={sources} now={now} onManage={onManage} />}
          <button className="focus-more-item" aria-label="连接与导入" aria-pressed={settings} onClick={onConnections}>
            <Link2 size={14} />
            <span className="focus-more-copy">
              <span>连接与导入</span>
            </span>
          </button>
          <div className="focus-more-group">
            <span id="focus-more-appearance">外观</span>
            <div className="focus-swatches" role="radiogroup" aria-labelledby="focus-more-appearance">
              {APPEARANCES.map(option => (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  className="focus-swatch"
                  data-preview={option.id}
                  aria-checked={appearance === option.id}
                  aria-label={option.name}
                  title={option.name + ' · ' + option.description}
                  onClick={() => onAppearance(option.id)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
