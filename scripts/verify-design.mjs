// verify-design (ADR 0008 A-18): the app's page against the final mocks, state by state, in the web
// engine itself and without a window. Prints every difference and fails if there is one that the
// owner did not approve (scripts/design/approved.json).
//   node scripts/verify-design.mjs [--engine stable|beta|dev|canary|<msedge.exe>] [--only S-02.01,S-03,working] [--report file.md] [--page folder]
//   [--keep readings.json] [--against readings.json]
// Mocks and app are drawn by one engine, so what a new engine changes in both alike is no difference
// here. For that, keep the app's readings on one engine and compare them on the other.
// It builds the page for itself, into a folder of its own: the app's code with made-up data, to which the number
// of the version belongs. The mocks draw one version, and the app gets a new one with every release.
// The glass and the motion on the real screen are the other half: src-tauri/examples/check_shell.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { allowed, compare, NEAR, together } from './design/compare.mjs'
import { findEngine, launch, serve, webviewVersion } from './design/engine.mjs'
import { compareIcon } from './design/icon.mjs'
import { measure, still } from './design/measure.mjs'
import { CLOSES, compareRounds, completes, focuses, remember, round } from './design/motion.mjs'
import { pretend } from './design/pretend.mjs'
import { readMocks, states } from './design/states.mjs'
import { compareTouch, TOUCH, touch } from './design/touch.mjs'

const option = name => (process.argv.includes('--' + name) ? process.argv[process.argv.indexOf('--' + name) + 1] : '')
const root = join(import.meta.dirname, '..'),
  SCALE = 1.5,
  /** Engines at work at the same time. In one engine only the page in front is drawn at full speed. */
  ENGINES = 3
const engine = findEngine(option('engine') || 'stable')
if (!engine) {
  console.error(`There is no engine “${option('engine') || 'stable'}” on this computer.`)
  process.exit(2)
}
const LOOKS = [
  { name: 'light', dark: false, solid: false },
  { name: 'dark', dark: true, solid: false },
  { name: 'light, solid', dark: false, solid: true },
  { name: 'dark, solid', dark: true, solid: true }
]
const mocksAt = join(root, 'docs/plans/DW-027-mocks'),
  /** Another build of the page, to see whether this check notices what was changed in it. */
  pageAt = option('page') || join(root, 'src-tauri/target/design-page')
if (!option('page')) {
  const [, drawn] = /版本 \$\{o\.ver \|\| '([\d.]+)'\}/.exec(readFileSync(join(mocksAt, 'screens.js'), 'utf8'))
  const { status } = spawnSync(
    process.execPath,
    [
      join(root, 'node_modules/vite/bin/vite.js'),
      ...['build', '--config', 'vite.tauri.config.ts', '--logLevel', 'warn', '--outDir', pageAt]
    ],
    { cwd: root, env: { ...process.env, DAYWEAVE_VERSION: drawn }, stdio: ['ignore', 'ignore', 'inherit'] }
  )
  if (status !== 0) process.exit(status ?? 1)
}
/** Never longer than this, whatever happens; the engine goes with it. */
const LIMIT_MS = 100_000
setTimeout(() => {
  console.log(`FAILED not ready after ${LIMIT_MS / 1000} s`)
  process.exit(3)
}, LIMIT_MS).unref()
const looks = LOOKS.map(({ name }) => name)

const server = await serve({ '/held/app/': pageAt, '/app/': pageAt, '/mocks/': mocksAt })
const browsers = await Promise.all(Array.from({ length: ENGINES }, () => launch(engine)))
const failures = [],
  found = [],
  /** The app as it was read: `picture, look, part` → reading. */
  readings = {},
  before = option('against') ? JSON.parse(readFileSync(option('against'), 'utf8')) : null
let table,
  mock,
  compared = 0
const steps = {},
  times = {}
