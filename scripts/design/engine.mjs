// The web engine for verify-design, without a window: Edge in a profile of its own that is thrown
// away. Edge and the WebView2 of the Tauri app are the same engine; their versions are compared.
// Spoken to through the engine's own debugging port, so nothing has to be installed.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'

const PROGRAMS = 'C:/Program Files (x86)/Microsoft/'
const EDGE = { stable: 'Edge', beta: 'Edge Beta', dev: 'Edge Dev', canary: '' }
export const wait = ms => new Promise(done => setTimeout(done, ms))

/** `stable`, `beta`, `dev`, `canary`, or the path of an msedge.exe. */
export function findEngine(name) {
  if (/\.exe$/i.test(name)) return existsSync(name) ? name : null
  const places =
    name === 'canary'
      ? [join(process.env.LOCALAPPDATA ?? '', 'Microsoft/Edge SxS/Application/msedge.exe')]
      : EDGE[name]
        ? [
            `${PROGRAMS}${EDGE[name]}/Application/msedge.exe`,
            `C:/Program Files/Microsoft/${EDGE[name]}/Application/msedge.exe`,
            join(process.env.LOCALAPPDATA ?? '', `Microsoft/${EDGE[name]}/Application/msedge.exe`)
          ]
        : []
  return places.find(existsSync) ?? null
}
/** The WebView2 that Windows gives to apps now. */
export function webviewVersion() {
  try {
    const versions = readdirSync(PROGRAMS + 'EdgeWebView/Application').filter(name => /^\d+(\.\d+){3}$/.test(name))
    return versions.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1) ?? ''
  } catch {
    return ''
  }
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' }
/** Serves folders of this computer to this computer only. `folders`: address prefix → folder. */
export async function serve(folders) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://here').pathname)
    const prefix = Object.keys(folders).find(name => path.startsWith(name))
    const root = prefix && normalize(folders[prefix]),
      file = prefix && normalize(join(root, path.slice(prefix.length) || 'index.html'))
    // A page under /held/ never gets its letter tables: a PDF stays half read.
    if (path.startsWith('/held/') && path.includes('/cmaps/')) return
    try {
      if (!file?.startsWith(root + sep)) throw new Error('outside')
      const body = readFileSync(file)
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  return {
    address: `http://127.0.0.1:${server.address().port}`,
    close: () => (server.closeAllConnections(), server.close())
  }
}

