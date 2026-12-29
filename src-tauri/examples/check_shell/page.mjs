// Helps check_shell.rs to see the real page: marks it from outside, through the engine's own
// debugging port. The app itself has nothing for checks. Node 22 or later, no packages.
// Usage: node page.mjs <port>; then one command per line on stdin, one line back for each.
import { createInterface } from 'node:readline'

const port = process.argv[2]
let socket,
  next = 0
const waiting = new Map()
async function connect() {
  for (let tries = 0; tries < 60; tries++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
      const page = pages.find(({ url }) => url.startsWith('http://tauri.localhost/'))
      if (page) {
        socket = new WebSocket(page.webSocketDebuggerUrl)
        await new Promise((good, bad) => ((socket.onopen = good), (socket.onerror = bad)))
        socket.onmessage = ({ data }) => {
          const { id, result, error } = JSON.parse(data)
          waiting.get(id)?.(result ?? error)
          waiting.delete(id)
        }
        return
      }
    } catch {}
    await new Promise(done => setTimeout(done, 200))
  }
  throw new Error('no page')
}
const call = (method, params) =>
  new Promise(done => {
    waiting.set(++next, done)
    socket.send(JSON.stringify({ id: next, method, params }))
  })
const run = async expression => {
  const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, awaitPromise: true })
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? 'failed')
  return result.value
}
const style = css => `
  window.checkStyle ??= new CSSStyleSheet()
  checkStyle.replaceSync(${JSON.stringify(css)})
  document.adoptedStyleSheets = [checkStyle]`
const NOTHING = `
  .panel, .week { background: none !important; box-shadow: none !important; border: 0 !important }
  .panel *, .week *, .tip, .chip { visibility: hidden !important }`
// As a user does it, with the panel open: 设置, 外观, the switch, and 设置 away again.
const words = () =>
  run(`(async () => {
    const press = async what => {
      const button = [...document.querySelectorAll('button')].find(({ ariaLabel, textContent }) => (ariaLabel ?? textContent) === what)
      if (!button) throw new Error('no button ' + what)
      if (what !== '在任务栏显示文字' || button.ariaChecked !== 'true') button.click()
      await new Promise(done => setTimeout(done, 400))
    }
    for (const what of ['设置', '外观', '在任务栏显示文字', '设置']) await press(what)
  })()`)
// For the next start, without opening anything.
const keep = on => run(`localStorage.setItem('dayweave.words.v1', '${on}')`)
// One event tomorrow, as a file or a link holds it.
const FILE = `(() => {
  const at = hours => new Date(Date.now() + hours * 3600000).toISOString().replace(/[-:]|\\.\\d+/g, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:check', 'DTSTART:' + at(24), 'DTEND:' + at(25),
    'SUMMARY:check-1234', 'END:VEVENT', 'END:VCALENDAR'].join('\\r\\n')
})()`
const tell = `({ error, addedId, sources }) => JSON.stringify({ error, addedId, sources: sources.map(({ id, snapshot }) =>
  ({ id, titles: snapshot.events.map(({ title }) => title), synced: snapshot.lastSynced > 0, error: snapshot.error })) })`
