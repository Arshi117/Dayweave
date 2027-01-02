// node marketing/pictures/take.mjs: the panel's pictures for phones, taken from the built trial. First build and
// preview the site; build it again afterwards. `SITE` is another address.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { findEngine, launch, wait } from '../../scripts/design/engine.mjs'

const site = process.env.SITE ?? 'http://127.0.0.1:4173/Dayweave/',
  images = join(import.meta.dirname, '../site/img')
const engine = await launch(findEngine('stable'))
const take = async (language, look) => {
  const page = await engine.page()
  await page.call('Page.setBypassCSP', { enabled: true })
  await page.size(1280, 800, 2)
  await page.look(look === 'dark', true)
  await page.call('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  // The page stands alone here, so it is its own desk.
  await page.call('Page.addScriptToEvaluateOnNewDocument', {
    source:
      'window.desk = { room: () => ({ width: 1280, height: 800 }), view() {}, status() {}, look() {}, glass() {}, move() {} }'
  })
  await page.go(`${site}trial/index.html${language === 'en' ? '?en' : ''}`)
  await page.until('the panel', `!!document.querySelector('.panel .row, .panel li')`)
  await page.run(
    `{const s=document.createElement('style');s.textContent='.panel{background:var(--veil)!important}';document.head.append(s)}`
  )
  await wait(700)
  const box = await page.run(
    `(()=>{const{x,y,width,height}=document.querySelector('.panel').getBoundingClientRect();return{x,y,width,height}})()`
  )
  writeFileSync(join(images, `panel-${language}-${look}.png`), Buffer.from(await page.picture(box), 'base64'))
  console.log(language, look, box.width, box.height, page.problems)
}
await Promise.all(['zh', 'en'].flatMap(language => ['light', 'dark'].map(look => take(language, look))))
await engine.close()
process.exit()
