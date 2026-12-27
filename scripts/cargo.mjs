#!/usr/bin/env node
// Runs cargo in src-tauri: the one on PATH, or the project's own toolchain in prototype/dw-030/rust
// of the main checkout, which needs no install. Usage: node scripts/cargo.mjs <cargo arguments>
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const env = { ...process.env }
let cargo = 'cargo'
if (spawnSync('cargo', ['--version'], { stdio: 'ignore' }).status !== 0) {
  const git = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim()
  const own = join(dirname(resolve(root, git)), 'prototype/dw-030/rust')
  cargo = join(own, 'cargo/bin/cargo.exe')
  if (!existsSync(cargo)) {
    console.error('No cargo on PATH and none in ' + own)
    process.exit(1)
  }
  env.CARGO_HOME = join(own, 'cargo')
  env.RUSTUP_HOME = join(own, 'rustup')
}
process.exit(
  spawnSync(cargo, process.argv.slice(2), { cwd: join(root, 'src-tauri'), env, stdio: 'inherit' }).status ?? 1
)
