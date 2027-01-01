import type { FocusControls } from '../shared/bridge'
import {
  clampWeek,
  EDGE,
  GAP,
  NEAR_EDGE,
  PANEL_WIDTH,
  placeWindows,
  readPanelSettings,
  settle,
  WEEK_SIZE,
  writePanelSettings,
  type PanelSettings,
  type Point,
  type Rect
} from '../shared/panel-place'
import {
  atPanel,
  along,
  between,
  CLOSING,
  HERE,
  IN_ICON,
  OPENING,
  RADIUS,
  SHEET_IN,
  SHEET_OUT,
  standAt,
  type Look as Drawn,
  type Move,
  type Stand
} from '../shared/stage'
import { HALF_BUTTON, placeText } from '../shared/taskbar-text'
import { trayPixels } from '../shared/tray-icon'
import { pickedLook, type Press, type Status, type Surroundings, type Updates, type View } from '../shared/view'
import { ask, hear, type Around, type Piece } from './rust'

// The windows' side of the bridge for the Tauri app. The rules (places, motion, the icon's
// picture, the text's place) are in src/shared; Rust owns the window, the glass, the tray and
// the taskbar and only does as it is told. This holds what is between them: what stands where
// now, and which motion is under way.

type Name = 'sheet' | 'panel'
const NAMES = ['sheet', 'panel'] as const
/** Page and glass both start this long after they are told, so that both know in time. */
const LEAD_MS = 24

interface Run extends Move {
  from: Drawn
  to: Drawn
  /** On the system's clock. */
  at: number
}
interface Actor {
  /** Its last motion; at `run.to` when that is over. */
  run: Run
  animation: Animation | null
  /** Where it stands or stood last, in the window. */
  place: Rect | null
}
const resting = (to: Drawn): Run => ({ from: to, to, at: 0, ms: 0, curve: OPENING.curve })
const element = (name: Name) => document.querySelector<HTMLElement>(name === 'panel' ? '.panel' : '.beside')
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function shellControls(): Pick<
  FocusControls,
  | 'setView'
  | 'setStatus'
  | 'sizeText'
  | 'dragPanel'
  | 'nudgePanel'
  | 'sizeWeek'
  | 'setLook'
  | 'setGlass'
  | 'openWindowsPage'
  | 'startup'
  | 'setLanguage'
  | 'shortcuts'
  | 'updates'
  | 'onUpdates'
  | 'showIcon'
  | 'quitMenu'
  | 'getSurroundings'
  | 'onSurroundings'
  | 'onPress'
