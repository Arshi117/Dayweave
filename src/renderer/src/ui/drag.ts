import type { PointerEvent as ReactPointerEvent } from 'react'

const SLOP = 4
/** A pointer during a drag, which may end in another window than it began in. */
export interface DragPoint {
  /** On the screen. */
  x: number
  y: number
  /** Where the inside of the window it began in starts on the screen. */
  from: { view: Window; x: number; y: number }
}
/** The same point inside a window of this app. The other windows have no frame. */
export function inside(point: DragPoint, view: Window) {
  const corner = view === point.from.view ? point.from : { x: view.screenX, y: view.screenY }
  return { x: point.x - corner.x, y: point.y - corner.y }
}

/**
 * Follows one press. Under 4 px it is a press (`tap`), then a drag, whose click is swallowed.
 * Esc and a lost pointer cancel it.
 */
export function followPointer(
  event: ReactPointerEvent<HTMLElement>,
  on: {
    start?: () => void
    move: (point: DragPoint) => void
    end: () => void
    cancel: () => void
    tap?: () => void
  }
) {
  const element = event.currentTarget,
    page = element.ownerDocument,
    { pointerId, screenX, screenY } = event
  const from = { view: page.defaultView as Window, x: screenX - event.clientX, y: screenY - event.clientY }
  let dragging = false
  const move = (next: PointerEvent) => {
    if (next.pointerId !== pointerId) return
    if (!dragging) {
      if (Math.hypot(next.screenX - screenX, next.screenY - screenY) < SLOP) return
      dragging = true
      // From here on this window hears the pointer wherever it goes.
      page.documentElement.setPointerCapture(pointerId)
      page.getSelection()?.removeAllRanges()
      on.start?.()
    }
    on.move({ x: next.screenX, y: next.screenY, from })
  }
  const stop = () => {
    page.removeEventListener('pointermove', move)
    page.removeEventListener('pointerup', up)
    page.removeEventListener('pointercancel', lost)
    page.removeEventListener('keydown', key, true)
    if (!dragging) return
    if (page.documentElement.hasPointerCapture(pointerId)) page.documentElement.releasePointerCapture(pointerId)
    const swallow = (click: Event) => {
      click.stopPropagation()
      click.preventDefault()
    }
    page.addEventListener('click', swallow, true)
    setTimeout(() => page.removeEventListener('click', swallow, true))
  }
  const up = (next: PointerEvent) => {
    if (next.pointerId !== pointerId) return
    stop()
    if (dragging) on.end()
    else on.tap?.()
  }
  const lost = () => {
    stop()
    if (dragging) on.cancel()
  }
  const key = (next: KeyboardEvent) => {
    if (next.key !== 'Escape' || !dragging) return
    next.stopPropagation()
    lost()
  }
  page.addEventListener('pointermove', move)
  page.addEventListener('pointerup', up)
  page.addEventListener('pointercancel', lost)
  page.addEventListener('keydown', key, true)
}
