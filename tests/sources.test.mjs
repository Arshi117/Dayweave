import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

// Replace the providers with recorders so only Sources' own routing is under test.
const calls = (globalThis.__sourcesCalls = [])
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (
      context.parentURL?.endsWith('/src/main/sources.ts') &&
      ['./calendar-subscription', './google-calendar', './microsoft-todo', './calendar-links'].includes(specifier)
    )
      return { url: 'fixture:providers', shortCircuit: true }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url === 'fixture:providers')
      return {
        format: 'module',
        shortCircuit: true,
        source: `
      const calls = globalThis.__sourcesCalls
      class Provider {
        constructor(directory, changed, kind = 'provider') { this.kind = kind; this.changed = changed; this.address = '' }
        async load() { calls.push(this.kind + '.load') }
        stop() { calls.push(this.kind + '.stop') }
        matches(value) { return Boolean(this.address) && value === this.address }
        async refresh() { calls.push(this.kind + '.refresh'); return { error: this.kind + ' error' } }
        async readSource(id) { calls.push(this.kind + '.readSource' + (id ? ':' + id : '')); return { text: this.kind, downloadedAt: 0, error: '' } }
        state() { return { sources: [], error: '' } }
        async add(value) { calls.push('links.add:' + value); return { sources: [], error: '', addedId: 'link-new' } }
      }
      export class CalendarSubscription extends Provider { constructor(d, c, provider = 'ical') { super(d, c, provider === 'ticktick' ? 'ticktick' : 'feed') } }
      export class GoogleCalendarConnection extends Provider { constructor(d, c) { super(d, c, 'google') } }
      export class MicrosoftTodoConnection extends Provider { constructor(d, c) { super(d, c, 'microsoft') } }
      export class CalendarLinks extends Provider { constructor(d, c) { super(d, c, 'links') } }
    `
      }
    return next(url, context)
  }
})
const { Sources } = await import('../src/main/sources.ts')
hooks.deregister()

test('each provider publishes on its own event channel', () => {
  const published = []
  const sources = new Sources('/profile', (channel, state) => published.push([channel, state]))
  for (const provider of [sources.feed, sources.google, sources.ticktick, sources.microsoft, sources.links])
    provider.changed({ from: provider.kind })
  assert.deepEqual(
    published.map(([channel]) => channel),
    ['focus:subscription', 'focus:google-state', 'focus:ticktick-state', 'focus:microsoft-state', 'focus:links-state']
  )
})

test('load and stop reach every provider', async () => {
  calls.length = 0
  const sources = new Sources('/profile', () => {})
  await sources.load()
  sources.stop()
  assert.deepEqual(calls.sort(), [
    'feed.load',
    'feed.stop',
    'google.load',
    'google.stop',
    'links.load',
    'links.stop',
    'microsoft.load',
    'microsoft.stop',
    'ticktick.load',
    'ticktick.stop'
  ])
})

test('source text is read from the legacy feed, TickTick or the named link', async () => {
  calls.length = 0
  const sources = new Sources('/profile', () => {})
  assert.equal((await sources.readSource('legacy')).text, 'feed')
  assert.equal((await sources.readSource('ticktick')).text, 'ticktick')
  assert.equal((await sources.readSource('link-1')).text, 'links')
  assert.deepEqual(calls, ['feed.readSource', 'ticktick.readSource', 'links.readSource:link-1'])
})

test('adding an address already held by an original subscription refreshes it in place', async () => {
  const sources = new Sources('/profile', () => {})
  sources.feed.address = 'https://a.example/cal.ics'
  sources.ticktick.address = 'https://ticktick.example/cal.ics'
  calls.length = 0
  assert.deepEqual(await sources.addLink('https://a.example/cal.ics'), {
    sources: [],
    error: 'feed error',
    addedId: 'legacy'
  })
  assert.deepEqual(await sources.addLink('https://ticktick.example/cal.ics'), {
    sources: [],
    error: 'ticktick error',
    addedId: 'ticktick'
  })
  assert.equal((await sources.addLink('https://new.example/cal.ics')).addedId, 'link-new')
  assert.deepEqual(calls, ['feed.refresh', 'ticktick.refresh', 'links.add:https://new.example/cal.ics'])
})