> {
  let around: Around = {
    screens: [],
    systemDark: false,
    taskbarDark: false,
    glass: false,
    transparency: true,
    icon: null
  }
  let view: View = { open: false, opener: 'icon', sheet: null, panelHeight: 0, sheetSize: { width: 0, height: 0 } }
  let status: Status | null = null,
    drawn = ''
  // These come back at the next start.
  let moved: Point | null = null,
    week = { ...WEEK_SIZE },
    look: PanelSettings['look'] = 'system',
    keeping = 0
  /** The last of many changes, such as while the week is being sized, is the one that is kept. */
  function keep() {
    clearTimeout(keeping)
    keeping = window.setTimeout(
      () => void ask('keep', JSON.parse(writePanelSettings({ moved, week, look }))).catch(report),
      200
    )
  }
  /** The panel was dragged back to one of its own places, for as long as it is open. */
  let settledAt: View['opener'] | null = null
  let held: Point | null = null,
    pointer: Point = { x: 0, y: 0 }
  let stand: Stand | null = null,
    scale = 1,
    sheetSide: Surroundings['sheetSide'] = 'left',
    sheetKind: View['sheet'] = null,
    textPlace: Rect | null = null,
    /** Where there is room for the text, for which reading of the taskbar, and how wide its words are. */
    textRoom: { list: number; place: Rect | null; scale: number } | null = null,
    textWidth = 0,
    told = '',
    glassWas = false
  /** Rust has told how the screen is; before that there is no place for anything. */
  let started = false
  let open = false,
    /** Counts openings and closings; what waits for a frame gives up when it is not the last. */
    turn = 0,
    waiting = false
  const actors: Record<Name, Actor> = {
    sheet: { run: resting(IN_ICON), animation: null, place: null },
    panel: { run: resting(IN_ICON), animation: null, place: null }
  }
  const surroundingsHeard = new Set<(value: Surroundings) => void>(),
    pressHeard = new Set<(press: Press) => void>(),
    updatesHeard = new Set<(now: Updates) => void>()

  // ---- places ----
  /** The screen the panel is on, in its own pixels of the page. */
  function home() {
    const primary = around.screens.find(screen => screen.primary) ?? around.screens[0]
    const at = moved && { x: (moved.x + PANEL_WIDTH / 2) * scale, y: (moved.y + 20) * scale }
    const screen =
      (at &&
        around.screens.find(
          ({ x, y, width, height }) => at.x >= x && at.x < x + width && at.y >= y && at.y < y + height
        )) ||
      primary
    if (!screen) return { area: { x: 0, y: 0, width: 1200, height: 700 }, scale: 1 }
    const { x, y, width, height, scale: k } = screen
    return { area: { x: x / k, y: y / k, width: width / k, height: height / k }, scale: k }
  }
  function surroundings(): Surroundings {
    const { width, height } = home().area
    return {
      panelMax: height - EDGE - NEAR_EDGE,
      sheetMax: { width: width - PANEL_WIDTH - GAP - 2 * NEAR_EDGE, height: height - 2 * NEAR_EDGE },
      sheetSide,
      glass: around.glass,
      transparency: around.transparency,
      taskbarDark: around.taskbarDark,
      platform: 'win32'
    }
  }
  function tell() {
    const now = JSON.stringify(surroundings())
    if (now === told) return
    told = now
    for (const listener of surroundingsHeard) listener(surroundings())
  }
  /** The panel's corner on the screen. */
  const corner = (): Point =>
    stand ? { x: stand.window.x / scale + stand.panel.x, y: stand.window.y / scale + stand.panel.y } : { x: 0, y: 0 }

  function apply() {
    if (!started) return
    const { area, scale: k } = home(),
      anew = k !== scale || around.glass !== glassWas
    if (k !== scale) stand = null
    glassWas = around.glass
    scale = k
    const size = view.sheet === 'week' ? week : view.sheetSize
    const placed = (sheet: { width: number; height: number } | null) =>
      placeWindows({
        area,
        panel: { width: PANEL_WIDTH, height: view.panelHeight },
        sheet,
        gap: GAP,
        opener: settledAt ?? view.opener,
        moved
      })
    const places = placed(view.sheet && size.width ? size : null)
    sheetSide = places.sheetSide
    tell()
    if (!view.open) {
      if (open) close()
      return
    }
    let frame = stand && open ? stand.window : null
    if (frame && held && stand) {
      // Dragged: the window goes along, so page and glass cannot part.
      const was = corner(),
        by = (to: number, from: number) => Math.round(to * scale) - Math.round(from * scale)
      frame = { ...frame, x: frame.x + by(places.panel.x, was.x), y: frame.y + by(places.panel.y, was.y) }
    }
    stand = standAt(places, placed(week), area, scale, frame, held !== null)
    const low = moved === null
    dress(stand, low)
    actors.panel.place = stand.panel
    if (stand.sheet) actors.sheet.place = stand.sheet
    if (!open) return begin()
    const before = sheetKind,
      side = atPanel(sheetSide)
    // A sheet that was not measured yet comes when its size is known.
    if (stand.sheet) sheetKind = view.sheet
    else if (!view.sheet) sheetKind = null
    void send(false)
    // While the window is about to open, the opening takes the sheet along.
    if (waiting) return
    if (stand.sheet && before !== sheetKind)
      play({ sheet: { from: before || gone('sheet') ? side : undefined, to: HERE } }, SHEET_IN)
    else if (before && !sheetKind) play({ sheet: { to: side } }, SHEET_OUT)
    if (anew) showAtOnce()
  }
  /** The page's half of the places. Feet stay put while a panel on the taskbar grows. */
  function dress({ window: frame, panel, sheet }: Stand, low: boolean) {
    const css = document.documentElement.style,
      height = frame.height / scale
    const put = (name: string, value: string) => css.getPropertyValue(name) !== value && css.setProperty(name, value)
    const place = (name: Name, rect: Rect) => {
      put(`--${name}-left`, rect.x + 'px')
      put(`--${name}-top`, low ? 'auto' : rect.y + 'px')
      put(`--${name}-bottom`, low ? height - rect.y - rect.height + 'px' : 'auto')
    }
    place('panel', panel)
    if (!sheet) return
    place('sheet', sheet)
    put('--sheet-width', sheet.width + 'px')
    put('--sheet-height', sheet.height + 'px')
  }

  // ---- to Rust: only the last place counts while one is on its way ----
  let sending = false,
    next: Parameters<typeof ask<'stand'>>[1] | null = null
  async function send(show: boolean) {
    if (!stand) return
    const piece = (name: Name): Piece | null => {
      const { place } = actors[name]
      if (!place) return null
      const real = (value: number) => value * scale
      return {
        x: real(place.x),
        y: real(place.y),
        width: real(place.width),
        height: real(place.height),
        radius: real(RADIUS),
        hit: open && (name === 'panel' || sheetKind !== null)
      }
    }
    next = { window: stand.window, show: show || Boolean(next?.show), pieces: NAMES.map(piece) }
    if (sending) return
    sending = true
    while (next) {
      const now = next
      next = null
      await ask('stand', now).catch(report)
    }
    sending = false
  }
  const report = (error: unknown) => console.error('shell', String(error))

  let strength: number | null = null
  async function colour() {
    for (let sent: number | null = null; strength !== sent;) {
      sent = strength
      await ask('glass', sent!).catch(report)
    }
    strength = null
  }

  // ---- motion ----
  function drawnAt({ run }: Actor, at: number): Drawn {
    return run.ms ? between(run.from, run.to, along(run.curve, (at - run.at) / run.ms)) : run.to
  }
  /** Not to be seen: its way out is over, or it never came. */
  const gone = (name: Name) => drawnAt(actors[name], Date.now()).opacity === 0
  /** The icon or the text it was opened from, on the screen, in real pixels. */
  function origin(): Point {
    const from = view.opener === 'text' && textPlace
    if (from) return { x: from.x + from.width / 2, y: from.y + from.height / 2 }
    if (around.icon) return around.icon
    const { area } = home()
    return { x: (area.x + area.width - 60) * scale, y: (area.y + area.height + 24) * scale }
  }
  let from: Point = { x: 0, y: 0 }
  function play(parts: Partial<Record<Name, { from?: Drawn; to: Drawn }>>, motion: Move) {
    const ms = calm() ? 0 : motion.ms,
      at = Date.now() + (ms ? LEAD_MS : 0),
      // The page's clock counts from another moment than the system's.
      start = performance.now() + (at - Date.now())
    const pieces = NAMES.map(name => {
      const part = parts[name],
        actor = actors[name],
        { place } = actor
      if (!part || !place || !stand) return null
      const begin = part.from ?? drawnAt(actor, at),
        middle = {
          x: (from.x - stand.window.x) / scale - place.x,
          y: (from.y - stand.window.y) / scale - place.y
        }
      actor.run = { from: begin, to: part.to, at, ms, curve: motion.curve }
      const target = element(name)
      actor.animation?.cancel()
      actor.animation = null
      if (target) {
        const css = ({ opacity, scale: s, x }: Drawn) => ({ opacity, transform: `translateX(${x}px) scale(${s})` })
        target.style.transformOrigin = `${middle.x}px ${middle.y}px`
        target.style.opacity = String(part.to.opacity)
        if (ms) {
          const animation = target.animate([css(begin), css(part.to)], {
            duration: ms,
            easing: `cubic-bezier(${motion.curve.join()})`,
            fill: 'backwards'
          })
          animation.startTime = start
          actor.animation = animation
        }
      }
      return { from: begin, to: part.to, middle: { x: middle.x * scale, y: middle.y * scale } }
    })
    void ask('play', {
      at,
      ms,
      curve: motion.curve,
      pieces: pieces.map(piece => piece && real(piece))
    }).catch(report)
    return at + ms
  }
  const real = <T extends { from: Drawn; to: Drawn }>(piece: T): T => ({
    ...piece,
    from: { ...piece.from, x: piece.from.x * scale },
    to: { ...piece.to, x: piece.to.x * scale }
  })
  const frame = () => new Promise<void>(done => (requestAnimationFrame(() => done()), setTimeout(done, 100)))

  /** New glass knows nothing of the motion before it. */
  function showAtOnce() {
    play({ panel: { to: HERE }, ...(sheetKind ? { sheet: { to: HERE } } : {}) }, { ...OPENING, ms: 0 })
  }
  async function begin() {
    const mine = ++turn,
      hidden = gone('panel')
    open = true
    sheetKind = stand?.sheet ? view.sheet : null
    if (hidden) {
      from = origin()
      if (!stand?.sheet) actors.sheet.place = null
      actors.panel.run = actors.sheet.run = resting(IN_ICON)
      for (const name of NAMES) {
        const target = element(name)
        // Not quite 0: the engine draws nothing in advance for what cannot be seen at all.
        if (target) target.style.opacity = '0.001'
      }
      // The window comes first, still empty: it draws nothing while it is hidden.
      waiting = true
      await send(true)
      await frame()
      await frame()
      if (mine !== turn) return
      waiting = false
    } else void send(true)
    play({ panel: { to: HERE }, ...(sheetKind ? { sheet: { to: HERE } } : {}) }, OPENING)
  }
  function close() {
    const mine = ++turn,
      never = waiting
    open = waiting = false
    settledAt = null
    void send(false)
    const sheet = actors.sheet.place && !gone('sheet') ? { sheet: { to: IN_ICON } } : {}
    const over = never ? 0 : play({ panel: { to: IN_ICON }, ...sheet }, CLOSING)
    // A little later than the last picture, so that the window goes away empty.
    setTimeout(
      () => {
        if (mine !== turn) return
        actors.sheet.place = null
        sheetKind = null
        void ask('rest', null).catch(report)
      },
      Math.max(0, over - Date.now()) + 30
    )
  }

  // ---- the icon ----
  function showStatus() {
    if (!status) return
    const screen = around.screens.find(screen => screen.primary),
      size = Math.round(16 * (screen?.scale ?? 1)),
      { progress, planned, problem, tip, text } = status
    const key = JSON.stringify([
      progress === null ? null : Math.round(progress),
      planned,
      problem,
      tip,
      text,
      size,
      around.taskbarDark
    ])
    if (key === drawn) return
    drawn = key
    const icon = [...trayPixels({ progress, planned, problem }, size, around.taskbarDark)]
    void ask('status', { icon, size, tip: tip || 'Dayweave', text }).catch(report)
    if (!text) textPlace = textRoom = null
  }
  function placeWords() {
    if (!textRoom) return
    const { list, place, scale: k } = textRoom,
      width = textWidth ? Math.ceil(textWidth * k) : Infinity
    textPlace = place && { ...place, width: Math.min(place.width, width) }
    void ask('text', { list, place: textPlace }).catch(report)
  }

  hear('press', ({ press, icon }) => {
    if (icon) around.icon = icon
    for (const listener of pressHeard) listener(press)
  })
  hear('around', value => {
    around = value
    tell()
    showStatus()
    if (view.open) apply()
  })
  hear('updates', now => updatesHeard.forEach(listener => listener(now)))
  hear('taskbar', ({ list, parts, screen, scale: k }) => {
    textRoom = { list, place: placeText(parts, screen, k, HALF_BUTTON), scale: k }
    placeWords()
  })
  addEventListener(
    'pointermove',
    ({ screenX, screenY }) => {
      pointer = { x: screenX, y: screenY }
    },
    true
  )

  return {
    setView(next) {
      if (!next.open || (view.open && next.opener !== view.opener)) settledAt = null
      view = next
      apply()
    },
    setStatus(next) {
      status = next
      showStatus()
    },
    sizeText(width) {
      if (width === textWidth) return
      textWidth = width
      placeWords()
    },
    dragPanel(phase) {
      if (!stand || !view.open) return
      const at = corner()
      if (phase === 'start') held = { x: pointer.x - at.x, y: pointer.y - at.y }
      if (!held) return
      moved = { x: pointer.x - held.x, y: pointer.y - held.y }
      settledAt = null
      apply()
      if (phase !== 'end') return
      held = null
      const ends = settle(moved, { area: home().area, panel: { width: PANEL_WIDTH, height: view.panelHeight } })
      moved = ends.moved
      settledAt = ends.opener
      apply()
      keep()
    },
    nudgePanel(dx, dy) {
      if (!stand || !view.open) return
      const at = corner()
      moved = { x: at.x + dx, y: at.y + dy }
      apply()
      // Kept where it really went, not beyond the edge.
      moved = corner()
      keep()
    },
    sizeWeek(dx, dy) {
      week = clampWeek({ width: week.width + dx, height: week.height + dy })
      apply()
      keep()
    },
    setLook(dark) {
      look = pickedLook(dark, around.systemDark)
      void ask('look', look).catch(report)
      keep()
    },
    setGlass(saturation) {
      // Only the last one counts while a slider is dragged.
      const idle = strength === null
      strength = saturation
      if (idle) void colour()
    },
    openWindowsPage(page) {
      void ask('windowsPage', page).catch(report)
    },
    startup: on => ask('startup', on ?? null),
    setLanguage(language) {
      void ask('language', language).catch(report)
    },
    shortcuts: change => ask('shortcuts', change ?? null),
    updates: press => ask('updates', press ?? null),
    onUpdates(listener) {
      updatesHeard.add(listener)
      return () => updatesHeard.delete(listener)
    },
    showIcon() {
      void ask('showIcon', null).catch(report)
    },
    quitMenu() {
      void ask('quitMenu', null).catch(report)
    },
    async getSurroundings() {
      const { kept, ...now } = await ask('start', null)
      around = now
      if (!started && kept) {
        ;({ moved, week, look } = readPanelSettings(kept))
        if (look !== 'system') void ask('look', look).catch(report)
      }
      started = true
      showStatus()
      if (view.open) apply()
      return surroundings()
    },
    onSurroundings(listener) {
      surroundingsHeard.add(listener)
      return () => surroundingsHeard.delete(listener)
    },
    onPress(listener) {
      pressHeard.add(listener)
      return () => pressHeard.delete(listener)
    }
  }
}
