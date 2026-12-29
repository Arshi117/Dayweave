// Signs an update and checks a signature the way the app does (ADR 0009 A-24): minisign, over the BLAKE2b
// hash of the file, with the version in the comment that is signed too.
import { spawnSync } from 'node:child_process'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const lines = text => Buffer.from(text.trim(), 'base64').toString('utf8').split(/\r?\n/)
/** What node needs before the 32 bytes of an Ed25519 key. */
const HEAD = Buffer.from('302a300506032b6570032100', 'hex')

/** Says what is wrong with it, or nothing. `publicKey` and `signature` as in tauri.conf.json and a `.sig` file. */
export function wrongWith({ publicKey, signature, body, version }) {
  const key = Buffer.from(lines(publicKey)[1] ?? '', 'base64')
  const [, own, comment = '', whole = ''] = lines(signature)
  const made = Buffer.from(own ?? '', 'base64')
  if (key.length !== 42 || made.length !== 74 || made.toString('latin1', 0, 2) !== 'ED') return 'not a signature'
  if (!key.subarray(2, 10).equals(made.subarray(2, 10))) return 'signed with another key than the one in the app'
  const by = createPublicKey({ key: Buffer.concat([HEAD, key.subarray(10)]), format: 'der', type: 'spki' })
  const sign = made.subarray(10)
  if (!verify(null, createHash('blake2b512').update(body).digest(), by, sign)) return 'not the file that was signed'
  const said = comment.replace(/^trusted comment: /, '')
  if (!verify(null, Buffer.concat([sign, Buffer.from(said)]), by, Buffer.from(whole, 'base64')))
    return 'its comment was changed'
  const signed = said.split('\t').find(part => part.startsWith('version:'))
  return signed === 'version:' + version ? null : `signed for ${signed ?? 'no version'}, not for ${version}`
}

/** Signs with Tauri's tool and gives the signature back, checked. The password never stands in a command line. */
export function sign({ key, password, publicKey, file, version }) {
  // One from before must not pass for this one.
  rmSync(file + '.sig', { force: true })
  const { TAURI_SIGNING_PRIVATE_KEY: _, ...env } = process.env
  const { status } = spawnSync(
    process.execPath,
    [
      join(root, 'node_modules/@tauri-apps/cli/tauri.js'),
      ...['signer', 'sign', '--private-key-path', key, '--app-version', version, file]
    ],
    { cwd: root, env: { ...env, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password }, stdio: ['ignore', 'ignore', 'inherit'] }
  )
  if (status !== 0) throw Error('Not signed. Is it the right password?')
  const signature = readFileSync(file + '.sig', 'utf8')
  const wrong = wrongWith({ publicKey, signature, body: readFileSync(file), version })
  if (wrong) {
    rmSync(file + '.sig')
    throw Error('The app would refuse it: ' + wrong)
  }
  return signature
}

/** What the app reads to learn of a version. */
export const list = ({ version, url, signature }) => ({
  version,
  platforms: { 'windows-x86_64': { url, signature } }
})

/** Why an app with these settings (`plugins.updater`) must not go to people, or nothing. */
export function notForPeople(updater, testKeys) {
  if (!updater.pubkey) return 'it has no public key, so it could never update itself'
  if (testKeys.includes(updater.pubkey.trim())) return 'its public key is one for tests'
  if (updater.dangerousInsecureTransportProtocol || !updater.endpoints.every(place => place.startsWith('https://')))
    return 'it looks for updates at an address without https'
  if (!updater.requireSignedVersion) return 'it would take a signature without a version'
  return null
}
