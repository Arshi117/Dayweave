import type { NowText } from '../../../shared/now'

/** What is going on, written in the taskbar: no background of its own, the colour of the clock beside it. */
export function TaskbarText({
  text,
  dark,
  open,
  onPress,
  onMenu
}: {
  text: NowText
  dark: boolean
  open: boolean
  onPress: () => void
  onMenu: () => void
}) {
  const { lines, more } = text,
    said = lines.map(line => [line.title, line.time].filter(Boolean).join('，')).join('；')
  return (
    <button
      type="button"
      className={'tbt' + (dark ? ' tdark' : '')}
      aria-expanded={open}
      aria-label={said + (more ? `，还有 ${more} 项` : '')}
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
              {index > 0 && more > 0 && `，还有 ${more} 项`}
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
