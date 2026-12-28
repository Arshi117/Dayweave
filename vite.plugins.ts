import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import { rendererCsp } from './src/shared/csp'

// Some Chinese teaching-system PDFs refer to standard CJK fonts instead of
// embedding them. Keep PDF.js character maps and font resources fully offline.
const pdfAssetRoot = resolve(__dirname, 'node_modules/pdfjs-dist')
export const pdfResourcePlugin: Plugin = {
  name: 'dayweave-pdf-resources',
  generateBundle() {
    for (const directory of ['cmaps', 'standard_fonts', 'wasm'])
      for (const file of readdirSync(resolve(pdfAssetRoot, directory), { withFileTypes: true })) {
        if (file.isFile())
          this.emitFile({
            type: 'asset',
            fileName: 'pdfjs/' + directory + '/' + file.name,
            source: readFileSync(resolve(pdfAssetRoot, directory, file.name))
          })
      }
  },
  configureServer(server) {
    server.middlewares.use('/pdfjs', (req, res, next) => {
      const match = /^\/(cmaps|standard_fonts|wasm)\/([a-zA-Z0-9_.-]+)$/.exec((req.url || '').split('?')[0])
      if (!match || match[2].startsWith('.')) {
        next()
        return
      }
      try {
        const bytes = readFileSync(resolve(pdfAssetRoot, match[1], match[2]))
        res.setHeader('Content-Type', match[2].endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
        res.end(bytes)
      } catch {
        next()
      }
    })
  }
}

// Inject the renderer Content-Security-Policy (ADR 0005). The dev server gets
// the same policy plus the allowances Vite's HMR needs; builds get the strict one.
let cspDevServerOrigin: string | undefined
export const cspPlugin = ({ tauri = false } = {}): Plugin => ({
  name: 'dayweave-csp',
  configResolved(config) {
    cspDevServerOrigin =
      config.command === 'serve'
        ? `http://${config.server.host || '127.0.0.1'}:${config.server.port || 5173}`
        : undefined
  },
  transformIndexHtml() {
    return [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: rendererCsp({ devServerOrigin: cspDevServerOrigin, tauri })
        },
        injectTo: 'head-prepend'
      }
    ]
  }
})
