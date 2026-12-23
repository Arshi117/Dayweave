import test from 'node:test'
import assert from 'node:assert/strict'
import { accounts, FEED, feedText, network, offline, openFeed, profile, requests } from './refresh-harness.mjs'

// What a refresh keeps (P-06, ADR 0006 A-08), checked on the real sources from
// the outside: what the user sees, and what is on disk for the next start.

for (const [name, account] of Object.entries(accounts)) {
  const { reply, titles } = account
  const first = { 课程: ['数学'], 社团: ['排练'] }
  const start = async context => {
    network(reply(first))
    const source = await account.open(context)
    assert.deepEqual(titles(source.state()), ['排练', '数学'].sort())
    assert.equal(source.state().error, '')
    const synced = source.state().lastSynced
    assert.ok(synced > 0)
    context.later()
    return { source, synced }
  }
  const cached = async context => account.cachedTitles(await context.json(account.cacheFile))

  test(name + ': everything loaded replaces the plan', () =>
    profile(async context => {
      const { source, synced } = await start(context)
      network(reply({ 课程: ['物理'], 社团: ['演出'] }))
      const state = await source.refresh()
      assert.deepEqual(titles(state), ['演出', '物理'].sort())
      assert.deepEqual(await cached(context), ['演出', '物理'].sort())
      assert.ok(state.lastSynced > synced)
      assert.equal(state.error, '')
    })
  )

  test(name + ': a part that fails keeps its old items beside the new ones', () =>
    profile(async context => {
      const { source, synced } = await start(context)
      network(reply({ 课程: ['物理'], 社团: 503 }))
      const state = await source.refresh()
      assert.deepEqual(titles(state), ['排练', '物理'].sort())
      assert.deepEqual(await cached(context), ['排练', '物理'].sort())
      assert.ok(state.lastSynced > synced)
      assert.match(state.error, /社团/)
      assert.equal(state.refreshing, false)
    })
  )

  test(name + ': every part failing keeps the plan and its sync time', () =>
    profile(async context => {
      const { source, synced } = await start(context)
      network(reply({ 课程: 503, 社团: 503 }))
      const state = await source.refresh()
      assert.deepEqual(titles(state), ['排练', '数学'].sort())
      assert.deepEqual(await cached(context), ['排练', '数学'].sort())
      assert.equal(state.lastSynced, synced)
      assert.notEqual(state.error, '')
    })
  )

  test(name + ': no network keeps the plan, also after a restart', () =>
    profile(async context => {
      const { source, synced } = await start(context)
      network(offline)
      const state = await source.refresh()
      assert.deepEqual(titles(state), ['排练', '数学'].sort())
      assert.equal(state.lastSynced, synced)
      assert.notEqual(state.error, '')
      assert.equal(state.refreshing, false)
      source.stop()
      const restarted = (await account.open(context)).state()
      assert.deepEqual(titles(restarted), ['排练', '数学'].sort())
      assert.equal(restarted.lastSynced, synced)
    })
  )

  test(name + ': an expired sign-in keeps the plan and asks to reconnect', () =>
    profile(async context => {
      const { source, synced } = await start(context)
      network(() => ({ status: 401, body: {} }))
      const state = await source.refresh()
      assert.deepEqual(titles(state), ['排练', '数学'].sort())
      assert.equal(state.lastSynced, synced)
      assert.equal(state.reconnectRequired, true)
    })
  )

  test(name + ': a part that loads empty becomes empty', () =>
    profile(async context => {
      const { source, synced } = await start(context)
      network(reply({ 课程: [], 社团: ['排练'] }))
      const state = await source.refresh()
      assert.deepEqual(titles(state), ['排练'])
      assert.ok(state.lastSynced > synced)
      assert.equal(state.error, '')
    })
  )

  test(name + ': turning one part off removes its items, turning all off empties the plan', () =>
    profile(async context => {
      const { source } = await start(context)
      const one = await source.select(['课程'])
      assert.deepEqual(titles(one), ['数学'])
      assert.equal(one.error, '')
      const synced = one.lastSynced
      context.later()
      const none = await source.select([])
      assert.deepEqual(titles(none), [])
      assert.deepEqual(await cached(context), [])
      assert.ok(none.lastSynced > synced)
      assert.equal(none.error, '')
    })
  )

  test(name + ': a part turned off does not come back when another part fails', () =>
    profile(async context => {
      const { source } = await start(context)
      network(reply({ 课程: 503, 社团: ['排练'] }))
      const state = await source.select(['课程'])
      assert.deepEqual(titles(state), ['数学'])
    })
  )

  test(name + ': a refresh overtaken by a disconnect is ignored', () =>
    profile(async context => {
      const { source } = await start(context)
      let release
      const held = new Promise(done => (release = done))
      network(async url => {
        await held
        return reply(first)(url)
      })
      const pending = source.refresh()
      const disconnected = source.disconnect()
      release()
      await Promise.all([pending, disconnected])
      assert.deepEqual(titles(source.state()), [])
      assert.equal(source.state().connected, false)
      assert.deepEqual(await context.json(account.cacheFile), {})
    })
  )
}

