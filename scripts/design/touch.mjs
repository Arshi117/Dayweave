// What a control does when the mouse is over it, when it is pressed and when the keyboard is on it,
// and how fast it changes. The engine is told that the control is in that state, in the mocks and in
// the app alike: no mouse moves.
import { compare } from './compare.mjs'
import { measure, still } from './measure.mjs'

const HOVER = ['hover'],
  PRESS = ['hover', 'active'],
  KEYS = ['focus', 'focus-visible']
/** Picture → controls in its first part. Each stands for all of its kind. */
export const TOUCH = {
  'S-02.01': ['.nowb .ctl', '.nowb .ctl:has(.num)', '.list .row', '.job', '.job .mk.ctl', '.foot .ctl', '.tuck'],
  'S-02.11': ['.row.fin'],
  'S-03.01': ['.ev.own', '.ev:not(.own)', '.whead .ctl', '.hours .ctl'],
  'S-03.22': ['.adnew', '.ad .ev', '.titles button'],
  'S-03.23': ['.pop .date .ctl', '.pop .allsw', '.pop input', '.pop .acts4 .ctl:last-child'],
  'S-04.02': [
    '.con | 学校课表',
    '.con | Google 日历',
    '.con .cal5',
    '.con .fold5',
    '.con .sw',
    '.paste input',
    '.paste .ctl',
    '.ways .row'
  ],
  'S-04.03': ['.whead .ctl'],
  'S-04.14': ['.con .main', '.con .pill'],
  'S-04.P1': [':is(.grid6, .cells) input', '.row.add', '.whead .main', '.whead input']
}

/** Run in the page: how one control changes, beside what it looks like. */
function change(selector) {
  const element = document.querySelector(selector),
    all = [element, ...element.querySelectorAll('.face, .num, .tickmark, .sw i')]
  return all.map(one => {
    const style = getComputedStyle(one),
      list = text => text.split(/, (?![^(]*\))/)
    const [names, times, curves] = ['transitionProperty', 'transitionDuration', 'transitionTimingFunction'].map(what =>
      list(style[what])
    )
    return {
      name: [...one.classList][0] ?? one.localName,
      look: {
        scale: style.scale,
        cursor: style.cursor.replace('auto', 'default'),
        changes: names
          .map((name, index) => `${name} ${times[index % times.length]} ${curves[index % curves.length]}`)
          .filter(text => !/ 0s /.test(text))
          .sort()
          .join('; ')
      }
    }
  })
}

/** Every control of a picture, at rest and touched. `root`: where the picture is in this page. */
export async function touch(page, root, controls) {
  await page.call('DOM.enable')
  await page.call('CSS.enable')
  const { root: top } = await page.call('DOM.getDocument', { depth: 0 }),
    read = {}
  for (const control of controls) {
    // The first one that can be seen; marked, so that a state that hides nothing is read on the same one.
    const there = await page.do(
      (root, control) => {
        const [selector, text = ''] = control.split(' | ')
        document.querySelector('[data-touched]')?.removeAttribute('data-touched')
        const element = [...document.querySelectorAll(`${root} ${selector}`)].find(
          one => one.getClientRects().length && one.textContent.includes(text)
        )
        element?.setAttribute('data-touched', '')
        return Boolean(element)
      },
      root,
      control
    )
    if (!there) {
      read[control] = null
      continue
    }
    const { nodeId } = await page.call('DOM.querySelector', { nodeId: top.nodeId, selector: '[data-touched]' })
    read[control] = {}
    for (const [state, forcedPseudoClasses] of [
      ['rest', []],
      ['hover', HOVER],
      ['pressed', PRESS],
      ['keyboard', KEYS]
    ]) {
      await page.call('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })
      await page.do(still)
      read[control][state] = {
        ...(await page.do(measure, { root: '[data-touched]' })),
        changes: await page.do(change, '[data-touched]')
      }
    }
    await page.call('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
  }
  return read
}

/** Where it stands and how large it is does not depend on a touch; `scale` is looked at by itself. */
const PLACE = ['size', 'place', 'left', 'gap above', 'top']
/** What differs only when touched: what differs at rest as well is in the picture's own list. */
export function compareTouch(mock, app) {
  const found = []
  for (const [control, wanted] of Object.entries(mock)) {
    const got = app[control]
    if (!wanted) throw new Error('the mock has no ' + control)
    if (!got) {
      found.push({ name: control, key: '', owner: '', kind: 'box', what: 'missing', mock: 'there', app: '', by: '' })
      continue
    }
    const at = state => {
      const list = compare(wanted[state], got[state]).filter(({ what }) => !PLACE.includes(what))
      wanted[state].changes.forEach(({ name, look }, index) => {
        const other = got[state].changes[index]?.look ?? {}
        for (const what of Object.keys(look))
          if (look[what] !== other[what])
            list.push({
              name,
              key: '',
              owner: '',
              kind: 'box',
              what,
              mock: look[what] || 'at once',
              app: other[what] || 'at once',
              by: ''
            })
      })
      return list
    }
    const rest = new Set(at('rest').map(item => JSON.stringify([item.name, item.key, item.what, item.mock, item.app])))
    for (const item of at('rest'))
      if (['scale', 'cursor', 'changes'].includes(item.what)) found.push({ ...item, name: `${control} ${item.name}` })
    for (const state of ['hover', 'pressed', 'keyboard'])
      for (const item of at(state))
        if (!rest.has(JSON.stringify([item.name, item.key, item.what, item.mock, item.app])))
          found.push({ ...item, name: `${control} ${item.name}`, what: `${state}: ${item.what}` })
  }
  return found
}