const started = Date.now()
try {
  mock = await openMocks()
  table = states(mock.data)
  const unused = Object.keys(table).filter(name => !mock.data.ids.includes(name)),
    forgotten = mock.data.ids.filter(name => !table[name] && !name.startsWith('S-06'))
  for (const name of unused) failures.push(`${name} is not in the mocks`)
  for (const name of forgotten) failures.push(`${name} is in the mocks, but nothing compares it`)
  const wanted = option('only').split(',').filter(Boolean)
  const names = Object.keys(table).filter(
    name =>
      !table[name].reason && !unused.includes(name) && (!wanted.length || wanted.some(part => name.startsWith(part)))
  )
  compared = names.length
  await mock.measure(names)
  if (!wanted.length || wanted.includes('working')) names.unshift('working')
  await Promise.all(
    browsers.map(async browser => {
      for (let name = names.shift(); name; name = names.shift()) {
        const from = Date.now()
        await Promise.race([name === 'working' ? working(browser) : look(name, browser), late(name)]).catch(error =>
          failures.push(
            `${name}: ${String(error.stack ?? error)
              .split('\n')
              .slice(0, 2)
              .join(' ')}`
          )
        )
        times[name] = Date.now() - from
        if (process.argv.includes('--times')) console.log(name, times[name], steps[name])
      }
    })
  )
} finally {
  await Promise.all(browsers.map(browser => browser.close()))
  server.close()
}
report()

/** A picture that does not come must not hold up the others. */
async function late(name) {
  await new Promise(done => setTimeout(done, 20_000).unref())
  throw new Error('not ready after 20 s, at: ' + (steps[name] ?? 'the start'))
}
async function openMocks() {
  const page = await browsers[0].page()
  await page.size(1400, 1000, SCALE)
  await page.look(false, true)
  await page.go(server.address + '/mocks/index.html?all')
  const data = await page.do(readMocks),
    pictures = {}
  let busy = Promise.resolve()
  return {
    data,
    pictures,
    page,
    /** How far the panel stands from the screen's side and from the taskbar. */
    corner: name =>
      page.do(name => {
        const desk = document.querySelector(`[data-check="${name}"]`).closest('.desk'),
          [all, panel, bar] = [desk, desk.querySelector('.panel'), desk.querySelector('.taskbar')].map(one =>
            one.getBoundingClientRect()
          )
        const side = panel.left - all.left < all.right - panel.right ? 'left' : 'right'
        return { side, away: Math.abs(panel[side] - all[side]), over: bar.top - panel.bottom }
      }, name),
    /** One at a time: the page has one look. */
    icon(id, dark, pixels, size) {
      const mine = busy.then(async () => {
        await page.do(dark => {
          delete document.documentElement.dataset.solid
          mode(dark ? 'dark' : 'light')
          dress()
        }, dark)
        return page.do(compareIcon, { id, pixels, size })
      })
      busy = mine.catch(() => {})
      return mine
    },
    tip: name =>
      page.run(
        `document.querySelector('[data-check="${name}"]').closest('figure').querySelector('.ostip').textContent`
      ),
    async measure(names) {
      for (const { name: look, dark, solid } of LOOKS) {
        await page.do(
          (dark, solid) => {
            /* global mode, dress */
            mode(dark ? 'dark' : 'light')
            if (solid) document.documentElement.dataset.solid = ''
            else delete document.documentElement.dataset.solid
            dress()
          },
          dark,
          solid
        )
        await page.do(still)
        for (const name of names)
          for (const part of table[name].parts) {
            const read = await page.do(measure, {
              root: `[data-check="${(dark && table[name].dark) || name}"] ${part}`,
              apart: table[name].apart ?? []
            })
            if (!read) throw new Error(`${name}: the mock has no ${part}`)
            ;((pictures[name] ??= {})[look] ??= {})[part] = read
          }
        if (look === 'light')
          for (const name of names) {
            if (table[name].corner) table[name].corner = await this.corner(name)
            if (table[name].tip) table[name].tip = await this.tip(name)
          }
        if (solid) continue
        await page.look(dark, false)
        for (const name of names)
          if (TOUCH[name])
            pictures[name][look].touch = await touch(
              page,
              `[data-check="${name}"] ${table[name].parts[0]}`,
              TOUCH[name]
            )
        await page.look(dark, true)
      }
    }
  }
}

