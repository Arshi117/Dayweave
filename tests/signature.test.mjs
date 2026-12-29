import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { notForPeople, wrongWith } from '../scripts/signature.mjs'

// The same files as the Rust tests of the updater, so that signing and the app mean the same.
const read = name => readFileSync(new URL('../src-tauri/tests/updates/' + name, import.meta.url), 'utf8')
const made = JSON.parse(read('signatures.json'))
const body = Buffer.from(read('new.txt').replace(/\r\n/g, '\n'))
const wrong = change => wrongWith({ publicKey: made.key, signature: made.new, body, version: '1.1.0', ...change })

test('the signature of the finished file for its version is right', () => assert.equal(wrong({}), null))
test('what the app would refuse is not signed', () => {
  assert.match(wrong({ signature: made.otherKey }), /another key/)
  assert.match(wrong({ body: Buffer.concat([body, Buffer.from('!')]) }), /not the file/)
  assert.match(wrong({ version: '1.2.0' }), /signed for version:1.1.0, not for 1.2.0/)
  assert.match(wrong({ signature: made.withoutVersion }), /no version/)
  for (const signature of ['', 'x', made.key]) assert.match(wrong({ signature }), /not a signature/)
  const lines = Buffer.from(made.new, 'base64').toString().replace('version:1.1.0', 'version:9.9.9')
  assert.match(wrong({ signature: Buffer.from(lines).toString('base64'), version: '9.9.9' }), /comment was changed/)
})
test('an app that takes updates from anyone or from nobody is not built for people', () => {
  const good = { pubkey: 'the key', endpoints: ['https://example.com'], requireSignedVersion: true }
  assert.equal(notForPeople(good, ['test']), null)
  for (const [change, why] of [
    [{ pubkey: '' }, /no public key/],
    [{ pubkey: 'test' }, /for tests/],
    [{ endpoints: ['http://127.0.0.1'] }, /without https/],
    [{ dangerousInsecureTransportProtocol: true }, /without https/],
    [{ requireSignedVersion: false }, /without a version/]
  ])
    assert.match(notForPeople({ ...good, ...change }, ['test']), why)
})
test('the app as it stands may go to people', () => {
  const { plugins } = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'))
  assert.equal(notForPeople(plugins.updater, [made.key]), null)
})
