import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { cspPlugin, pdfResourcePlugin } from './vite.plugins'

// The interface in a browser, with made-up data (src/renderer/src/ui-preview.ts).
export default defineConfig({
  root: resolve(__dirname, 'src/renderer'),
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  resolve: { alias: { '@renderer': resolve(__dirname, 'src/renderer/src') } },
  plugins: [react(), pdfResourcePlugin, cspPlugin()]
})