async function look(name, browser) {
  const state = table[name],
    { now, storage, sources } = state.world(),
    page = await browser.page()
  const wanted = mock.pictures[name],
    height = state.panelMax ? Math.round(wanted.light['.panel'].rect.height) + 20 : 971
  const screen = { x: 0, y: 0, width: 1707 * SCALE, height: height * SCALE, scale: SCALE }
  for (const what of ['go', 'until', 'click', 'hover', 'drag', 'type', 'key', 'where', 'run', 'size']) {
    const work = page[what]
    page[what] = (...args) => ((steps[name] = what + ' ' + String(JSON.stringify(args)).slice(0, 90)), work(...args))
  }
  Object.assign(page, {
    mock: Object.fromEntries(Object.entries(wanted?.light ?? {}).map(([part, { rect }]) => [part, rect])),
    press: press => page.run(`window.checks.press('${press}')`),
    /** The page is as large as Rust makes its window. */
    async fit() {
      const stand = await page.run('window.checks.stand?.window')
      if (stand) await page.size(Math.round(stand.width / SCALE), Math.round(stand.height / SCALE), SCALE)
      await page.drawn()
    },
    async textPointer(what) {
      const child = await page.textWindow()
      if (what === 'hover') await child.hover('.tbt')
      if (what === 'focus') await child.key('Tab')
      if (what === 'press') {
        const { x, y } = await child.where('.tbt')
        await child.mouse('mouseMoved', x, y)
        await child.mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 })
      }
    },
    async textWindow() {
      const place = await page.run('window.checks.place'),
        child = (page.text ??= await browser.child(page.targetId))
      await child.size(Math.round(place.width / SCALE), Math.round(place.height / SCALE), SCALE)
      return child
    }
  })
  try {
    // The size Rust gives the window as long as the week beside the panel fits.
    await page.size(1176, 710, SCALE)
    await page.look(false, true)
    await page.call('Page.addScriptToEvaluateOnNewDocument', {
      source: `(${pretend})(${JSON.stringify({ now, storage, sources, screen, dark: false })})`
    })
    if (state.offline)
      await page.call('Page.addScriptToEvaluateOnNewDocument', {
        source: `Object.defineProperty(navigator, 'onLine', { value: false })`
      })
    await page.go(server.address + (state.held ? '/held' : '') + '/app/index.html')
    await page.until('the page', `Boolean(document.querySelector('.panel .foot') && window.checks.status)`)
    if (state.page === 'text')
      await page.until('its place', 'Boolean(window.checks.place)').then(() => page.textWindow())
    await state.go(page)
    // The corner of the window lies outside of panel and sheet, and inside at every size.
    if (!state.pointer && state.page !== 'text' && state.parts.length) await page.hover({ x: 1, y: 1 })
    if (state.page !== 'text') await page.fit()
    await system(name, state, page, screen)
    for (const { name: look, dark, solid } of LOOKS) {
      if (!state.parts.length) break
      // A state without glass has no look with it.
      if (state.glassOff && !solid) continue
      await page.look(dark, true)
      await page.text?.look(dark, true)
      // Without glass the sliders of 设置 are off. The mocks draw that once, as a state of its own,
      // and the rest of 设置 solid with its sliders on: there only the drawing is made solid.
      const drawn = solid && !state.glassOff && state.parts.includes('.conn')
      await page.do(
        (dark, glass, transparency, drawn) => {
          window.checks.around({ glass, transparency, systemDark: dark, taskbarDark: dark })
          document.documentElement.classList.toggle('solid', !glass || drawn)
          window.checks.looked()
        },
        dark,
        !solid || drawn,
        !state.glassOff,
        drawn
      )
      await page.drawn()
      await page.do(still, state.page ?? null)
      // A shortcut is recorded only as long as its button has the focus.
      if (!['S-01.18', 'S-04.46', 'S-04.47'].includes(name)) await page.run('void document.activeElement?.blur()')
      const stand = {}
      for (const part of state.parts) {
        const app = await page.do(measure, { root: part, apart: state.apart ?? [], page: state.page ?? null })
        if (!app) throw new Error('the app has no ' + part)
        stand[part] = app.rect
        const key = [name, look, part].join(', ')
        readings[key] = app
        if (before && !before[key]) failures.push(`${key} is not in ${option('against')}`)
        else if (before)
          for (const item of compare(before[key], app))
            found.push({ state: name, part: 'since the readings, ' + part, look, ...item })
        for (const item of compare(wanted[look][part], app)) found.push({ state: name, part, look, ...item })
      }
      beside(name, look, wanted[look], stand)
      if (solid || !TOUCH[name]) continue
      await page.look(dark, false)
      const app = await touch(page, state.parts[0], TOUCH[name])
      for (const item of compareTouch(wanted[look].touch, app))
        found.push({ state: name, part: state.parts[0], look, ...item })
    }
    for (const problem of page.problems) failures.push(`${name}: the page said: ${problem.slice(0, 200)}`)
  } finally {
    await page.close()
  }
}

