// node marketing/build.mjs: the whole website in marketing/dist.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { pages } from './pages.mjs'

const here = import.meta.dirname,
  dist = join(here, 'dist')
rmSync(dist, { recursive: true, force: true })
mkdirSync(join(dist, 'en'), { recursive: true })
cpSync(join(here, 'site'), dist, { recursive: true })
for (const [file, html] of pages) writeFileSync(join(dist, file), html)
// GitHub Pages serves the files as they are.
writeFileSync(join(dist, '.nojekyll'), '')
await build({ configFile: join(here, 'vite.config.ts') })
