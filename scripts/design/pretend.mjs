// Runs inside the app's page before its own code: a made-up Rust side, made-up sources and a
// clock that starts where the mock's stands. The app itself knows nothing of the check.

export function pretend({ now, storage, sources, screen, dark }) {
  if (!location.pathname.includes('/app/')) return
  // ---- the clock ----
  const Real = Date,
    ahead = now - Real.now()
  window.Date = class extends Real {
    constructor(...args) {
      if (args.length) super(...args)
      else super(Real.now() + ahead)
    }
    static now() {
      return Real.now() + ahead
    }
  }
  // What lights up for 1.6 s stays lit, so that it can be read in peace.
  const later = window.setTimeout
  window.setTimeout = (work, ms, ...rest) => (ms === 1600 ? 0 : later(work, ms, ...rest))
  // The engine tells of another look only with its next frame, which without a window can take a
  // second: `checks.looked()` tells the page at once.
  const looks = [],
    media = window.matchMedia
  window.matchMedia = query => {
    const list = media.call(window, query),
      listen = list.addEventListener
    list.addEventListener = (type, listener, ...rest) => {
      looks.push(listener)
      listen.call(list, type, listener, ...rest)
    }
    return list
  }
  // ---- what the user made before ----
  localStorage.clear()
  // The mocks are in Chinese, whatever this computer speaks.
  localStorage.setItem('dayweave.language.v1', '"zh"')
  for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, JSON.stringify(value))
  const checks = (window.checks = { refuse: false, stand: null, status: null, place: null, plays: [] })
  checks.looked = () => looks.forEach(listener => listener(new Event('change')))
  const write = Storage.prototype.setItem
  Storage.prototype.setItem = function (...args) {
    if (checks.refuse) throw new DOMException('full', 'QuotaExceededError')
    return write.apply(this, args)
  }
  // A file is handed over by the check; no window of the system opens.
  let handOver = () => {}
  checks.file = (name, type, base64) =>
    handOver(new File([Uint8Array.from(atob(base64), letter => letter.charCodeAt(0))], name, { type }))
  // A file is held over a sheet; `drop` lets it go there.
  checks.over = (where, names = ['考试安排.ics'], kind = 'dragenter') => {
    const dataTransfer = new DataTransfer()
    for (const name of names) dataTransfer.items.add(new File(['BEGIN:VCALENDAR'], name))
    const on = document.querySelector(where)
    return on.dispatchEvent(new DragEvent(kind, { bubbles: true, cancelable: true, dataTransfer }))
  }
  const open = window.open
  window.open = (url, name, ...rest) => {
    const child = open.call(window, url, name, ...rest)
    checks[name] = child
    return child
  }

  // ---- Rust ----
  const heard = new Map()
  const say = (name, payload) => heard.get('shell:' + name)?.forEach(listener => listener({ payload }))
  const { scale } = screen,
    bar = 48 * scale
  const around = {
    screens: [{ ...screen, primary: true }],
    systemDark: dark,
    taskbarDark: dark,
    glass: true,
    transparency: true,
    icon: { x: screen.width - 200 * scale, y: screen.height + bar / 2 }
  }
  checks.press = press => say('press', { press, icon: around.icon })
  checks.around = change => say('around', { ...Object.assign(around, change) })
  const {
    startup = { on: false, blocked: false },
    updates = { auto: true, now: 'newest' },
    shortcuts = { taken: [] }
  } = sources
  const shortcut = (press, keys) => ({ keys, taken: shortcuts.taken.includes(press) })
  checks.startup = startup
  const asked = {
    start: () => around,
    stand: value => ((checks.stand = value), null),
    play: value => (checks.plays.push(value), null),
    startup: on => {
      if (startup.refuse && on !== null) throw 'not saved'
      if (on !== null) startup.on = on
      return { on: startup.on, blocked: startup.blocked }
    },
    updates: () => updates,
    shortcuts: change => ({
      // As Rust answers when the other one has these keys.
      ...(change?.toggle === 'Ctrl+Alt+D' && { refused: 'same' }),
      toggle: shortcut('toggle', 'Ctrl+Alt+F'),
      'toggle-week': shortcut('toggle-week', 'Ctrl+Alt+D')
    }),
    'windows-page': page => ((checks.windowsPage = page), null),
    'show-icon': () => ((checks.outside = (checks.outside ?? 0) + 1), null),
    text: value => ((checks.place = value.place), null),
    status(value) {
      checks.status = value
      // A taskbar with its icons in the middle, as Windows has it.
      if (value.text)
        setTimeout(() =>
          say('taskbar', {
            list: 1,
            parts: [{ kind: 'button', x: 700 * scale, y: screen.height, width: 60 * scale, height: bar }],
            screen: { x: 0, y: 0, width: screen.width, height: screen.height + bar },
            scale
          })
        )
      return null
    }
  }
  window.__TAURI__ = {
    core: { invoke: async (_, { channel, value }) => asked[channel.replace('shell:', '')]?.(value) ?? null },
    event: { listen: async (name, listener) => void heard.set(name, [...(heard.get(name) ?? []), listener]) }
  }

  // ---- the sources ----
  const { state, answers } = sources,
    never = new Promise(() => {}),
    quiet = () => () => {}
  const made = {
    onSubscription: quiet,
    onGoogle: quiet,
    onTickTick: quiet,
    onMicrosoft: quiet,
    onCalendarLinks: quiet,
    chooseCalendarFile: open => (checks.asked = open) && new Promise(done => (handOver = done)),
    cancelCalendarFile: async () => {}
  }
  const asks = {
    feed: 'getSubscription refreshSubscription removeSubscription setCalendarRange',
    google: 'getGoogle connectGoogle cancelGoogle refreshGoogle disconnectGoogle selectGoogleCalendars setGoogleRange',
    ticktick: 'getTickTick refreshTickTick removeTickTick setTickTickRange',
    microsoft:
      'getMicrosoft connectMicrosoft cancelMicrosoft refreshMicrosoft disconnectMicrosoft selectMicrosoftLists',
    links:
      'getCalendarLinks addCalendarLink refreshCalendarLink removeCalendarLink setCalendarLinksRange commitCalendarFile',
    none: 'previewCalendarFile'
  }
  for (const [part, names] of Object.entries(asks))
    for (const name of names.split(' '))
      made[name] = async () => (name in answers ? (answers[name] === 'never' ? never : answers[name]) : state[part])
  let controls
  Object.defineProperty(window, 'focusControls', {
    get: () => controls,
    set(value) {
      controls = { ...value, ...made }
    }
  })
}
