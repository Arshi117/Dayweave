import { useLayoutEffect, useRef } from 'react'
import { say } from '../../../shared/language'
import type { NowText } from '../../../shared/now'

/**
 * What is going on, written in the taskbar: no background of its own, the colour of the clock beside
 * it. The button is as wide as its words, and so is its window: beside it the taskbar is the taskbar.
 */
export function TaskbarText({
  text,
  dark,
  open,
  onPress,
  onMenu,
  onSize
}: {
  text: NowText
  dark: boolean
  open: boolean
  onPress: () => void
  onMenu: () => void
  /** The width the words would take if there were room. */
  onSize?: (width: number) => void
}) {
  const { lines, more } = text,
    said = lines.map(line => [line.title, line.time].filter(Boolean).join(say`，`)).join(say`；`)
  const ref = useRef<HTMLButtonElement>(null),
    words = JSON.stringify(text)
  useLayoutEffect(() => {
    const button = ref.current
    if (!button || !onSize) return
    const look = () => {
      button.classList.add('free')
      const { width } = button.getBoundingClientRect()
      button.classList.remove('free')
      if (width) onSize(width)
    }
    look()
    // The style sheet of this window may come after the words.
    const view = button.ownerDocument.defaultView
    view?.addEventListener('resize', look)
    button.ownerDocument.addEventListener('load', look, true)
    return () => {
      view?.removeEventListener('resize', look)
      button.ownerDocument.removeEventListener('load', look, true)
    }
  }, [words, onSize])
  return (
    <button
      ref={ref}
      type="button"
      className={'tbt' + (dark ? ' tdark' : '')}
      aria-expanded={open}
      aria-label={said + (more ? say`，还有 ${more} 项` : '')}
      onClick={onPress}
      onContextMenu={event => {
        event.preventDefault()
        onMenu()
      }}
    >
      {lines.length > 1 ? (
        lines.map((line, index) => (
          <span key={index}>
            <b className="ell">{line.title}</b>
            <em>
              {line.time}
              {index > 0 && more > 0 && say`，还有 ${more} 项`}
            </em>
          </span>
        ))
      ) : (
        <>
          <b className="ell">{lines[0].title}</b>
          {lines[0].time && <em>{lines[0].time}</em>}
        </>
      )}
    </button>
  )
}
