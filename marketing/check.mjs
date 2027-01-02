// node marketing/check.mjs: the site in a real browser, by mouse and by keyboard. Build and preview it first.
// `SITE` is another address, such as the public one.
import { findEngine, launch, wait } from '../scripts/design/engine.mjs'

const site = process.env.SITE ?? 'http://127.0.0.1:4173/Dayweave/'
const engine = await launch(findEngine('stable'))
let failed = 0
const ok = (name, good) => {
  if (!good) failed++
  console.log(good ? 'ok  ' : 'FAIL', name)
}
const open = async (path, width = 1280, height = 1180, dark = false, still = false) => {
  const page = await engine.page()
  await page.call('Log.enable')
  await page.call('Network.enable')
  await page.size(width, height, 1)
  await page.look(dark, false)
  if (still)
    await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await page.go(site + path)
  return page
}
const live = async path => {
  const page = await open(path)
  await page.until('the trial', `!!document.querySelector('.live')`)
  await wait(500)
  return page
}
/** The middle of something inside the trial, in the coordinates of the page around it. */
const at = (page, css, index = 0, down = 0.5) =>
  page.run(
    `(()=>{const f=document.querySelector('iframe').getBoundingClientRect(),r=frames[0].document.querySelectorAll(${JSON.stringify(css)})[${index}].getBoundingClientRect();return{x:f.x+r.x+r.width/2,y:f.y+r.y+r.height*${down}}})()`
  )
const shut = page => page.run(`document.getElementById('desk').classList.contains('shut')`)
const seen = (page, id) => page.run(`!document.getElementById('${id}').hidden`)
const quiet = (name, page) => ok(`${name}: no error ${page.problems.join(' ')}`, !page.problems.length)

const mouse = async path => {
  const page = await live(path),
    say = (text, good) => ok(`${path || '/'} ${text}`, good)
  await page.click('.clock')
  await wait(350)
  say('the icon closes the panel', await shut(page))
  await page.click('.now')
  await wait(350)
  say('the text opens it', !(await shut(page)))
  await page.click(await at(page, '.foot .ctl'))
  await wait(500)
  const own = `frames[0].document.querySelectorAll('.day')[2].querySelectorAll('button, .ev, [role=button]').length`,
    before = await page.run(own),
    tasks = await page.run(`frames[0].document.querySelectorAll('.tasks .row').length`)
  say('the week has to-dos to drag', tasks > 0)
  if (tasks) {
    await page.drag(await at(page, '.tasks .row', tasks - 1), await at(page, '.day', 2, 0.75), true)
    await wait(500)
    say('a to-do dragged into the week', (await page.run(own)) > before)
  }
  await page.click('.clock')
  await wait(350)
  await page.click('.apps [data-window=files]')
  await wait(300)
  await page.click('.apps [data-window=notes]')
  await wait(300)
  say('two windows open', (await seen(page, 'win-files')) && (await seen(page, 'win-notes')))
  const left = `document.getElementById('win-notes').offsetLeft`,
    was = await page.run(left),
    bar = await page.run(
      `(()=>{const r=document.querySelector('#win-notes .title').getBoundingClientRect();return{x:r.x+150,y:r.y+20}})()`
    )
  await page.drag(bar, { x: bar.x + 200, y: bar.y + 60 }, true)
  await wait(200)
  say('a window moves', (await page.run(left)) - was === 200)
  await page.click('#win-notes [data-do=close]')
  await wait(200)
  say('a window closes', !(await seen(page, 'win-notes')))
  await page.click('[data-fly=menu]')
  await wait(300)
  say('Start opens', await seen(page, 'menu'))
  await page.click('[data-fly=month]')
  await wait(300)
  say('only one of the two is open', !(await seen(page, 'menu')) && (await seen(page, 'month')))
  await page.click('.bin')
  await wait(300)
  say('the bin opens and the month goes', (await seen(page, 'win-bin')) && !(await seen(page, 'month')))
  quiet(path || '/', page)
}
const full = async path => {
  const page = await live(path)
  await page.call('Page.bringToFront')
  await page.run(`document.querySelector('.full').scrollIntoView({ block: 'center', behavior: 'instant' })`)
  await page.click('.full')
  await wait(900)
  const filled = await page.run(
    `document.fullscreenElement?.id === 'desk' && document.getElementById('desk').offsetWidth === innerWidth`
  )
  ok(`${path || '/'} the trial fills the screen`, filled)
  if (filled) await page.run(`document.exitFullscreen()`)
  await wait(500)
  ok(
    `${path || '/'} and comes back`,
    await page.run(`!document.fullscreenElement && !!document.querySelector('.live')`)
  )
  quiet(path || '/', page)
}
const keys = async path => {
  const page = await live(path),
    say = (text, good) => ok(`${path || '/'} ${text}`, good),
    focus = css => page.run(`document.querySelector('${css}').focus()`)
  await page.key('Tab')
  say('Tab first reaches the way to the text', await page.run(`document.activeElement.className === 'skip'`))
  await focus('.clock')
  await page.key('Enter')
  await wait(400)
  say('Enter closes the panel', await shut(page))
  await page.key('Enter')
  await wait(400)
  say(
    'Enter opens it and goes in',
    !(await shut(page)) && (await page.run(`document.activeElement.tagName === 'IFRAME'`))
  )
  await page.key('Escape')
  await wait(400)
  say(
    'Esc closes it, back at the icon',
    (await shut(page)) && (await page.run(`document.activeElement.className === 'clock'`))
  )
  await focus('[data-fly=menu]')
  await page.key('Enter')
  await wait(300)
  await page.key('Escape')
  await wait(300)
  say(
    'Esc closes Start, back at its button',
    !(await seen(page, 'menu')) && (await page.run(`document.activeElement.dataset.fly === 'menu'`))
  )
  quiet(path || '/', page)
}
/** Every page, narrow and wide, light and dark: nothing stands out at the side, nothing comes from elsewhere. */
const shape = async (path, width, dark) => {
  const page = await open(path, width, 900, dark, true)
  await wait(1200)
  const name = `${path || '/'} ${width}${dark ? ' dark' : ''}`,
    found = await page.run(
      `({wide:document.documentElement.scrollWidth>document.documentElement.clientWidth,lines:[...document.querySelectorAll('a')].filter(a=>getComputedStyle(a).textDecorationLine!=='none').length,broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).length,other:performance.getEntriesByType('resource').filter(r=>!r.name.startsWith(location.origin)).length,moves:[...document.querySelectorAll('*')].filter(e=>getComputedStyle(e).transitionDuration.split(',').some(d=>parseFloat(d)>0)).length,kept:document.cookie+Object.keys(localStorage)})`
    )
  ok(
    `${name}: ${JSON.stringify(found)}`,
    !found.wide && !found.lines && !found.broken && !found.other && !found.moves && !found.kept
  )
  quiet(name, page)
}
await Promise.all([mouse(''), mouse('en/'), keys(''), keys('en/')])
// One at a time: only the page in front may fill the screen.
await full('')
await full('en/')
await Promise.all(
  ['', 'help.html', 'privacy.html', 'en/', 'en/help.html', 'en/privacy.html'].flatMap((path, index) => [
    shape(path, 390, index % 2 === 0),
    shape(path, 1440, index % 2 === 1)
  ])
)
await engine.close()
console.log(failed ? `${failed} FAILED` : 'ALL PASS')
process.exit(failed ? 1 : 0)
