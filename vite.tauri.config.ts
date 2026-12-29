import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { cspPlugin, pdfResourcePlugin } from './vite.plugins'

/** Another version than the one in package.json: for a trial (scripts/dist.mjs) and against the mocks (scripts/verify-design.mjs). */
const otherVersion: Plugin = {
  name: 'dayweave-other-version',
  enforce: 'pre',
  transform(code, id) {
    const version = process.env.DAYWEAVE_VERSION
    if (!version || resolve(id) !== resolve(__dirname, 'package.json')) return
    return JSON.stringify({ ...JSON.parse(code), version })
  }
}

// The page of the app (ADR 0008), into the folder src-tauri/tauri.conf.json names.
export default defineConfig({
  root: resolve(__dirname, 'src/tauri'),
  base: './',
  resolve: { alias: { '@renderer': resolve(__dirname, 'src/renderer/src') } },
  plugins: [otherVersion, react(), pdfResourcePlugin, cspPlugin({ tauri: true })],
  build: { outDir: resolve(__dirname, 'src-tauri/page'), emptyOutDir: true }
})