const commands = {
  // The page's own way to the sources: a file in, what is there, and out again.
  import: () =>
    run(`(async () => {
      let heard = 0
      focusControls.onCalendarLinks(() => heard++)
      const { token, error } = await focusControls.previewCalendarFile('check.ics', ${FILE})
      const done = await focusControls.commitCalendarFile(token)
      await new Promise(done => setTimeout(done, 200))
      return (${tell})({ ...done, error: error + done.error + (heard ? '' : 'nothing heard') })
    })()`),
  'press-file': () =>
    run(
      `focusControls.chooseCalendarFile(true).then(file => (window.heard ??= []).push(file ? 'a file' : 'nothing')), 1`
    ),
  'no-file': () => run(`void focusControls.chooseCalendarFile(false)`),
  chosen: () => run(`(heard => (delete window.heard, heard))((window.heard ?? []).join(', '))`),
  sources: () => run(`focusControls.getCalendarLinks().then(${tell})`),
  link: url => run(`focusControls.addCalendarLink(${JSON.stringify(url)}).then(${tell})`),
  remove: id => run(`focusControls.removeCalendarLink(${JSON.stringify(id)}).then(${tell})`),
  // What came from the old app, against what lies there now. Names of texts and numbers only.
  carried: () =>
    run(`(async () => {
      const mark = 'mark ' + (localStorage.getItem('dayweave.carried-over.v1') !== null)
      const old = await __TAURI__.core.invoke('page', { channel: 'shell:old', value: null })
      if (!old) return 'no old app | ' + mark
      const count = text => { try { const value = JSON.parse(text); return Object(value) === value ? Object.keys(value).length : 1 } catch { return 'unreadable' } }
      const texts = Object.entries(old.values).map(([key, text]) => {
        const now = localStorage.getItem(key)
        return key + ' ' + count(text) + (now === text ? ' same' : now === null ? (/\\.v\\d+$/.test(key) ? ' NOT HERE' : ' left out, no text the page keeps') : ' now ' + count(now))
      })
      const { sources } = await focusControls.getCalendarLinks()
      const all = [...sources.map(({ snapshot }) => snapshot), await focusControls.getSubscription(), await focusControls.getTickTick()]
      const links = all.filter(({ configured }) => configured)
      return [...texts, 'links ' + sources.length + ' connected ' + links.length + ' with ' + links.reduce((sum, { events, tasks }) => sum + events.length + (tasks?.length ?? 0), 0) + ' items',
        mark].join(' | ')
    })()`),
  accounts: () =>
    run(`Promise.all([focusControls.getGoogle(), focusControls.getMicrosoft()]).then(all =>
      JSON.stringify(all.map(({ configured, connected }) => ({ configured, connected }))))`),
  week: by => run(`focusControls.sizeWeek(${Number(by)}, 0)`),
  kept: () =>
    run(
      "__TAURI__.core.invoke('page', { channel: 'shell:start', value: null }).then(({ kept }) => String(kept?.weekWidth))"
    ),
  // The glass alone.
  plain: () => run(style(NOTHING) + ';1'),
  // What the slider 颜色浓淡 asks of Rust: 0 is grey, 1.6 as made, 3 the most.
  colours: strength => run(`focusControls.setGlass(${Number(strength)})`),
  // The left half in magenta, drawn by the page; the right half is glass alone.
  halves: () =>
    run(style(NOTHING + '.panel { background: linear-gradient(90deg, #f0f 50%, #0000 50%) !important }') + ';1'),
  usual: () => run(style('') + ';1'),
  // Every press only changes the colour of a square: sheet, panel, and beside them.
  count: () =>
    run(
      style(`
        .check { position: fixed; z-index: 99; width: 16px; height: 16px; background: #00c000; pointer-events: none }
        .check.odd { background: #c000c0 }`) +
        `;(() => {
          const squares = ['sheet', 'panel', 'beside'].map((name, index) => {
            const square = document.body.appendChild(document.createElement('i'))
            const at = getComputedStyle(document.documentElement)
            const piece = document.querySelector(index ? '.panel' : '.beside .week').getBoundingClientRect()
            square.className = 'check'
            square.style.left = piece.left + (index === 2 ? 160 : 130) + 'px'
            square.style.top = piece.bottom - 32 + 'px'
            return square
          })
          for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick'])
            addEventListener(type, event => {
              event.stopImmediatePropagation()
              event.preventDefault()
              if (type !== 'pointerdown') return
              const { target } = event
              squares[target.closest?.('.beside') ? 0 : target.closest?.('.panel') ? 1 : 2].classList.toggle('odd')
            }, true)
        })()`
    ),
  calm: () => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }),
  text: words,
  'keep-text': () => keep(true),
  'keep-no-text': () => keep(false),
  state: () =>
    run(`JSON.stringify({ solid: document.documentElement.className, motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      panel: getComputedStyle(document.querySelector('.panel')).backgroundColor })`)
}
await connect()
console.log('ready')
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const [name, value] = line.trim().split(' ')
    const answer = await commands[name](value)
    console.log('done ' + (typeof answer === 'string' ? answer : ''))
  } catch (error) {
    console.log('FAILED ' + String(error).split('\n')[0])
  }
}
process.exit(0)
