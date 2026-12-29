#!/usr/bin/env node
// Builds the Windows installer into release/ (docs/RELEASING.md). `--without-accounts` leaves out the
// registrations at Google and Microsoft: such a build cannot connect accounts and is only for checks.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rust } from './cargo.mjs'
import { notForPeople } from './signature.mjs'
import { TRIAL, trialConfig } from './trial-config.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
// `--trial <version>`, for scripts/trial.mjs only: a second Dayweave that runs beside the installed one, with
// a name and a folder of its own, and takes updates signed with a test key from this computer.
const trial = process.argv.includes('--trial') ? process.argv[process.argv.indexOf('--trial') + 1] : null
const name = trial ? 'Dayweave Trial' : 'Dayweave'
const version = trial ?? JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
function run(file, args, env = process.env) {
  const { status } = spawnSync(process.execPath, [join(root, file), ...args], { cwd: root, env, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}

const resources = { '../THIRD_PARTY_NOTICES.md': 'THIRD_PARTY_NOTICES.md' }
if (trial || process.argv.includes('--without-accounts')) console.log('Without registrations: only for checks.')
else {
  const { updater } = JSON.parse(readFileSync(join(root, 'src-tauri/tauri.conf.json'), 'utf8')).plugins
  const tests = [JSON.parse(readFileSync(join(root, 'src-tauri/tests/updates/signatures.json'), 'utf8')).key]
  if (existsSync(TRIAL.key + '.pub')) tests.push(readFileSync(TRIAL.key + '.pub', 'utf8').trim())
  const why = notForPeople(updater, tests)
  if (why) {
    console.error('This app must not go to people: ' + why + ' (docs/RELEASING.md).')
    process.exit(1)
  }
  run('scripts/prepare-release.cjs', [])
  resources['../build/desktop-clients.json'] = 'desktop-clients.json'
}
const made = join(root, `src-tauri/target/release/bundle/nsis/${name}_${version}_x64-setup.exe`)
rmSync(made, { force: true })
run('node_modules/typescript/bin/tsc', ['--noEmit'])
run('node_modules/vite/bin/vite.js', ['build', '--config', 'vite.tauri.config.ts'], {
  ...process.env,
  DAYWEAVE_VERSION: version
})
const config = { bundle: { resources } }
// The part that takes version 0.1 away belongs to the real one only.
if (trial)
  Object.assign(config, trialConfig(trial), { bundle: { resources, windows: { nsis: { installerHooks: null } } } })
run(
  'node_modules/@tauri-apps/cli/tauri.js',
  ['build', '--bundles', 'nsis', '--config', JSON.stringify(config)],
  rust().env
)
mkdirSync(join(root, 'release'), { recursive: true })
const installer = join(root, `release/${name.replace(' ', '-')}-Setup-${version}-x64.exe`)
copyFileSync(made, installer)
console.log(installer)
