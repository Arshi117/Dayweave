# 0005 Renderer Content-Security-Policy

> DW-038 (2026-12-27): the policy stands; the plugin that writes it is in `vite.plugins.ts`, and Tauri's page adds the address of its own
> messages. The page is no longer a `file://` one, and the Electron checks named below are gone.

Status: Accepted, 2026-12-05 (DW-012)

## Context

`src/renderer/index.html` had no Content-Security-Policy, so Electron logged
"Insecure Content-Security-Policy" on every load (captured as
`renderer.console` in `main.log`, ADR 0003). The renderer is sandboxed and
context-isolated (ADR 0001), but without a CSP any injected markup could run
script, load remote code or send data anywhere.

What the renderer actually loads (inventory, DW-012):

| Need | Where | Production (file://) | Dev (Vite, 127.0.0.1:5173) |
| --- | --- | --- | --- |
| Entry script, lazy chunks | Vite build | `'self'` | `'self'` |
| Fast Refresh preamble | `@vitejs/plugin-react` | — | inline `<script>` |
| Stylesheets | Vite build | `<link>` `'self'` | injected `<style>` |
| React `style={}` props | many components | CSSOM, not covered by CSP | same |
| HMR | Vite client | — | `ws://127.0.0.1:5173` |
| PDF.js worker | `pdf.worker.min.mjs?url` | blob: wrapper (page origin is opaque, so PDF.js wraps the same-folder worker in a blob module) | same-origin URL |
| PDF.js cmaps, standard fonts, wasm | `/pdfjs/` (`electron.vite.config.ts`) | `fetch` from page and worker | same |
| PDF.js decoders (JPX, ICC, JBIG2) | `/pdfjs/wasm/*.wasm` in the worker | WebAssembly compile | same |
| Icons | lucide-react | inline SVG elements | same |
| PDF pages | `PdfTimetable.tsx` | `<canvas>` | same |
| Remote content | — | none: providers run in main | none |

No renderer code uses `eval`, `new Function`, `<img>`, `<iframe>`, `data:` or
remote URLs. PDF.js 6 no longer compiles glyphs with `new Function`; its
`data:` and `@font-face` paths are annotation-editor and no-FontFace fallbacks
that Dayweave does not reach.

## Decision

- The policy is built by `rendererCsp()` in `src/shared/csp.ts` and injected
  into `index.html` as the first `<meta http-equiv="Content-Security-Policy">`
  by the `dayweave-csp` plugin in `electron.vite.config.ts`. A meta tag, not a
  `session.webRequest` header, because packaged builds load `file://`, which
  has no response headers to rewrite; one mechanism serves both modes.
- Production policy:

  ```
  default-src 'none'; script-src 'self' 'wasm-unsafe-eval';
  worker-src 'self' blob:; connect-src 'self'; style-src 'self';
  img-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none';
  form-action 'none'
  ```

  `'wasm-unsafe-eval'` permits WebAssembly compilation only, not JavaScript
  `eval`; the blob worker inherits the page policy, so PDF.js's decoders need
  it. There is no `'unsafe-eval'` and no `'unsafe-inline'`.
- Dev server (`vite serve`) policy adds only `'unsafe-inline'` to `script-src`
  and `style-src` and `ws://<dev host:port>` to `connect-src`, taken from the
  resolved Vite server config (so `preview:ui` on 5174 works too). Never
  `'unsafe-eval'`.
- `frame-ancestors`, `sandbox` and `report-uri` are ignored in meta tags and
  are not used. Violations surface as renderer console errors, which ADR 0003
  already logs as `renderer.console`.

## Consequences

- Adding a new kind of renderer resource (a remote image, an iframe, a font
  file, eval-based library) requires changing `src/shared/csp.ts`, its test
  `tests/csp.test.mjs`, and this ADR's inventory.
- `scripts/verify-renderer-csp.cjs` checks the built renderer: eval, `new
  Function`, inline script and remote fetch are refused and logged; wasm,
  same-folder fetch and a blob worker with wasm still work.
- `npx electron scripts/verify-calendar-imports.cjs` (PDF worker + canvas)
  must stay free of CSP records in its profile's `main.log`.
- If a future PDF.js version needs more (for example `img-src blob:` for
  image decoding), the verifier's log is where it will show first.
