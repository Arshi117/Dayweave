import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'

/** Drawn on a 28 px disc, all with the same line. */
export const G = {
  todo: (
    <g className="ring">
      <circle cx="14" cy="14" r="6.6" />
      <path className="tickmark" d="M11 14.2l2.2 2.2 3.9-4.4" />
    </g>
  ),
  check: <path d="M9 14.4l3.4 3.4L19 11" />,
  link: <path d="M14 9v10M9 14h10" />,
  plus: <path d="M14 9v10M9 14h10" />,
  cal: (
    <>
      <rect x="8.5" y="9.4" width="11" height="10" rx="2.2" />
      <path d="M8.5 13h11M11.8 7.8v2.6M16.2 7.8v2.6" />
    </>
  ),
  up: <path d="M9.4 16.2l4.6-4.6 4.6 4.6" />,
  down: <path d="M9.4 12l4.6 4.6 4.6-4.6" />,
  l: <path d="M15.8 9.4L11.2 14l4.6 4.6" />,
  r: <path d="M12.2 9.4l4.6 4.6-4.6 4.6" />,
  tuck: <path d="M9.4 14h9.2" />,
  back: <path d="M10.6 8.6L7.8 11.4l2.8 2.8M8.2 11.4h7a4.1 4.1 0 0 1 0 8.2h-3.4" />,
  set: (
    <>
      <path d="M8.4 11h5.4M18 11h1.6M8.4 17h1.6M14.2 17h5.4" />
      <circle cx="15.9" cy="11" r="2" />
      <circle cx="12.1" cy="17" r="2" />
    </>
  ),
  sched: (
    <path d="M19.5 13.4v-2a2.2 2.2 0 0 0-2.2-2.2h-6.6a2.2 2.2 0 0 0-2.2 2.2v5.6a2.2 2.2 0 0 0 2.2 2.2h2.4M8.5 12.8h11M11.8 7.8v2.4M16.2 7.8v2.4M17.8 15.6v5M15.3 18.1h5" />
  ),
  free: (
    <>
      <rect x="8.4" y="9" width="11.2" height="10.8" rx="2.3" />
      <path d="M8.4 12.5h11.2M11.6 7.6v2.4M16.4 7.6v2.4M11.8 16l1.6 1.6 2.9-3" />
    </>
  ),
  file: <path d="M10 8.4h5.2l3.4 3.4v7.8H10zM15 8.6v3.6h3.4" />,
  web: (
    <>
      <circle cx="14" cy="14" r="5.8" />
      <path d="M8.4 14h11.2M14 8.2c-3.4 3.6-3.4 8 0 11.6M14 8.2c3.4 3.6 3.4 8 0 11.6" />
    </>
  ),
  again: <path d="M18.8 11.2A5.6 5.6 0 1 0 19.6 14M19 8.4v3h-3" />,
  x: <path d="M10 10l8 8M18 10l-8 8" />,
  bin: <path d="M9 10.4h10M12 10.2V8.6h4v1.6M10.4 10.6l.6 8.6h6l.6-8.6" />,
  pen: <path d="M9.4 18.6l.6-2.8 6.6-6.6 2.2 2.2-6.6 6.6z" />
}

/** A small clock whose hands stand at the start time. */
export function Hands({ minute }: { minute: number }) {
  const at = (turn: number, length: number) =>
    `L${(14 + length * Math.sin(turn * 2 * Math.PI)).toFixed(2)} ${(14 - length * Math.cos(turn * 2 * Math.PI)).toFixed(2)}`
  return <path d={`M14 14${at((minute % 720) / 720, 4.6)}M14 14${at((minute % 60) / 60, 7)}`} />
}

/** `ring`: 0 to 1 of the outer ring. */
export function Disc({ children, ring }: { children: ReactNode; ring?: number }) {
  return (
    <svg className="disc" viewBox="0 0 28 28" aria-hidden="true">
      <circle className="face" cx="14" cy="14" r="14" />
      {ring !== undefined && (
        <circle
          className="arc"
          cx="14"
          cy="14"
          r="12.8"
          pathLength="100"
          strokeDasharray={`${Math.max(2, ring * 100).toFixed(1)} 100`}
          transform="rotate(-90 14 14)"
        />
      )}
      <g>{children}</g>
    </svg>
  )
}

/** What a colour says: where something comes from (P-09). */
export type Colour = 'school' | 'own' | 'todo' | ''
export const Mark = ({ colour, children, ring }: { colour: Colour; children: ReactNode; ring?: number }) => (
  <i className={'mk ' + colour}>
    <Disc ring={ring}>{children}</Disc>
  </i>
)

/** A round button with a glyph, or with a short text such as +15. Its name shows after 0.6 seconds. */
export function Ctl({
  name,
  tip = name,
  children,
  className = '',
  text = false,
  ring,
  ...rest
}: {
  name: string
  tip?: string
  text?: boolean
  ring?: number
  children: ReactNode
  className?: string
  style?: CSSProperties
  [data: `data-${string}`]: unknown
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={('ctl ' + className).trim()} aria-label={name} data-tip={tip} {...rest}>
      {text ? <b className="num">{children}</b> : <Disc ring={ring}>{children}</Disc>}
    </button>
  )
}

export const Go = () => (
  <i className="go">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 7l5 5-5 5" />
    </svg>
  </i>
)

/** A long name splits at the colon: the part people look for first, the rest quieter. */
export function Title({ children }: { children: string }) {
  const at = children.indexOf('：')
  if (at <= 0 || at === children.length - 1) return <>{children}</>
  return (
    <>
      {children.slice(0, at)}
      <small className="sub">{children.slice(at + 1)}</small>
    </>
  )
}

/** A value that stands out in a sentence, wherever the language puts it; `Words` draws it. */
export const bold = (value: string | number): string => `\u0001${value}\u0002`
export const Words = ({ children }: { children: string }) =>
  // eslint-disable-next-line no-control-regex
  children.split(/\u0001(.*?)\u0002/).map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part))

/** Beside something that unfolds; turned over while it is open. */
export const Fold = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 10l5 5 5-5" />
  </svg>
)
