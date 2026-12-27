// Content-Security-Policy for the renderer (ADR 0005). It is injected as a
// <meta> tag by the renderer build (electron.vite.config.ts) because packaged
// builds load index.html from file://, where there are no response headers.
//
// Every source beyond 'none' is here because something in the renderer needs it:
// - script-src 'self': the bundled entry and lazy chunks.
// - 'wasm-unsafe-eval': PDF.js compiles its JPX/ICC/JBIG2 decoders from
//   /pdfjs/wasm/. It allows WebAssembly compilation only, not JS eval.
// - worker-src blob:: under file:// the page origin is opaque, so PDF.js wraps
//   its same-folder worker in a blob: module that imports it.
// - connect-src 'self': PDF.js fetches /pdfjs/cmaps, standard_fonts and wasm.
// - style-src 'self': the bundled stylesheet. React sets `style` through the
//   CSSOM, which CSP does not restrict, so no inline-style allowance is needed.
// - img-src 'self': the app's icons are inline SVG and PDF pages draw to canvas.

export type RendererCspOptions = {
  /** Origin of the Vite dev server, e.g. http://127.0.0.1:5173. Omit for production. */
  devServerOrigin?: string
  /** The page runs in Tauri, whose messages go to an address of their own on this computer. */
  tauri?: boolean
}

export function rendererCspDirectives({ devServerOrigin, tauri }: RendererCspOptions = {}): Record<string, string[]> {
  const directives: Record<string, string[]> = {
    'default-src': ["'none'"],
    'script-src': ["'self'", "'wasm-unsafe-eval'"],
    'worker-src': ["'self'", 'blob:'],
    'connect-src': ["'self'"],
    'style-src': ["'self'"],
    'img-src': ["'self'"],
    'font-src': ["'self'"],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'none'"]
  }
  if (tauri) directives['connect-src'].push('ipc:', 'http://ipc.localhost')
  if (devServerOrigin) {
    const { protocol, host } = new URL(devServerOrigin)
    // Dev only: @vitejs/plugin-react injects an inline Fast Refresh preamble,
    // Vite injects CSS as <style> elements, and HMR uses a websocket.
    directives['script-src'].push("'unsafe-inline'")
    directives['style-src'].push("'unsafe-inline'")
    directives['connect-src'].push(`${protocol === 'https:' ? 'wss' : 'ws'}://${host}`)
  }
  return directives
}

export function rendererCsp(options: RendererCspOptions = {}): string {
  return Object.entries(rendererCspDirectives(options))
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ')
}
