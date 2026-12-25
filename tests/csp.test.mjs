import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rendererCsp, rendererCspDirectives } from '../src/shared/csp.ts'

test('production policy denies by default and never allows eval or inline code', () => {
  const directives = rendererCspDirectives()
  assert.deepEqual(directives['default-src'], ["'none'"])
  assert.deepEqual(directives['object-src'], ["'none'"])
  assert.deepEqual(directives['base-uri'], ["'none'"])
  const policy = rendererCsp()
  assert.doesNotMatch(policy, /'unsafe-eval'/)
  assert.doesNotMatch(policy, /'unsafe-inline'/)
  assert.doesNotMatch(policy, /\bws:|\bhttps?:|\*/)
})

test('production policy keeps what PDF.js needs under file://', () => {
  const directives = rendererCspDirectives()
  assert.ok(directives['script-src'].includes("'wasm-unsafe-eval'"))
  assert.ok(directives['worker-src'].includes('blob:'))
  assert.ok(directives['connect-src'].includes("'self'"))
})

test('Tauri adds only the address its own messages go to', () => {
  const { 'connect-src': sources, ...others } = rendererCspDirectives({ tauri: true }),
    { 'connect-src': usual, ...rest } = rendererCspDirectives()
  assert.deepEqual(sources, [...usual, 'ipc:', 'http://ipc.localhost'])
  assert.deepEqual(others, rest)
})

test('dev policy adds only the Vite HMR allowances for the configured origin', () => {
  const directives = rendererCspDirectives({ devServerOrigin: 'http://127.0.0.1:5173' })
  assert.ok(directives['connect-src'].includes('ws://127.0.0.1:5173'))
  assert.ok(directives['script-src'].includes("'unsafe-inline'"))
  assert.ok(directives['style-src'].includes("'unsafe-inline'"))
  assert.doesNotMatch(rendererCsp({ devServerOrigin: 'http://127.0.0.1:5173' }), /'unsafe-eval'/)
})

test('policy serializes as directive list', () => {
  assert.match(rendererCsp(), /^default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; /)
})
