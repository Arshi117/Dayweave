// Where the text goes in the taskbar (ADR 0007 A-14). Sizes here are real pixels, as
// Windows gives them; `scale` turns the design's numbers into them.

/** One button of the taskbar: what kind it is and where. Never what it says. */
export interface TaskbarPart {
  kind: string
  x: number
  y: number
  width: number
  height: number
}
export const TEXT_MAX = 240
export const TEXT_MIN = 80
export const TEXT_PAD = 12
/** Half a button, and a little: how far a new button pushes centred icons towards the text. */
export const HALF_BUTTON = 24

/**
 * The first free stretch from the left that is wide enough: at the far left with centred
 * icons, right of the weather button, or right of the last icon when they are on the left.
 * `null` when there is no such place, or when the taskbar is away or was not read.
 * `spare` is kept free besides, before the next icon: the text hears of a new button only when
 * the icons have moved already, and must not lie under them until then.
 */
export function placeText(
  parts: readonly TaskbarPart[] | null,
  screen: { x: number; y: number; width: number; height: number },
  scale: number,
  spare = 0
): { x: number; y: number; width: number; height: number } | null {
  const shown = (parts ?? []).filter(part => part.width > 0 && part.height > 0)
  if (!shown.length) return null
  const pad = TEXT_PAD * scale,
    bar = shown.reduce((a, b) => (b.height > a.height ? b : a))
  // A taskbar that hides itself slides below the screen's lower edge.
  if (bar.y + bar.height / 2 >= screen.y + screen.height) return null
  let x = screen.x + pad
  for (const part of [...shown].sort((a, b) => a.x - b.x)) {
    const room = part.x - pad - spare * scale - x
    if (room >= TEXT_MIN * scale) return { x, y: bar.y, width: Math.min(TEXT_MAX * scale, room), height: bar.height }
    x = Math.max(x, part.x + part.width + pad)
  }
  // Right of the last part is the screen's edge or something that was not read: no text.
  return null
}

export function readParts(value: unknown): TaskbarPart[] | null {
  if (!Array.isArray(value) || value.length > 500) return null
  return value.filter(
    (part): part is TaskbarPart =>
      Boolean(part) &&
      typeof part.kind === 'string' &&
      [part.x, part.y, part.width, part.height].every(side => Number.isFinite(side))
  )
}
