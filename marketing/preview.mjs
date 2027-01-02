// node marketing/preview.mjs: marketing/dist at http://127.0.0.1:4173/Dayweave/, as GitHub Pages serves it.
import { join } from 'node:path'
import { preview } from 'vite'

const server = await preview({
  configFile: false,
  root: import.meta.dirname,
  base: '/Dayweave/',
  appType: 'mpa',
  build: { outDir: join(import.meta.dirname, 'dist') },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true }
})
server.printUrls()
