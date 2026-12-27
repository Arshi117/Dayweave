// The same presses in the mocks' working part and in the app, with motion on: what starts to move,
// for how long and along which curve, and where the name of a button and a dragged task stand.
// How the panel and the week come and go is drawn by Rust: tests/stage.test.mjs holds its times
// and curves to the mocks, check_shell measures it on the screen.
import { compare } from './compare.mjs'
import { measure } from './measure.mjs'

/** Run before anything else in the page: remembers what a script sets in motion. */
export function remember() {
  const animate = Element.prototype.animate
  window.moved = []
  Element.prototype.animate = function (...args) {
    const animation = animate.apply(this, args)
    window.moved.push(animation)
    return animation
  }
}
/** What has started since the last time, each kind of motion once. */
function started(steps) {
  const styled = document.getAnimations().filter(one => one instanceof CSSAnimation && !one.told)
  for (const one of styled) one.told = true
  const all = [...window.moved.splice(0), ...styled]
  const kinds = all.map(one => {
    const { effect } = one,
      { duration, easing, direction, iterations } = effect.getTiming(),
      frames = effect.getKeyframes()
    const curve = easing === 'linear' ? frames[0].easing : easing
    const said = frame =>
      Object.entries(frame)
        .filter(
          ([name, value]) => !['offset', 'computedOffset', 'easing', 'composite'].includes(name) && value !== 'none'
        )
        // How far something glides follows from the pictures; that it does is what counts.
        .map(
          ([name, value]) =>
            `${name} ${steps && name === 'translate' && !/^0px$|^0 0$/.test(value) ? 'from its place' : String(value).replace(/\b0px\b/g, '0')}`
        )
        .sort()
        .join(', ')
    const target = effect.target
    return {
      name:
        '.' +
        (['fresh', 'pop', 'tip', 'held', 'ev', 'tick', 'panel', 'week'].find(word => target.classList.contains(word)) ??
          'row'),
      ms: duration * (iterations === Infinity ? 1 : iterations),
      curve,
      way: direction === 'reverse' ? 'back' : 'there',
      frames: said(frames[0])
    }
  })
  // The panel grows and shrinks in Rust.
  return [...new Map(kinds.filter(({ name }) => name !== '.panel').map(kind => [JSON.stringify(kind), kind])).values()]
}

/** `at`: what is pressed; `.day >> n @ minute` is a place in a day. */
const STEPS = [
  { name: 'press an event', press: '.week .ev | 英语角' },
  { name: 'press it again', press: '.week .ev.sel' },
  { name: 'press an empty place', press: [4, 960] },
  { name: 'put the form away', press: '.pop .ctl | 取消' },
  { name: 'turn to the earlier hours', press: '.hours .ctl' },
  { name: 'and back', press: '.hours .ctl' },
  { name: 'press a task', press: '.job > b | 数据结构实验报告三', glides: true }
]

/** The whole round on one page. `root`: '#live ' in the mocks. */
export async function round(page, root) {
  const at = selector => root + selector
  const moves = {}
  const settle = async () => {
    // The mocks fold a window before they take it away.
    await page.run('new Promise(done => setTimeout(done, 200))')
  }
  await page.do(started, false)
  for (const { name, press, glides = false } of STEPS) {
    if (typeof press === 'string') {
      const [selector, text] = press.split(' | ')
      await page.click(at(selector) + (text ? ' | ' + text : ''))
    } else {
      const [day, minute] = press
      const { x, top, height } = await page.where(at('.week .day') + ' >> ' + day)
      await page.click({ x, y: top + ((minute - 480) / 840) * height + 1 })
    }
    moves[name] = await page.do(started, glides)
    await settle()
    await page.do(started, false)
  }
  // The name of a button, after a while under the mouse.
  const button = await page.where(at('.foot .ctl')),
    TIP = '.tip:not([hidden])'
  await page.hover({ x: button.x, y: button.y })
  const early = await page.run(
    `new Promise(done => setTimeout(() => done(Boolean(document.querySelector('${TIP}'))), 450))`
  )
  await page.until('the name of the button', `Boolean(document.querySelector('${TIP}'))`, 2000)
  moves['the name of a button'] = await page.do(started, false)
  const place = async selector => {
    const { left, top, x, height } = await page.where(selector)
    return { left, top, x, height }
  }
  await page.run(
    'document.getAnimations().forEach(one => one.effect.getTiming().iterations === Infinity || one.finish())'
  )
  const tip = { box: await place(TIP), read: await page.do(measure, { root: TIP }), early }
  // A task on its way to a day.
  const job = await page.where(at('.job > b | 准备下周的小组讨论')),
    day = await page.where(at('.week .day') + ' >> 3'),
    to = { x: day.x, y: day.top + 200 }
  await page.drag({ x: job.left + 8, y: job.y }, to, false)
  const held = { box: await place('.held'), read: await page.do(measure, { root: '.held' }), to }
  return {
    moves,
    // Up or down from the button: which one depends on the room there.
    tip: {
      read: tip.read,
      'too early': tip.early,
      'left of its middle': button.x - tip.box.left,
      gap: Math.max(button.top - tip.box.top - tip.box.height, tip.box.top - button.top - button.height)
    },
    held: { read: held.read, right: held.box.left - to.x, down: held.box.top - to.y }
  }
}

