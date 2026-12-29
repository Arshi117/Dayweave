import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { alike, allowed, compare, together } from '../scripts/design/compare.mjs'

const text = (key, x, y, look = {}, more = {}) => ({
  block: null,
  kind: 'text',
  name: '.panel .ell',
  key,
  owner: key,
  rect: { x, y, width: 60, height: 17 },
  look: { colour: 'rgb(1, 2, 3)', 'font size': 13, ...look },
  ...more
})
const box = (name, x, y, look, more = {}) => ({ ...text('', x, y), kind: 'box', name, look, owner: '', ...more })
const reading = (items, blocks = []) => ({ items, blocks })
const row = (key, y, height = 36) => ({
  kind: 'block',
  name: '.row',
  key,
  owner: '',
  parent: null,
  rect: { x: 8, y, width: 284, height },
  look: {}
})
const what = (mock, app) => compare(mock, app).map(item => `${item.name} ${item.what}: ${item.mock} → ${item.app}`)

test('the same reading has no difference, and rounding is none', () => {
  const one = reading([text('数据结构', 16, 20), box('.card', 0, 0, { background: 'rgb(255, 255, 255)', radius: 18 })])
  assert.deepEqual(compare(one, structuredClone(one)), [])
  const near = structuredClone(one)
  near.items[0].rect.x += 0.4
  assert.deepEqual(compare(one, near), [])
  assert.ok(alike('0px 1px 2.001px red', '0px 1px 2px red'))
  assert.ok(!alike('rgb(1, 2, 3)', 'rgb(1, 2, 4)'))
  assert.ok(!alike('rgba(19, 24, 35, 0.1)', 'rgba(19, 24, 35, 0.11)'))
})
test('place, size, corner, colour and font are each named', () => {
  const mock = reading([text('数据结构', 16, 20), box('.card', 0, 0, { background: 'rgb(255, 255, 255)', radius: 18 })])
  const app = structuredClone(mock)
  app.items[0].rect.y = 21
  app.items[0].look = { colour: 'rgb(1, 2, 9)', 'font size': 12 }
  app.items[1].rect.height = 18
  app.items[1].look.radius = 16
  assert.deepEqual(what(mock, app), [
    '.ell place: 16, 20 → 16, 21',
    '.ell colour: rgb(1, 2, 3) → rgb(1, 2, 9)',
    '.ell font size: 13 → 12',
    '.card size: 60 × 17 → 60 × 18',
    '.card radius: 18 → 16'
  ])
})
test('what is only on one side is said, other words are not a missing thing', () => {
  const mock = reading([text('还有 5 项', 16, 20), text('图书馆', 16, 60, {}, { name: '.where span', owner: '' })]),
    app = reading([text('还有 3 项', 16, 20)])
  assert.deepEqual(what(mock, app), [
    'span missing: “图书馆” at 16, 60, 60 × 17 → ',
    '.ell words: 还有 5 项 → 还有 3 项'
  ])
})
test('a row that went elsewhere is compared inside, and the new order is one difference', () => {
  const rows = names =>
    reading(
      names.map((name, index) => text(name, 54, 10 + index * 40, {}, { block: index })),
      names.map((name, index) => row(name, index * 40))
    )
  assert.deepEqual(what(rows(['甲', '乙']), rows(['乙', '甲'])), ['.row order: 甲, 乙 → 乙, 甲'])
})
test('a block that only one side has gives its things to those beside it', () => {
  const mock = reading([text('下一项', 24, 10)]),
    app = reading([text('下一项', 24, 10, {}, { block: 0 })], [row('下一项', 0)])
  assert.deepEqual(compare(mock, app), [])
})
test('one difference in many pictures is one line', () => {
  const item = { name: '.num', key: '+15', owner: '', kind: 'text', what: 'font size', mock: 13, app: 12, by: '' }
  const groups = together([
    { ...item, state: 'S-02.01', part: '.panel', look: 'light' },
    { ...item, state: 'S-02.02', part: '.panel', look: 'dark' },
    { ...item, app: 11, state: 'S-02.03', part: '.panel', look: 'light' }
  ])
  assert.deepEqual(
    groups.map(group => [...group.states]),
    [['S-02.01', 'S-02.02'], ['S-02.03']]
  )
})
test('an approval covers what it names and nothing else, and carries the day and the words', () => {
  const group = { part: '.panel', name: '.num', what: 'font size', mock: 13, app: 12, states: new Set(['S-02.01']) }
  const approval = { part: '.panel', name: '.num', what: 'font size', mock: 13, app: 12 }
  assert.ok(allowed(approval, group))
  assert.ok(!allowed({ ...approval, app: 11 }, group))
  assert.ok(!allowed({ ...approval, states: ['S-02.02'] }, group))
  assert.ok(!allowed({ part: '.panel' }, group))
  const list = JSON.parse(readFileSync(new URL('../scripts/design/approved.json', import.meta.url), 'utf8'))
  for (const one of list) assert.ok(/^\d{4}-\d\d-\d\d$/.test(one.date) && one.words, JSON.stringify(one))
})
test('a mixed colour is the same as the same colour written plainly, and another one is not', () => {
  assert.equal(alike('color(srgb 0.262745 0.294118 0.352941)', 'rgb(67, 75, 90)'), true)
  assert.equal(alike('color(srgb 0.0862745 0.0980392 0.133333 / 0.84)', 'rgba(22, 25, 34, 0.84)'), true)
  assert.equal(alike('color(srgb 0.262745 0.294118 0.352941)', 'rgb(68, 75, 90)'), false)
  assert.equal(alike('color(srgb 0.262745 0.294118 0.352941 / 0.5)', 'rgb(67, 75, 90)'), false)
})
