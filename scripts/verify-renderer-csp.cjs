// Run with Electron after `npm run build` (DW-012, ADR 0005). Checks the built renderer's
// Content-Security-Policy: what PDF.js needs still works, what the policy forbids is refused,
// every refusal reaches <profile>/logs/main.log as a renderer.console record, and the two child
// windows are held to the same policy.
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const assert = require('node:assert/strict')
const { runCheck } = require('./app-check.cjs')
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
runCheck(
  'renderer-csp',
  async ({ run, sheet, text, pause, directory }) => {
    const result = await run(probe)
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
    for (const child of [sheet, text])
      assert.deepEqual(
        await child.webContents.executeJavaScript(`(async () => {
          let evaluated = 'allowed'
          try { eval('1') } catch (error) { evaluated = error.name }
          const script = document.createElement('script'); script.textContent = 'window.__inlineRan = true'; document.head.append(script); script.remove()
          const remote = await fetch('https://example.invalid/').then(() => 'allowed', error => error.name)
          return [evaluated, window.__inlineRan ? 'allowed' : 'blocked', remote]
        })()`),
        ['EvalError', 'blocked', 'TypeError'],
        'a child window has the same policy'
      )
    await pause(300)
    const logged = readFileSync(join(directory, 'logs', 'main.log'), 'utf8')
      .split('\n')
      .filter(line => line.includes('"renderer.console"'))
    assert.ok(logged.filter(line => line.includes('Content Security Policy')).length >= 3, 'refusals reach main.log')
    assert.equal(logged.filter(line => line.includes('Insecure Content-Security-Policy')).length, 0)
  },
  { quiet: true, limit: 30_000, allowed: /Content Security Policy/ }
)
