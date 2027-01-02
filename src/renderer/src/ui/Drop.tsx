import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { say } from '../../../shared/language'
import { G, Mark } from './glyphs'

export const MAX_SOURCES = 10
export interface Dropped {
  files: File[]
}
const holdsFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') === true

/**
 * A file held over the panel, the week or 设置. The sheet under it is covered and takes it; with
 * `takes` 'full' it says why not. The page is never left for the file, wherever it is let go.
 */
export function Drop({
  takes,
  onDrop
}: {
  /** 'no': a file here would throw something away. */
  takes: 'yes' | 'full' | 'no'
  onDrop: (dropped: Dropped) => void
}) {
  const [over, setOver] = useState<Element | null>(null)
  const live = useRef({ takes, onDrop })
  live.current = { takes, onDrop }
  useEffect(() => {
    const sheet = (event: DragEvent) =>
      live.current.takes === 'no'
        ? null
        : ((event.target as Element).closest?.('.panel, .beside:not([inert]) .week') ?? null)
    const hold = (event: DragEvent) => {
      if (!holdsFiles(event)) return
      event.preventDefault()
      const on = sheet(event)
      event.dataTransfer!.dropEffect = on && live.current.takes === 'yes' ? 'copy' : 'none'
      setOver(on)
    }
    const leave = (event: DragEvent) => {
      // Into nothing: out of the window, or given up with Esc.
      if (!event.relatedTarget) setOver(null)
    }
    const drop = (event: DragEvent) => {
      if (!holdsFiles(event)) return
      event.preventDefault()
      setOver(null)
      const files = [...event.dataTransfer!.files]
      if (sheet(event) && live.current.takes === 'yes' && files.length) live.current.onDrop({ files })
    }
    document.addEventListener('dragenter', hold)
    document.addEventListener('dragover', hold)
    document.addEventListener('dragleave', leave)
    document.addEventListener('drop', drop)
    return () => {
      document.removeEventListener('dragenter', hold)
      document.removeEventListener('dragover', hold)
      document.removeEventListener('dragleave', leave)
      document.removeEventListener('drop', drop)
    }
  }, [])
  if (!over?.isConnected) return null
  const full = takes === 'full'
  return createPortal(
    <div className={'over6' + (full ? ' full' : '')} role="status">
      <Mark colour="">{full ? G.x : G.file}</Mark>
      <b>{full ? say`最多 ${MAX_SOURCES} 个，先移除不用的` : say`松手，先看一眼再导入`}</b>
    </div>,
    over
  )
}
