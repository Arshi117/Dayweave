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
const words = on =>
  run(`(() => {
    const button = document.querySelector('[aria-label="显示文字"]')
    if ((button.getAttribute('aria-pressed') === 'true') !== ${on}) button.click()
  })()`)
const commands = {
  // The glass alone.
  plain: () => run(style(NOTHING) + ';1'),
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
  text: () => words(true),
  'no-text': () => words(false),
  state: () =>
    run(`JSON.stringify({ solid: document.documentElement.className, motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      panel: getComputedStyle(document.querySelector('.panel')).backgroundColor })`)
}
await connect()
console.log('ready')
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const answer = await commands[line.trim()]()
    console.log('done ' + (typeof answer === 'string' ? answer : ''))
  } catch (error) {
    console.log('FAILED ' + String(error).split('\n')[0])
  }
}
process.exit(0)
