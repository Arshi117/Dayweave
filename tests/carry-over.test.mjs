import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { CARRIED, CARRIED_KEY, carryOver } from '../src/shared/carry-over.ts'

const run = (old, now = {}) => Object.fromEntries(carryOver(old, key => now[key] ?? null))
const values = JSON.parse(
  readFileSync(new URL('../src-tauri/tests/golden/old-app.json', import.meta.url), 'utf8')
).values

test('everything the page keeps under a name of its own is carried over', () => {
  const folder = new URL('../src/', import.meta.url)
  const texts = readdirSync(folder, { recursive: true })
    .filter(file => /\.tsx?$/.test(file) && !file.endsWith('carry-over.ts'))
    .map(file => readFileSync(new URL(file.replace(/\\/g, '/'), folder), 'utf8'))
  const names = new Set(texts.flatMap(text => text.match(/dayweave\.[a-z.-]+\.v\d+/g) ?? []))
  // The Electron app never had these.
  for (const newer of ['dayweave.glass.v1', 'dayweave.sources.folded.v1', 'dayweave.language.v1'])
    assert.ok(names.delete(newer) && !(newer in CARRIED))
  assert.deepEqual([...names].sort(), Object.keys(CARRIED).sort())
  assert.ok(!(CARRIED_KEY in CARRIED))
})
test('into an empty app every text comes letter by letter, even one nobody can read', () => {
  assert.deepEqual(run(values), values)
  assert.deepEqual(run({ 'dayweave.entries.v1': '[broken' }), { 'dayweave.entries.v1': '[broken' })
})
test('names the page no longer knows are left where they are', () => {
  assert.deepEqual(run({ 'dayweave.appearance.v1': '{}', other: '1' }), {})
})
test('own events, ticks and choices of both apps end up together, and the newer one wins', () => {
  const entries = 'dayweave.entries.v1',
    ticked = 'dayweave.tasks.completed.v1',
    hidden = 'dayweave.calendar.hidden-sources.v1'
  const old = {
    [entries]: '[{"id":"a","title":"old a"},{"id":"b","title":"old b"}]',
    [ticked]: '{"x":1,"y":1}',
    [hidden]: '["google","ticktick"]',
    'dayweave.words.v1': 'true'
  }
  const now = {
    [entries]: '[{"id":"b","title":"new b"},{"id":"c","title":"c"}]',
    [ticked]: '{"y":2}',
    [hidden]: '["google"]',
    'dayweave.words.v1': 'false'
  }
  const done = run(old, now)
  assert.deepEqual(
    JSON.parse(done[entries]).map(({ title }) => title),
    ['old a', 'new b', 'c']
  )
  assert.deepEqual(JSON.parse(done[ticked]), { x: 1, y: 2 })
  assert.deepEqual(JSON.parse(done[hidden]), ['ticktick', 'google'])
  assert.ok(!('dayweave.words.v1' in done))
})
test('doing it twice changes nothing more', () => {
  const now = { 'dayweave.entries.v1': '[{"id":"z"}]' }
  const once = { ...now, ...run(values, now) }
  assert.deepEqual({ ...once, ...run(values, once) }, once)
})
