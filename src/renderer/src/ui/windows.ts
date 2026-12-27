import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ChildWindow } from '../../../shared/view'

// Kept outside React: opening a name again would empty its window.
const opened = new Map<ChildWindow, Window>()

/**
 * A window of the page's own, by name (ADR 0007 A-10). The page draws into the returned
 * element; the app shows, hides and places the window. `null` where there is no such window:
 * in the browser preview, and for the sheet where it stands beside the panel.
 */
export function useChildWindow(name: ChildWindow): HTMLElement | null {
  const [root, setRoot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const { preview, oneWindow } = window.focusControls ?? {}
    if (preview || (oneWindow && name === 'sheet')) return
    let child = opened.get(name)
    if (!child || child.closed) child = window.open('about:blank', name) ?? undefined
    if (!child) return
    opened.set(name, child)
    const { document: page } = child
    page.documentElement.lang = 'zh-CN'
    page.title = 'Dayweave'
    // The same style sheet. The development server keeps styles in <style> elements and changes them.
    const dress = () => {
      page.head.querySelectorAll('[data-copy]').forEach(old => old.remove())
      for (const style of document.head.querySelectorAll('link[rel="stylesheet"], style')) {
        const copy =
          style instanceof HTMLLinkElement
            ? Object.assign(page.createElement('link'), { rel: 'stylesheet', href: style.href })
            : Object.assign(page.createElement('style'), { textContent: style.textContent })
        copy.setAttribute('data-copy', '')
        page.head.append(copy)
      }
    }
    dress()
    const watch = import.meta.env.DEV ? new MutationObserver(dress) : null
    watch?.observe(document.head, { childList: true, subtree: true, characterData: true })
    page.body.className = 'is-' + name
    let element = page.getElementById('root')
    if (!element) {
      element = page.createElement('div')
      element.id = 'root'
      page.body.append(element)
    }
    setRoot(element)
    return () => watch?.disconnect()
  }, [name])
  return root
}

/** The time, to the minute: nothing on screen changes more often (P-05: nothing moves at rest). */
export function useNow(): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let minute = Math.floor(Date.now() / 60_000)
    const look = () => {
      const next = Math.floor(Date.now() / 60_000)
      if (next === minute) return
      minute = next
      setNow(Date.now())
    }
    const timer = setInterval(look, 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** Reports the size of an element now and whenever it changes. */
export function useSize(
  ref: RefObject<HTMLElement | null>,
  report: (width: number, height: number) => void,
  on = true
) {
  const latest = useRef(report)
  latest.current = report
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || !on) return
    const look = () => latest.current(element.offsetWidth, element.offsetHeight)
    look()
    const Observer = (element.ownerDocument.defaultView as typeof globalThis | null)?.ResizeObserver ?? ResizeObserver
    const observer = new Observer(look)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, on])
}

/**
 * Names beside icon buttons: after 0.6 seconds under the pointer, at once with keyboard
 * focus. One element per window, moved about.
 */
export function useTips(root: HTMLElement | null) {
  useEffect(() => {
    if (!root) return
    const page = root.ownerDocument,
      view = page.defaultView!
    const tip = page.createElement('div')
    tip.className = 'tip'
    tip.setAttribute('role', 'tooltip')
    tip.hidden = true
    root.append(tip)
    let wait = 0
    const hide = () => {
      view.clearTimeout(wait)
      tip.hidden = true
    }
    const show = (element: Element | null) => {
      const text = element?.getAttribute('data-tip')
      if (!element || !text) return hide()
      tip.textContent = text
      tip.hidden = false
      const box = element.getBoundingClientRect(),
        { offsetWidth: width, offsetHeight: height } = tip
      const x = box.left + box.width / 2 - width / 2,
        y = box.top - height - 8 < 4 ? box.bottom + 8 : box.top - height - 8
      tip.style.left = Math.max(6, Math.min(view.innerWidth - width - 6, x)) + 'px'
      tip.style.top = Math.max(4, Math.min(view.innerHeight - height - 4, y)) + 'px'
    }
    const tipped = (event: Event) => (event.target as Element | null)?.closest?.('[data-tip]') ?? null
    const over = (event: Event) => {
      hide()
      const element = tipped(event)
      if (element) wait = view.setTimeout(() => element.isConnected && element.matches(':hover') && show(element), 600)
    }
    const focus = (event: Event) => {
      if ((event.target as Element).matches(':focus-visible')) show(tipped(event))
      else hide()
    }
    const listeners: [string, (event: Event) => void][] = [
      ['pointerover', over],
      ['pointerdown', hide],
      ['focusin', focus],
      ['focusout', hide],
      ['keydown', event => (event as KeyboardEvent).key === 'Escape' && hide()]
    ]
    for (const [type, listener] of listeners) page.addEventListener(type, listener)
    page.addEventListener('scroll', hide, true)
    page.documentElement.addEventListener('pointerleave', hide)
    return () => {
      hide()
      tip.remove()
      for (const [type, listener] of listeners) page.removeEventListener(type, listener)
      page.removeEventListener('scroll', hide, true)
      page.documentElement.removeEventListener('pointerleave', hide)
    }
  }, [root])
}

/** Longest way out of a sheet (src/shared/stage.ts), and a little. */
const LEAVE_MS = 220
/**
 * What was just closed stays drawn until its motion is over; it answers to nothing any more.
 * The screen value has changed already (ADR 0007 A-11): only the drawing waits.
 */
export function useLeaving<T>(shown: T | null, on: boolean): T | null {
  const last = useRef<T | null>(null)
  const [, gone] = useState(0)
  const open = shown !== null
  if (shown !== null) last.current = shown
  useEffect(() => {
    if (open || !last.current) return
    const timer = setTimeout(
      () => {
        last.current = null
        gone(count => count + 1)
      },
      calm() ? 0 : LEAVE_MS
    )
    return () => clearTimeout(timer)
  }, [open])
  return on && !open ? last.current : null
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** What moves inside the panel glides from its old place to its new one. Keys are `data-glide`. */
export function useGlide(ref: RefObject<HTMLElement | null>, on: boolean) {
  const places = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const next = new Map<string, number>()
    for (const element of ref.current?.querySelectorAll<HTMLElement>('[data-glide]') ?? []) {
      const key = element.dataset.glide!,
        top = element.offsetTop,
        old = places.current.get(key)
      next.set(key, top)
      if (!on || !places.current.size || calm()) continue
      const timing = { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' }
      if (old === undefined) element.animate([{ opacity: 0 }, { opacity: 1 }], timing)
      else if (Math.abs(old - top) > 1)
        element.animate([{ translate: `0 ${old - top}px` }, { translate: '0 0' }], timing)
    }
    places.current = next
  })
}
