// Run with Electron after `npm run build` (DW-012, ADR 0005). Uses an isolated
// temporary profile and checks the built renderer's Content-Security-Policy:
// what PDF.js needs still works, what the policy forbids is refused, and every
// refusal reaches <profile>/logs/main.log as a renderer.console record.
const { app } = require('electron')
const { mkdtempSync, readFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const assert = require('node:assert/strict')
const directory = mkdtempSync(join(tmpdir(), 'dayweave-csp-'))
app.commandLine.appendSwitch('user-data-dir', directory)
const timeout = setTimeout(() => {
  console.error('CSP probe timed out')
  app.exit(1)
}, 30000)
const probe = `(async () => {
  const result = {}
  const violations = []
  document.addEventListener('securitypolicyviolation', event => violations.push(event.effectiveDirective))
  result.policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || ''
  try { eval('1'); result.eval = 'allowed' } catch (error) { result.eval = error.name }
  try { new Function('return 1'); result.functionConstructor = 'allowed' } catch (error) { result.functionConstructor = error.name }
  window.__inlineRan = false
  const script = document.createElement('script'); script.textContent = 'window.__inlineRan = true'; document.head.append(script)
  result.inlineScript = window.__inlineRan ? 'allowed' : 'blocked'
  const box = document.createElement('div'); box.style.width = '7px'; document.body.append(box)
  result.cssomStyle = box.style.width === '7px' ? 'allowed' : 'blocked'
  const wasm = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])
  try { await WebAssembly.compile(wasm); result.pageWasm = 'allowed' } catch (error) { result.pageWasm = error.name }
  result.pageFetchSelf = await fetch(new URL('./pdfjs/wasm/openjpeg.wasm', location.href)).then(response => response.ok ? 'allowed' : 'status ' + response.status, error => error.name)
  result.pageFetchRemote = await fetch('https://example.invalid/').then(() => 'allowed', error => error.name)
  const workerBase = new URL('./pdfjs/wasm/', location.href).href
  const source = 'onmessage = async () => { const out = {}; try { await WebAssembly.compile(new Uint8Array([0,97,115,109,1,0,0,0])); out.wasm = "allowed" } catch (error) { out.wasm = error.name } out.fetch = await fetch(' + JSON.stringify(workerBase + 'qcms_bg.wasm') + ').then(r => r.ok ? "allowed" : "status " + r.status, e => e.name); postMessage(out) }'
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })), { type: 'module' })
  result.blobWorker = await new Promise(done => { worker.onmessage = event => done(event.data); worker.onerror = () => done('blocked'); worker.postMessage(0) })
  worker.terminate()
  await new Promise(done => setTimeout(done, 200))
  result.violations = violations.sort()
  return result
})()`
app.on('browser-window-created', (_, win) => {
  win.setFocusable(false)
  win.setIgnoreMouseEvents(true)
  win.setOpacity(0)
  win.webContents.once('did-finish-load', async () => {
    try {
      const result = await win.webContents.executeJavaScript(probe, true)
      assert.match(result.policy, /^default-src 'none'; /)
      assert.doesNotMatch(result.policy, /'unsafe-eval'|'unsafe-inline'/)
      assert.equal(result.eval, 'EvalError')
      assert.equal(result.functionConstructor, 'EvalError')
      assert.equal(result.inlineScript, 'blocked')
      assert.equal(result.cssomStyle, 'allowed')
      assert.equal(result.pageWasm, 'allowed')
      assert.equal(result.pageFetchSelf, 'allowed')
      assert.equal(result.pageFetchRemote, 'TypeError')
      assert.deepEqual(result.blobWorker, { wasm: 'allowed', fetch: 'allowed' })
      assert.deepEqual(result.violations, ['connect-src', 'script-src', 'script-src', 'script-src-elem'])
      await new Promise(done => setTimeout(done, 300))
      const logged = readFileSync(join(directory, 'logs', 'main.log'), 'utf8')
        .split('\n')
        .filter(line => line.includes('"renderer.console"'))
      const refusals = logged.filter(line => line.includes('Content Security Policy'))
      assert.ok(refusals.length >= 3, 'CSP refusals must reach main.log')
      assert.equal(logged.filter(line => line.includes('Insecure Content-Security-Policy')).length, 0)
      console.log(JSON.stringify({ passed: true, directory, result, loggedRefusals: refusals.length }))
      clearTimeout(timeout)
      app.exit(0)
    } catch (error) {
      console.error(error)
      clearTimeout(timeout)
      app.exit(1)
    }
  })
})
require(resolve(__dirname, '../out/main/index.js'))
