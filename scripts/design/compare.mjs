// Two readings of measure.mjs against each other: what is missing, what is more, what stands
// elsewhere and what looks different. No browser in here: tests/design-compare.test.mjs runs it.

/** Half a pixel of the page: about as much as the engine itself rounds text. */
export const NEAR = 0.5
/** `color-mix()` is read as `color(srgb …)`, from 0 to 1; written as the others are, from 0 to 255. */
const written = text =>
  text.replace(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/g, (_, r, g, b, a) => {
    const parts = [r, g, b].map(part => Math.round(part * 255e3) / 1e3).join(', ')
    return a === undefined ? `rgb(${parts})` : `rgba(${parts}, ${a})`
  })
const NUMBER = /-?\d*\.?\d+(?:e-?\d+)?/g
/** The same, but for numbers that differ only by rounding. */
export function alike(one, other, most = 0.005) {
  if (one === other) return true
  if (typeof one === 'number' && typeof other === 'number') return Math.abs(one - other) <= most
  if (typeof one !== 'string' || typeof other !== 'string') return false
  const [a, b] = [one, other].map(written)
  if (a.replace(NUMBER, '#') !== b.replace(NUMBER, '#')) return false
  const [x, y] = [a, b].map(text => (text.match(NUMBER) ?? []).map(Number))
  return x.every((value, index) => Math.abs(value - y[index]) <= most)
}
const round = value => Math.round(value * 10) / 10 || 0
const off = value => Math.abs(value) > NEAR
const last = name => name.split(' ').at(-1)
const share = (a, b) => {
  const [x, y] = [a, b].map(item =>
    last(item.name)
      .split(/\.|(?=::)/)
      .filter(Boolean)
  )
  return x.some(word => y.includes(word))
}

/** How little two things have to do with each other; `Infinity` when they cannot be the same. */
function apart(a, b, strict) {
  if (a.kind !== b.kind) return Infinity
  let cost = 0
  if (a.kind === 'box') {
    if (a.name.includes('::') !== b.name.includes('::')) return Infinity
    if (!share(a, b)) cost += strict ? Infinity : 40
    if (a.key !== b.key) cost += 30
  } else if (a.key !== b.key) {
    if (strict || !share(a, b)) return Infinity
    cost += 40
  }
  if (a.owner !== b.owner) cost += 25
  const [p, q] = [a.rect, b.rect]
  const away = Math.abs(p.x - q.x) + Math.abs(p.y - q.y),
    size = Math.abs(p.width - q.width) + Math.abs(p.height - q.height)
  // The same words may stand far away; anything else is looked for nearby.
  return cost + away / (a.kind === 'text' && a.key === b.key ? 8 : 2) + size / 4
}
function pair(mock, app) {
  const pairs = [],
    left = new Set(mock.keys()),
    right = new Set(app.keys())
  for (const [strict, most] of [
    [true, 90],
    [false, 75]
  ]) {
    const all = []
    for (const i of left)
      for (const j of right) {
        const cost = apart(mock[i], app[j], strict)
        if (cost <= most) all.push([cost, i, j])
      }
    all.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
    for (const [, i, j] of all)
      if (left.has(i) && right.has(j)) {
        left.delete(i)
        right.delete(j)
        pairs.push([i, j])
      }
  }
  return { pairs: pairs.sort((a, b) => a[0] - b[0]), left: [...left], right: [...right] }
}

/** Blocks belong together by what they are called; those left over, by their order. */
function pairBlocks(mock, app) {
  const pairs = [],
    left = [...mock],
    right = [...app]
  for (const same of [(a, b) => a.key === b.key, () => true])
    for (const a of [...left]) {
      const b = right.find(b => a.name === b.name && same(a, b))
      if (!b) continue
      pairs.push([a, b])
      left.splice(left.indexOf(a), 1)
      right.splice(right.indexOf(b), 1)
    }
  return { pairs: pairs.sort((a, b) => mock.indexOf(a[0]) - mock.indexOf(b[0])), left, right }
}
const over = (a, b) => a.rect.x < b.rect.x + b.rect.width && b.rect.x < a.rect.x + a.rect.width
/** From the block above it in the same column, or from the top. */
function gap(block, all, top) {
  const above = all
    .filter(other => other !== block && over(other, block))
    .map(({ rect }) => rect.y + rect.height)
    .filter(bottom => bottom <= block.rect.y + 1)
  return block.rect.y - Math.max(top, ...above)
}
/** What stands below one another, from the top; one list for each column. */
function columns(blocks) {
  const found = []
  for (const block of blocks.toSorted((a, b) => a.rect.y - b.rect.y)) {
    const column = found.find(list => over(list[0], block))
    if (column) column.push(block)
    else found.push([block])
  }
  return found
}

