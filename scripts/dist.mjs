#!/usr/bin/env node
// Builds the Windows installer into release/ (docs/RELEASING.md). `--without-accounts` leaves out the
// registrations at Google and Microsoft: such a build cannot connect accounts and is only for checks.
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rust } from './cargo.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
function run(file, args, env = process.env) {
  const { status } = spawnSync(process.execPath, [join(root, file), ...args], { cwd: root, env, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}

const resources = { '../THIRD_PARTY_NOTICES.md': 'THIRD_PARTY_NOTICES.md' }
if (process.argv.includes('--without-accounts')) console.log('Without registrations: only for checks.')
else {
  run('scripts/prepare-release.cjs', [])
  resources['../build/desktop-clients.json'] = 'desktop-clients.json'
}
const made = join(root, `src-tauri/target/release/bundle/nsis/Dayweave_${version}_x64-setup.exe`)
rmSync(made, { force: true })
run('node_modules/typescript/bin/tsc', ['--noEmit'])
run('node_modules/vite/bin/vite.js', ['build', '--config', 'vite.tauri.config.ts'])
run(
  'node_modules/@tauri-apps/cli/tauri.js',
  ['build', '--bundles', 'nsis', '--config', JSON.stringify({ bundle: { resources } })],
  rust().env
)
mkdirSync(join(root, 'release'), { recursive: true })
const installer = join(root, `release/Dayweave-Setup-${version}-x64.exe`)
copyFileSync(made, installer)
console.log(installer)
