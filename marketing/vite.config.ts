import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { cspPlugin } from '../vite.plugins'

// The app's own page for the trial on the website, with made-up data (marketing/trial/trial.tsx).

/** The trial opens no PDF, so its reader (two megabytes) stays out. */
const withoutPdf: Plugin = {
  name: 'trial-without-pdf',
  enforce: 'pre',
  load: id => (/\/ui\/PdfCheck\.tsx$/.test(id) ? 'export default () => null' : undefined)
}

export default defineConfig({
  root: resolve(import.meta.dirname, 'trial'),
  base: './',
  plugins: [withoutPdf, react(), cspPlugin()],
  build: { outDir: resolve(import.meta.dirname, 'dist/trial') }
})
