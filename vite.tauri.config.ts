import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { cspPlugin, pdfResourcePlugin } from './vite.plugins'

// The page of the app (ADR 0008), into the folder src-tauri/tauri.conf.json names.
export default defineConfig({
  root: resolve(__dirname, 'src/tauri'),
  base: './',
  resolve: { alias: { '@renderer': resolve(__dirname, 'src/renderer/src') } },
  plugins: [react(), pdfResourcePlugin, cspPlugin({ tauri: true })],
  build: { outDir: resolve(__dirname, 'src-tauri/page'), emptyOutDir: true }
})
