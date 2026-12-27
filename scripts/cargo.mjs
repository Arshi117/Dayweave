#!/usr/bin/env node
// Runs cargo in src-tauri: the one on PATH, or the project's own toolchain in prototype/dw-030/rust
// of the main checkout, which needs no install. Usage: node scripts/cargo.mjs <cargo arguments>
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Rust writes where a source file lay into the program: here without this computer's folders. */
function nameless(env) {
  const home = env.CARGO_HOME ?? join(homedir(), '.cargo')
  const flags = [`--remap-path-prefix=${home}=cargo`, `--remap-path-prefix=${resolve(root)}=dayweave`]
  return { ...env, CARGO_ENCODED_RUSTFLAGS: flags.join('\x1f') }
}
/** Where `cargo` is, and the environment it runs in. */
export function rust() {
  if (spawnSync('cargo', ['--version'], { stdio: 'ignore' }).status === 0)
    return { cargo: 'cargo', env: nameless(process.env) }
  const git = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim()
  const own = join(dirname(resolve(root, git)), 'prototype/dw-030/rust')
  const bin = join(own, 'cargo/bin')
  if (!existsSync(join(bin, 'cargo.exe'))) {
    console.error('No cargo on PATH and none in ' + own)
    process.exit(1)
  }
  // Windows does not tell "Path" from "PATH", but a copy of the environment does.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== 'PATH'))
  const more = {
    PATH: bin + delimiter + process.env.PATH,
    CARGO_HOME: join(own, 'cargo'),
    RUSTUP_HOME: join(own, 'rustup')
  }
  // The full path: Node looks for a program on its own PATH, not on the one it passes on.
  return { cargo: join(bin, 'cargo.exe'), env: nameless({ ...env, ...more }) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { cargo, env } = rust()
  process.exit(
    spawnSync(cargo, process.argv.slice(2), { cwd: join(root, 'src-tauri'), env, stdio: 'inherit' }).status ?? 1
  )
}