function say(state, part, look, name, what, wanted, got) {
  found.push({ state, part, look, name, key: '', owner: '', kind: 'box', what, mock: wanted, app: got, by: '' })
}
/** The gap between the panel and what is beside it, and whether both stand on the same line. */
function beside(name, look, mock, app) {
  const [first, second] = table[name].parts
  if (!second) return
  const between = all => {
    const [a, b] = [all[first].rect ?? all[first], all[second].rect ?? all[second]],
      [left, right] = a.x < b.x ? [a, b] : [b, a]
    return {
      gap: right.x - left.x - left.width,
      'top edges': b.y - a.y,
      'lower edges': b.y + b.height - a.y - a.height
    }
  }
  const [wanted, got] = [mock, app].map(between)
  for (const what of Object.keys(wanted))
    if (Math.abs(wanted[what] - got[what]) > NEAR)
      say(name, first, look, 'and ' + second, what, wanted[what].toFixed(1), got[what].toFixed(1))
}
/** What the app hands to Windows: the icon, its name, the text or none, and where the panel stands. */
async function system(name, state, page, screen) {
  if (state.noText && (await page.run('window.checks.status.text')))
    say(name, 'the taskbar', 'light', 'text', 'extra', '', 'there')
  if (state.tip) {
    const tip = await page.run('window.checks.status.tip')
    if (tip !== state.tip) say(name, 'the taskbar', 'light', 'the name of the icon', 'words', state.tip, tip)
  }
  if (state.corner) {
    const { window: at } = await page.run('window.checks.stand'),
      panel = await page.do(() => document.querySelector('.panel').getBoundingClientRect().toJSON()),
      { side, away, over } = state.corner,
      left = at.x / SCALE + panel.x
    const got = {
      away: side === 'left' ? left : screen.width / SCALE - left - panel.width,
      over: screen.height / SCALE - at.y / SCALE - panel.y - panel.height
    }
    for (const [what, wanted] of Object.entries({ away, over }))
      if (Math.abs(got[what] - wanted) > NEAR)
        say(
          name,
          'the panel',
          'light',
          what === 'away' ? `from the ${side} side` : 'from the taskbar',
          'gap',
          wanted.toFixed(1),
          got[what].toFixed(1)
        )
  }
  if (!state.icon) return
  for (const dark of [false, true]) {
    await page.do(dark => window.checks.around({ taskbarDark: dark }), dark)
    const { icon: pixels, size } = await page.run('window.checks.status'),
      { far, most, ink, weight } = await mock.icon(name, dark, pixels, size)
    if (far || Math.abs(weight - 1) > 0.08)
      say(
        name,
        'the taskbar',
        dark ? 'dark' : 'light',
        'the icon',
        'pixels',
        `${ink} drawn`,
        `${far} differ by more than a quarter, at most ${Math.round(most * 100)} %; ${Math.round(weight * 100)} % as heavy`
      )
  }
}
/** The working part of the mocks against the app: motion, names of buttons, a dragged task. */
async function working(browser) {
  const rounds = [],
    closes = []
  for (const which of ['mocks', 'app']) {
    const page = await browser.page()
    steps.working = which
    try {
      await page.size(...(which === 'app' ? [1176, 710] : [1400, 1000]), SCALE)
      await page.look(false, false)
      await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `(${remember})()` })
      if (which === 'app') {
        const { now, storage, sources } = states(mock.data)['S-02.01'].world(),
          screen = { x: 0, y: 0, width: 1707 * SCALE, height: 971 * SCALE, scale: SCALE }
        await page.call('Page.addScriptToEvaluateOnNewDocument', {
          source: `(${pretend})(${JSON.stringify({ now, storage, sources, screen, dark: false })})`
        })
        await page.go(server.address + '/app/index.html')
        await page.until('the page', `Boolean(document.querySelector('.panel .foot') && window.checks.status)`)
        await page.run("window.checks.press('toggle-week')")
        await page.until('the week', `document.querySelector('.beside .week .day')?.offsetHeight > 0`)
        // On a busy computer the two open a little later, and that is not what the first press sets in motion.
        await page.until(
          'the two to open',
          `['panel', 'beside'].every(name => window.moved.some(one => one.effect.target.classList.contains(name)))`
        )
      } else {
        await page.go(server.address + '/mocks/index.html')
        await page.run(
          "Object.assign(L, { open: true, wk: 0 }); live(); document.querySelector('.desk.big').scrollIntoView()"
        )
        if (Math.abs((await page.run('scale4()')) - 1) > 0.001)
          throw new Error('the working part is not shown at full size')
      }
      rounds.push(await round(page, which === 'app' ? '' : '#live '))
      closes.push(which === 'app' ? await completes(page) : await page.run(CLOSES))
      if (which === 'app')
        for (const [what, wanted, got] of await focuses(page))
          say('working', 'keys', 'light', '.panel', what, wanted, got)
      for (const problem of page.problems) failures.push(`working part, ${which}: ${problem.slice(0, 200)}`)
    } finally {
      await page.close()
    }
  }
  for (const item of compareRounds(...rounds)) found.push({ state: 'working', part: 'moving', look: 'light', ...item })
  const [wanted, got] = closes
  for (const said of got) if (said !== wanted) say('working', 'moving', 'light', '完成', 'motion', wanted, said)
}

