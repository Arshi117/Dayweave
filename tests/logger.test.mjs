import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { formatRecord, initLogging, log, LOG_FILE_NAME } from '../src/main/logger.ts'

test('records are structured and redacted before formatting', () => {
  const record = formatRecord(
    'warn',
    'subscription.refresh-failed',
    { provider: 'ical', url: 'https://x.test/private', error: new Error('GET https://x.test/private/abc') },
    new Date('2026-12-05T00:00:00Z')
  )
  assert.equal(record.time, '2026-12-05T00:00:00.000Z')
  assert.equal(record.level, 'warn')
  assert.equal(record.event, 'subscription.refresh-failed')
  assert.equal(record.url, '<redacted>')
  assert.equal(record.error.message, 'GET https://x.test/<redacted>')
})

test('caller fields cannot overwrite the record level, event or time', () => {
  const record = formatRecord(
    'warn',
    'renderer.console',
    { level: 'warning', event: 'spoofed', time: 'never', message: 'x' },
    new Date(0)
  )
  assert.equal(record.level, 'warn')
  assert.equal(record.event, 'renderer.console')
  assert.equal(record.time, '1970-01-01T00:00:00.000Z')
  assert.equal(record.message, 'x')
})

test('log lines are appended as JSON to the profile log folder', t => {
  const directory = mkdtempSync(join(tmpdir(), 'dayweave-log-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const folder = initLogging(directory)
  log.warn('test.event', { attempt: 1, token: 'secret-value' })
  const lines = readFileSync(join(folder, LOG_FILE_NAME), 'utf8')
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))
  const last = lines.at(-1)
  assert.equal(last.event, 'test.event')
  assert.equal(last.attempt, 1)
  assert.equal(last.token, '<redacted>')
})