export async function launch(path) {
  const profile = mkdtempSync(join(tmpdir(), 'dayweave-design-'))
  const child = spawn(
    path,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--disable-popup-blocking',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      // Letters are smoothed in grey, whatever layer they are on, so that pictures can be compared.
      '--disable-lcd-text',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      'about:blank'
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  )
  // Whatever ends this program ends the engine too.
  process.once('exit', () => child.kill())
  let said = ''
  child.stderr.on('data', data => (said += data))
  for (let i = 0; i < 100 && !/ws:\S+/.test(said) && child.exitCode === null; i++) await wait(100)
  const address = /ws:\/\/\S+/.exec(said)?.[0]
  if (!address) {
    child.kill()
    throw new Error('the engine did not start: ' + said.slice(0, 300))
  }
  const socket = new WebSocket(address)
  await new Promise((good, bad) => ((socket.onopen = good), (socket.onerror = bad)))
  let last = 0
  const waiting = new Map(),
    listeners = new Set()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    if (!message.id) return listeners.forEach(listener => listener(message))
    const { good, bad, method } = waiting.get(message.id)
    waiting.delete(message.id)
    if (message.error) bad(new Error(`${method}: ${message.error.message}`))
    else good(message.result)
  }
  const send = (method, params = {}, sessionId) =>
    new Promise((good, bad) => {
      waiting.set(++last, { good, bad, method })
      socket.send(JSON.stringify({ id: last, method, params, sessionId }))
    })
  const { product } = await send('Browser.getVersion')
  return {
    version: product.replace(/^.*\//, ''),
    /** A page with a storage of its own. */
    async page() {
      const { browserContextId } = await send('Target.createBrowserContext')
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
      return attach(targetId, browserContextId)
    },
    /** A window that a page has opened. */
    async child(openerId) {
      const { targetInfos } = await send('Target.getTargets')
      const target = targetInfos.find(info => info.openerId === openerId)
      return target ? attach(target.targetId) : null
    },
    async close() {
      const gone = new Promise(done => child.once('exit', done))
      await Promise.race([send('Browser.close').catch(() => {}), wait(2000)])
      await Promise.race([gone, wait(3000)])
      child.kill()
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
      } catch (error) {
        console.log(`left behind: ${profile} (${error.code})`)
      }
    }
  }

  async function attach(targetId, browserContextId) {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const call = (method, params) => send(method, params, sessionId)
    const problems = []
    listeners.add(({ sessionId: from, method, params }) => {
      if (from !== sessionId) return
      if (method === 'Runtime.exceptionThrown')
        problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
      if (method === 'Runtime.consoleAPICalled' && params.type === 'error')
        problems.push(params.args.map(arg => arg.value ?? arg.description).join(' '))
    })
    await call('Page.enable')
    await call('Runtime.enable')
    /**
     * Only the page in front is drawn at full speed, and the engine puts a page behind by itself, for one after
     * a press. From then on it draws about once a second, and every move of the mouse waits for that picture.
     */
    const front = () => call('Page.bringToFront')
    await front()
    await call('Emulation.setFocusEmulationEnabled', { enabled: true })
    const run = async expression => {
      const { result, exceptionDetails } = await call('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true
      })
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      return result.value
    }
    const page = {
      targetId,
      problems,
      call,
      run,
      /** Runs a function of this program in the page; it sees only its arguments. */
      do: (work, ...args) => run(`(${work})(${args.map(arg => JSON.stringify(arg) ?? 'undefined').join(', ')})`),
      close: () => send('Target.disposeBrowserContext', { browserContextId }),
      async go(url) {
        const loaded = new Promise(done => {
          const listener = ({ sessionId: from, method }) => {
            if (from !== sessionId || method !== 'Page.loadEventFired') return
            listeners.delete(listener)
            done()
          }
          listeners.add(listener)
        })
        await call('Page.navigate', { url })
        await loaded
      },
      /**
       * What was asked of the engine is drawn, or 80 ms have passed.
       * Places and looks are worked out when they are read, drawn or not.
       */
      async drawn() {
        await front()
        await run(`new Promise(done => {
          requestAnimationFrame(() => requestAnimationFrame(() => done()))
          setTimeout(() => done(), 80)
        })`)
      },
      async until(what, expression, ms = 10_000) {
        for (const end = Date.now() + ms; ; await wait(20)) {
          if (await run(expression)) return
          if (Date.now() > end) throw new Error('not there: ' + what)
        }
      },
      /** The middle of an element. `.row | text`: the one that says or is called so; `.d7 >> 6`: the seventh. */
      async where(which) {
        const [all, text] = which.split(' | '),
          [selector, number = 0] = all.split(' >> ')
        const place = await page.do(
          (selector, text, number) => {
            const says = element =>
              !text || element.getAttribute('aria-label') === text || element.textContent.includes(text)
            const element = [...document.querySelectorAll(selector)].filter(
              element => says(element) && element.getClientRects().length
            )[number]
            if (!element) return null
            element.scrollIntoView({ block: 'nearest' })
            const { left, top, width, height } = element.getBoundingClientRect()
            return { x: left + width / 2, y: top + height / 2, left, top, width, height }
          },
          selector,
          text,
          Number(number)
        )
        if (!place) throw new Error('not there: ' + which)
        return place
      },
      mouse: (type, x, y, more = {}) =>
        call('Input.dispatchMouseEvent', { type, x, y, button: 'none', pointerType: 'mouse', ...more }),
      async hover(at) {
        const { x, y } = typeof at === 'string' ? await page.where(at) : at
        await front()
        await page.mouse('mouseMoved', x, y)
      },
      async click(at, button = 'left') {
        const { x, y } = typeof at === 'string' ? await page.where(at) : at
        // Not waited for: the engine answers a move with its next picture, a press takes it along.
        void page.mouse('mouseMoved', x, y)
        await page.mouse('mousePressed', x, y, { button, buttons: button === 'left' ? 1 : 2, clickCount: 1 })
        await page.mouse('mouseReleased', x, y, { button, clickCount: 1 })
        await page.drawn()
      },
      /** Takes hold at one place and goes to another; `drop` lets go there. */
      async drag(from, to, drop) {
        await page.mouse('mouseMoved', from.x, from.y)
        await page.mouse('mousePressed', from.x, from.y, { button: 'left', buttons: 1, clickCount: 1 })
        for (const part of [0.1, 0.5, 1])
          await page.mouse('mouseMoved', from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part, {
            button: 'left',
            buttons: 1
          })
        if (drop) await page.mouse('mouseReleased', to.x, to.y, { button: 'left', clickCount: 1 })
        await page.drawn()
      },
      async key(key) {
        const codes = { Enter: 13, Escape: 27, Tab: 9, ' ': 32, PageUp: 33, PageDown: 34, End: 35, Home: 36, F2: 113 }
        const event = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: codes[key] }
        await call('Input.dispatchKeyEvent', { type: 'keyDown', ...event, text: key === 'Enter' ? '\r' : undefined })
        await call('Input.dispatchKeyEvent', { type: 'keyUp', ...event })
        await page.drawn()
      },
      async type(which, text) {
        const { x, y } = await page.where(which)
        await page.do(
          (x, y) => {
            const field = document.elementsFromPoint(x, y).find(element => element.matches('input'))
            field.focus()
            field.select()
          },
          x,
          y
        )
        if (text) await call('Input.insertText', { text })
        else await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Delete', windowsVirtualKeyCode: 46 })
        await page.drawn()
      },
      look: (dark, calm) =>
        call('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
            { name: 'prefers-reduced-motion', value: calm ? 'reduce' : 'no-preference' },
            { name: 'prefers-reduced-transparency', value: 'no-preference' }
          ]
        }),
      size: (width, height, scale) =>
        call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }),
      picture: async ({ x, y, width, height }) =>
        (await call('Page.captureScreenshot', { format: 'png', clip: { x, y, width, height, scale: 1 } })).data
    }
    return page
  }
}
