// The drawn desk around the trial: it stands where Windows and Rust are for the real app. It gives the app's page
// its place, glass and shadow, and shows in the taskbar what the page says. Without it, or on a small screen,
// the pictures stay.
{
  const NEAR = 14,
    GAP = 10,
    PANEL = 300
  const desktop = document.getElementById('desk'),
    place = desktop.querySelector('.area'),
    stage = document.getElementById('stage'),
    [panel, sheet] = stage.querySelectorAll('.glass'),
    clock = document.querySelector('.clock'),
    words = document.querySelector('.now'),
    time = document.querySelector('.time time'),
    wide = matchMedia('(min-width: 900px)'),
    english = document.documentElement.lang === 'en'
  let frame = null,
    ready = false,
    shown = null,
    moved = { x: 0, y: 0 },
    held = null,
    closing = 0

  const shut = now => {
    desktop.classList.toggle('shut', now)
    clock.ariaExpanded = words.ariaExpanded = String(!now)
    if (frame) frame.inert = now
  }
  /** Only the panel and what is beside it takes presses; the rest of the frame lets them through. */
  const lay = () => {
    if (!shown) return
    const { width, height } = place.getBoundingClientRect(),
      week = { width: Math.min(770, width - PANEL - GAP - 2 * NEAR), height: Math.min(614, height - 2 * NEAR) },
      size = shown.sheet === 'week' ? week : shown.sheet ? shown.sheetSize : null,
      right = width - NEAR,
      bottom = height - NEAR,
      above = 34
    Object.assign(panel.style, { height: shown.panelHeight + 'px' })
    sheet.hidden = !size
    if (size)
      Object.assign(sheet.style, {
        right: NEAR + PANEL + GAP + 'px',
        width: size.width + 'px',
        height: size.height + 'px'
      })
    const corner = (x, y) => `${x}px ${y}px`,
      left = right - PANEL,
      top = bottom - shown.panelHeight - above
    frame.style.clipPath = `polygon(${[
      corner(right, bottom),
      corner(right, top),
      corner(left, top),
      ...(size
        ? [
            corner(left, bottom - size.height - above),
            corner(left - GAP - size.width, bottom - size.height - above),
            corner(left - GAP - size.width, bottom)
          ]
        : [corner(left, bottom)])
    ].join(',')})`
  }
  const put = () => (stage.style.translate = `${moved.x}px ${moved.y}px`)

  // What the app's page asks of its surroundings (marketing/trial/trial.tsx).
  window.desk = {
    room: () => ({ width: place.clientWidth, height: place.clientHeight }),
    view(view) {
      const was = shown
      shown = view.open ? view : { ...(was ?? view), sheet: null }
      clearTimeout(closing)
      // What closes is drawn for a moment longer.
      if (was?.sheet && !view.sheet && view.open) closing = setTimeout(lay, 200)
      else lay()
      if (!ready) return
      const back = !view.open && document.activeElement === frame
      shut(!view.open)
      if (back) clock.focus({ preventScroll: true })
    },
    status(status) {
      const [title, span = ''] = status.line.split('  ')
      words.hidden = !status.text
      words.firstElementChild.textContent = title
      words.lastElementChild.textContent = span
      clock.querySelector('.gone').setAttribute('stroke-dasharray', `${status.progress ?? 0} 100`)
    },
    look(dark) {
      desktop.dataset.look = dark ? 'dark' : 'light'
      for (const source of document.querySelectorAll('picture source')) source.media = dark ? 'all' : 'not all'
    },
    glass: strong => stage.style.setProperty('--strong', strong),
    move(phase, at) {
      if (phase === 'start') held = { x: at.x - moved.x, y: at.y - moved.y }
      if (phase !== 'move' || !held) return
      const { width, height } = place.getBoundingClientRect(),
        between = (low, value, high) => Math.max(low, Math.min(high, value))
      moved = {
        x: between(PANEL + 2 * NEAR - width, at.x - held.x, 0),
        y: between(shown.panelHeight + 2 * NEAR - height, at.y - held.y, 0)
      }
      put()
    }
  }

  const press = event => {
    fly(null)
    if (!ready || !wide.matches) return shut(!desktop.classList.contains('shut'))
    const byKey = event.detail === 0
    frame.inert = false
    frame.contentWindow.press(byKey ? 'toggle' : 'icon')
    if (byKey && !desktop.classList.contains('shut')) frame.focus()
  }
  // 开始 and the month by the clock: Windows' own, one at a time.
  const flies = [...desktop.querySelectorAll('[data-fly]')]
  const fly = name => {
    for (const button of flies) {
      const box = document.getElementById(button.dataset.fly)
      box.hidden = button.dataset.fly !== name || !box.hidden
      button.ariaExpanded = String(!box.hidden)
    }
  }
  const month = () => {
    const now = today(),
      first = new Date(now.getFullYear(), now.getMonth(), 1),
      back = (first.getDay() + 6) % 7,
      days = Array.from({ length: 42 }, (_, n) => new Date(now.getFullYear(), now.getMonth(), 1 - back + n))
    document.getElementById('month').innerHTML =
      `<p>${now.toLocaleDateString(english ? 'en-US' : 'zh-CN', { weekday: 'long', month: 'long', day: 'numeric' })}</p><div>${(english ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] : [...'一二三四五六日']).map(day => `<b>${day}</b>`).join('')}${days
        .map(
          day =>
            `<span class="${day.toDateString() === now.toDateString() ? 'today' : day.getMonth() === now.getMonth() ? '' : 'off'}">${day.getDate()}</span>`
        )
        .join('')}</div>`
  }
  for (const button of flies)
    button.addEventListener('click', () => {
      month()
      fly(button.dataset.fly)
    })
  desktop.addEventListener('pointerdown', event => {
    if (!event.target.closest('.fly, [data-fly]')) fly(null)
  })
  desktop.addEventListener('keydown', event => {
    const open = flies.find(button => button.ariaExpanded === 'true')
    if (event.key !== 'Escape' || !open) return
    fly(null)
    open.focus()
  })
  // The windows of the desktop: opened, moved, made small or large, and closed.
  const windows = [...desktop.querySelectorAll('.win')]
  let order = 1
  const mark = () => {
    const shown = windows.filter(one => !one.hidden).sort((a, b) => b.style.zIndex - a.style.zIndex)
    for (const one of windows) {
      const button = desktop.querySelector(`.apps [data-window='${one.id.slice(4)}']`)
      if (!button) continue
      if (one.dataset.runs) button.dataset.open = one === shown[0] ? 'front' : 'behind'
      else delete button.dataset.open
    }
  }
  const raise = one => {
    one.hidden = false
    one.dataset.runs = 'yes'
    one.style.zIndex = ++order
    mark()
  }
  for (const button of desktop.querySelectorAll('[data-window]'))
    button.addEventListener('click', () => {
      const one = document.getElementById('win-' + button.dataset.window),
        front = button.dataset.open === 'front'
      fly(null)
      if (front) one.hidden = true
      if (front) mark()
      else raise(one)
    })
  for (const one of windows) {
    const title = one.querySelector('.title')
    let from = null
    one.addEventListener('pointerdown', () => raise(one))
    title.addEventListener('click', event => {
      const act = event.target.closest('button')?.dataset.do
      if (act === 'large') one.classList.toggle('large')
      if (act !== 'small' && act !== 'close') return
      one.hidden = true
      if (act === 'close') delete one.dataset.runs
      mark()
    })
    title.addEventListener('dblclick', event => event.target.closest('button') || one.classList.toggle('large'))
    title.addEventListener('pointerdown', event => {
      if (event.target.closest('button') || one.classList.contains('large')) return
      from = { x: event.clientX - one.offsetLeft, y: event.clientY - one.offsetTop }
      title.setPointerCapture(event.pointerId)
    })
    title.addEventListener('pointermove', event => {
      if (!from) return
      const within = (low, value, high) => Math.max(low, Math.min(high, value))
      one.style.left = within(80 - one.offsetWidth, event.clientX - from.x, place.clientWidth - 80) + 'px'
      one.style.top = within(0, event.clientY - from.y, place.clientHeight - 40) + 'px'
    })
    for (const end of ['pointerup', 'pointercancel']) title.addEventListener(end, () => (from = null))
  }
  desktop.addEventListener('contextmenu', event => event.preventDefault())
  desktop.querySelector('[data-dayweave]').addEventListener('click', event => {
    fly(null)
    if (desktop.classList.contains('shut')) press(event)
  })
  document.querySelector('.full').addEventListener('click', () => desktop.requestFullscreen())
  clock.addEventListener('click', press)
  words.addEventListener('click', press)

  const today = () => (ready ? new Date(frame.contentWindow.Date.now()) : new Date())
  const tell = () => {
    const now = today()
    if (ready)
      time.textContent = english
        ? `${now.toLocaleTimeString('en-US', { timeStyle: 'short' })}\n${now.toLocaleDateString('en-US')}`
        : `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}\n${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`
  }
  const show = () => {
    desktop.classList.toggle('live', ready && wide.matches)
    if (wide.matches && !frame) {
      frame = document.createElement('iframe')
      frame.title = english ? 'Dayweave, to try, with sample data' : 'Dayweave 试用，示例数据'
      frame.src = english ? '../trial/index.html?en' : 'trial/index.html'
      // Not before it is asked for: what opens by itself must not take the focus from the page.
      frame.inert = true
      stage.append(frame)
      const look = setInterval(() => {
        if (!shown?.panelHeight || !frame.contentDocument?.querySelector('.panel')) return
        clearInterval(look)
        ready = true
        setTimeout(() => {
          if (document.activeElement === frame) frame.blur()
          frame.inert = desktop.classList.contains('shut')
        }, 300)
        desktop.classList.toggle('live', wide.matches)
        lay()
        tell()
        setInterval(tell, 5000)
      }, 50)
    }
    if (ready && wide.matches) frame.contentWindow.room()
    lay()
  }
  addEventListener('load', show)
  new ResizeObserver(show).observe(place)
}