/** Every difference between two readings: `{ items, blocks }` of the mock and of the app. */
export function compare(mock, app) {
  const found = []
  const add = (item, what, wanted, got, by = '') =>
    found.push({
      name: last(item.name),
      key: item.key,
      owner: item.owner,
      kind: item.kind,
      what,
      mock: wanted,
      app: got,
      by
    })
  within(null, null, { x: 0, y: 0 }, { x: 0, y: 0 })
  return found

  function within(a, b, from, to) {
    const [wanted, got] = [
      [mock, a],
      [app, b]
    ].map(([all, block]) => all.blocks.filter(({ parent }) => parent === block))
    const { pairs, left, right } = pairBlocks(wanted, got)
    // A block only one side has: its things are looked for among those beside it.
    const inside = ({ items, blocks }, block, alone) => {
      const at = [block, ...alone.map(one => blocks.indexOf(one))]
      return items.filter(item => at.includes(item.block))
    }
    things(inside(mock, a, left), inside(app, b, right), from, to)
    const other = new Map([...pairs, ...pairs.map(([p, q]) => [q, p])])
    for (const column of columns(pairs.map(([p]) => p))) {
      const now = column.map(p => other.get(p)).toSorted((p, q) => p.rect.y - q.rect.y),
        names = list => list.map(({ key }) => key).join(', ')
      if (now.some((q, index) => other.get(q) !== column[index])) add(column[0], 'order', names(column), names(now))
      column.forEach((p, index) => {
        const [mine, its] = [gap(p, wanted, from.y), gap(now[index], got, to.y)]
        if (off(its - mine)) add(p, p.name === '.pop' ? 'top' : 'gap above', round(mine), round(its))
      })
    }
    for (const [p, q] of pairs) {
      if (p.key !== q.key) add(p, 'words', p.key, q.key)
      if (off(q.rect.x - to.x - (p.rect.x - from.x))) add(p, 'left', round(p.rect.x - from.x), round(q.rect.x - to.x))
      size(p, q)
      within(mock.blocks.indexOf(p), app.blocks.indexOf(q), p.rect, q.rect)
    }
  }
  function size(a, b, wide = true) {
    const [dx, dy] = [b.rect.width - a.rect.width, b.rect.height - a.rect.height]
    if ((wide && off(dx)) || off(dy))
      add(
        a,
        'size',
        `${round(a.rect.width)} × ${round(a.rect.height)}`,
        `${round(b.rect.width)} × ${round(b.rect.height)}`,
        [round(dx), round(dy)].join()
      )
  }
  function things(wanted, got, from, to) {
    const beside = (list, { x, y }) =>
      list.map(item => ({ ...item, rect: { ...item.rect, x: item.rect.x - x, y: item.rect.y - y } }))
    wanted = beside(wanted, from)
    got = beside(got, to)
    from = to = { x: 0, y: 0 }
    const { pairs, left, right } = pair(wanted, got)
    for (const i of left) add(wanted[i], 'missing', describe(wanted[i], from), '')
    for (const j of right) add(got[j], 'extra', '', describe(got[j], to))
    let shift = [0, 0]
    for (const [i, j] of pairs) {
      const [a, b] = [wanted[i], got[j]],
        other = a.key !== b.key
      if (a.kind === 'text' && other) add(a, 'words', a.key, b.key)
      if (a.kind === 'line' && other && !alike(a.key, b.key)) add(a, 'shape', a.key, b.key)
      const by = [b.rect.x - to.x - a.rect.x + from.x, b.rect.y - to.y - a.rect.y + from.y]
      // What only goes along with something above it is not said again for every thing below.
      if ((off(by[0]) || off(by[1])) && (off(by[0] - shift[0]) || off(by[1] - shift[1])))
        add(
          a,
          'place',
          `${round(a.rect.x - from.x)}, ${round(a.rect.y - from.y)}`,
          `${round(b.rect.x - to.x)}, ${round(b.rect.y - to.y)}`,
          by.map(round).join()
        )
      shift = by
      // Other words have another width; that is no second difference.
      if (!(a.kind === 'line' && other)) size(a, b, !(a.kind === 'text' && other))
      for (const what of new Set([...Object.keys(a.look), ...Object.keys(b.look)]))
        if (!alike(a.look[what], b.look[what], what === 'dashes' ? 0.2 : undefined))
          add(a, what, a.look[what] ?? 'none', b.look[what] ?? 'none')
    }
  }
}
function describe({ kind, key, rect, look }, from) {
  const at = `${round(rect.x - from.x)}, ${round(rect.y - from.y)}, ${round(rect.width)} × ${round(rect.height)}`
  if (kind === 'text') return `“${key}” at ${at}`
  if (kind === 'line') return 'a line at ' + at
  const looks = Object.keys(look).filter(what => what !== 'radius' && what !== 'opacity')
  return `${looks.join(', ')} at ${at}`
}

/** The same difference in many pictures is one line of the report, with the pictures it is in. */
export function together(found) {
  const groups = new Map()
  for (const { state, part, look, ...item } of found) {
    const { what, name, kind, by } = item
    const which = [part, what, name, kind]
    if (by) which.push(by)
    else if (what === 'missing' || what === 'extra') which.push(kind === 'box' ? '' : item.key)
    else which.push(item.mock, item.app)
    const key = JSON.stringify(which),
      group = groups.get(key) ?? { ...item, part, states: new Set(), looks: new Set(), says: new Set() }
    group.states.add(state)
    group.looks.add(look)
    group.says.add(kind === 'line' ? item.owner : item.key || item.owner)
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** Whether the owner accepted this difference: every field an approval names must be the same. */
export const allowed = (approval, group) =>
  ['part', 'name', 'what', 'mock', 'app'].every(
    field => approval[field] === undefined || approval[field] === group[field]
  ) &&
  Boolean(approval.part && approval.name && approval.what) &&
  (!approval.states || [...group.states].every(state => approval.states.includes(state)))