test('google: for an event in two calendars, the fresh copy wins over the one kept after a failure', () =>
  profile(async context => {
    const account = accounts.google
    const shared = summary => ({ id: 'shared', iCalUID: 'shared', summary })
    network(account.reply({ 甲: [], 乙: [shared('旧标题')] }))
    const source = await account.open(context)
    network(account.reply({ 甲: [shared('新标题')], 乙: 503 }))
    assert.deepEqual(account.titles(await source.refresh()), ['新标题'])
  }))

test('microsoft: a list that breaks halfway keeps exactly its old tasks', () =>
  profile(async context => {
    const account = accounts.microsoft
    network(account.reply({ 课程: ['作业一', '作业二'] }))
    const source = await account.open(context)
    const broken = { id: '作业三', title: '作业三', dueDateTime: { dateTime: 'not a date' } }
    network(account.reply({ 课程: ['作业一', '新作业', broken] }))
    const state = await source.refresh()
    assert.deepEqual(account.titles(state), ['作业一', '作业二'])
    assert.match(state.error, /课程/)
  }))

test('google and microsoft only ever read: tokens are the single thing posted', () =>
  profile(async context => {
    const hosts = { google: 'www.googleapis.com', microsoft: 'graph.microsoft.com' }
    for (const [name, account] of Object.entries(accounts)) {
      network(account.reply({ 课程: ['数学'] }))
      const source = await account.open(context)
      await source.refresh()
      await source.select([])
      const data = requests.filter(request => request.host === hosts[name])
      assert.ok(data.length >= 4)
      assert.deepEqual([...new Set(data.map(request => request.method))], ['GET'])
      const posts = requests.filter(request => request.method !== 'GET')
      assert.ok(posts.every(request => /\/token$/.test(request.path)))
    }
    const { GOOGLE_SCOPES } = await import('../src/main/google-oauth.ts')
    assert.ok(GOOGLE_SCOPES.length && GOOGLE_SCOPES.every(scope => scope.endsWith('.readonly')))
    const renewal = requests.find(request => request.host === 'login.microsoftonline.com')
    assert.equal(
      new URLSearchParams(renewal.body).get('scope'),
      'https://graph.microsoft.com/Tasks.Read offline_access'
    )
  }))

const feedTitles = state => state.events.map(event => event.title).sort()
const startFeed = async context => {
  network(() => feedText(['数学', '排练']))
  const source = openFeed(context)
  await source.refresh(FEED)
  assert.deepEqual(feedTitles(source.state()), ['排练', '数学'].sort())
  const synced = source.state().lastSynced
  context.later()
  return { source, synced }
}

test('calendar link: a new download replaces the plan', () =>
  profile(async context => {
    const { source, synced } = await startFeed(context)
    network(() => feedText(['物理']))
    const state = await source.refresh()
    assert.deepEqual(feedTitles(state), ['物理'])
    assert.ok(state.lastSynced > synced)
    assert.equal(state.error, '')
    assert.match((await source.readSource()).text, /物理/)
  }))

test('calendar link: an empty calendar becomes empty', () =>
  profile(async context => {
    const { source, synced } = await startFeed(context)
    network(() => feedText([]))
    const state = await source.refresh()
    assert.deepEqual(feedTitles(state), [])
    assert.ok(state.lastSynced > synced)
    assert.equal(state.error, '')
  }))

const failures = {
  'no network': offline,
  'a server error': () => ({ status: 503 }),
  'a sign-in page': () => '<!doctype html><html></html>',
  'a cut-off file': () => feedText(['物理']).replace('END:VCALENDAR', ''),
  'a file that cannot be read': () => feedText(['物理'], 'RRULE:FREQ=SECONDLY')
}
for (const [what, reply] of Object.entries(failures))
  test('calendar link: ' + what + ' keeps the plan, its sync time and the saved source', () =>
    profile(async context => {
      const { source, synced } = await startFeed(context)
      const before = await context.json('calendar-subscription.json')
      network(reply)
      const state = await source.refresh()
      assert.deepEqual(feedTitles(state), ['排练', '数学'].sort())
      assert.equal(state.lastSynced, synced)
      assert.match(state.error, /已有日程仍会保留/)
      assert.equal(state.refreshing, false)
      assert.deepEqual(await context.json('calendar-subscription.json'), before)
      assert.match((await source.readSource()).text, /数学/)
      source.stop()
      network(offline)
      const restarted = openFeed(context)
      await restarted.load()
      assert.deepEqual(feedTitles(restarted.state()), ['排练', '数学'].sort())
      assert.equal(restarted.state().lastSynced, synced)
    })
  )

test('calendar link: showing another week does not count as a sync', () =>
  profile(async context => {
    const { source, synced } = await startFeed(context)
    network(offline)
    const from = Date.now() + 60 * 86_400_000
    const state = await source.setRange({ from, to: from + 7 * 86_400_000 })
    assert.deepEqual(feedTitles(state), ['排练', '数学'].sort())
    assert.equal(state.lastSynced, synced)
    assert.equal(state.error, '')
  }))

test('calendar link: a refresh overtaken by removal is ignored', () =>
  profile(async context => {
    const { source } = await startFeed(context)
    let release
    const held = new Promise(done => (release = done))
    network(async () => {
      await held
      return feedText(['物理'])
    })
    const pending = source.refresh()
    const removed = source.remove()
    release()
    await Promise.all([pending, removed])
    assert.equal(source.state().configured, false)
    assert.deepEqual(source.state().events, [])
    assert.deepEqual(await context.json('calendar-subscription.json'), {})
  }))
