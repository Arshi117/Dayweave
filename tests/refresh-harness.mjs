// Runs the real main-process sources against a fake network, fake encryption
// and a temporary profile. Nothing here can reach a real account.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ts from 'typescript'

registerHooks({
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context)
    return {
      format: 'module',
      source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }
      }).outputText,
      shortCircuit: true
    }
  },
  resolve(specifier, context, next) {
    if (specifier !== 'electron') return next(specifier, context)
    return {
      url:
        'data:text/javascript,' +
        encodeURIComponent(`
    export const safeStorage = { isEncryptionAvailable: () => true,
      encryptString: text => Buffer.from(text).map(byte => byte ^ 90),
      decryptString: data => Buffer.from(data).map(byte => byte ^ 90).toString('utf8') };
    export const net = { fetch: (url, init) => globalThis.__refreshNetwork(url, init) };
    export const app = { getAppPath: () => 'no-app-path-in-tests' };
    export const shell = { openExternal: async () => { throw new Error('no browser in tests') } };
  `),
      shortCircuit: true
    }
  }
})
delete process.env.DAYWEAVE_MICROSOFT_CLIENT_ID

const { encryptText } = await import('../src/main/secure-store.ts')
const { CalendarSubscription } = await import('../src/main/calendar-subscription.ts')
const { GoogleCalendarConnection } = await import('../src/main/google-calendar.ts')
const { MicrosoftTodoConnection } = await import('../src/main/microsoft-todo.ts')

/** Every request made through the fake network in the current test. */
export const requests = []
/** Answer requests with `reply(url, init)`: a body, `{ status, body }`, or a thrown error. */
export function network(reply) {
  globalThis.__refreshNetwork = async (address, init = {}) => {
    const url = new URL(address)
    requests.push({ host: url.host, path: url.pathname, method: init.method || 'GET', body: String(init.body || '') })
    const answer = await reply(url, init)
    if (typeof answer === 'string') return new Response(answer, { headers: { 'content-type': 'text/calendar' } })
    const { status = 200, body = {} } = answer
    return new Response(JSON.stringify(body), { status })
  }
}
export const offline = () => {
  throw new Error('net::ERR_INTERNET_DISCONNECTED')
}

/** A temporary profile and a clock the test moves; both are undone afterwards. */
export async function profile(run) {
  const directory = await mkdtemp(join(tmpdir(), 'dayweave-refresh-'))
  const realNow = Date.now
  let clock = realNow()
  Date.now = () => clock
  requests.length = 0
  const open = []
  const track = source => {
    open.push(source)
    return source
  }
  try {
    await run({
      directory,
      track,
      later: () => (clock += 60_000),
      json: async name => JSON.parse(await readFile(join(directory, name), 'utf8'))
    })
  } finally {
    for (const source of open) {
      source.stop()
      await source.writes
    }
    Date.now = realNow
    globalThis.__refreshNetwork = offline
    await rm(directory, { recursive: true, force: true })
  }
}
async function settled(source) {
  while (source.state().refreshing) await new Promise(done => setImmediate(done))
  await source.writes // the cache is written just after `refreshing` turns off
  return source
}

const tokens = { accessToken: 'access', refreshToken: 'refresh', expiresAt: 0 }
const secret = value => JSON.stringify({ encrypted: encryptText(JSON.stringify(value)) })
const token = { access_token: 'access', expires_in: 3600 }
const failOr = (value, body) => (typeof value === 'number' ? { status: value, body: {} } : { body: body(value) })

// `parts` maps a calendar or list name to its item titles, or to an HTTP status.
const tomorrow = () => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(10, 0, 0, 0)
  return date
}
const googleReply = parts => url => {
  if (url.host === 'oauth2.googleapis.com') return { body: token }
  if (url.pathname.endsWith('/calendarList'))
    return {
      body: { items: Object.keys(parts).map(id => ({ id, summary: id, accessRole: 'reader', selected: true })) }
    }
  const id = decodeURIComponent(url.pathname.split('/').at(-2))
  const start = tomorrow()
  return failOr(parts[id], titles => ({
    items: titles.map(title => ({
      ...(typeof title === 'string' ? { id: title, summary: title } : title),
      start: { dateTime: start.toISOString() },
      end: { dateTime: new Date(start.getTime() + 3_600_000).toISOString() }
    }))
  }))
}
const microsoftReply = parts => url => {
  if (url.host === 'login.microsoftonline.com') return { body: token }
  if (url.pathname.endsWith('/lists'))
    return { body: { value: Object.keys(parts).map(id => ({ id, displayName: id })) } }
  const id = decodeURIComponent(url.pathname.split('/').at(-2))
  return failOr(parts[id], titles => ({
    value: titles.map(title =>
      typeof title === 'string' ? { id: title, title, status: 'notStarted' } : { status: 'notStarted', ...title }
    )
  }))
}

/** Google and Microsoft have the same shape here, so one set of cases covers both. */
export const accounts = {
  google: {
    reply: googleReply,
    cacheFile: 'google-calendar-cache.json',
    titles: state => state.events.map(event => event.title).sort(),
    cachedTitles: cache => cache.events.map(event => event.title).sort(),
    async open({ directory, track }) {
      await writeFile(
        join(directory, 'google-client.json'),
        secret({ clientId: 'test.apps.googleusercontent.com' }),
        'utf8'
      )
      await writeFile(join(directory, 'google-authorization.json'), secret(tokens), 'utf8')
      const source = track(new GoogleCalendarConnection(directory, () => {}))
      await source.load()
      return settled(source)
    }
  },
  microsoft: {
    reply: microsoftReply,
    cacheFile: 'microsoft-tasks.json',
    titles: state => state.tasks.map(task => task.title).sort(),
    cachedTitles: cache => cache.tasks.map(task => task.title).sort(),
    async open({ directory, track }) {
      const clientId = '00000000-0000-4000-8000-000000000000'
      await writeFile(join(directory, 'microsoft-client.json'), JSON.stringify({ clientId }), 'utf8')
      await writeFile(join(directory, 'microsoft-authorization.json'), secret(tokens), 'utf8')
      const source = track(new MicrosoftTodoConnection(directory, () => {}))
      await source.load()
      return settled(source)
    }
  }
}

export const FEED = 'https://calendar.example/feed.ics'
export const openFeed = ({ directory, track }) => track(new CalendarSubscription(directory, () => {}))
export function feedText(titles, extra = '') {
  const stamp = date => date.toISOString().replace(/[-:]|\.\d+/g, '')
  const start = tomorrow()
  const events = titles.map(title =>
    [
      'BEGIN:VEVENT',
      'UID:' + title,
      'DTSTART:' + stamp(start),
      'DTEND:' + stamp(new Date(start.getTime() + 3_600_000)),
      'SUMMARY:' + title,
      ...(extra ? [extra] : []),
      'END:VEVENT'
    ].join('\r\n')
  )
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events, 'END:VCALENDAR'].join('\r\n')
}
