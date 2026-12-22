import test from 'node:test'
import assert from 'node:assert/strict'
import { redactText, redactError, redactFields } from '../src/shared/redact.ts'

test('private feed addresses keep only scheme and host', () => {
  const text =
    'GET https://calendar.google.com/calendar/ical/me%40x.com/private-abc123/basic.ics?x=1 failed; webcal://ticktick.com/pub/secret.ics'
  const result = redactText(text)
  assert.equal(result, 'GET https://calendar.google.com/<redacted> failed; webcal://ticktick.com/<redacted>')
  assert.doesNotMatch(result, /private-abc123|secret\.ics|me%40x/)
})

test('credentials embedded in URLs, headers and JSON are removed', () => {
  assert.equal(redactText('https://user:pass@example.com/a'), 'https://example.com/<redacted>')
  assert.equal(redactText('Authorization: Bearer ya29.a0AfH6SMB-token'), 'Authorization: Bearer <redacted>')
  assert.equal(redactText('{"refresh_token":"1//0gabc","expires":3}'), '{"refresh_token":"<redacted>","expires":3}')
  assert.equal(redactText('access_token=abc&state=1'), 'access_token=<redacted>&state=1')
})

test('identities and home folders are anonymized', () => {
  assert.equal(redactText('owner alice.smith+cal@example.edu'), 'owner <email>')
  assert.equal(
    redactText('C:\\Users\\Alice\\AppData\\Roaming\\dayweave'),
    'C:\\Users\\<user>\\AppData\\Roaming\\dayweave'
  )
  assert.equal(redactText('/Users/alice/Library/Application Support'), '/Users/<user>/Library/Application Support')
})

test('errors keep name, code and redacted message', () => {
  const error = Object.assign(new Error('fetch https://feeds.example.com/private/abc failed'), { code: 'ECONNRESET' })
  const result = redactError(error)
  assert.equal(result.name, 'Error')
  assert.equal(result.code, 'ECONNRESET')
  assert.equal(result.message, 'fetch https://feeds.example.com/<redacted> failed')
  assert.doesNotMatch(result.stack, /private\/abc/)
  assert.equal(redactError('plain https://x.test/y'), 'plain https://x.test/<redacted>')
})

test('sensitive field names are dropped and structures are bounded', () => {
  const result = redactFields({
    url: 'https://x.test/a',
    token: 'abc',
    provider: 'ticktick',
    nested: { secret: 's', count: 2 },
    list: Array.from({ length: 80 }, (_, i) => i)
  })
  assert.deepEqual(
    { ...result, list: undefined },
    {
      url: '<redacted>',
      token: '<redacted>',
      provider: 'ticktick',
      nested: { secret: '<redacted>', count: 2 },
      list: undefined
    }
  )
  assert.equal(result.list.length, 50)
  const deep = redactFields({ a: { b: { c: { d: { e: 1 } } } } })
  assert.equal(deep.a.b.c.d, '<nested>')
  assert.equal(redactFields('x'.repeat(3000)).length, 2001)
})