/**
 * Written in the mocks' table of motion, but not done by their working part: the ring closes around
 * a check, then the item goes to 已完成. It is stored at the press. Said in the words of that table.
 */
export const CLOSES = `MOTION.find(([what]) => what === '完成')[1]`
export async function completes(page) {
  const said = []
  // The task that still hangs on the pointer goes back.
  await page.key('Escape')
  await page.mouse('mouseReleased', 1, 1, { button: 'left', clickCount: 1 })
  for (const [name, count] of [
    ['完成', 1],
    ['完成 准备下周的小组讨论', 2]
  ]) {
    // Pressed and read in one go: the next picture of an engine without a window can come after the ring is closed.
    const { ms, check, stored, moved } = await page.do(async name => {
      document.querySelector(`.panel [aria-label="${name}"]`).click()
      await null
      const mark = document.querySelector('.closing .mk'),
        [ring] = mark?.querySelector('.arc')?.getAnimations() ?? []
      const kept = ['dayweave.focus.completed.v1', 'dayweave.tasks.completed.v1'].map(key =>
        JSON.parse(localStorage.getItem(key) ?? '{}')
      )
      return {
        ms: ring?.effect.getTiming().duration,
        check: mark?.querySelector('g path')?.getAttribute('d') === 'M9 14.4l3.4 3.4L19 11',
        stored: Object.keys({ ...kept[0], ...kept[1] }).length,
        moved: document.querySelector('.fin .due')?.textContent ?? '0'
      }
    }, name)
    said.push(
      check && stored === count && moved === String(count - 1)
        ? `圈合上 ${ms} 毫秒`
        : JSON.stringify({ ms, check, stored, moved })
    )
    await page.until('已完成', `document.querySelector('.fin .due')?.textContent === '${count}'`, 2000)
  }
  return said
}

/** Written in the mocks' table for the keyboard: 打开时焦点到第一个按钮，关掉后回到原来的地方. */
export async function focuses(page) {
  const said = []
  const look = async (what, selector) => {
    const [now, wanted] = await page.do(selector => {
      const name = element => element?.getAttribute('aria-label') ?? element?.textContent ?? String(element)
      return [document.activeElement, document.querySelector(selector)].map(name)
    }, selector)
    if (now !== wanted) said.push([what, wanted, now])
  }
  const press = async what => {
    await page.run(`window.checks.press('${what}')`)
    await page.drawn()
  }
  await press('close')
  await press('toggle')
  await look('the focus, opened by key', '.panel button')
  await press('toggle-week')
  await page.click('.week .ev | 英语角')
  await page.key('Escape')
  await page.key('Escape')
  await look('the focus, the week closed again', '.foot .ctl')
  return said
}

/** Every difference between two rounds. */
export function compareRounds(mock, app) {
  const found = [],
    say = (name, what, wanted, got) =>
      found.push({ name, key: '', owner: '', kind: 'box', what, mock: wanted, app: got, by: '' })
  const tell = move => `${move.ms} ms ${move.curve} ${move.way}: ${move.frames}`
  for (const [step, wanted] of Object.entries(mock.moves)) {
    const got = app.moves[step].map(move => ({ ...move })),
      names = new Set([...wanted, ...got].map(({ name }) => name))
    for (const name of names) {
      const [a, b] = [wanted, got].map(list =>
        list
          .filter(move => move.name === name)
          .map(tell)
          .sort()
          .join(' + ')
      )
      if (a !== b) say(name, step, a || 'does not move', b || 'does not move')
    }
  }
  for (const [name, one, other] of [
    ['.tip', mock.tip, app.tip],
    ['.held', mock.held, app.held]
  ]) {
    for (const what of Object.keys(one))
      if (
        what !== 'read' &&
        (typeof one[what] === 'number' ? Math.abs(one[what] - other[what]) > 0.75 : one[what] !== other[what])
      )
        say(name, what, one[what], other[what])
    found.push(...compare(one.read, other.read))
  }
  return found
}