/** What the owner accepted, each with the day and the words: scripts/design/approved.json. */
function split(groups) {
  const approved = JSON.parse(readFileSync(join(import.meta.dirname, 'design/approved.json'), 'utf8')),
    used = new Set()
  const open = groups.filter(group => {
    const index = approved.findIndex(one => allowed(one, group))
    if (index >= 0) used.add(index)
    return index < 0
  })
  approved.forEach((one, index) => {
    if (!one.date || !one.words) failures.push(`approved.json: “${one.name}” has no day or no words of the owner`)
    if (!used.has(index) && !option('only'))
      failures.push(`approved.json: “${one.name} ${one.what}” is no longer there`)
  })
  return { open, accepted: groups.length - open.length }
}
function report() {
  const order = name => (name === 'working' ? -1 : Object.keys(table).indexOf(name))
  found.sort((a, b) => order(a.state) - order(b.state) || looks.indexOf(a.look) - looks.indexOf(b.look))
  const { open, accepted } = split(together(found)),
    lines = []
  for (const part of [...new Set(open.map(group => group.part))].sort()) {
    lines.push('', '## ' + part, '')
    for (const group of open.filter(group => group.part === part).sort((a, b) => b.states.size - a.states.size)) {
      const says = [...group.says].slice(0, 3).join(' / ') || group.owner,
        where = [
          ...(group.looks.size === LOOKS.length ? [] : [[...group.looks].join(' + ')]),
          [...group.states].join(' ')
        ]
      lines.push(
        `- ${group.name}${says ? ` “${says.slice(0, 60)}”` : ''}: ${group.what}: ${group.mock || '–'} → ${group.app || '–'} [${where.join('; ')}]`
      )
    }
  }
  const text = lines.join('\n').trim()
  if (option('keep')) writeFileSync(option('keep'), JSON.stringify(readings))
  if (option('report')) writeFileSync(option('report'), text + '\n')
  else console.log(text)
  for (const [reason, names] of Object.entries(Object.groupBy(Object.keys(table), name => table[name].reason ?? '')))
    if (reason && !option('only')) console.log(`not compared (${reason}): ${names.join(' ')}`)
  for (const failure of failures) console.log('FAILED ' + failure)
  const pictures = new Set(found.map(item => item.state)).difference(new Set(['working'])).size
  console.log(
    `${open.length} differences (${found.length} places, ${pictures} of ${compared} pictures), ${accepted} accepted; engine ${browsers[0].version}, WebView2 ${webviewVersion()}; ${Math.round((Date.now() - started) / 1000)} s`
  )
  process.exitCode = open.length || failures.length ? 1 : 0
}
