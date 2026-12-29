// What makes a build a trial and nothing else (scripts/dist.mjs, scripts/trial.mjs).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
export const TRIAL = {
  key: join(root, 'prototype/trial/test-only.key'),
  password: 'test-only',
  place: 'http://127.0.0.1:47040'
}
/** Laid over tauri.conf.json. */
export const trialConfig = version => ({
  productName: 'Dayweave Trial',
  identifier: 'dayweave.trial',
  version,
  plugins: {
    updater: {
      pubkey: readFileSync(TRIAL.key + '.pub', 'utf8').trim(),
      endpoints: [TRIAL.place + '/latest.json'],
      dangerousInsecureTransportProtocol: true
    }
  }
})
